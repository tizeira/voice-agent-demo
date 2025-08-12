Ejemplos de Implementación Web (no Twilio)



Implementación completa para navegadores web

Diferencias entre implementación de llamada vs web

Mejores prácticas para Web Audio API + ElevenLabs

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

Was this response helpful?
Yes
No
1
WebSockets
https://elevenlabs.io/docs/conversational-ai/libraries/web-sockets
Documentación de Web Audio API



AudioWorkletNode vs ScriptProcessorNode

Resampling correcto entre diferentes sample rates

Mejores prácticas para evitar eco y latencia

Basado en la documentación disponible de ElevenLabs y las mejores prácticas de Web Audio API, aquí tienes una guía completa:

Documentación Web Audio API - AudioWorkletNode vs ScriptProcessorNode
AudioWorkletNode (Recomendado)
// audio-worklet-processor.js - Worklet separado
class ElevenLabsAudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 4096;
    this.inputBuffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
    
    this.port.onmessage = this.handleMessage.bind(this);
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    
    if (input.length > 0) {
      const inputData = input[0]; // Primer canal
      
      // Acumular datos en buffer
      for (let i = 0; i < inputData.length; i++) {
        this.inputBuffer[this.bufferIndex++] = inputData[i];
        
        if (this.bufferIndex >= this.bufferSize) {
          // Enviar chunk completo
          this.port.postMessage({
            type: 'audioChunk',
            data: new Float32Array(this.inputBuffer)
          });
          this.bufferIndex = 0;
        }
      }
    }
    
    return true;
  }
  handleMessage(event) {
    if (event.data.type === 'configure') {
      this.bufferSize = event.data.bufferSize || 4096;
      this.inputBuffer = new Float32Array(this.bufferSize);
      this.bufferIndex = 0;
    }
  }
}
registerProcessor('elevenlabs-audio-processor', ElevenLabsAudioProcessor);

Implementación Principal con AudioWorkletNode
// audio-manager.js
class ModernAudioManager {
  constructor() {
    this.audioContext = null;
    this.workletNode = null;
    this.mediaStream = null;
    this.sourceNode = null;
    this.isProcessing = false;
  }
  async initialize() {
    try {
      // Crear contexto de audio
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 44100,
        latencyHint: 'interactive' // Minimiza latencia
      });
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      // Cargar AudioWorklet
      await this.audioContext.audioWorklet.addModule('./audio-worklet-processor.js');
      
      // Crear nodo worklet
      this.workletNode = new AudioWorkletNode(this.audioContext, 'elevenlabs-audio-processor');
      
      // Manejar mensajes del worklet
      this.workletNode.port.onmessage = (event) => {
        if (event.data.type === 'audioChunk') {
          this.processAudioChunk(event.data.data);
        }
      };
      console.log('AudioWorkletNode inicializado correctamente');
    } catch (error) {
      console.error('Error inicializando AudioWorkletNode:', error);
      // Fallback a ScriptProcessorNode
      await this.initializeFallback();
    }
  }
  async initializeFallback() {
    console.warn('Usando ScriptProcessorNode como fallback');
    
    // ScriptProcessorNode (DEPRECATED pero funcional)
    const processor = this.audioContext.createScriptProcessor(4096, 1, 1);
    
    processor.onaudioprocess = (event) => {
      const inputData = event.inputBuffer.getChannelData(0);
      this.processAudioChunk(inputData);
    };
    
    this.workletNode = processor;
  }
  async startCapture() {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 44100,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.sourceNode.connect(this.workletNode);
      
      // Configurar worklet
      this.workletNode.port.postMessage({
        type: 'configure',
        bufferSize: 4096
      });
      
      this.isProcessing = true;
    } catch (error) {
      console.error('Error iniciando captura:', error);
    }
  }
  processAudioChunk(audioData) {
    if (!this.isProcessing) return;
    
    // Convertir Float32Array a base64 para ElevenLabs WebSocket
    const pcmData = this.float32ToPCM16(audioData);
    const base64Data = this.arrayBufferToBase64(pcmData.buffer);
    
    // Enviar al WebSocket de ElevenLabs
    this.onAudioChunk?.(base64Data);
  }
  float32ToPCM16(float32Array) {
    const pcm16 = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      const sample = Math.max(-1, Math.min(1, float32Array[i]));
      pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
    }
    return pcm16;
  }
  arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }
  stopCapture() {
    this.isProcessing = false;
    
    if (this.sourceNode) {
      this.sourceNode.disconnect();
    }
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
    }
  }
}

