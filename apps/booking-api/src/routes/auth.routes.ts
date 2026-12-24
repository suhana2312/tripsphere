import { Router } from 'express';
import { registerSchema, loginSchema } from '@tripsphere/validation';
import { validateBody } from '../middleware/validate';
import { loginRateLimiter } from '../middleware/rateLimit';
import { authenticate } from '../middleware/auth';
import { ok, fail } from '../lib/response';
import { loginUser, registerUser, revokeRefreshToken, rotateRefreshToken } from '../services/auth.service';
import { prisma } from '../lib/prisma';

const router = Router();

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const user = await registerUser(req.body);
    return ok(res, req, user, 201);
  } catch (err) {
    return next(err);
  }
});

router.post('/login', loginRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const result = await loginUser({
      email: req.body.email,
      password: req.body.password,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    res.cookie('ts_access_token', result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('ts_refresh_token', result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 86400 * 1000,
    });
    res.cookie('ts_csrf_token', result.csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return ok(res, req, { user: result.user, accessToken: result.accessToken, csrfToken: result.csrfToken });
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.ts_refresh_token || req.body?.refreshToken;
    if (!rawRefresh) return fail(res, req, 401, 'REFRESH_MISSING', 'Refresh token is required');
    const rotated = await rotateRefreshToken(rawRefresh);
    res.cookie('ts_access_token', rotated.accessToken, { httpOnly: true, sameSite: 'lax', maxAge: 15 * 60 * 1000 });
    res.cookie('ts_refresh_token', rotated.refreshToken, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 86400 * 1000 });
    return ok(res, req, { user: rotated.user, accessToken: rotated.accessToken });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    await revokeRefreshToken(req.cookies?.ts_refresh_token || req.body?.refreshToken);
    res.clearCookie('ts_access_token');
    res.clearCookie('ts_refresh_token');
    res.clearCookie('ts_csrf_token');
    return ok(res, req, { loggedOut: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, fullName: true, phone: true, emailVerified: true, createdAt: true },
    });
    return ok(res, req, { ...user, roles: req.user!.roles });
  } catch (err) {
    return next(err);
  }
});

export default router;
