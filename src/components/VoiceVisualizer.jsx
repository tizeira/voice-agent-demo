import React, { useEffect, useRef } from 'react';

export default function VoiceVisualizer({ isActive, voiceSpectrum = 0, type = 'bars', className = '' }) {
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
        // Barras de audio basadas en voice spectrum real
        const barCount = 12;
        const barWidth = width / barCount;
        
        for (let i = 0; i < barCount; i++) {
          // Altura basada en spectrum real + variación por barra
          const baseHeight = height * 0.2;
          const spectrumHeight = voiceSpectrum * height * 0.6;
          const variation = Math.sin(Date.now() * 0.008 + i * 0.5) * 8;
          const barHeight = baseHeight + spectrumHeight + variation;
          
          const x = i * barWidth + barWidth * 0.2;
          const y = (height - barHeight) / 2;
          
          // Intensidad de color basada en spectrum
          const intensity = 0.4 + voiceSpectrum * 0.6;
          const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
          gradient.addColorStop(0, `hsla(${200 + i * 3}, 70%, 60%, ${intensity})`);
          gradient.addColorStop(1, `hsla(${200 + i * 3}, 70%, 40%, ${intensity * 0.6})`);
          
          ctx.fillStyle = gradient;
          ctx.fillRect(x, y, barWidth * 0.6, barHeight);
        }
      } else if (type === 'wave') {
        // Dibujar onda sinusoidal basada en voice spectrum real
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(79, 70, 229, 0.8)';
        ctx.lineWidth = 2;
        
        const baseAmplitude = 5;
        const spectrumAmplitude = voiceSpectrum * 25; // Amplitud basada en audio real
        const amplitude = baseAmplitude + spectrumAmplitude;
        const frequency = 0.05 + (voiceSpectrum * 0.02); // Frecuencia varía con el audio
        const time = Date.now() * 0.003;
        
        for (let x = 0; x < width; x++) {
          const y = height / 2 + Math.sin(x * frequency + time) * amplitude;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        
        ctx.stroke();
        
        // Segunda onda más sutil
        ctx.beginPath();
        ctx.strokeStyle = `rgba(79, 70, 229, ${0.3 + voiceSpectrum * 0.3})`;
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
  }, [isActive, type, voiceSpectrum]);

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