Resampling Correcto entre Sample Rates
// resampler.js - Resampling de alta calidad
class AudioResampler {
  constructor(inputSampleRate, outputSampleRate) {
    this.inputSampleRate = inputSampleRate;
    this.outputSampleRate = outputSampleRate;
    this.ratio = inputSampleRate / outputSampleRate;
    this.lastSample = 0;
  }
  // Interpolación lineal simple
  resampleLinear(inputBuffer) {
    const outputLength = Math.floor(inputBuffer.length / this.ratio);
    const output = new Float32Array(outputLength);
    
    for (let i = 0; i < outputLength; i++) {
      const srcIndex = i * this.ratio;
      const srcFloor = Math.floor(srcIndex);
      const srcCeil = Math.min(srcFloor + 1, inputBuffer.length - 1);
      const fraction = srcIndex - srcFloor;
      
      output[i] = inputBuffer[srcFloor] * (1 - fraction) + 
                  inputBuffer[srcCeil] * fraction;
    }
    
    return output;
  }
  // Resampling con filtro anti-aliasing (más calidad)
  resampleWithFilter(inputBuffer) {
    if (this.ratio === 1.0) return inputBuffer;
    
    const outputLength = Math.floor(inputBuffer.length / this.ratio);
    const output = new Float32Array(outputLength);
    const filterLength = 16; // Tamaño del filtro
    
    for (let i = 0; i < outputLength; i++) {
      const center = i * this.ratio;
      let sum = 0;
      let weightSum = 0;
      
      for (let j = 0; j < filterLength; j++) {
        const sampleIndex = Math.floor(center - filterLength/2 + j);
        
        if (sampleIndex >= 0 && sampleIndex < inputBuffer.length) {
          const weight = this.sincFilter(j - filterLength/2);
          sum += inputBuffer[sampleIndex] * weight;
          weightSum += weight;
        }
      }
      
      output[i] = weightSum > 0 ? sum / weightSum : 0;
    }
    
    return output;
  }
  sincFilter(x) {
    if (x === 0) return 1;
    const piX = Math.PI * x;
    return Math.sin(piX) / piX;
  }
}
// Uso del resampler
class SmartAudioProcessor {
  constructor() {
    this.resampler = null;
    this.targetSampleRate = 44100; // Rate para ElevenLabs
  }
  async initializeResampling(inputSampleRate) {
    if (inputSampleRate !== this.targetSampleRate) {
      this.resampler = new AudioResampler(inputSampleRate, this.targetSampleRate);
      console.log(`Resampling ${inputSampleRate}Hz -> ${this.targetSampleRate}Hz`);
    }
  }
  processAudio(inputBuffer, inputSampleRate) {
    let processedBuffer = inputBuffer;
    
    // Aplicar resampling si es necesario
    if (this.resampler) {
      processedBuffer = this.resampler.resampleWithFilter(inputBuffer);
    }
    
    return processedBuffer;
  }
}

Mejores Prácticas para Evitar Eco y Latencia
1. Configuración de Echo Cancellation
class EchoCancellationManager {
  constructor() {
    this.audioContext = null;
    this.echoCanceller = null;
    this.playbackBuffer = [];
    this.captureDelay = 0;
  }
  async initialize() {
    this.audioContext = new AudioContext({
      sampleRate: 44100,
      latencyHint: 'interactive'
    });
    // Configurar captura con cancelación de eco avanzada
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        echoCancellationType: 'system', // Usar cancelación del sistema
        noiseSuppression: true,
        autoGainControl: true,
        latency: 0.01, // 10ms de latencia objetivo
        channelCount: 1,
        sampleRate: 44100
      }
    });
  }
  // Cancelación de eco manual adicional
  processWithEchoCancellation(inputBuffer, playbackHistory) {
    const output = new Float32Array(inputBuffer.length);
    
    for (let i = 0; i < inputBuffer.length; i++) {
      let sample = inputBuffer[i];
      
      // Sustraer playback con delay compensado
      if (playbackHistory.length > this.captureDelay + i) {
        const playbackSample = playbackHistory[playbackHistory.length - this.captureDelay - i - 1];
        sample -= playbackSample * 0.7; // Factor de cancelación
      }
      
      // Aplicar gate para eliminar ruido residual
      output[i] = Math.abs(sample) > 0.01 ? sample : 0;
    }
    
    return output;
  }
  // Calibración automática de delay
  calibrateDelay(testSignal, recordedSignal) {
    let bestDelay = 0;
    let maxCorrelation = 0;
    
    for (let delay = 0; delay < 2048; delay++) {
      let correlation = 0;
      const samples = Math.min(testSignal.length, recordedSignal.length - delay);
      
      for (let i = 0; i < samples; i++) {
        correlation += testSignal[i] * recordedSignal[i + delay];
      }
      
      if (correlation > maxCorrelation) {
        maxCorrelation = correlation;
        bestDelay = delay;
      }
    }
    
    this.captureDelay = bestDelay;
    console.log(`Delay calibrado: ${bestDelay} samples (${bestDelay/44.1}ms)`);
  }
}

