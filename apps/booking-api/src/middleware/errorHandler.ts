import { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger';
import { fail } from '../lib/response';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return fail(res, req, err.statusCode, err.code, err.message);
  }

  logger.error('Unhandled booking-api error', {
    requestId: req.requestId,
    error: err instanceof Error ? err.message : 'Unknown error',
  });
  return fail(res, req, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred');
}
