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

