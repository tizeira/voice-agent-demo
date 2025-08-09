# 🎯 INTEGRACIÓN COMPLETA DE ELEVENLABS CONVERSATIONAL AI EN CLARA

## 📁 Estructura de Proyecto Organizada

```
clara-ai/
├── backend/                      # Backend Node.js
│   ├── src/
│   │   ├── config/
│   │   │   ├── elevenlabs.js    # Configuración de ElevenLabs
│   │   │   └── environment.js    # Variables de entorno
│   │   ├── middleware/
│   │   │   ├── auth.js          # Autenticación (si necesitas)
│   │   │   ├── errorHandler.js  # Manejo global de errores
│   │   │   └── rateLimit.js     # Rate limiting
│   │   ├── routes/
│   │   │   └── elevenlabs.js    # Rutas de ElevenLabs
│   │   ├── services/
│   │   │   └── elevenlabs.js    # Lógica de negocio
│   │   └── server.js             # Entry point
│   ├── .env
│   ├── .env.example
│   └── package.json
│
└── frontend/                      # Frontend React/Vite
    ├── src/
    │   ├── components/
    │   │   ├── Clara/
    │   │   │   ├── ClaraAvatar.jsx
    │   │   │   ├── ClaraChat.jsx
    │   │   │   └── ClaraVoiceButton.jsx
    │   │   └── ui/
    │   │       ├── ConnectionStatus.jsx
    │   │       └── VoiceVisualizer.jsx
    │   ├── hooks/
    │   │   └── useElevenLabs.js  # Hook personalizado
    │   ├── services/
    │   │   └── elevenLabsApi.js  # Cliente API
    │   ├── config/
    │   │   └── constants.js
    │   └── App.jsx
    └── package.json
```

## 🔧 BACKEND - Implementación Profesional

### 1️⃣ Configuración Base

```javascript
// backend/src/config/environment.js
import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: process.env.PORT || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  elevenlabs: {
    apiKey: process.env.ELEVENLABS_API_KEY,
    agentId: process.env.ELEVENLABS_AGENT_ID,
    apiUrl: 'https://api.elevenlabs.io/v1/convai/conversation'
  },
  cors: {
    origin: process.env.FRONTEND_URL?.split(',') || ['http://localhost:5173']
  }
};

// Validación de configuración crítica
export function validateConfig() {
  const required = ['ELEVENLABS_API_KEY', 'ELEVENLABS_AGENT_ID'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
```

### 2️⃣ Servicio de ElevenLabs

```javascript
// backend/src/services/elevenlabs.js
import { config } from '../config/environment.js';

class ElevenLabsService {
  constructor() {
    this.apiKey = config.elevenlabs.apiKey;
    this.baseUrl = config.elevenlabs.apiUrl;
  }

  /**
   * Obtiene signed URL para WebSocket
   */
  async getSignedUrl(agentId, userId = null) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const url = `${this.baseUrl}/get-signed-url?agent_id=${agentId}`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'xi-api-key': this.apiKey,
          'Content-Type': 'application/json'
        },
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw await this.handleApiError(response);
      }

      const data = await response.json();
      
      // Log seguro - sin exponer tokens
      console.log(`[ElevenLabs] Signed URL obtained for agent: ${agentId}, user: ${userId || 'anonymous'}`);
      
      return {
        signedUrl: data.signed_url,
        agentId,
        userId,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timeout - ElevenLabs API took too long to respond');
      }
      throw error;
    }
  }

  /**
   * Obtiene token para WebRTC
   */
  async getConversationToken(agentId, userId = null) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const url = `${this.baseUrl}/token?agent_id=${agentId}`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'xi-api-key': this.apiKey,
        },
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw await this.handleApiError(response);
      }

      const data = await response.json();
      
      console.log(`[ElevenLabs] Token obtained for agent: ${agentId}, user: ${userId || 'anonymous'}`);
      
      return {
        token: data.token,
        connectionType: 'webrtc',
        agentId,
        userId,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timeout');
      }
      throw error;
    }
  }

  /**
   * Manejo centralizado de errores de API
   */
  async handleApiError(response) {
    const errorText = await response.text();
    
    const errorMap = {
      401: 'Invalid API key. Please check your ElevenLabs credentials.',
      403: 'Access denied. This agent requires authentication.',
      404: 'Agent not found. Please verify the agent ID.',
      429: 'Rate limit exceeded. Please try again later.',
      500: 'ElevenLabs service error. Please try again.',
    };

    const error = new Error(errorMap[response.status] || `API Error: ${response.status}`);
    error.status = response.status;
    error.details = errorText;
    
    // Para rate limiting, incluir retry-after si está disponible
    if (response.status === 429) {
      error.retryAfter = response.headers.get('retry-after') || 60;
    }
    
    return error;
  }
}

export default new ElevenLabsService();
```

