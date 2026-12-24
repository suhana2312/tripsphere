import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export type RoleName = 'TRAVELER' | 'PROPERTY_MANAGER' | 'SUPPORT_AGENT' | 'ADMIN';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  roles: RoleName[];
}

const SECRET = process.env.JWT_ACCESS_SECRET || 'tripsphere_server_signing_secret_dev_2026';

export function signSessionToken(user: SessionUser, ttlSeconds = 3600): string {
  const payload = {
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    roles: user.roles,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig !== expectedSig) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      id: decoded.sub,
      email: decoded.email,
      fullName: decoded.fullName,
      roles: decoded.roles || [],
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedUser(req: Request): Promise<SessionUser | null> {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const user = verifySessionToken(authHeader.slice(7));
    if (user) return user;
  }
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get('ts_access_token')?.value;
  return verifySessionToken(cookieToken);
}

export async function requireAuth(req: Request, allowedRoles?: RoleName[]) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required. Please sign in.' } },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !user.roles.some((r) => allowedRoles.includes(r))) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Insufficient permissions for this resource.' } },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}
