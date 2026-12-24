import { NextResponse } from 'next/server';
import { DEMO_PROPERTIES } from '@/lib/demoStore';

export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      users: 4,
      properties: DEMO_PROPERTIES.length,
      reservationsByStatus: [
        { status: 'CONFIRMED', _count: { id: 12 } },
        { status: 'PENDING_PAYMENT', _count: { id: 3 } },
        { status: 'CANCELLED', _count: { id: 2 } },
        { status: 'EXPIRED', _count: { id: 4 } },
      ],
      failedJobs: [],
      auditLogs: [{ id: 'al-1', action: 'SYSTEM_SEEDED', entityType: 'Platform', createdAt: new Date().toISOString() }],
    },
  });
}
