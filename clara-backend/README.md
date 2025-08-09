# Clara AI Backend

Backend minimalista para Clara - Asistente de Skincare con ElevenLabs Conversational AI.

## 🚀 Características

- **Proxy seguro** para credenciales de ElevenLabs
- **Rate limiting** para proteger la API
- **CORS configurado** para el frontend React
- **Manejo de errores** robusto
- **Logging** detallado y seguro

## 📦 Instalación

```bash
cd clara-backend
npm install
```

## ⚙️ Configuración

1. **Copia el archivo de environment:**
```bash
cp .env.example .env
```

2. **Configura tus credenciales de ElevenLabs:**
```bash
# .env
ELEVENLABS_API_KEY=sk_your_actual_api_key_here
ELEVENLABS_AGENT_ID=your_actual_agent_id_here
```

3. **Obtén tus credenciales:**
   - **API Key**: [ElevenLabs Settings](https://elevenlabs.io/app/settings/api-keys)
   - **Agent ID**: [Conversational AI Dashboard](https://elevenlabs.io/app/conversational-ai)

## 🏃‍♂️ Uso

### Desarrollo
```bash
npm run dev
```

### Producción
```bash
npm start
```

## 📡 Endpoints

### `GET /`
Health check básico del servidor

### `GET /api/elevenlabs/health`
Estado del servicio ElevenLabs
```json
{
  "success": true,
  "service": "elevenlabs-convai",
  "status": "ok",
  "configured": true
}
```

### `POST /api/elevenlabs/session`
Obtener credenciales para iniciar conversación
```json
// Request
{
  "agentId": "your-agent-id",
  "connectionType": "websocket", // o "webrtc"
  "userId": "optional-user-id"
}

// Response
{
  "success": true,
  "data": {
    "signedUrl": "wss://...",
    "agentId": "your-agent-id",
    "timestamp": "2024-01-01T00:00:00.000Z"
  }
}
```

## 🛡️ Seguridad

- ✅ Rate limiting: 10 requests/minuto por IP
- ✅ CORS configurado para frontend específico
- ✅ Validación de entrada
- ✅ No exposición de API keys en logs
- ✅ Manejo seguro de errores

## 🏗️ Arquitectura

```
src/
├── config/
│   └── environment.js     # Variables de entorno
├── middleware/
│   ├── errorHandler.js    # Manejo global de errores
│   └── rateLimit.js       # Rate limiting
├── routes/
│   └── elevenlabs.js      # Rutas de ElevenLabs
├── services/
│   └── elevenlabs.js      # Lógica de negocio
└── server.js              # Entry point
```

## 🔍 Troubleshooting

### Error: "Missing required environment variables"
- Verifica que `.env` existe y tiene las variables correctas
- Asegúrate de que no hay espacios en las variables

### Error: "Invalid API key"
- Verifica tu API key en [ElevenLabs Settings](https://elevenlabs.io/app/settings/api-keys)
- Asegúrate de que empieza con `sk_`

### Error: "Agent not found"
- Verifica tu Agent ID en [Conversational AI Dashboard](https://elevenlabs.io/app/conversational-ai)

## 🤝 Integración con Frontend

El frontend debe hacer una request a `/api/elevenlabs/session` para obtener credenciales y luego conectarse directamente a ElevenLabs.

```javascript
// Frontend ejemplo
const response = await fetch('http://localhost:3001/api/elevenlabs/session', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ 
    agentId: 'your-agent-id',
    connectionType: 'websocket'
  })
});

const { data } = await response.json();
// data.signedUrl contiene la URL para conectar
```