2. Buffer Adaptativo para Latencia Baja
class AdaptiveLatencyBuffer {
  constructor() {
    this.audioContext = null;
    this.playbackQueue = [];
    this.targetLatency = 100; // ms
    this.currentLatency = 0;
    this.isPlaying = false;
    this.adaptiveThreshold = 3; // Chunks mínimos antes de reproducir
  }
  addAudioChunk(base64Audio) {
    const audioData = this.base64ToArrayBuffer(base64Audio);
    
    this.audioContext.decodeAudioData(audioData.slice(0))
      .then(audioBuffer => {
        this.playbackQueue.push({
          buffer: audioBuffer,
          timestamp: Date.now()
        });
        
        this.managePlayback();
      })
      .catch(error => console.error('Error decodificando audio:', error));
  }
  managePlayback() {
    // Reproducir cuando tengamos buffer suficiente
    if (!this.isPlaying && this.playbackQueue.length >= this.adaptiveThreshold) {
      this.startPlayback();
    }
    
    // Ajustar threshold basado en latencia
    this.adjustAdaptiveThreshold();
  }
  adjustAdaptiveThreshold() {
    const queueLatency = this.calculateQueueLatency();
    
    if (queueLatency > this.targetLatency * 1.5) {
      // Demasiada latencia - reducir buffer
      this.adaptiveThreshold = Math.max(1, this.adaptiveThreshold - 1);
    } else if (queueLatency < this.targetLatency * 0.5) {
      // Muy poca latencia - aumentar buffer para evitar dropouts
      this.adaptiveThreshold = Math.min(5, this.adaptiveThreshold + 1);
    }
  }
  calculateQueueLatency() {
    if (this.playbackQueue.length === 0) return 0;
    
    const totalDuration = this.playbackQueue.reduce((sum, item) => 
      sum + item.buffer.duration * 1000, 0);
    
    return totalDuration;
  }
  async startPlayback() {
    this.isPlaying = true;
    
    while (this.playbackQueue.length > 0) {
      const audioItem = this.playbackQueue.shift();
      await this.playAudioBuffer(audioItem.buffer);
      
      // Monitorear latencia en tiempo real
      this.currentLatency = Date.now() - audioItem.timestamp;
    }
    
    this.isPlaying = false;
  }
  async playAudioBuffer(audioBuffer) {
    return new Promise((resolve) => {
      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);
      
      source.onended = resolve;
      source.start();
    });
  }
  base64ToArrayBuffer(base64) {
    const binaryString = window.atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

Was this response helpful?
Yes
No
comparacion entre usar sdk de conversational ai y websocket directo

Basado en la documentación disponible, aquí tienes una comparación completa entre usar el SDK de Conversational AI vs WebSocket directo:

Comparación: SDK Conversational AI vs WebSocket Directo
📊 Tabla Comparativa Rápida
Aspecto	SDK Conversational AI	WebSocket Directo
Complejidad de implementación	⭐⭐ Fácil	⭐⭐⭐⭐⭐ Complejo
Tiempo de desarrollo	Horas	Semanas/Meses
Mantenimiento	Mínimo	Alto
Flexibilidad	Media-Alta	Máxima
Control granular	Limitado	Completo
Gestión de audio	Automática	Manual
Manejo de errores	Incorporado	Debe implementarse
🔧 SDK Conversational AI
Ventajas
1. Simplicidad de Implementación

// Configuración mínima en React
const conversation = useConversation({
  onConnect: () => console.log('Conectado'),
  onMessage: (message) => console.log(message)
});
await conversation.startSession({ 
  agentId: 'your-agent-id' 
});

2. Funcionalidades Incluidas

Gestión automática de audio (entrada/salida)
Manejo de estados de conexión
Buffer adaptativo para latencia
Cancelación de eco integrada
Manejo automático de interrupciones
Reconexión automática
3. Compatibilidad Multiplataforma

// React
import { useConversation } from '@elevenlabs/react';
// React Native  
import { useConversation } from '@elevenlabs/react-native';
// Python
from elevenlabs.conversational_ai.conversation import Conversation
// Swift
let conversation = try await ElevenLabs.startConversation()

4. Gestión de Audio Simplificada

// Control de volumen automático
await conversation.setVolume({ volume: 0.5 });
// Estados reactivos
const { isSpeaking, status } = useConversation();

Desventajas
1. Menos Control Granular

No acceso directo a los buffers de audio
Limitaciones en personalización de protocolos
Dependencia de las decisiones de diseño del SDK
2. Funcionalidades Limitadas

Solo admite agentes conversacionales completos
No compatible con flujos de trabajo custom complejos
Menor flexibilidad para casos de uso específicos
🛠️ WebSocket Directo
Ventajas
1. Control Total

// Control completo sobre la conexión
const websocket = new WebSocket("wss://api.elevenlabs.io/v1/convai/conversation");
websocket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  // Manejo customizado para cada tipo de evento
  switch(data.type) {
    case "audio":
      handleAudioWithCustomLogic(data.audio_event);
      break;
    case "user_transcript":
      processTranscriptWithAnalytics(data.user_transcription_event);
      break;
  }
};

