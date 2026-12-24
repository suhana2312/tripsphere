import { NextResponse } from 'next/server';
import { DEMO_PROPERTIES } from '@/lib/demoStore';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const destination = (searchParams.get('destination') || '').trim().toLowerCase();
  const category = (searchParams.get('category') || '').trim().toUpperCase();
  const minRating = Number(searchParams.get('minRating') || 0);
  const limit = Math.min(50, Number(searchParams.get('limit') || 12));

  const filtered = DEMO_PROPERTIES.filter((p) => {
    if (destination && !p.destination.name.toLowerCase().includes(destination) && !p.name.toLowerCase().includes(destination)) return false;
    if (category && p.category !== category) return false;
    if (minRating && Number(p.demoRating) < minRating) return false;
    return true;
  }).slice(0, limit);

  return NextResponse.json({ success: true, data: filtered });
}
