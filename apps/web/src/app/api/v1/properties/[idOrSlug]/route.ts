import { NextResponse } from 'next/server';
import { DEMO_PROPERTIES } from '@/lib/demoStore';

export async function GET(_req: Request, context: { params: Promise<{ idOrSlug: string }> }) {
  const { idOrSlug } = await context.params;
  const prop = DEMO_PROPERTIES.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
  if (!prop) {
    return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Property not found' } }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: prop });
}
