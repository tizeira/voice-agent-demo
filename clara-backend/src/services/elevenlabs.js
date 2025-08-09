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