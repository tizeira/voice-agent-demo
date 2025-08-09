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
  
  console.log('✅ Configuration validated successfully');
}