2. Flexibilidad Máxima
1

// Multi-Context WebSocket para casos avanzados
const contexts = new Map();
function handleInterruption(oldContextId, newContextId, newResponse) {
  // Cerrar contexto interrumpido
  websocket.send(JSON.stringify({
    context_id: oldContextId,
    close_context: true
  }));
  
  // Crear nuevo contexto
  sendTextInContext(websocket, newResponse, newContextId);
}

3. Optimización Personalizada

// Buffer adaptativo custom
class CustomAudioBuffer {
  constructor(targetLatency = 150) {
    this.targetLatency = targetLatency;
    this.adaptiveThreshold = 2;
  }
  
  adjustBufferSize(networkLatency) {
    if (networkLatency > this.targetLatency * 1.2) {
      this.adaptiveThreshold = Math.max(1, this.adaptiveThreshold - 1);
    }
  }
}

4. Integración Específica

Sistemas de análisis custom
Logging detallado
Métricas de rendimiento específicas
Integración con infraestructura existente
Desventajas
1. Complejidad Significativa
2

// Manejo manual de todos los aspectos
class CompleteWebSocketImplementation {
  constructor() {
    this.audioContext = null;
    this.workletNode = null;
    this.reconnectAttempts = 0;
    this.audioQueue = [];
    // ... cientos de líneas más
  }
  
  async handleReconnection() {
    // Lógica compleja de reconexión
  }
  
  manageAudioBuffering() {
    // Gestión manual de buffers
  }
  
  handleEchoCancellation() {
    // Implementación de cancelación de eco
  }
}

2. Mantenimiento Alto

Actualizaciones de API requieren cambios manuales
Debugging complejo
Testing extensivo necesario
Gestión de edge cases
📈 Cuándo Usar Cada Opción
Usa SDK Conversational AI cuando:
✅ Prototipado rápido

// MVP en minutos
const conversation = useConversation();
await conversation.startSession({ agentId: 'demo-agent' });

✅ Aplicaciones estándar

Chatbots de servicio al cliente
Asistentes de voz básicos
Integraciones web simples
✅ Equipos pequeños

Recursos de desarrollo limitados
Foco en funcionalidad de negocio
Mantenimiento mínimo
✅ Casos de uso comunes

// Implementación típica
const conversation = useConversation({
  onMessage: (message) => {
    if (message.type === 'agent_response') {
      updateUI(message.content);
    }
  }
});

Usa WebSocket Directo cuando:
✅ Control granular necesario

// Análisis de audio en tiempo real
websocket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === "audio") {
    performAudioAnalytics(data.audio_event);
    customAudioProcessing(data);
  }
};

✅ Integraciones complejas

Sistemas de telefonía existentes
Plataformas de análisis custom
Flujos de trabajo específicos
✅ Requisitos específicos

Latencia ultra-baja
Codecs de audio específicos
Métricas detalladas
✅ Equipos experimentados

Expertise en WebSockets y audio
Recursos para mantenimiento
Casos de uso únicos
💡 Recomendaciones por Escenario
Startup/MVP
SDK: Desarrollo rápido, validación de concepto

// 10 líneas vs 1000+ líneas
const conversation = useConversation();
await conversation.startSession({ agentId: id });

Empresa/Producción
Híbrido: SDK para la mayoría, WebSocket para casos específicos

// SDK para UI principal
const mainConversation = useConversation();
// WebSocket para analytics backend
const analyticsSocket = new WebSocket(ANALYTICS_ENDPOINT);

Plataforma Especializada
WebSocket: Control total necesario

// Multi-contexto, análisis avanzado
class AdvancedVoicePlatform {
  constructor() {
    this.contexts = new Map();
    this.analytics = new AudioAnalytics();
    this.customProtocol = new CustomProtocol();
  }
}

🚀 Migración y Evolución
Estrategia Recomendada
Comenzar con SDK para validar el concepto
Identificar limitaciones específicas
Migrar selectivamente a WebSocket donde sea necesario
Mantener híbrido para equilibrar complejidad/control
// Implementación híbrida
class HybridConversationManager {
  constructor() {
    this.useSDK = true; // Por defecto
    this.customRequirements = [];
  }
  
  async initializeConversation(requirements) {
    if (this.needsCustomImplementation(requirements)) {
      return this.initializeCustomWebSocket();
    } else {
      return this.initializeSDK();
    }
  }
}

