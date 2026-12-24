import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';

export async function GET(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ success: true, data: user });
}
