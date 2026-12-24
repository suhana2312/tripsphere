import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { signSessionToken } from '@/lib/authServer';
import { hashPassword, loadState, persistState } from '@/lib/serverStore';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  const fullName = String(body?.fullName || '').trim();

  if (!email.includes('@') || password.length < 8 || fullName.length < 2) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid email, full name, and password (8+ chars) required.' } },
      { status: 400 }
    );
  }

  const state = await loadState();
  if (state.users.some((u) => u.email === email)) {
    return NextResponse.json(
      { success: false, error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } },
      { status: 409 }
    );
  }

  const newUser = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    email,
    passwordHash: hashPassword(password),
    fullName,
    roles: ['TRAVELER' as const],
    assignedPropertyIds: [],
    isActive: true,
  };
  state.users.push(newUser);
  await persistState(state);

  const sessionUser = { id: newUser.id, email: newUser.email, fullName: newUser.fullName, roles: newUser.roles };
  const accessToken = signSessionToken(sessionUser);
  const res = NextResponse.json({ success: true, data: { accessToken, user: sessionUser } }, { status: 201 });
  res.cookies.set('ts_access_token', accessToken, { httpOnly: true, sameSite: 'lax', maxAge: 3600, path: '/' });
  return res;
}