La elección entre SDK y WebSocket directo depende fundamentalmente del equilibrio entre velocidad de desarrollo y control granular que necesites para tu caso de uso específico.

Was this response helpful?
Yes
No
1
Agent WebSockets
https://elevenlabs.io/docs/conversational-ai/api-reference/conversational-ai/websocket
2
Multi-context WebSocket
https://elevenlabs.io/docs/cookbooks/multi-context-web-socket
javascript sdk para conversational ai como pdoria usarlo para generar un lip sync en un eprsonaje 3d

Basado en la documentación de ElevenLabs, aquí tienes una implementación completa para generar lip sync en un personaje 3D usando el JavaScript SDK para Conversational AI:

JavaScript SDK para Lip Sync en Personaje 3D
🎭 Arquitectura del Sistema de Lip Sync
1. Extracción de Datos de Audio del SDK
// lip-sync-manager.js
class LipSyncManager {
  constructor() {
    this.conversation = null;
    this.audioContext = null;
    this.analyserNode = null;
    this.phonemeData = [];
    this.visemeMapping = new Map();
    this.initializeVisemeMapping();
  }
  async initialize() {
    // Configurar contexto de audio
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // Crear nodo analizador para frecuencias
    this.analyserNode = this.audioContext.createAnalyser();
    this.analyserNode.fftSize = 2048;
    this.analyserNode.smoothingTimeConstant = 0.8;
  }
  // Mapeo de phonemes a visemes para lip sync[^1]
  initializeVisemeMapping() {
    this.visemeMapping = new Map([
      // Vocales
      ['AA', 'A'], ['AE', 'A'], ['AH', 'A'], ['AO', 'O'],
      ['AW', 'O'], ['AY', 'A'], ['EH', 'E'], ['ER', 'E'],
      ['EY', 'E'], ['IH', 'I'], ['IY', 'I'], ['OW', 'O'],
      ['OY', 'O'], ['UH', 'U'], ['UW', 'U'],
      
      // Consonantes
      ['B', 'M'], ['P', 'M'], ['M', 'M'], // Labiales
      ['F', 'F'], ['V', 'F'],             // Labiodentales
      ['TH', 'TH'], ['DH', 'TH'],         // Dentales
      ['T', 'T'], ['D', 'T'], ['N', 'T'], ['L', 'L'],
      ['S', 'S'], ['Z', 'S'], ['SH', 'S'], ['ZH', 'S'],
      ['R', 'R'], ['W', 'W'], ['Y', 'I'],
      
      // Silencio
      ['SIL', 'REST']
    ]);
  }
}

2. Integración con Conversational AI SDK
// conversational-lip-sync.js
import { useConversation } from '@elevenlabs/react';
class ConversationalLipSync {
  constructor(character3D) {
    this.character = character3D;
    this.lipSyncManager = new LipSyncManager();
    this.audioAnalyzer = new AudioAnalyzer();
    this.animationQueue = [];
    this.isAnimating = false;
  }
  async initializeConversation() {
    await this.lipSyncManager.initialize();
    
    this.conversation = useConversation({
      onConnect: () => {
        console.log('Conversación iniciada - Lip sync activado');
        this.startAudioAnalysis();
      },
      
      onMessage: (message) => {
        this.handleConversationMessage(message);
      },
      
      onModeChange: (mode) => {
        if (mode.mode === 'speaking') {
          this.startLipSyncAnimation();
        } else {
          this.stopLipSyncAnimation();
        }
      },
      
      onDisconnect: () => {
        this.stopLipSyncAnimation();
        this.resetCharacterMouth();
      }
    });
  }
  async startConversation(agentId) {
    await this.conversation.startSession({
      agentId: agentId,
      // Configurar para obtener datos de timing si están disponibles
      enableTimestamps: true
    });
  }
  handleConversationMessage(message) {
    switch (message.type) {
      case 'agent_response':
        // Preparar animación basada en el texto
        this.prepareTextBasedLipSync(message.content);
        break;
        
      case 'audio':
        // Si tenemos acceso al audio directo
        this.processAudioForLipSync(message.audio_data);
        break;
        
      case 'user_transcript':
        // El usuario está hablando - parar animación del agente
        this.pauseAgentLipSync();
        break;
    }
  }
}

