import { Request, Response, NextFunction } from 'express';

/**
 * Security HTTP Headers Middleware
 * Implements CSP, X-Frame-Options, X-Content-Type-Options, Permissions-Policy, HSTS
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  // Content-Security-Policy (CSP)
  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' ws: wss: http: https:",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
  ];
  res.setHeader('Content-Security-Policy', cspDirectives.join('; '));

  // Anti-Clickjacking
  res.setHeader('X-Frame-Options', 'DENY');

  // Anti-MIME Sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Restrictive Browser Permissions Policy
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  );

  // Strict-Transport-Security (HSTS)
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  next();
}
