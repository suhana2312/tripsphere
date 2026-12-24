import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { fail } from '../lib/response';

export function validateBody(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(res, req, 400, 'VALIDATION_ERROR', 'Invalid request payload', parsed.error.flatten());
    }
    req.body = parsed.data;
    return next();
  };
}
