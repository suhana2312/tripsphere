import { NextResponse } from 'next/server';
import { DEMO_RESERVATIONS } from '@/lib/demoStore';

export async function GET() {
  return NextResponse.json({ success: true, data: DEMO_RESERVATIONS });
}

export async function POST() {
  return NextResponse.json({
    success: true,
    data: { id: 'res-new-1', bookingReference: `TRP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, status: 'PENDING_PAYMENT' },
  }, { status: 201 });
}
