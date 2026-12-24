import { NextResponse } from 'next/server';

const DEMO_EMAILS = new Set([
  'traveler@tripsphere.local',
  'manager@tripsphere.local',
  'support@tripsphere.local',
  'admin@tripsphere.local',
]);

export async function POST(req: Request) {
  const body = await req.json();
  const email = String(body?.email || '').toLowerCase();
  const password = String(body?.password || '');

  if (!DEMO_EMAILS.has(email) || password !== 'TripSphere!2026') {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
      { status: 401 }
    );
  }

  const token = Buffer.from(JSON.stringify({ email, iat: Date.now() })).toString('base64url');
  return NextResponse.json({
    success: true,
    data: { accessToken: `demo.${token}`, user: { email } },
  });
}
