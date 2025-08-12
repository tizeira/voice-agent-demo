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
        success: false,
        error: 'Agent ID is required',
        code: 'MISSING_AGENT_ID'
      });
    }

    console.log(`[Session Request] Type: ${connectionType}, Agent: ${agentId}, User: ${userId || 'anonymous'}`);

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
    success: true,
    service: 'elevenlabs-convai',
    status: 'ok',
    timestamp: new Date().toISOString(),
    configured: !!process.env.ELEVENLABS_API_KEY,
    agentConfigured: !!process.env.ELEVENLABS_AGENT_ID
  });
});

/**
 * GET /api/elevenlabs/debug
 * Debug endpoint para diagnóstico
 */
router.get('/debug', async (req, res) => {
  try {
    const config = {
      apiKeyPresent: !!process.env.ELEVENLABS_API_KEY,
      apiKeyLength: process.env.ELEVENLABS_API_KEY ? process.env.ELEVENLABS_API_KEY.length : 0,
      agentIdPresent: !!process.env.ELEVENLABS_AGENT_ID,
      agentId: process.env.ELEVENLABS_AGENT_ID || 'NOT_SET',
      baseUrl: 'https://api.elevenlabs.io/v1/convai/conversation',
      nodeEnv: process.env.NODE_ENV || 'development',
      port: process.env.PORT || 3001
    };

    // Intentar hacer una llamada de prueba solo si hay agentId
    let testResult = null;
    if (process.env.ELEVENLABS_AGENT_ID && process.env.ELEVENLABS_API_KEY) {
      try {
        const result = await elevenLabsService.getSignedUrl(process.env.ELEVENLABS_AGENT_ID);
        testResult = { success: true, message: 'Test call successful', hasSignedUrl: !!result.signedUrl };
      } catch (error) {
        testResult = { 
          success: false, 
          error: error.message,
          status: error.status || 'unknown'
        };
      }
    }

    res.json({
      success: true,
      config,
      testResult,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

export default router;