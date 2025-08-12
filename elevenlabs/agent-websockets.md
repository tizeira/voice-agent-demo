# ElevenLabs Conversational AI WebSocket API
## Documentación de Implementación Rápida

### 🔌 Conexión WebSocket

**Endpoint Base:**
```
wss://api.elevenlabs.io/v1/convai/conversation?agent_id={AGENT_ID}
```

**Parámetro Requerido:**
- `agent_id`: ID único del agente de voz a utilizar

---

## 📤 MENSAJES CLIENTE → SERVIDOR

### 1. Inicialización de Conversación
```json
{
  "type": "conversation_initiation_client_data",
  "conversation_config_override": {
    "agent": {
      "prompt": {
        "prompt": "System prompt personalizado"
      },
      "first_message": "Mensaje inicial del agente",
      "language": "es"  // Código de idioma
    },
    "tts": {
      "voice_id": "ID_de_voz_específica"
    }
  },
  "custom_llm_extra_body": {
    "temperature": 0.7,
    "max_tokens": 150
  },
  "dynamic_variables": {
    "user_name": "valor",
    "custom_var": "otro_valor"
  }
}
```

### 2. Envío de Audio del Usuario
```json
{
  "user_audio_chunk": "base64EncodedAudioData=="
}
```

### 3. Mensaje de Texto del Usuario
```json
{
  "type": "user_message",
  "text": "Texto del mensaje del usuario"
}
```

### 4. Actualización Contextual
```json
{
  "type": "contextual_update",
  "text": "Información contextual adicional"
}
```

### 5. Resultado de Herramienta Cliente
```json
{
  "type": "client_tool_result",
  "tool_call_id": "ID_de_llamada",
  "result": "Resultado de la ejecución",
  "is_error": false
}
```

### 6. Respuesta a Ping (Keepalive)
```json
{
  "type": "pong",
  "event_id": 12345
}
```

### 7. Actividad del Usuario
```json
{
  "type": "user_activity"
}
```

---

## 📥 MENSAJES SERVIDOR → CLIENTE

### 1. Metadatos de Inicialización
```json
{
  "type": "conversation_initiation_metadata",
  "conversation_initiation_metadata_event": {
    "conversation_id": "conv_123456789",
    "agent_output_audio_format": "pcm_16000",
    "user_input_audio_format": "pcm_16000"
  }
}
```

### 2. Transcripción del Usuario
```json
{
  "type": "user_transcript",
  "user_transcription_event": {
    "user_transcript": "Texto transcrito del usuario"
  }
}
```

### 3. Respuesta del Agente (Texto)
```json
{
  "type": "agent_response",
  "agent_response_event": {
    "agent_response": "Respuesta textual del agente"
  }
}
```

### 4. Respuesta del Agente (Audio)
```json
{
  "type": "audio",
  "audio_event": {
    "audio_base_64": "base64EncodedAudioResponse==",
    "event_id": 1
  }
}
```

### 5. Respuesta Tentativa (Preview)
```json
{
  "type": "internal_tentative_agent_response",
  "tentative_agent_response_internal_event": {
    "tentative_agent_response": "Respuesta preliminar..."
  }
}
```

### 6. Corrección de Respuesta
```json
{
  "type": "agent_response_correction",
  "agent_response_correction_event": {
    "original_agent_response": "Respuesta original",
    "corrected_agent_response": "Respuesta corregida"
  }
}
```

### 7. Llamada a Herramienta Cliente
```json
{
  "type": "client_tool_call",
  "client_tool_call": {
    "tool_name": "nombre_herramienta",
    "tool_call_id": "tool_call_123",
    "parameters": {
      "param1": "valor1",
      "param2": "valor2"
    }
  }
}
```

### 8. Puntuación VAD (Detección de Voz)
```json
{
  "type": "vad_score",
  "vad_score_event": {
    "vad_score": 0.95  // 0-1 confianza de actividad de voz
  }
}
```

### 9. Interrupción
```json
{
  "type": "interruption",
  "interruption_event": {
    "event_id": 123
  }
}
```

### 10. Ping (Keepalive)
```json
{
  "type": "ping",
  "ping_event": {
    "event_id": 12345,
    "ping_ms": 50
  }
}
```

---

## 🚀 FLUJO DE IMPLEMENTACIÓN RÁPIDA

