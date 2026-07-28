import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const attemptsMap = new Map<string, RateLimitRecord>();

/**
 * In-Memory Rate Limiter Middleware for Auth Endpoints
 * Limits requests per IP within a specified window.
 */
export function authRateLimiter(maxRequests = 5, windowMs = 15 * 60 * 1000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for'] as string) || req.ip || 'unknown-ip';
    const now = Date.now();

    const record = attemptsMap.get(ip);

    if (!record || now > record.resetTime) {
      attemptsMap.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);
      res.status(429).json({
        error: 'Too many login attempts. Please try again later.',
        retryAfterSeconds,
      });
      return;
    }

    record.count += 1;
    next();
  };
}
