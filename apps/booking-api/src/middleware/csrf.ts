import { NextFunction, Request, Response } from 'express';
import { fail } from '../lib/response';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit CSRF check for cookie-authenticated mutating requests.
 * Requests authenticated via Authorization: Bearer <token> are exempt.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.path.includes('/payments/webhook')) return next();
  if (req.headers.authorization?.startsWith('Bearer ')) return next();

  const hasCookieAuth = Boolean(req.cookies?.ts_access_token || req.cookies?.ts_refresh_token);
  if (!hasCookieAuth) return next();

  const csrfCookie = req.cookies?.ts_csrf_token;
  const csrfHeader = req.headers['x-csrf-token'];
  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    return fail(res, req, 403, 'CSRF_INVALID', 'Invalid or missing CSRF token');
  }
  return next();
}