### Paso 1: Establecer Conexión
```javascript
const ws = new WebSocket(`wss://api.elevenlabs.io/v1/convai/conversation?agent_id=${AGENT_ID}`);
```

### Paso 2: Configurar Event Handlers
```javascript
ws.onopen = () => {
  // Enviar configuración inicial
  ws.send(JSON.stringify({
    type: "conversation_initiation_client_data",
    conversation_config_override: {
      agent: {
        prompt: { prompt: "Tu prompt aquí" },
        first_message: "Hola, ¿cómo puedo ayudarte?",
        language: "es"
      }
    }
  }));
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  switch(data.type) {
    case "conversation_initiation_metadata":
      // Guardar metadata de sesión
      break;
    case "user_transcript":
      // Procesar transcripción
      break;
    case "agent_response":
      // Mostrar respuesta de texto
      break;
    case "audio":
      // Reproducir audio
      break;
    case "ping":
      // Responder con pong
      ws.send(JSON.stringify({
        type: "pong",
        event_id: data.ping_event.event_id
      }));
      break;
    case "client_tool_call":
      // Ejecutar herramienta y enviar resultado
      executeToolAndRespond(data.client_tool_call);
      break;
  }
};
```

### Paso 3: Envío de Audio en Streaming
```javascript
// Capturar audio del micrófono y enviar chunks
function sendAudioChunk(audioData) {
  const base64Audio = btoa(audioData);
  ws.send(JSON.stringify({
    user_audio_chunk: base64Audio
  }));
}
```

### Paso 4: Manejo de Herramientas
```javascript
async function executeToolAndRespond(toolCall) {
  try {
    const result = await executeToolFunction(
      toolCall.tool_name, 
      toolCall.parameters
    );
    
    ws.send(JSON.stringify({
      type: "client_tool_result",
      tool_call_id: toolCall.tool_call_id,
      result: JSON.stringify(result),
      is_error: false
    }));
  } catch (error) {
    ws.send(JSON.stringify({
      type: "client_tool_result",
      tool_call_id: toolCall.tool_call_id,
      result: error.message,
      is_error: true
    }));
  }
}
```

---

## ⚡ CASOS DE USO PRIORITARIOS

### 1. Asistente de Voz Simple
- Inicializar con prompt básico
- Enviar chunks de audio
- Recibir y reproducir respuestas

### 2. Chatbot con Herramientas
- Configurar herramientas disponibles
- Manejar `client_tool_call`
- Retornar resultados con `client_tool_result`

### 3. Asistente Contextual
- Usar `contextual_update` para añadir contexto dinámico
- Actualizar variables con `dynamic_variables`
- Mantener estado de conversación

---

## 🔧 CONFIGURACIÓN AVANZADA

### Formatos de Audio Soportados
- `pcm_16000`: PCM 16kHz (recomendado)
- `pcm_22050`: PCM 22.05kHz
- `pcm_24000`: PCM 24kHz
- `pcm_44100`: PCM 44.1kHz

### Parámetros LLM Personalizables
```json
{
  "temperature": 0.1-1.0,     // Control de creatividad
  "max_tokens": 50-500,       // Límite de respuesta
  "top_p": 0.1-1.0,          // Nucleus sampling
  "frequency_penalty": -2-2,  // Penalización de frecuencia
  "presence_penalty": -2-2    // Penalización de presencia
}
```

### Variables Dinámicas
- Strings: `"user_name": "Juan"`
- Números: `"account_balance": 1500.50`
- Enteros: `"user_age": 25`
- Booleanos: `"is_premium": true`

---

## 📊 MONITOREO Y DEBUGGING

### Métricas Clave
1. **Latencia de VAD**: Monitorear `vad_score` para optimizar detección
2. **RTT (Round Trip Time)**: Usar ping/pong para medir latencia
3. **Interrupciones**: Trackear eventos de `interruption` para UX

### Manejo de Errores
```javascript
ws.onerror = (error) => {
  console.error('WebSocket Error:', error);
  // Implementar reconexión automática
};

ws.onclose = (event) => {
  if (!event.wasClean) {
    // Reconexión con backoff exponencial
    setTimeout(reconnect, Math.min(1000 * Math.pow(2, retryCount), 30000));
  }
};
```

---

## 💡 OPTIMIZACIONES DE RENDIMIENTO

1. **Buffering de Audio**: Acumular chunks pequeños antes de enviar
2. **Compresión**: Usar formatos de audio de menor bitrate cuando sea posible
3. **Keepalive**: Implementar ping/pong cada 30 segundos
4. **Cache de Herramientas**: Pre-cargar resultados frecuentes
5. **Debouncing**: Limitar frecuencia de `contextual_update`

---

## 🎯 CHECKLIST DE IMPLEMENTACIÓN

- [ ] Obtener `agent_id` válido
- [ ] Configurar WebSocket con reconexión automática
- [ ] Implementar handler de mensajes completo
- [ ] Configurar captura y envío de audio
- [ ] Manejar ping/pong para keepalive
- [ ] Implementar herramientas si son necesarias
- [ ] Añadir logging y métricas
- [ ] Testear interrupciones y manejo de errores
- [ ] Optimizar latencia de audio
- [ ] Validar en diferentes navegadores/dispositivos