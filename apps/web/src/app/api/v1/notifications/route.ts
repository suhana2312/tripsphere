import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    success: true,
    data: [
      { id: 'n-1', subject: 'Booking Confirmed: TRP-DEMO-2026-0001', body: 'Your reservation in Kyoto is confirmed.', status: 'SENT' },
      { id: 'n-2', subject: 'FastAPI Travel Engine Connected', body: 'Live pricing quotations powered by tripsphere-engine.vercel.app.', status: 'READ' },
    ],
  });
}
