import { useState, useCallback, useRef, useEffect } from 'react';
import { Conversation } from '@elevenlabs/client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export function useElevenLabs(agentId) {
  const [status, setStatus] = useState('idle'); // idle, connecting, connected, error
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [messages, setMessages] = useState([]);
  const [volume, setVolume] = useState(0.7);
  
  const conversationRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const [voiceSpectrum, setVoiceSpectrum] = useState(0);
  const analysisRafRef = useRef(null);
  const lastSpectrumRef = useRef(0);
  
  // 🔧 FIX: Ref para mantener el valor actual de isAgentSpeaking
  const isAgentSpeakingRef = useRef(false);
  
  // 🔧 FIX: Actualizar ref cuando cambie el estado
  useEffect(() => {
    isAgentSpeakingRef.current = isAgentSpeaking;
    console.log(`[Lip-sync] isAgentSpeaking state updated: ${isAgentSpeaking}`);
  }, [isAgentSpeaking]);

  const stopOutputAnalysis = useCallback(() => {
    if (analysisRafRef.current) {
      cancelAnimationFrame(analysisRafRef.current);
      analysisRafRef.current = null;
    }
    lastSpectrumRef.current = 0;
    setVoiceSpectrum(0);
  }, []);

  const startOutputAnalysis = useCallback(() => {
    stopOutputAnalysis();
    
    // Crear array para datos de frecuencia FUERA del loop
    const frequencyData = new Uint8Array(256);
    let fftDebugLogged = false;
    let simulationDebugLogged = false;
    let volumeDebugLogged = false;
    let noApiDebugLogged = false;
    
    const analyze = () => {
      try {
        const conv = conversationRef.current;
        if (!conv) {
          stopOutputAnalysis();
          return;
        }
        
        let spectrumVal = 0;

        // Método 1: Análisis FFT con getOutputByteFrequencyData (CORRECTO)
        if (typeof conv.getOutputByteFrequencyData === 'function') {
          try {
            // Llamada CORRECTA según documentación - NO es async, necesita array como parámetro
            conv.getOutputByteFrequencyData(frequencyData);
            
            // Debug logging (solo una vez)
            if (!fftDebugLogged) {
              console.log('[Lip-sync] FFT method found! First data sample:', frequencyData.slice(0, 10));
              fftDebugLogged = true;
            }
            
            // 🔍 DETECCIÓN DE FFT VACÍO
            const hasRealData = frequencyData.some(val => val > 0);
            
            // Debug: Log cuando detectamos cambio en el estado de los datos
            if (!hasRealData && isAgentSpeakingRef.current && !simulationDebugLogged) {
              console.log(`[Lip-sync DEBUG] FFT empty but Clara speaking! Will activate simulation.`);
              console.log(`[Lip-sync DEBUG] isAgentSpeakingRef.current = ${isAgentSpeakingRef.current}`);
              console.log(`[Lip-sync DEBUG] FFT data sample:`, frequencyData.slice(0, 10));
            }
            
            if (hasRealData) {
              // Analizar frecuencias de voz humana (bins 2-50 aproximadamente)
              const start = Math.min(2, frequencyData.length);
              const end = Math.min(50, frequencyData.length);
              let sum = 0;
              let count = 0;
              
              for (let i = start; i < end; i++) {
                sum += frequencyData[i];
                count++;
              }
              
              const avg = count > 0 ? sum / count : 0;
              // Normalizar a 0-1 y añadir micro variación natural
              const naturalVariation = Math.sin(Date.now() * 0.01) * 0.02;
              spectrumVal = Math.max(0, Math.min(1, (avg / 255) + naturalVariation));
              
            } else if (isAgentSpeakingRef.current) {
              // 🎭 SIMULACIÓN INTELIGENTE cuando FFT está vacío pero Clara habla
              if (!simulationDebugLogged) {
                console.log('[Lip-sync] FFT data empty, activating intelligent simulation for Clara speaking');
                simulationDebugLogged = true;
              }
              
              // SIMULACIÓN MÁS LENTA Y NATURAL
              const time = Date.now() * 0.001; // Velocidad MÁS lenta (era 0.002)
              
              // Patrón principal más suave
              const mainPattern = Math.sin(time) * 0.25 + 0.45; // Oscila entre 0.2 y 0.7
              
              // Variación más sutil
              const variation = Math.sin(time * 1.8) * 0.08; // Más lenta (era 2.5)
              
              // Menos ruido
              const noise = (Math.random() - 0.5) * 0.03;
              
              // Rango más limitado para movimientos más sutiles
              spectrumVal = Math.max(0.2, Math.min(0.7, mainPattern + variation + noise));
              
              // Log ocasional del valor generado
              if (Math.random() < 0.02) { // 2% de probabilidad
                console.log(`[Lip-sync SIMULATION] Generated spectrum: ${spectrumVal.toFixed(3)}`);
              }
            }
            
          } catch (fftError) {
            console.error('[Lip-sync] Error calling getOutputByteFrequencyData:', fftError);
          }
        }
        // Método 2: Fallback con volumen
        else if (typeof conv.getOutputVolume === 'function') {
          try {
            // getOutputVolume tampoco es async según documentación
            const vol = conv.getOutputVolume();
            
            if (!volumeDebugLogged) {
              console.log('[Lip-sync] Using volume fallback. Volume:', vol);
              volumeDebugLogged = true;
            }
            
            if (vol > 0) {
              // Usar volumen real si está disponible
              const naturalVariation = Math.sin(Date.now() * 0.01) * 0.02;
              spectrumVal = Math.max(0, Math.min(1, vol + naturalVariation));
            } else if (isAgentSpeakingRef.current) {
              // Si volumen es 0 pero Clara habla, usar simulación
              const time = Date.now() * 0.001; // Más lenta
              const mainPattern = Math.sin(time) * 0.2 + 0.4; // Oscila entre 0.2 y 0.6
              const variation = Math.sin(time * 1.8) * 0.06;
              const noise = (Math.random() - 0.5) * 0.03;
              spectrumVal = Math.max(0.2, Math.min(0.6, mainPattern + variation + noise));
            }
            
          } catch (volError) {
            console.error('[Lip-sync] Error calling getOutputVolume:', volError);
            // Si hay error pero Clara habla, usar simulación
            if (isAgentSpeakingRef.current) {
              const time = Date.now() * 0.001; // Más lenta
              const mainPattern = Math.sin(time) * 0.18 + 0.38; // Oscila entre 0.2 y 0.56
              const variation = Math.sin(time * 1.6) * 0.05;
              spectrumVal = Math.max(0.2, Math.min(0.6, mainPattern + variation));
            }
          }
        }
        // Método 3: Simulación inteligente cuando no hay APIs
        else if (isAgentSpeakingRef.current) {
          if (!noApiDebugLogged) {
            console.log('[Lip-sync] No audio API available, using intelligent simulation');
            noApiDebugLogged = true;
          }
          
          // 🎭 SIMULACIÓN COMPLETA cuando no hay APIs disponibles
          const time = Date.now() * 0.001; // Más lenta
          const mainPattern = Math.sin(time) * 0.22 + 0.42; // Patrón más sutil
          const variation = Math.sin(time * 1.8) * 0.08;
          const noise = (Math.random() - 0.5) * 0.03;
          
          spectrumVal = Math.max(0.2, Math.min(0.7, mainPattern + variation + noise));
          
          if (Math.random() < 0.02) { // Log ocasional
            console.log(`[Lip-sync NO-API SIM] Generated spectrum: ${spectrumVal.toFixed(3)}`);
          }
        }
        // Método 4: Decay gradual
        else {
          spectrumVal = lastSpectrumRef.current * 0.9;
        }

        // Suavizado temporal para movimiento natural
        const smooth = (lastSpectrumRef.current * 0.85) + (spectrumVal * 0.15);
        lastSpectrumRef.current = smooth;
        setVoiceSpectrum(smooth);
        
        // Debug: Log valores significativos de voiceSpectrum con método usado
        if (smooth > 0.1 && Math.random() < 0.1) { // Log solo 10% del tiempo para no saturar
          let method = 'unknown';
          if (typeof conv.getOutputByteFrequencyData === 'function') {
            method = frequencyData && frequencyData.some(val => val > 0) ? 'FFT-real' : 'FFT-simulation';
          } else if (typeof conv.getOutputVolume === 'function') {
            method = 'volume-fallback';
          } else if (isAgentSpeakingRef.current) {
            method = 'full-simulation';
          } else {
            method = 'decay';
          }
          
          console.log(`[Lip-sync] voiceSpectrum: ${smooth.toFixed(3)} | method: ${method} | isAgentSpeaking: ${isAgentSpeakingRef.current}`);
        }
        
      } catch (e) {
        console.error('[Lip-sync] Unexpected error in analysis:', e);
      }
      
      analysisRafRef.current = requestAnimationFrame(analyze);
    };
    
    analysisRafRef.current = requestAnimationFrame(analyze);
  }, [stopOutputAnalysis]); // Removed isAgentSpeaking from deps - using ref instead

  /**
   * Obtiene credenciales del backend
   */
  const getSessionCredentials = async (connectionType = 'websocket') => {
    try {
      console.log(`[ElevenLabs] Requesting session credentials for agent: ${agentId}`);
      
      const response = await fetch(`${API_URL}/api/elevenlabs/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          agentId,
          connectionType,
          userId: localStorage.getItem('claraUserId') || null
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to get session credentials');
      }

      const { data } = await response.json();
      console.log(`[ElevenLabs] Session credentials obtained successfully`);
      return data;
      
    } catch (error) {
      console.error('[ElevenLabs] Error getting credentials:', error);
      throw error;
    }
  };

  /**
   * Inicia conversación con Clara
   */
  const startConversation = useCallback(async (options = {}) => {
    try {
      console.log('[Clara] Starting voice conversation...');
      
      // Limpiar estado previo
      setError(null);
      setStatus('connecting');

      // Solicitar permisos de micrófono
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        console.log('[Clara] Microphone permission granted');
      } catch (micError) {
        throw new Error('Micrófono requerido para hablar con Clara. Por favor permite el acceso.');
      }

      // Obtener credenciales del backend
      const credentials = await getSessionCredentials(options.connectionType);

      // Configurar sesión de conversación
      const sessionConfig = {
        onConnect: () => {
          console.log('✅ Conectado a Clara - ¡Ya puedes hablar!');
          setStatus('connected');
          setError(null);
          
          // Generar ID de usuario único si no existe
          if (!localStorage.getItem('claraUserId')) {
            localStorage.setItem('claraUserId', `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`);
          }
        },
        
        onDisconnect: () => {
          console.log('🔌 Desconectado de Clara');
          setStatus('idle');
          setIsAgentSpeaking(false);
          
          // Solo auto-reconectar si está explícitamente habilitado
          // y no fue una desconexión manual
          if (options.autoReconnect === true && !reconnectTimeoutRef.current) {
            console.log('[Clara] Auto-reconnecting in 3 seconds...');
            reconnectTimeoutRef.current = setTimeout(() => {
              reconnectTimeoutRef.current = null;
              startConversation(options);
            }, 3000);
          }
        },
        
        onMessage: (message) => {
          console.log('[Clara] New message:', message);
          // Guardar historial de mensajes si es necesario
          setMessages(prev => [...prev, {
            ...message,
            timestamp: new Date().toISOString()
          }]);
        },
        
        onError: (error) => {
          console.error('❌ Clara error:', error);
          let errorMessage = 'Error en la conexión con Clara';
          
          // Mensajes de error más amigables
          if (error.message?.includes('microphone')) {
            errorMessage = 'No se puede acceder al micrófono. Por favor permite el acceso.';
          } else if (error.message?.includes('network')) {
            errorMessage = 'Error de conexión. Verifica tu internet.';
          } else if (error.message?.includes('timeout')) {
            errorMessage = 'Tiempo de conexión agotado. Intenta nuevamente.';
          } else if (error.message?.includes('agent')) {
            errorMessage = 'Clara no está disponible en este momento.';
          } else if (error.message) {
            errorMessage = error.message;
          }
          
          setError(errorMessage);
          setStatus('error');
          setIsAgentSpeaking(false);
        },
        
        onModeChange: (mode) => {
          console.log(`[Clara] Mode changed to: ${mode.mode}`);
          // Este es el estado clave para las animaciones del Avatar
          const isSpeaking = mode.mode === 'speaking';
          setIsAgentSpeaking(isSpeaking);
          
          // Log adicional para debugging
          console.log(`[Lip-sync DEBUG] Clara ${isSpeaking ? 'STARTED' : 'STOPPED'} speaking`);
          
          // Iniciar/parar análisis según estado de habla
          if (isSpeaking) {
            console.log('[Lip-sync DEBUG] Starting output analysis for lip-sync');
            startOutputAnalysis();
          } else {
            console.log('[Lip-sync DEBUG] Stopping output analysis');
            stopOutputAnalysis();
          }
        }
      };

      // Iniciar conversación según tipo de credenciales
      let conversation;
      if (credentials.signedUrl) {
        console.log('[Clara] Starting WebSocket conversation');
        conversation = await Conversation.startSession({
          ...sessionConfig,
          signedUrl: credentials.signedUrl
        });
      } else if (credentials.token) {
        console.log('[Clara] Starting WebRTC conversation');  
        conversation = await Conversation.startSession({
          ...sessionConfig,
          conversationToken: credentials.token
        });
      } else {
        throw new Error('Invalid credentials received from backend');
      }

      conversationRef.current = conversation;
      
      // Debug: Verificar qué métodos están disponibles en el objeto conversation
      console.log('[Lip-sync Debug] Conversation object methods:', {
        hasGetOutputByteFrequencyData: typeof conversation.getOutputByteFrequencyData === 'function',
        hasGetOutputVolume: typeof conversation.getOutputVolume === 'function',
        hasGetInputVolume: typeof conversation.getInputVolume === 'function',
        hasGetInputByteFrequencyData: typeof conversation.getInputByteFrequencyData === 'function',
        availableMethods: Object.getOwnPropertyNames(Object.getPrototypeOf(conversation)).filter(
          name => typeof conversation[name] === 'function'
        ).slice(0, 20) // Primeros 20 métodos para no saturar la consola
      });

      // Configurar volumen inicial
      if (volume !== 0.7) {
        await conversation.setVolume({ volume });
      }

      return conversation;

    } catch (error) {
      console.error('[Clara] Failed to start conversation:', error);
      setError(error.message);
      setStatus('error');
      throw error;
    }
  }, [agentId, volume, startOutputAnalysis, stopOutputAnalysis]);

  /**
   * Detiene conversación
   */
  const stopConversation = useCallback(async () => {
    try {
      console.log('[Clara] Stopping conversation...');

      // Cancelar auto-reconexión
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }

      // Terminar conversación
      if (conversationRef.current) {
        await conversationRef.current.endSession();
        conversationRef.current = null;
        console.log('[Clara] Conversation ended successfully');
      }

      setStatus('idle');
      setIsAgentSpeaking(false);
      stopOutputAnalysis();
      setError(null);

    } catch (error) {
      console.error('[Clara] Error stopping conversation:', error);
      setError(error.message);
    }
  }, [stopOutputAnalysis]);

  /**
   * Ajusta volumen de Clara
   */
  const setConversationVolume = useCallback(async (newVolume) => {
    setVolume(newVolume);
    if (conversationRef.current) {
      try {
        await conversationRef.current.setVolume({ volume: newVolume });
        console.log(`[Clara] Volume set to ${Math.round(newVolume * 100)}%`);
      } catch (error) {
        console.error('[Clara] Error setting volume:', error);
      }
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (conversationRef.current) {
        conversationRef.current.endSession().catch(console.error);
      }
      stopOutputAnalysis();
    };
  }, [stopOutputAnalysis]);

  return {
    // Estados principales
    status,
    isConnected: status === 'connected',
    isConnecting: status === 'connecting',
    isAgentSpeaking, // ← Estado clave para Avatar.jsx
    error,
    messages,
    volume,
    voiceSpectrum, // ← Añadido: energía de la voz 0..1 para lip-sync
    
    // Acciones
    startConversation,
    stopConversation,
    setVolume: setConversationVolume,
    
    // Estado derivado para UI
    canStart: status === 'idle',
    canStop: status === 'connected',
    
    // Valores derivados para lip-sync (compatibles con SafeAvatar.jsx)
    mouthOpen: Math.min(1, voiceSpectrum / 1.5),
    consonantStrength: voiceSpectrum < 0.3 ? 1 : 0,
    vowelMidStrength: voiceSpectrum >= 0.3 && voiceSpectrum < 0.6 ? 1 : 0,
    vowelOpenStrength: voiceSpectrum >= 0.6 ? 1 : 0,

    // Ref a la conversación (por si necesitas acceso directo)
    conversation: conversationRef.current
  };
}