import { config } from '../config/environment.js';

export const errorHandler = (err, req, res, next) => {
  console.error(`[Error] ${req.method} ${req.path}:`, err.message);
  
  const status = err.status || 500;
  const response = {
    success: false,
    error: err.message,
    timestamp: new Date().toISOString()
  };

  // Incluir retry-after para rate limiting
  if (err.retryAfter) {
    response.retryAfter = err.retryAfter;
  }

  // Solo mostrar detalles en desarrollo
  if (config.nodeEnv === 'development' && err.details) {
    response.details = err.details;
  }

  res.status(status).json(response);
};