import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { loadState, persistState } from '@/lib/serverStore';

export async function GET(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const state = await loadState();
  const mine = state.itineraries.filter((i) => i.userId === user!.id);
  return NextResponse.json({ success: true, data: mine });
}

export async function POST(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const state = await loadState();

  if (body.itineraryId) {
    const itin = state.itineraries.find((i) => i.id === body.itineraryId && i.userId === user!.id);
    if (!itin) return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Itinerary not found' } }, { status: 404 });
    const item = {
      id: `item_${crypto.randomUUID().slice(0, 8)}`,
      title: String(body.title || 'New Activity'),
      category: String(body.category || 'ACTIVITY'),
      location: body.location ? String(body.location) : undefined,
      startsAt: String(body.startsAt || new Date().toISOString()),
    };
    itin.items.push(item);
    itin.items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    await persistState(state);
    return NextResponse.json({ success: true, data: item }, { status: 201 });
  }

  const created = {
    id: `itin_${crypto.randomUUID().slice(0, 8)}`,
    userId: user!.id,
    title: String(body.title || 'My Trip'),
    items: [],
  };
  state.itineraries.push(created);
  await persistState(state);
  return NextResponse.json({ success: true, data: created }, { status: 201 });
}
