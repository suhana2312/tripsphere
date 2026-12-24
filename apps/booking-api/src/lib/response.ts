import { Response, Request } from 'express';

export function ok<T>(res: Response, req: Request, data: T, status = 200, pagination?: { page: number; limit: number; total: number }) {
  return res.status(status).json({
    success: true,
    data,
    meta: {
      requestId: req.requestId || 'unknown',
      ...(pagination || {}),
    },
  });
}

export function fail(res: Response, req: Request, status: number, code: string, message: string, details?: unknown) {
  return res.status(status).json({
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
    meta: { requestId: req.requestId || 'unknown' },
  });
}
