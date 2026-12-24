import { NextResponse } from 'next/server';
import { DEMO_PROPERTIES } from '@/lib/demoStore';

export async function GET() {
  return NextResponse.json({ success: true, data: DEMO_PROPERTIES.slice(0, 9) });
}
