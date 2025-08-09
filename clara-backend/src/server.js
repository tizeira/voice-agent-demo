import express from 'express';
import cors from 'cors';
import { config, validateConfig } from './config/environment.js';
import elevenLabsRoutes from './routes/elevenlabs.js';
import { errorHandler } from './middleware/errorHandler.js';

// Validar configuración al inicio
try {
  validateConfig();
} catch (error) {
  console.error('❌ Configuration Error:', error.message);
  console.error('\n📝 Required environment variables:');
  console.error('- ELEVENLABS_API_KEY=sk_your_api_key_here');
  console.error('- ELEVENLABS_AGENT_ID=your_agent_id_here');
  console.error('\n💡 Create a .env file with these variables');
  process.exit(1);
}

const app = express();

// Middleware básico
app.use(cors({
  origin: config.cors.origin,
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Health check raíz
app.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'Clara AI Backend',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: [
      'GET /api/elevenlabs/health',
      'POST /api/elevenlabs/session'
    ]
  });
});

// Rutas principales
app.use('/api/elevenlabs', elevenLabsRoutes);

// Error handler global - DEBE ir al final
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.originalUrl,
    availableEndpoints: [
      'GET /',
      'GET /api/elevenlabs/health', 
      'POST /api/elevenlabs/session'
    ]
  });
});

// Iniciar servidor
const server = app.listen(config.port, () => {
  console.log(`
  🎯 Clara AI Backend Started Successfully
  ==========================================
  🌍 Environment: ${config.nodeEnv}
  🚀 Port: ${config.port}
  🔗 Frontend URLs: ${config.cors.origin.join(', ')}
  🎤 ElevenLabs: ${config.elevenlabs.apiKey ? '✅ API Key Configured' : '❌ Missing API Key'}
  🤖 Agent: ${config.elevenlabs.agentId ? '✅ Agent ID Configured' : '❌ Missing Agent ID'}
  ==========================================
  📍 API Base: http://localhost:${config.port}
  💚 Health: http://localhost:${config.port}/api/elevenlabs/health
  🎯 Session: http://localhost:${config.port}/api/elevenlabs/session
  ==========================================
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🔄 SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('👋 Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('🔄 SIGINT received. Shutting down gracefully...');
  server.close(() => {
    console.log('👋 Server closed');
    process.exit(0);
  });
});