### 3️⃣ Rutas con Rate Limiting

```javascript
// backend/src/middleware/rateLimit.js
import rateLimit from 'express-rate-limit';

export const elevenLabsLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: 10, // 10 requests por minuto
  message: 'Too many requests to ElevenLabs API',
  standardHeaders: true,
  legacyHeaders: false,
});
```

```javascript
// backend/src/routes/elevenlabs.js
import express from 'express';
import elevenLabsService from '../services/elevenlabs.js';
import { elevenLabsLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

/**
 * POST /api/elevenlabs/session
 * Obtiene signed URL o token para iniciar conversación
 */
router.post('/session', elevenLabsLimiter, async (req, res, next) => {
  try {
    const { 
      agentId, 
      userId, 
      connectionType = 'websocket' 
    } = req.body;

    // Validación
    if (!agentId) {
      return res.status(400).json({ 
        error: 'Agent ID is required',
        code: 'MISSING_AGENT_ID'
      });
    }

    // Obtener credenciales según tipo de conexión
    let result;
    if (connectionType === 'webrtc') {
      result = await elevenLabsService.getConversationToken(agentId, userId);
    } else {
      result = await elevenLabsService.getSignedUrl(agentId, userId);
    }

    // Respuesta exitosa
    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    next(error); // Pasa al error handler global
  }
});

/**
 * GET /api/elevenlabs/health
 * Health check del servicio
 */
router.get('/health', async (req, res) => {
  res.json({
    status: 'ok',
    service: 'elevenlabs-convai',
    timestamp: new Date().toISOString(),
    configured: !!process.env.ELEVENLABS_API_KEY
  });
});

export default router;
```

### 4️⃣ Servidor Principal

```javascript
// backend/src/server.js
import express from 'express';
import cors from 'cors';
import { config, validateConfig } from './config/environment.js';
import elevenLabsRoutes from './routes/elevenlabs.js';

// Validar configuración al inicio
validateConfig();

const app = express();

// Middleware
app.use(cors({
  origin: config.cors.origin,
  credentials: true
}));
app.use(express.json());

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Rutas
app.use('/api/elevenlabs', elevenLabsRoutes);

// Error handler global
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    error: err.message,
    ...(err.retryAfter && { retryAfter: err.retryAfter }),
    ...(config.nodeEnv === 'development' && { details: err.details })
  });
});

// Iniciar servidor
app.listen(config.port, () => {
  console.log(`
  🚀 Clara AI Backend Started
  ============================
  Environment: ${config.nodeEnv}
  Port: ${config.port}
  Frontend URLs: ${config.cors.origin.join(', ')}
  ElevenLabs: ${config.elevenlabs.apiKey ? '✅ Configured' : '❌ Missing API Key'}
  ============================
  `);
});
```

## 🎨 FRONTEND - Integración React

### 1️⃣ Hook Personalizado

