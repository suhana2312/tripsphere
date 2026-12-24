import { NextResponse } from 'next/server';

export async function POST() {
  const res = NextResponse.json({ success: true, data: { loggedOut: true } });
  res.cookies.delete('ts_access_token');
  return res;
}
