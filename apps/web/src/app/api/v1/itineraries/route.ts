import { NextResponse } from 'next/server';
import { DEMO_ITINERARIES } from '@/lib/demoStore';

export async function GET() {
  return NextResponse.json({ success: true, data: DEMO_ITINERARIES });
}
