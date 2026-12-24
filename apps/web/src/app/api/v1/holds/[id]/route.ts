import { NextResponse } from 'next/server';

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const decoded = JSON.parse(Buffer.from(id, 'base64url').toString('utf-8'));
    return NextResponse.json({ success: true, data: { ...decoded, id } });
  } catch {
    return NextResponse.json({ success: false, error: { code: 'HOLD_NOT_FOUND', message: 'Hold not found' } }, { status: 404 });
  }
}
