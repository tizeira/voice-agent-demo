import rateLimit from 'express-rate-limit';

export const elevenLabsLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: 10, // 10 requests por minuto
  message: {
    success: false,
    error: 'Too many requests to ElevenLabs API',
    code: 'RATE_LIMIT_EXCEEDED',
    retryAfter: 60
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.log(`[Rate Limit] Blocked request from ${req.ip} to ${req.path}`);
    res.status(429).json({
      success: false,
      error: 'Too many requests to ElevenLabs API',
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: 60
    });
  }
});