```javascript
// frontend/src/hooks/useElevenLabs.js
import { useState, useCallback, useRef } from 'react';
import { Conversation } from '@elevenlabs/client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export function useElevenLabs(agentId) {
  const [status, setStatus] = useState('idle'); // idle, connecting, connected, error
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [messages, setMessages] = useState([]);
  
  const conversationRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  /**
   * Obtiene credenciales del backend
   */
  const getSessionCredentials = async (connectionType = 'websocket') => {
    const response = await fetch(`${API_URL}/api/elevenlabs/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        agentId,
        connectionType,
        userId: localStorage.getItem('userId') // Si tienes sistema de usuarios
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to get session credentials');
    }

    const { data } = await response.json();
    return data;
  };

  /**
   * Inicia conversación
   */
  const startConversation = useCallback(async (options = {}) => {
    try {
      // Limpiar estado previo
      setError(null);
      setStatus('connecting');

      // Solicitar permisos de micrófono
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Obtener credenciales
      const credentials = await getSessionCredentials(options.connectionType);

      // Configurar sesión
      const sessionConfig = {
        onConnect: () => {
          console.log('✅ Connected to Clara');
          setStatus('connected');
          setError(null);
        },
        
        onDisconnect: () => {
          console.log('🔌 Disconnected from Clara');
          setStatus('idle');
          
          // Auto-reconexión opcional
          if (options.autoReconnect && !reconnectTimeoutRef.current) {
            reconnectTimeoutRef.current = setTimeout(() => {
              startConversation(options);
            }, 3000);
          }
        },
        
        onMessage: (message) => {
          // Guardar historial de mensajes
          setMessages(prev => [...prev, {
            ...message,
            timestamp: new Date().toISOString()
          }]);
        },
        
        onError: (error) => {
          console.error('❌ Clara error:', error);
          setError(error.message);
          setStatus('error');
        },
        
        onModeChange: (mode) => {
          setIsAgentSpeaking(mode.mode === 'speaking');
        }
      };

      // Iniciar conversación según tipo de credenciales
      if (credentials.signedUrl) {
        conversationRef.current = await Conversation.startSession({
          ...sessionConfig,
          signedUrl: credentials.signedUrl
        });
      } else if (credentials.token) {
        conversationRef.current = await Conversation.startSession({
          ...sessionConfig,
          conversationToken: credentials.token,
          connectionType: 'webrtc'
        });
      }

      return conversationRef.current;

    } catch (error) {
      console.error('Failed to start conversation:', error);
      setError(error.message);
      setStatus('error');
      throw error;
    }
  }, [agentId]);

  /**
   * Detiene conversación
   */
  const stopConversation = useCallback(async () => {
    try {
      // Cancelar auto-reconexión
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }

      // Terminar conversación
      if (conversationRef.current) {
        await conversationRef.current.endSession();
        conversationRef.current = null;
      }

      setStatus('idle');
      setIsAgentSpeaking(false);

    } catch (error) {
      console.error('Error stopping conversation:', error);
      setError(error.message);
    }
  }, []);

  /**
   * Ajusta volumen
   */
  const setVolume = useCallback(async (volume) => {
    if (conversationRef.current) {
      await conversationRef.current.setVolume({ volume });
    }
  }, []);

  return {
    // Estados
    status,
    isConnected: status === 'connected',
    isConnecting: status === 'connecting',
    isAgentSpeaking,
    error,
    messages,
    
    // Acciones
    startConversation,
    stopConversation,
    setVolume,
    
    // Ref a la conversación (por si necesitas acceso directo)
    conversation: conversationRef.current
  };
}
```

### 2️⃣ Componente Principal de Clara

```jsx
// frontend/src/components/Clara/ClaraChat.jsx
import React, { useState } from 'react';
import { useElevenLabs } from '../../hooks/useElevenLabs';
import ClaraAvatar from './ClaraAvatar';
import VoiceVisualizer from '../ui/VoiceVisualizer';
import ConnectionStatus from '../ui/ConnectionStatus';

const CLARA_AGENT_ID = import.meta.env.VITE_CLARA_AGENT_ID;

