import { NextResponse } from 'next/server';
import { DEMO_PROPERTIES } from '@/lib/demoStore';

const ENGINE_URL = process.env.TRAVEL_ENGINE_URL || 'https://tripsphere-engine.vercel.app';

export async function POST(req: Request) {
  const body = await req.json();
  const { roomTypeId, checkIn, checkOut, roomCount = 1, guests = 2 } = body;

  const prop = DEMO_PROPERTIES.find((p) => p.roomTypes.some((r) => r.id === roomTypeId)) || DEMO_PROPERTIES[0];
  const rt = prop.roomTypes.find((r) => r.id === roomTypeId) || prop.roomTypes[0];

  let quotation = {
    baseSubtotalMinor: rt.baseRateMinor * 3,
    taxMinor: Math.round(rt.baseRateMinor * 3 * 0.12),
    serviceFeeMinor: 1500,
    discountMinor: 0,
    totalMinor: Math.round(rt.baseRateMinor * 3 * 1.12) + 1500,
    currency: 'USD',
  };

  try {
    const resp = await fetch(`${ENGINE_URL}/pricing/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_type_id: rt.id,
        check_in: checkIn,
        check_out: checkOut,
        room_count: roomCount,
        guests,
        base_rate_minor: rt.baseRateMinor,
      }),
    });
    if (resp.ok) {
      const q = await resp.json();
      quotation = {
        baseSubtotalMinor: q.base_subtotal_minor,
        taxMinor: q.tax_minor,
        serviceFeeMinor: q.service_fee_minor,
        discountMinor: q.discount_minor,
        totalMinor: q.total_minor,
        currency: q.currency,
      };
    }
  } catch {
    // Fallback if engine unreachable
  }

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const holdPayload = {
    id: `hold-${rt.id}-${Date.now()}`,
    status: 'ACTIVE',
    expiresAt,
    checkIn,
    checkOut,
    roomType: { name: rt.name, property: { name: prop.name } },
    quotation,
  };
  const encodedId = Buffer.from(JSON.stringify(holdPayload)).toString('base64url');
  return NextResponse.json({ success: true, data: { hold: { ...holdPayload, id: encodedId }, quotation } }, { status: 201 });
}