3. Análisis de Audio en Tiempo Real
// audio-analyzer.js
class AudioAnalyzer {
  constructor() {
    this.audioContext = null;
    this.analyserNode = null;
    this.dataArray = null;
    this.animationFrame = null;
    this.onLipSyncData = null;
  }
  async connectToConversationAudio(conversation) {
    try {
      // Interceptar el audio de salida del conversation
      const audioOutput = await this.getConversationAudioStream(conversation);
      
      if (audioOutput) {
        this.audioContext = new AudioContext();
        const source = this.audioContext.createMediaStreamSource(audioOutput);
        
        this.analyserNode = this.audioContext.createAnalyser();
        this.analyserNode.fftSize = 1024;
        this.analyserNode.smoothingTimeConstant = 0.3;
        
        source.connect(this.analyserNode);
        
        this.dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);
        this.startAnalysis();
      }
    } catch (error) {
      console.warn('No se pudo acceder al stream de audio directo, usando análisis alternativo');
      this.useAlternativeAnalysis();
    }
  }
  async getConversationAudioStream(conversation) {
    // Método para interceptar el audio del conversation
    // Esto puede variar según la implementación del SDK
    try {
      const outputVolume = await conversation.getOutputVolume();
      const frequencyData = await conversation.getOutputByteFrequencyData();
      return { outputVolume, frequencyData };
    } catch (error) {
      return null;
    }
  }
  startAnalysis() {
    const analyze = () => {
      this.analyserNode.getByteFrequencyData(this.dataArray);
      
      const lipSyncData = this.calculateLipSyncFromFrequency();
      
      if (this.onLipSyncData) {
        this.onLipSyncData(lipSyncData);
      }
      
      this.animationFrame = requestAnimationFrame(analyze);
    };
    
    analyze();
  }
  calculateLipSyncFromFrequency() {
    // Análisis espectral para determinar forma de boca
    const lowFreq = this.getAverageFrequency(0, 10);      // 0-860Hz (vowels)
    const midFreq = this.getAverageFrequency(10, 40);     // 860-3440Hz (consonants)
    const highFreq = this.getAverageFrequency(40, 80);    // 3440-6880Hz (fricatives)
    
    // Calcular apertura de boca basada en energía total
    const totalEnergy = this.dataArray.reduce((sum, val) => sum + val, 0);
    const mouthOpenness = Math.min(totalEnergy / (this.dataArray.length * 128), 1);
    
    // Determinar forma aproximada basada en distribución de frecuencias
    let viseme = 'REST';
    
    if (mouthOpenness > 0.1) {
      if (lowFreq > midFreq && lowFreq > highFreq) {
        viseme = lowFreq > 0.6 ? 'A' : 'O'; // Vocales abiertas/cerradas
      } else if (midFreq > highFreq) {
        viseme = 'E'; // Vocales medias
      } else if (highFreq > 0.4) {
        viseme = 'S'; // Fricativas/sibilantes
      } else {
        viseme = 'M'; // Consonantes labiales
      }
    }
    
    return {
      viseme: viseme,
      intensity: mouthOpenness,
      timestamp: Date.now()
    };
  }
  getAverageFrequency(startIndex, endIndex) {
    let sum = 0;
    for (let i = startIndex; i < Math.min(endIndex, this.dataArray.length); i++) {
      sum += this.dataArray[i];
    }
    return sum / (255 * (endIndex - startIndex));
  }
}

