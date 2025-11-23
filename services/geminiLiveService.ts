import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { MODEL_NAME, BARISTA_SYSTEM_INSTRUCTION, tools } from "../constants";
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from "./audioUtils";
import { OrderItem } from "../types";

declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }
}

type OrderUpdateCallback = (item: Partial<OrderItem>) => void;
type FinalizeCallback = () => void;
type StatusCallback = (isSpeaking: boolean) => void;
type VolumeCallback = (volume: number) => void;

export class GeminiLiveService {
  private ai: GoogleGenAI;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private sessionPromise: Promise<any> | null = null;
  private nextStartTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private scriptProcessor: ScriptProcessorNode | null = null;
  private mediaStream: MediaStream | null = null;
  
  // State callbacks
  private onOrderUpdate: OrderUpdateCallback;
  private onFinalize: FinalizeCallback;
  private onStatusChange: StatusCallback;
  private onVolume: VolumeCallback; // For visualizer

  constructor(
    onOrderUpdate: OrderUpdateCallback,
    onFinalize: FinalizeCallback,
    onStatusChange: StatusCallback,
    onVolume: VolumeCallback
  ) {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    this.onOrderUpdate = onOrderUpdate;
    this.onFinalize = onFinalize;
    this.onStatusChange = onStatusChange;
    this.onVolume = onVolume;
  }

  async connect() {
    this.inputAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    this.outputAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    
    // Request Microphone
    this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const config = {
      model: MODEL_NAME,
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: BARISTA_SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: tools }],
      },
      callbacks: {
        onopen: this.handleOpen.bind(this),
        onmessage: this.handleMessage.bind(this),
        onerror: (e: ErrorEvent) => console.error("Gemini Live Error:", e),
        onclose: (e: CloseEvent) => console.log("Gemini Live Closed", e),
      }
    };

    this.sessionPromise = this.ai.live.connect(config);
  }

  private handleOpen() {
    console.log("Session Opened");
    if (!this.inputAudioContext || !this.mediaStream) return;

    const source = this.inputAudioContext.createMediaStreamSource(this.mediaStream);
    // Buffer size 4096, 1 input channel, 1 output channel
    this.scriptProcessor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.scriptProcessor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      
      // Calculate volume for visualizer (RMS)
      let sum = 0;
      for (let i = 0; i < inputData.length; i++) {
        sum += inputData[i] * inputData[i];
      }
      const rms = Math.sqrt(sum / inputData.length);
      this.onVolume(rms); // Normalize roughly 0-1

      const pcmBlob = createPcmBlob(inputData);
      
      if (this.sessionPromise) {
        this.sessionPromise.then((session) => {
          session.sendRealtimeInput({ media: pcmBlob });
        });
      }
    };

    source.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.inputAudioContext.destination);
  }

  private async handleMessage(message: LiveServerMessage) {
    // 1. Handle Audio Output
    const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
    if (base64Audio && this.outputAudioContext) {
      this.onStatusChange(true); // Speaking
      
      this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);
      
      const audioData = base64ToUint8Array(base64Audio);
      const audioBuffer = await decodeAudioData(audioData, this.outputAudioContext, 24000, 1);
      
      const source = this.outputAudioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.outputAudioContext.destination);
      
      source.addEventListener('ended', () => {
        this.sources.delete(source);
        if (this.sources.size === 0) {
          this.onStatusChange(false); // Stopped speaking
        }
      });

      source.start(this.nextStartTime);
      this.nextStartTime += audioBuffer.duration;
      this.sources.add(source);
    }

    // 2. Handle Interruption
    if (message.serverContent?.interrupted) {
      console.log("Interrupted!");
      this.stopAllAudio();
      this.nextStartTime = 0;
      this.onStatusChange(false);
    }

    // 3. Handle Tool Calls
    if (message.toolCall) {
      this.handleToolCall(message.toolCall);
    }
  }

  private stopAllAudio() {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch (e) {
        // ignore
      }
    }
    this.sources.clear();
  }

  private async handleToolCall(toolCall: any) {
    console.log("Tool Call Received:", toolCall);
    const functionCalls = toolCall.functionCalls;
    
    const functionResponses = [];

    for (const call of functionCalls) {
      const { name, args, id } = call;
      
      let result = { result: 'ok' };

      if (name === 'updateOrder') {
        // Construct a temporary object to pass to UI
        const newItem: Partial<OrderItem> = {
          product: args.product,
          size: args.size,
          milk: args.milk,
          sugar: args.sugar,
          extras: args.extras ? args.extras.split(',') : [],
        };
        this.onOrderUpdate(newItem);
        result = { result: 'Order updated successfully' };
      } else if (name === 'finalizeOrder') {
        this.onFinalize();
        result = { result: 'Order finalized' };
      }

      functionResponses.push({
        id,
        name,
        response: result
      });
    }

    // Send response back to Gemini
    if (this.sessionPromise) {
      const session = await this.sessionPromise;
      session.sendToolResponse({ functionResponses });
    }
  }

  async disconnect() {
    this.stopAllAudio();
    
    if (this.scriptProcessor) {
        this.scriptProcessor.disconnect();
        this.scriptProcessor = null;
    }
    
    if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(track => track.stop());
        this.mediaStream = null;
    }

    if (this.inputAudioContext) {
        await this.inputAudioContext.close();
        this.inputAudioContext = null;
    }

    if (this.outputAudioContext) {
        await this.outputAudioContext.close();
        this.outputAudioContext = null;
    }
    
    // We can't explicitly close the `ai.live` session in the current SDK version cleanly 
    // without just letting the object go out of scope or relying on WebSocket close, 
    // but for this demo, cleaning up audio context is sufficient.
    // If the SDK exposed a close method on the session object we would call it.
    // Based on prompt, we can call session.close() if available, but session is resolved from promise.
    if (this.sessionPromise) {
      // Attempt to close if possible (checking prompt guidance)
      // Prompt says: "When the conversation is finished, use `session.close()`"
      const session = await this.sessionPromise;
      // session.close is not strictly typed in the prompt example as a method on the session object 
      // but let's try to see if we can trigger a clean close or just nullify.
      // Actually prompt says: `session.close()` in "Live API Rules".
      try {
          // @ts-ignore
          if (typeof session.close === 'function') session.close();
      } catch (e) { console.warn("Could not close session", e)}
    }
    
    this.sessionPromise = null;
  }
}