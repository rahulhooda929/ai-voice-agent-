import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AudioStatus, OrderItem, OrderState } from './types';
import { GeminiLiveService } from './services/geminiLiveService';
import { INITIAL_ORDER_STATE } from './constants';
import LiveAudioVisualizer from './components/LiveAudioVisualizer';
import OrderTicket from './components/OrderTicket';
import { Mic, MicOff, Loader2, Coffee, Download } from 'lucide-react';

const App: React.FC = () => {
  const [status, setStatus] = useState<AudioStatus>(AudioStatus.DISCONNECTED);
  const [orderState, setOrderState] = useState<OrderState>(INITIAL_ORDER_STATE);
  const [volume, setVolume] = useState<number>(0);
  const [isModelSpeaking, setIsModelSpeaking] = useState<boolean>(false);
  
  const serviceRef = useRef<GeminiLiveService | null>(null);

  // Callbacks needed for the service
  const handleOrderUpdate = useCallback((newItem: Partial<OrderItem>) => {
    setOrderState(prev => {
      const updatedItems = [...prev.items, {
        id: Date.now().toString(),
        status: 'pending',
        product: newItem.product || 'Unknown',
        size: newItem.size || 'Medium',
        milk: newItem.milk || 'Whole',
        sugar: newItem.sugar || 'None',
        extras: newItem.extras || [],
        ...newItem
      } as OrderItem];
      return { ...prev, items: updatedItems };
    });
  }, []);

  const handleFinalize = useCallback(() => {
    setOrderState(prev => ({ ...prev, isFinalized: true }));
    setStatus(AudioStatus.DISCONNECTED); // Disconnect on finalize
  }, []);

  const handleStatusChange = useCallback((speaking: boolean) => {
    setIsModelSpeaking(speaking);
    setStatus(prev => speaking ? AudioStatus.SPEAKING : (prev === AudioStatus.SPEAKING ? AudioStatus.LISTENING : prev));
  }, []);

  const handleVolume = useCallback((vol: number) => {
    setVolume(vol);
  }, []);

  const toggleConnection = async () => {
    if (status === AudioStatus.CONNECTED || status === AudioStatus.LISTENING || status === AudioStatus.SPEAKING) {
      // Disconnect
      if (serviceRef.current) {
        await serviceRef.current.disconnect();
        serviceRef.current = null;
      }
      setStatus(AudioStatus.DISCONNECTED);
      setIsModelSpeaking(false);
      setVolume(0);
    } else {
      // Connect
      setStatus(AudioStatus.CONNECTING);
      setOrderState(prev => ({ ...prev, isFinalized: false })); // Reset finalized state if restarting, but keep items? Maybe clear?
      if (orderState.isFinalized) {
         setOrderState(INITIAL_ORDER_STATE); // Clear if starting new after finalize
      }

      try {
        const service = new GeminiLiveService(
          handleOrderUpdate,
          handleFinalize,
          handleStatusChange,
          handleVolume
        );
        await service.connect();
        serviceRef.current = service;
        setStatus(AudioStatus.LISTENING);
      } catch (error) {
        console.error("Failed to connect", error);
        setStatus(AudioStatus.ERROR);
        setTimeout(() => setStatus(AudioStatus.DISCONNECTED), 3000);
      }
    }
  };
  
  // Clean up on unmount
  useEffect(() => {
      return () => {
          serviceRef.current?.disconnect();
      }
  }, []);

  // Generate Receipt JSON Download
  const downloadReceipt = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(orderState, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "cosmic_coffee_order.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  return (
    <div className="min-h-screen bg-cream font-sans text-coffee-900 flex flex-col relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-coffee-200/30 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-coffee-500/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Header */}
      <header className="w-full max-w-6xl mx-auto p-6 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-3">
          <div className="bg-coffee-900 text-white p-2 rounded-lg">
             <Coffee className="w-6 h-6" />
          </div>
          <div>
             <h1 className="font-serif font-bold text-2xl leading-none">Cosmic Coffee</h1>
             <p className="text-xs text-coffee-600 tracking-wider uppercase font-semibold">AI Powered Brews</p>
          </div>
        </div>
        <div className="text-right hidden md:block">
           <p className="text-sm font-medium text-coffee-800">Gemini 2.5 Live API Demo</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10">
        
        {/* Left Column: Interaction Area */}
        <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
          
          <div className="space-y-4">
            <h2 className="font-serif text-4xl md:text-5xl font-bold text-coffee-900 leading-tight">
              What can I get started <br/>
              <span className="text-coffee-600 italic">for you today?</span>
            </h2>
            <p className="text-lg text-coffee-700 max-w-lg">
              Tap the microphone to start a real-time conversation with Aria, our AI barista. 
              She can take your order, customize drinks, and answer questions.
            </p>
          </div>

          {/* Control Center */}
          <div className="bg-white rounded-3xl p-6 shadow-xl border border-coffee-100 space-y-6">
            
            {/* Status Indicator */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={`w-3 h-3 rounded-full ${
                  status === AudioStatus.CONNECTED || status === AudioStatus.LISTENING || status === AudioStatus.SPEAKING
                    ? 'bg-red-500 animate-pulse' 
                    : 'bg-gray-300'
                }`}></span>
                <span className="font-mono text-sm uppercase tracking-widest text-coffee-500">
                  {status === AudioStatus.DISCONNECTED && 'Ready to connect'}
                  {status === AudioStatus.CONNECTING && 'Connecting...'}
                  {status === AudioStatus.LISTENING && 'Listening...'}
                  {status === AudioStatus.SPEAKING && 'Aria Speaking...'}
                  {status === AudioStatus.ERROR && 'Error connecting'}
                </span>
              </div>
            </div>

            {/* Visualizer */}
            <div className="relative">
                <LiveAudioVisualizer 
                  isActive={status === AudioStatus.LISTENING || status === AudioStatus.SPEAKING} 
                  volume={volume}
                  isSpeaking={isModelSpeaking}
                />
                
                {/* Overlay Text for Instructions when idle */}
                {!isModelSpeaking && volume < 0.01 && status === AudioStatus.LISTENING && (
                   <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <p className="text-coffee-400 text-sm">Go ahead, I'm listening...</p>
                   </div>
                )}
            </div>

            {/* Controls */}
            <div className="flex justify-center">
              <button
                onClick={toggleConnection}
                disabled={status === AudioStatus.CONNECTING}
                className={`
                  relative group flex items-center gap-3 px-8 py-4 rounded-full font-bold text-lg transition-all duration-300 shadow-lg
                  ${status === AudioStatus.DISCONNECTED || status === AudioStatus.ERROR
                    ? 'bg-coffee-900 text-white hover:bg-coffee-800 hover:scale-105' 
                    : 'bg-red-50 text-red-600 hover:bg-red-100 border-2 border-red-100'
                  }
                `}
              >
                {status === AudioStatus.CONNECTING ? (
                   <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                   status === AudioStatus.DISCONNECTED || status === AudioStatus.ERROR ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />
                )}
                <span>
                  {status === AudioStatus.DISCONNECTED || status === AudioStatus.ERROR ? 'Start Conversation' : 'End Conversation'}
                </span>
              </button>
            </div>

          </div>
        </div>

        {/* Right Column: Order Ticket */}
        <div className="lg:col-span-5 flex flex-col">
           <div className="sticky top-6">
             <OrderTicket order={orderState} />
             
             {/* Download JSON Button (Visible when finalized) */}
             {orderState.isFinalized && (
               <button 
                 onClick={downloadReceipt}
                 className="mt-4 w-full bg-green-600 text-white py-3 px-4 rounded-xl font-bold shadow-md hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
               >
                 <Download className="w-5 h-5" />
                 Download Order JSON
               </button>
             )}
           </div>
        </div>

      </main>
    </div>
  );
};

export default App;