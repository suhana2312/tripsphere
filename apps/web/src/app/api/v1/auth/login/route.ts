import { NextResponse } from 'next/server';
import { signSessionToken } from '@/lib/authServer';
import { loadState, verifyPassword } from '@/lib/serverStore';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');

  const state = await loadState();
  const user = state.users.find((u) => u.email === email);
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
      { status: 401 }
    );
  }

  const sessionUser = { id: user.id, email: user.email, fullName: user.fullName, roles: user.roles };
  const accessToken = signSessionToken(sessionUser);

  const res = NextResponse.json({
    success: true,
    data: { accessToken, user: sessionUser },
  });
  res.cookies.set('ts_access_token', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 3600,
    path: '/',
  });
  return res;
}
