import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/authServer';
import { loadState, persistState } from '@/lib/serverStore';

export async function GET(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const state = await loadState();
  const mine = state.notifications.filter((n) => n.userId === user!.id);
  return NextResponse.json({ success: true, data: mine });
}

export async function PATCH(req: Request) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;

  const body = await req.json().catch(() => ({}));
  const state = await loadState();
  const notif = state.notifications.find((n) => n.id === body.id && n.userId === user!.id);
  if (notif) {
    notif.status = 'READ';
    await persistState(state);
  }
  return NextResponse.json({ success: true, data: { updated: Boolean(notif) } });
}
