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
          setIsAgentSpeaking(mode.mode === 'speaking');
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
  }, [agentId, volume]);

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
      setError(null);

    } catch (error) {
      console.error('[Clara] Error stopping conversation:', error);
      setError(error.message);
    }
  }, []);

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
    };
  }, []);

  return {
    // Estados principales
    status,
    isConnected: status === 'connected',
    isConnecting: status === 'connecting',
    isAgentSpeaking, // ← Estado clave para Avatar.jsx
    error,
    messages,
    volume,
    
    // Acciones
    startConversation,
    stopConversation,
    setVolume: setConversationVolume,
    
    // Estado derivado para UI
    canStart: status === 'idle',
    canStop: status === 'connected',
    
    // Ref a la conversación (por si necesitas acceso directo)
    conversation: conversationRef.current
  };
}