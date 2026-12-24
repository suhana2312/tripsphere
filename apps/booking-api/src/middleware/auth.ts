import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { fail } from '../lib/response';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  roles: string[];
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const cookieToken = req.cookies?.ts_access_token as string | undefined;
  const token = bearer || cookieToken;

  if (!token) {
    return fail(res, req, 401, 'UNAUTHORIZED', 'Authentication required');
  }

  try {
    const decoded = jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      roles: decoded.roles,
    };
    return next();
  } catch {
    return fail(res, req, 401, 'TOKEN_INVALID', 'Access token is invalid or expired');
  }
}