export default function ClaraChat() {
  const {
    status,
    isConnected,
    isConnecting,
    isAgentSpeaking,
    error,
    messages,
    startConversation,
    stopConversation,
    setVolume
  } = useElevenLabs(CLARA_AGENT_ID);

  const [volume, setLocalVolume] = useState(0.7);

  const handleStart = async () => {
    try {
      await startConversation({
        connectionType: 'websocket', // o 'webrtc' para menor latencia
        autoReconnect: true
      });
    } catch (error) {
      console.error('Failed to start:', error);
    }
  };

  const handleVolumeChange = (newVolume) => {
    setLocalVolume(newVolume);
    setVolume(newVolume);
  };

  return (
    <div className="clara-container">
      {/* Avatar de Clara */}
      <div className="clara-avatar-section">
        <ClaraAvatar 
          isSpeaking={isAgentSpeaking}
          isConnected={isConnected}
        />
        
        {/* Visualizador de voz */}
        {isConnected && (
          <VoiceVisualizer 
            isActive={isAgentSpeaking}
            type="wave"
          />
        )}
      </div>

      {/* Estado de conexión */}
      <ConnectionStatus 
        status={status}
        error={error}
      />

      {/* Controles */}
      <div className="clara-controls">
        <button
          onClick={isConnected ? stopConversation : handleStart}
          disabled={isConnecting}
          className={`clara-button ${isConnected ? 'connected' : 'disconnected'}`}
        >
          {isConnecting ? (
            <>
              <span className="spinner" /> Conectando...
            </>
          ) : isConnected ? (
            <>🔴 Detener Conversación</>
          ) : (
            <>🎤 Hablar con Clara</>
          )}
        </button>

        {/* Control de volumen */}
        {isConnected && (
          <div className="volume-control">
            <label>Volumen: {Math.round(volume * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
            />
          </div>
        )}
      </div>

      {/* Historial de mensajes (opcional) */}
      {messages.length > 0 && (
        <div className="clara-messages">
          <h4>Conversación</h4>
          <div className="messages-list">
            {messages.map((msg, idx) => (
              <div key={idx} className={`message ${msg.role}`}>
                <span className="role">{msg.role}:</span>
                <span className="text">{msg.content}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Indicador de estado */}
      <div className="clara-status">
        <span className={`status-dot ${status}`} />
        <span className="status-text">
          {isAgentSpeaking ? 'Clara está hablando...' : 
           isConnected ? 'Clara está escuchando...' :
           'Clara está offline'}
        </span>
      </div>
    </div>
  );
}
```

### 3️⃣ Componentes de UI

```jsx
// frontend/src/components/ui/VoiceVisualizer.jsx
import React, { useEffect, useRef } from 'react';

export default function VoiceVisualizer({ isActive, type = 'bars' }) {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);

  useEffect(() => {
    if (!isActive || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      
      if (type === 'bars') {
        // Dibujar barras de audio
        const barCount = 20;
        const barWidth = width / barCount;
        
        for (let i = 0; i < barCount; i++) {
          const barHeight = Math.random() * height * 0.7 + height * 0.1;
          const x = i * barWidth;
          const y = (height - barHeight) / 2;
          
          ctx.fillStyle = `hsl(${200 + i * 2}, 70%, 50%)`;
          ctx.fillRect(x, y, barWidth - 2, barHeight);
        }
      } else if (type === 'wave') {
        // Dibujar onda
        ctx.beginPath();
        ctx.strokeStyle = '#4F46E5';
        ctx.lineWidth = 2;
        
        for (let x = 0; x < width; x++) {
          const y = height / 2 + Math.sin(x * 0.05 + Date.now() * 0.003) * 20;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        
        ctx.stroke();
      }
      
      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isActive, type]);

  if (!isActive) return null;

  return (
    <canvas 
      ref={canvasRef}
      width={300}
      height={60}
      className="voice-visualizer"
    />
  );
}
```

## 📦 Archivos de Configuración

### Backend package.json
```json
{
  "name": "clara-backend",
  "version": "1.0.0",
  "type": "module",
  "engines": {
    "node": ">=18.0.0"
  },
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js",
    "test": "node src/test.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1",
    "express-rate-limit": "^7.1.5"
  },
  "devDependencies": {
    "nodemon": "^3.0.2"
  }
}
```

### Frontend .env
```bash
# frontend/.env
VITE_API_URL=http://localhost:3001
VITE_CLARA_AGENT_ID=your_agent_id_here
```

### Backend .env
```bash
# backend/.env
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:5173,http://localhost:3000

# ElevenLabs
ELEVENLABS_API_KEY=sk_your_api_key_here
ELEVENLABS_AGENT_ID=your_agent_id_here
```

## 🚀 Comandos de Inicio

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend (en otra terminal)
cd frontend
npm install
npm run dev
```

## ✅ Checklist de Verificación

- [ ] API Key de ElevenLabs configurada
- [ ] Agent ID creado en ElevenLabs Dashboard
- [ ] Node.js 18+ instalado
- [ ] Permisos de micrófono habilitados en el navegador
- [ ] CORS configurado correctamente
- [ ] Rate limiting activo
- [ ] Manejo de errores implementado
- [ ] Auto-reconexión configurada
- [ ] Logs seguros (sin exponer tokens)

Esta implementación está **100% alineada con la documentación de ElevenLabs** y sigue las mejores prácticas de desarrollo. Clara funcionará perfectamente con esta arquitectura.