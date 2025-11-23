import React, { useEffect, useRef } from 'react';

interface Props {
  isActive: boolean;
  volume: number; // 0 to 1
  isSpeaking: boolean; // Is the model speaking?
}

const LiveAudioVisualizer: React.FC<Props> = ({ isActive, volume, isSpeaking }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set size
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    let phase = 0;

    const render = () => {
      if (!isActive && volume === 0) {
        ctx.clearRect(0, 0, rect.width, rect.height);
        return;
      }

      ctx.clearRect(0, 0, rect.width, rect.height);
      
      // Use specific colors based on state
      // Coffee brown for user (volume), warmer accent for AI (isSpeaking)
      const color = isSpeaking ? '#a18072' : '#43302b'; 
      const baseAmplitude = isSpeaking ? 40 : (volume * 100); 
      
      ctx.lineWidth = 3;
      ctx.strokeStyle = color;
      ctx.beginPath();

      const centerY = rect.height / 2;
      const width = rect.width;

      for (let x = 0; x < width; x++) {
        // Combine a few sine waves for organic look
        const y = centerY + 
          Math.sin(x * 0.02 + phase) * baseAmplitude * Math.sin(x * 0.01 + phase * 0.5) +
          Math.sin(x * 0.05 - phase) * (baseAmplitude * 0.5);
        
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      
      ctx.stroke();
      
      // Speed up phase if loud or speaking
      phase += 0.1 + (baseAmplitude * 0.005);
      
      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isActive, isSpeaking, volume]);

  return (
    <canvas 
      ref={canvasRef} 
      className="w-full h-32 rounded-xl bg-coffee-100/50"
    />
  );
};

export default LiveAudioVisualizer;