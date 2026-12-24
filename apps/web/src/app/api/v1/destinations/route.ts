import { NextResponse } from 'next/server';
import { DEMO_DESTINATIONS } from '@/lib/demoStore';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const data = q
    ? DEMO_DESTINATIONS.filter((d) => d.name.toLowerCase().includes(q) || d.country.toLowerCase().includes(q))
    : DEMO_DESTINATIONS;
  return NextResponse.json({ success: true, data });
}
