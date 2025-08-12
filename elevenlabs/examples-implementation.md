Basado en la documentación disponible, aquí tienes ejemplos completos de implementación web (no Twilio) para ElevenLabs:

Implementación Completa en Next.js
1. Configuración Básica
// hooks/useAgentConversation.ts
'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useVoiceStream } from 'voice-stream';
import type { ElevenLabsWebSocketEvent } from '../types/websocket';
const sendMessage = (websocket: WebSocket, request: object) => {
  if (websocket.readyState !== WebSocket.OPEN) {
    return;
  }
  websocket.send(JSON.stringify(request));
};
export const useAgentConversation = () => {
  const websocketRef = useRef<WebSocket>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [audioBuffer, setAudioBuffer] = useState<AudioBufferSourceNode[]>([]);
  const { startStreaming, stopStreaming } = useVoiceStream({
    onAudioChunked: (audioData) => {
      if (!websocketRef.current) return;
      sendMessage(websocketRef.current, {
        user_audio_chunk: audioData,
      });
    },
  });
  const startConversation = useCallback(async () => {
    if (isConnected) return;
    const websocket = new WebSocket("wss://api.elevenlabs.io/v1/convai/conversation");
    websocket.onopen = async () => {
      setIsConnected(true);
      sendMessage(websocket, {
        type: "conversation_initiation_client_data",
      });
      await startStreaming();
    };
    websocket.onmessage = async (event) => {
      const data = JSON.parse(event.data) as ElevenLabsWebSocketEvent;
      // Manejar eventos de audio para reproducción
      if (data.type === "audio") {
        const { audio_event } = data;
        await playAudioChunk(audio_event.audio_base_64);
      }
    };
    websocketRef.current = websocket;
  }, [startStreaming, isConnected]);
};

2. Manejo de Audio con Web Audio API
// utils/audioManager.ts
class AudioManager {
  private audioContext: AudioContext | null = null;
  private audioQueue: AudioBufferSourceNode[] = [];
  private isPlaying = false;
  async initialize() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // Reanudar contexto si está suspendido
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }
  async playAudioChunk(base64Audio: string) {
    if (!this.audioContext) await this.initialize();
    try {
      // Decodificar audio base64
      const audioData = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
      const audioBuffer = await this.audioContext!.decodeAudioData(audioData.buffer);
      
      // Crear fuente de audio
      const source = this.audioContext!.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext!.destination);
      
      // Gestionar cola de reproducción
      if (!this.isPlaying) {
        this.playNext(source);
      } else {
        this.audioQueue.push(source);
      }
    } catch (error) {
      console.error('Error reproduciendo audio:', error);
    }
  }
  private playNext(source: AudioBufferSourceNode) {
    this.isPlaying = true;
    
    source.onended = () => {
      this.isPlaying = false;
      if (this.audioQueue.length > 0) {
        const nextSource = this.audioQueue.shift()!;
        this.playNext(nextSource);
      }
    };
    
    source.start();
  }
  stopAll() {
    this.audioQueue.forEach(source => {
      try {
        source.stop();
      } catch (e) {
        // Ignorar errores de sources ya detenidos
      }
    });
    this.audioQueue = [];
    this.isPlaying = false;
  }
}
export const audioManager = new AudioManager();

