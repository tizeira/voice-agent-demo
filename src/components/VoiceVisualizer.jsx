import React, { useEffect, useRef } from 'react';

export default function VoiceVisualizer({ isActive, type = 'bars', className = '' }) {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);

  useEffect(() => {
    if (!isActive || !canvasRef.current) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      
      if (type === 'bars') {
        // Dibujar barras de audio animadas
        const barCount = 12;
        const barWidth = width / barCount;
        
        for (let i = 0; i < barCount; i++) {
          const barHeight = Math.sin(Date.now() * 0.01 + i) * 15 + height * 0.3;
          const x = i * barWidth + barWidth * 0.2;
          const y = (height - barHeight) / 2;
          
          // Gradiente de color
          const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
          gradient.addColorStop(0, `hsla(${200 + i * 3}, 70%, 60%, 0.8)`);
          gradient.addColorStop(1, `hsla(${200 + i * 3}, 70%, 40%, 0.4)`);
          
          ctx.fillStyle = gradient;
          ctx.fillRect(x, y, barWidth * 0.6, barHeight);
        }
      } else if (type === 'wave') {
        // Dibujar onda sinusoidal
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(79, 70, 229, 0.8)';
        ctx.lineWidth = 2;
        
        const amplitude = 20;
        const frequency = 0.05;
        const time = Date.now() * 0.003;
        
        for (let x = 0; x < width; x++) {
          const y = height / 2 + Math.sin(x * frequency + time) * amplitude;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        
        ctx.stroke();
        
        // Añadir segunda onda con diferente fase
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(79, 70, 229, 0.4)';
        ctx.lineWidth = 1;
        
        for (let x = 0; x < width; x++) {
          const y = height / 2 + Math.sin(x * frequency + time + Math.PI / 2) * amplitude * 0.6;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        
        ctx.stroke();
      } else if (type === 'circle') {
        // Dibujar círculo pulsante
        const centerX = width / 2;
        const centerY = height / 2;
        const baseRadius = 15;
        const pulse = Math.sin(Date.now() * 0.01) * 5 + baseRadius;
        
        const gradient = ctx.createRadialGradient(
          centerX, centerY, 0,
          centerX, centerY, pulse + 10
        );
        gradient.addColorStop(0, 'rgba(34, 197, 94, 0.8)');
        gradient.addColorStop(0.7, 'rgba(34, 197, 94, 0.4)');
        gradient.addColorStop(1, 'rgba(34, 197, 94, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(centerX, centerY, pulse + 10, 0, Math.PI * 2);
        ctx.fill();
        
        // Círculo interior
        ctx.fillStyle = 'rgba(34, 197, 94, 0.9)';
        ctx.beginPath();
        ctx.arc(centerX, centerY, pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      
      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [isActive, type]);

  if (!isActive) {
    return (
      <div className={`voice-visualizer-placeholder ${className}`}>
        <div className="w-full h-12 flex items-center justify-center">
          <div className="w-2 h-2 bg-gray-400 rounded-full opacity-30" />
        </div>
      </div>
    );
  }

  return (
    <div className={`voice-visualizer ${className}`}>
      <canvas 
        ref={canvasRef}
        width={240}
        height={48}
        className="w-full h-12 rounded"
        style={{ imageRendering: 'auto' }}
      />
    </div>
  );
}