4. Animación del Personaje 3D
// character-animator.js
class Character3DAnimator {
  constructor(character3DModel) {
    this.character = character3DModel;
    this.morphTargets = this.initializeMorphTargets();
    this.currentAnimation = null;
    this.animationBlendTime = 0.1; // 100ms blend
  }
  initializeMorphTargets() {
    // Mapear visemes a blend shapes del modelo 3D
    return {
      'REST': { jaw: 0, mouth_open: 0, smile: 0 },
      'A': { jaw: 0.8, mouth_open: 0.9, lip_wide: 0.3 },
      'E': { jaw: 0.4, mouth_open: 0.4, smile: 0.6 },
      'I': { jaw: 0.2, mouth_open: 0.2, smile: 0.8 },
      'O': { jaw: 0.6, mouth_open: 0.7, pucker: 0.8 },
      'U': { jaw: 0.3, mouth_open: 0.3, pucker: 1.0 },
      'M': { jaw: 0, mouth_open: 0, lips_together: 1.0 },
      'F': { jaw: 0.1, lower_lip_up: 0.8, upper_teeth: 0.3 },
      'S': { jaw: 0.1, mouth_open: 0.1, tongue_tip: 0.7 },
      'T': { jaw: 0.2, mouth_open: 0.1, tongue_tip: 0.5 },
      'TH': { jaw: 0.2, mouth_open: 0.3, tongue_out: 0.4 },
      'L': { jaw: 0.3, mouth_open: 0.2, tongue_up: 0.6 },
      'R': { jaw: 0.4, mouth_open: 0.3, tongue_back: 0.5 },
      'W': { jaw: 0.2, mouth_open: 0.2, pucker: 0.6 }
    };
  }
  animateToViseme(visemeData) {
    const targetMorphs = this.morphTargets[visemeData.viseme] || this.morphTargets['REST'];
    const intensity = visemeData.intensity;
    
    // Aplicar intensidad a los blend shapes
    const animatedMorphs = {};
    Object.keys(targetMorphs).forEach(morphName => {
      animatedMorphs[morphName] = targetMorphs[morphName] * intensity;
    });
    
    this.blendToMorphTargets(animatedMorphs);
  }
  blendToMorphTargets(targetMorphs) {
    if (!this.character.morphTargetInfluences) return;
    
    // Smooth blending usando GSAP o similar
    gsap.to(this.character.morphTargetInfluences, {
      duration: this.animationBlendTime,
      ...targetMorphs,
      ease: "power2.out"
    });
  }
  // Método para sync con texto cuando no hay análisis de audio
  animateTextToSpeech(text, duration) {
    const phonemes = this.textToPhonemes(text);
    const timingPerPhoneme = duration / phonemes.length;
    
    phonemes.forEach((phoneme, index) => {
      setTimeout(() => {
        const viseme = this.lipSyncManager.visemeMapping.get(phoneme) || 'REST';
        this.animateToViseme({ viseme, intensity: 0.7, timestamp: Date.now() });
      }, index * timingPerPhoneme);
    });
    
    // Volver al reposo al final
    setTimeout(() => {
      this.animateToViseme({ viseme: 'REST', intensity: 0, timestamp: Date.now() });
    }, duration);
  }
  textToPhonemes(text) {
    // Implementación simplificada de conversión texto a fonemas
    // En producción, usarías una librería más sofisticada
    const phoneticRules = {
      'a': ['AH'], 'e': ['EH'], 'i': ['IH'], 'o': ['OH'], 'u': ['UH'],
      'b': ['B'], 'p': ['P'], 'm': ['M'], 'f': ['F'], 'v': ['V'],
      't': ['T'], 'd': ['D'], 'n': ['N'], 'l': ['L'], 'r': ['R'],
      's': ['S'], 'z': ['Z'], 'th': ['TH'], 'sh': ['SH'], 'ch': ['CH'],
      'w': ['W'], 'y': ['Y'], 'h

Was this response helpful?
Yes
No
explica que es la solucion conversational ai y como es su flujo technologico y que tan personalizable es su sdk

¿Qué es la Solución Conversational AI de ElevenLabs?
🎯 Definición y Propósito
ElevenLabs Conversational AI es una plataforma completa para desplegar agentes de voz conversacionales personalizados, diseñada para eliminar meses de tiempo de desarrollo típicamente gastados construyendo stacks de conversación desde cero
1
.

La solución combina múltiples componentes tecnológicos en una plataforma unificada que puede escalar a miles de llamadas por día.

🏗️ Arquitectura y Flujo Tecnológico
Stack Tecnológico Completo
La plataforma integra cuatro bloques fundamentales:

graph TD
    A[Entrada de Voz del Usuario] --> B[Speech to Text - ASR Model]
    B --> C[Language Model - LLM]
    C --> D[Text to Speech - TTS]
    D --> E[Salida de Voz del Agente]
    
    F[Turn Taking Model] --> C
    F --> G[Control de Flujo]
    
    H[Knowledge Base] --> C
    I[Tools/Functions] --> C
    J[Dynamic Variables] --> C

1. Speech to Text (ASR)

Modelo ASR afinado de ElevenLabs
Transcribe el diálogo del usuario en tiempo real
Soporte para 99 idiomas con el modelo Scribe v1
2. Language Model (LLM)

Compatible con múltiples proveedores: Gemini, Claude, OpenAI y más
Opción de traer tu propio modelo personalizado
Procesamiento de contexto y generación de respuestas
3. Text to Speech (TTS)

TTS de baja latencia y sonido humano
Más de 5,000 voces disponibles
Soporte para 31 idiomas
4. Turn Taking Model

Modelo personalizado que entiende cuándo hablar
Maneja interrupciones naturalmente como lo haría un humano
Control inteligente del flujo de conversación
Flujo de Datos en Tiempo Real
// Flujo típico de una conversación
1. Usuario habla → 2. ASR transcribe → 3. LLM procesa → 
4. TTS genera audio → 5. Turn taking decide cuándo responder

🛠️ Capacidades de Personalización del SDK
Nivel de Personalización: Altamente Personalizable
El SDK ofrece múltiples niveles de customización:

1. Herramientas (Tools)
2
// Ejemplo de herramientas personalizadas
const conversation = await Conversation.startSession({
  agentId: 'your-agent-id',
  clientTools: {
    // Herramientas del lado del cliente
    redirectToURL: ({ url }) => {
      window.open(url, '_blank');
    },
    updateUserInterface: ({ action, data }) => {
      // Actualizar UI basado en la conversación
    }
  }
});

Tipos de Herramientas Disponibles:

System Tools: Control interno (end call, language detection, agent transfer)
Server Tools: Llamadas a APIs externas
Client Tools: Acciones del lado del cliente
2. Knowledge Base Dinámica
# Configuración de base de conocimientos
conversation_config = ConversationalConfig(
    agent=AgentConfig(
        prompt=PromptAgent(
            knowledge_base_ids=["kb_1", "kb_2"]  # Múltiples bases de conocimiento
        )
    )
)

3. Variables Dinámicas
// Personalización con variables dinámicas
const conversation = await Conversation.startSession({
  agentId: 'your-agent-id',
  dynamicVariables: {
    user_name: "Juan",
    account_type: "premium",
    account_balance: "$1,250.00",
    location: "Madrid, España"
  }
});

4. Overrides Completos
# Override completo del comportamiento del agente
conversation_override = {
    "agent": {
        "prompt": {
            "prompt": f"Eres un asistente especializado en {domain_expertise}"
        },
        "first_message": f"Hola {customer_name}, ¿cómo puedo ayudarte hoy?",
        "language": "es"
    },
    "tts": {
        "voice_id": "custom_voice_id"
    }
}

5. Control de Audio Granular
// Control avanzado de audio
const conversation = await Conversation.startSession({
  agentId: 'your-agent-id',
  onConnect: () => console.log('Conectado'),
  onModeChange: (mode) => {
    if (mode.mode === 'speaking') {
      // Agente está hablando
      updateUI({ state: 'agent-speaking' });
    }
  },
  onMessage: (message) => {
    // Acceso a transcripciones y respuestas
    handleConversationMessage(message);
  }
});
// Control de volumen
await conversation.setVolume({ volume: 0.7 });
// Obtener datos de frecuencia en tiempo real
const frequencyData = await conversation.getOutputByteFrequencyData();

🎛️ Opciones de Integración
1. SDK Multiplataforma
// React/Next.js
import { useConversation } from '@elevenlabs/react';
// React Native
import { useConversation } from '@elevenlabs/react-native';
// JavaScript Vanilla
import { Conversation } from '@elevenlabs/client';
// Python
from elevenlabs.conversational_ai.conversation import Conversation
// Swift (iOS)
import ElevenLabsSDK

2. Widget Embebible
<!-- Integración simple -->
<elevenlabs-convai 
  agent-id="your-agent-id"
  dynamic-variables='{"user_name": "Juan"}'
  override-language="es"
></elevenlabs-convai>
<script src="https://unpkg.com/@elevenlabs/convai-widget-embed"></script>

3. WebSocket Directo
// Control total con WebSockets
const websocket = new WebSocket(
  "wss://api.elevenlabs.io/v1/convai/conversation?agent_id=your-id"
);
websocket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  // Manejo customizado de cada tipo de evento
};

📊 Capacidades Avanzadas de Personalización
Multimodalidad
// Soporte de texto + voz
const conversation = useConversation({
  enableTextMode: true,
  enableVoiceMode: true,
  defaultMode: 'voice'
});

Análisis y Métricas Personalizadas
# Configuración de análisis personalizado
analysis_config = {
    "evaluation_criteria": [
        {
            "name": "user_satisfaction",
            "prompt": "¿El usuario quedó satisfecho con la resolución?"
        }
    ],
    "data_collection": [
        {
            "identifier": "intent_classification",
            "description": "Clasifica la intención del usuario"
        }
    ]
}

Integración con Sistemas Externos
// Server tools para integraciones
const serverTools = [
  {
    name: "get_user_data",
    url: "https://api.miempresa.com/users/{user_id}",
    method: "GET",
    headers: {
      "Authorization": "Bearer {{api_token}}"
    }
  }
];

🎯 Casos de Uso Populares Soportados
Servicio al Cliente: Asistentes entrenados en documentación de empresa
Asistentes Virtuales: Gestión de horarios, recordatorios, información
Soporte Retail: Recomendaciones de productos, seguimiento de pedidos
Aprendizaje Personalizado: Asistentes educativos interactivos
Narrativa Multi-personaje: Soporte para múltiples voces
💰 Estructura de Precios
Plan	Precio	Minutos Incluidos	Costo por minuto extra
Free	$0	15	No disponible
Creator	$22	250	~$0.12
Pro	$99	1,100	~$0.11
Business	$1,320	13,750	$0.08
Características Especiales:

Períodos silenciosos cobrados al 5% del costo normal
Modo texto + voz: 0.3-0.4 centavos por mensaje de texto
Setup y testing: cobrado a la mitad del costo
La solución Conversational AI de ElevenLabs ofrece un equilibrio único entre facilidad de uso y personalización profunda, permitiendo desde implementaciones rápidas con widgets hasta integraciones completamente customizadas con control granular sobre cada aspecto de la experiencia conversacional.