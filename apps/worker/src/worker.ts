import { Worker, Queue } from 'bullmq';
import IORedis from 'ioredis';
import nodemailer from 'nodemailer';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'localhost',
  port: Number(process.env.SMTP_PORT || 1025),
  secure: false,
});

const maintenanceQueue = new Queue('tripsphere-maintenance', { connection });

export async function expireStaleHolds() {
  const now = new Date();
  const expiredHolds = await prisma.inventoryHold.findMany({
    where: { status: 'ACTIVE', expiresAt: { lte: now } },
    select: { id: true, userId: true },
    take: 100,
  });

  for (const hold of expiredHolds) {
    await prisma.$transaction(async (tx) => {
      await tx.holdAllocation.updateMany({
        where: { holdId: hold.id, isActive: true },
        data: { isActive: false },
      });
      await tx.inventoryHold.update({
        where: { id: hold.id },
        data: { status: 'EXPIRED' },
      });
      await tx.reservation.updateMany({
        where: { holdId: hold.id, status: 'PENDING_PAYMENT' },
        data: { status: 'EXPIRED' },
      });
    });
  }
  return expiredHolds.length;
}

export async function dispatchPendingEmails() {
  const pending = await prisma.notification.findMany({
    where: { channel: 'EMAIL', status: 'PENDING' },
    include: { user: { select: { email: true } } },
    take: 25,
  });

  for (const n of pending) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'noreply@tripsphere.local',
        to: n.user.email,
        subject: n.subject,
        text: n.body,
      });
      await prisma.notification.update({ where: { id: n.id }, data: { status: 'SENT' } });
    } catch (err) {
      await prisma.notification.update({ where: { id: n.id }, data: { status: 'FAILED' } });
      await prisma.jobFailureRecord.create({
        data: {
          queueName: 'tripsphere-maintenance',
          jobId: n.id,
          jobName: 'dispatchPendingEmails',
          payload: { notificationId: n.id },
          error: err instanceof Error ? err.message : 'SMTP dispatch error',
        },
      });
    }
  }
  return pending.length;
}

const worker = new Worker(
  'tripsphere-maintenance',
  async (job) => {
    if (job.name === 'expire-holds') return expireStaleHolds();
    if (job.name === 'dispatch-emails') return dispatchPendingEmails();
    return null;
  },
  { connection }
);

worker.on('failed', async (job, err) => {
  await prisma.jobFailureRecord.create({
    data: {
      queueName: 'tripsphere-maintenance',
      jobId: String(job?.id || 'unknown'),
      jobName: job?.name || 'unknown',
      payload: (job?.data || {}) as object,
      error: err.message,
      attempts: job?.attemptsMade || 1,
    },
  });
});

async function bootstrap() {
  await maintenanceQueue.add('expire-holds', {}, { repeat: { every: 30000 } });
  await maintenanceQueue.add('dispatch-emails', {}, { repeat: { every: 15000 } });
  console.log('TripSphere BullMQ worker started.');
}

if (require.main === module) {
  bootstrap().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

process.on('SIGTERM', async () => {
  await worker.close();
  await prisma.$disconnect();
  connection.disconnect();
  process.exit(0);
});
