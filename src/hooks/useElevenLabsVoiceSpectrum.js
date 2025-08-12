import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Voice Spectrum Method - Hook para análisis FFT en tiempo real del audio de ElevenLabs
 * Basado en el enfoque de Spline para lip sync natural con mínima latencia
 */
export function useElevenLabsVoiceSpectrum(agentId) {
  const [voiceSpectrum, setVoiceSpectrum] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);

  // Web Audio API refs
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const wsRef = useRef(null);
  const animationFrameRef = useRef(null);
  
  // Configuración FFT
  const FFT_SIZE = 256;
  const SMOOTHING_TIME_CONSTANT = 0.8;
  const VOICE_FREQUENCY_START = 2; // ~80Hz en bins
  const VOICE_FREQUENCY_END = 50; // ~2000Hz en bins
  const SILENCE_THRESHOLD = 0.02;
  const SPECTRUM_UPDATE_RATE = 1000 / 60; // 60 FPS

  // Inicializar Web Audio API
  const initializeAudioContext = useCallback(async () => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
        analyserRef.current = audioContextRef.current.createAnalyser();
        
        // Configurar analizador FFT
        analyserRef.current.fftSize = FFT_SIZE;
        analyserRef.current.smoothingTimeConstant = SMOOTHING_TIME_CONSTANT;
        
        console.log('🎵 Voice Spectrum: Audio context initialized');
      }
      
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }
    } catch (err) {
      console.error('Voice Spectrum: Error initializing audio context:', err);
      setError('Failed to initialize audio analysis');
    }
  }, []);

  // Análisis FFT de audio buffer
  const analyzeAudioSpectrum = useCallback((audioBuffer) => {
    if (!analyserRef.current || !audioBuffer) return 0;

    try {
      // Crear source desde buffer
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(analyserRef.current);
      
      // Obtener datos de frecuencia
      const frequencies = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteFrequencyData(frequencies);
      
      // Filtrar solo frecuencias de voz humana (80Hz - 2000Hz)
      const voiceFrequencies = frequencies.slice(VOICE_FREQUENCY_START, VOICE_FREQUENCY_END);
      
      // Calcular energía promedio
      let sum = 0;
      for (let i = 0; i < voiceFrequencies.length; i++) {
        sum += voiceFrequencies[i];
      }
      
      const averageEnergy = sum / voiceFrequencies.length / 255; // Normalizado 0-1
      
      // Aplicar micro-variaciones para naturalidad
      const naturalVariation = Math.sin(Date.now() * 0.01) * 0.02;
      return Math.max(0, Math.min(1, averageEnergy + naturalVariation));
      
    } catch (err) {
      console.error('Voice Spectrum: Error analyzing audio:', err);
      return 0;
    }
  }, []);

  // Decodificar base64 audio a AudioBuffer
  const decodeBase64Audio = useCallback(async (base64Audio) => {
    try {
      if (!audioContextRef.current) return null;
      
      // Decodificar base64
      const audioData = atob(base64Audio);
      const arrayBuffer = new ArrayBuffer(audioData.length);
      const uint8Array = new Uint8Array(arrayBuffer);
      
      for (let i = 0; i < audioData.length; i++) {
        uint8Array[i] = audioData.charCodeAt(i);
      }
      
      // Decodificar a AudioBuffer
      const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
      return audioBuffer;
      
    } catch (err) {
      console.error('Voice Spectrum: Error decoding audio:', err);
      return null;
    }
  }, []);

  // Conectar a ElevenLabs WebSocket
  const connectToAgent = useCallback(async () => {
    if (!agentId) {
      setError('Agent ID is required');
      return;
    }

    try {
      await initializeAudioContext();
      
      // Obtener signed URL del backend proxy
      const response = await fetch('/api/elevenlabs/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent_id: agentId })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const { signed_url } = await response.json();
      
      if (!signed_url) {
        throw new Error('No signed URL received from backend');
      }

      // Establecer conexión WebSocket
      wsRef.current = new WebSocket(signed_url);
      
      wsRef.current.onopen = () => {
        console.log('🎙️ Voice Spectrum: Connected to ElevenLabs');
        setIsConnected(true);
        setError(null);
      };

      wsRef.current.onmessage = async (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'audio' && data.audio_event) {
            const { audio_base_64 } = data.audio_event;
            
            if (audio_base_64) {
              setIsSpeaking(true);
              
              // Decodificar y analizar audio
              const audioBuffer = await decodeBase64Audio(audio_base_64);
              if (audioBuffer) {
                const spectrum = analyzeAudioSpectrum(audioBuffer);
                
                // Aplicar threshold de silencio
                if (spectrum < SILENCE_THRESHOLD) {
                  setVoiceSpectrum(0);
                  setIsSpeaking(false);
                } else {
                  setVoiceSpectrum(spectrum);
                }
              }
            }
          } else if (data.type === 'agent_response_end') {
            // Clara terminó de hablar
            setTimeout(() => {
              setVoiceSpectrum(0);
              setIsSpeaking(false);
            }, 100);
          }
          
        } catch (err) {
          console.error('Voice Spectrum: Error processing message:', err);
        }
      };

      wsRef.current.onclose = () => {
        console.log('🔌 Voice Spectrum: Disconnected from ElevenLabs');
        setIsConnected(false);
        setIsSpeaking(false);
        setVoiceSpectrum(0);
      };

      wsRef.current.onerror = (error) => {
        console.error('Voice Spectrum: WebSocket error:', error);
        setError('Connection error occurred');
        setIsConnected(false);
      };

    } catch (err) {
      console.error('Voice Spectrum: Error connecting to agent:', err);
      setError(err.message || 'Failed to connect to agent');
    }
  }, [agentId, initializeAudioContext, decodeBase64Audio, analyzeAudioSpectrum]);

  // Desconectar
  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    
    setIsConnected(false);
    setIsSpeaking(false);
    setVoiceSpectrum(0);
  }, []);

  // Cleanup al desmontar
  useEffect(() => {
    return () => {
      disconnect();
      
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
    };
  }, [disconnect]);

  return {
    // Estados principales
    voiceSpectrum, // 0-1 energía del audio
    isSpeaking, // Clara está hablando
    isConnected, // Conectado a ElevenLabs
    error,

    // Métodos de control
    connect: connectToAgent,
    disconnect,

    // Valores derivados para lip sync (como Spline)
    mouthOpen: Math.min(1, voiceSpectrum / 1.5), // Apertura de mandíbula
    consonantStrength: voiceSpectrum < 0.3 ? 1 : 0, // Consonantes cerradas
    vowelMidStrength: voiceSpectrum >= 0.3 && voiceSpectrum < 0.6 ? 1 : 0, // Vocales medias
    vowelOpenStrength: voiceSpectrum >= 0.6 ? 1 : 0, // Vocales abiertas
  };
}