3. Componente de Conversación Avanzado
// components/ConversationInterface.tsx
'use client';
import { useCallback, useState, useEffect } from 'react';
import { useConversation } from '@elevenlabs/react';
import { audioManager } from '../utils/audioManager';
interface ConversationMessage {
  type: 'user' | 'agent';
  content: string;
  timestamp: Date;
}
export function ConversationInterface() {
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [connectionState, setConnectionState] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const conversation = useConversation({
    onConnect: () => {
      console.log('Conectado al agente');
      setConnectionState('connected');
    },
    onDisconnect: () => {
      console.log('Desconectado del agente');
      setConnectionState('disconnected');
      audioManager.stopAll();
    },
    onMessage: (message) => {
      if (message.type === 'user_transcript') {
        setMessages(prev => [...prev, {
          type: 'user',
          content: message.user_transcription_event.user_transcript,
          timestamp: new Date()
        }]);
      }
      
      if (message.type === 'agent_response') {
        setMessages(prev => [...prev, {
          type: 'agent',
          content: message.agent_response_event.agent_response,
          timestamp: new Date()
        }]);
      }
      
      if (message.type === 'audio') {
        audioManager.playAudioChunk(message.audio_event.audio_base_64);
      }
    },
    onError: (error) => {
      console.error('Error en conversación:', error);
      setConnectionState('disconnected');
    },
  });
  const startConversation = useCallback(async () => {
    try {
      setConnectionState('connecting');
      
      // Solicitar permisos de micrófono
      await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Inicializar audio manager
      await audioManager.initialize();
      
      // Iniciar sesión con agente
      await conversation.startSession({
        agentId: 'YOUR_AGENT_ID',
        clientTools: {
          // Herramientas del cliente si son necesarias
        }
      });
      
      setIsRecording(true);
    } catch (error) {
      console.error('Error iniciando conversación:', error);
      setConnectionState('disconnected');
    }
  }, [conversation]);
  const stopConversation = useCallback(async () => {
    await conversation.endSession();
    audioManager.stopAll();
    setIsRecording(false);
    setConnectionState('disconnected');
  }, [conversation]);
  return (
    <div className="conversation-interface">
      {/* Estado de conexión */}
      <div className="connection-status">
        <span className={`status-indicator ${connectionState}`} />
        Estado: {connectionState}
      </div>
      {/* Historial de mensajes */}
      <div className="messages-container">
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.type}`}>
            <span className="timestamp">
              {message.timestamp.toLocaleTimeString()}
            </span>
            <p>{message.content}</p>
          </div>
        ))}
      </div>
      {/* Controles */}
      <div className="controls">
        {connectionState === 'disconnected' && (
          <button onClick={startConversation} className="start-btn">
            Iniciar Conversación
          </button>
        )}
        
        {connectionState === 'connected' && (
          <button onClick={stopConversation} className="stop-btn">
            Detener Conversación
          </button>
        )}
        
        {isRecording && (
          <div className="recording-indicator">
            <span className="pulse" />
            Grabando...
          </div>
        )}
      </div>
    </div>
  );
}

Diferencias entre Implementación Web vs Llamadas Telefónicas
Web (WebSocket)
Audio: Manejo directo con Web Audio API
1
Conectividad: WebSocket bidireccional
Latencia: Más baja, sin intermediarios telefónicos
Control: Control total sobre la UI y experiencia
Formato Audio: PCM, MP3, otros formatos web estándar
Llamadas Telefónicas (Twilio/SIP)
Audio: Codecs telefónicos (μ-law, A-law)
Conectividad: Protocolos SIP/RTP
Latencia: Mayor debido a la red telefónica
Control: Limitado a comandos de voz
Formato Audio: Formatos de telefonía estándar
Mejores Prácticas Web Audio API + ElevenLabs
1. Gestión de Buffer de Audio
// Implementar buffer adaptativo para latencia variable
class AdaptiveAudioBuffer {
  constructor(targetLatency = 200) {
    this.targetLatency = targetLatency;
    this.bufferQueue = [];
    this.isPlaying = false;
  }
  addChunk(audioData) {
    this.bufferQueue.push(audioData);
    
    if (!this.isPlaying && this.shouldStartPlayback()) {
      this.startPlayback();
    }
  }
  shouldStartPlayback() {
    // Iniciar cuando tengamos suficiente buffer
    return this.bufferQueue.length >= 2;
  }
}

2. Detección de Actividad de Voz
// Implementar VAD para mejor experiencia de usuario
class VoiceActivityDetector {
  constructor(threshold = 0.3) {
    this.threshold = threshold;
    this.isActive = false;
  }
  processAudioLevel(level) {
    const wasActive = this.isActive;
    this.isActive = level > this.threshold;
    
    if (!wasActive && this.isActive) {
      this.onVoiceStart?.();
    } else if (wasActive && !this.isActive) {
      this.onVoiceStop?.();
    }
  }
}

3. Manejo de Interrupciones
// Gestionar interrupciones suavemente
function handleInterruption() {
  // Detener audio actual
  audioManager.stopAll();
  
  // Enviar señal de interrupción al WebSocket
  websocket.send(JSON.stringify({
    type: "interruption",
    reason: "user_speaking"
  }));
}

4. Optimización de Rendimiento
// Pooling de objetos para evitar garbage collection
class AudioSourcePool {
  constructor(size = 10) {
    this.pool = [];
    this.size = size;
  }
  getSource(audioContext) {
    return this.pool.pop() || audioContext.createBufferSource();
  }
  releaseSource(source) {
    if (this.pool.length < this.size) {
      source.disconnect();
      this.pool.push(source);
    }
  }
}

Estas implementaciones proporcionan una base sólida para crear aplicaciones web conversacionales con ElevenLabs, manejando audio en tiempo real de manera eficiente y proporcionando una excelente experiencia de usuario.