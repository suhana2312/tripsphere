import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json({
    success: true,
    data: { paymentId: 'pay-sandbox-1', providerIntentId: 'pi_sandbox_demo', status: 'INITIATED' },
  }, { status: 201 });
}
