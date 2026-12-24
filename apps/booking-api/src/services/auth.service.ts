import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function signAccessToken(userId: string, email: string, roles: string[]): string {
  return jwt.sign({ sub: userId, email, roles }, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function registerUser(input: { email: string; password: string; fullName: string; phone?: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const verificationToken = crypto.randomBytes(24).toString('hex');
  const travelerRole = await prisma.role.findUnique({ where: { name: RoleName.TRAVELER } });
  if (!travelerRole) {
    throw new AppError(500, 'ROLE_MISSING', 'Default traveler role is not seeded');
  }

  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      passwordHash,
      fullName: input.fullName,
      phone: input.phone,
      verificationToken,
      roles: { create: [{ roleId: travelerRole.id }] },
    },
    include: { roles: { include: { role: true } } },
  });

  await prisma.notification.create({
    data: {
      userId: user.id,
      channel: 'EMAIL',
      subject: 'Verify your TripSphere account',
      body: `Welcome to TripSphere! Verification token: ${verificationToken}`,
      status: 'PENDING',
    },
  });

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    roles: user.roles.map((r) => r.role.name),
  };
}

export async function loginUser(input: { email: string; password: string; userAgent?: string; ipAddress?: string }) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: { roles: { include: { role: true } } },
  });
  if (!user || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const roles = user.roles.map((r) => r.role.name);
  const accessToken = signAccessToken(user.id, user.email, roles);

  const rawRefresh = crypto.randomBytes(48).toString('hex');
  const familyId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.jwtRefreshExpiresDays * 86400 * 1000);

  await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawRefresh),
      familyId,
      userAgent: input.userAgent?.slice(0, 500),
      ipAddress: input.ipAddress?.slice(0, 64),
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken: rawRefresh,
    csrfToken: crypto.randomBytes(24).toString('hex'),
    user: { id: user.id, email: user.email, fullName: user.fullName, roles },
  };
}

export async function rotateRefreshToken(rawRefreshToken: string) {
  const tokenHash = hashToken(rawRefreshToken);
  const session = await prisma.refreshSession.findUnique({
    where: { tokenHash },
    include: { user: { include: { roles: { include: { role: true } } } } },
  });

  if (!session) {
    throw new AppError(401, 'REFRESH_INVALID', 'Refresh session not found');
  }

  if (session.revokedAt) {
    // Reuse detected: revoke entire token family
    await prisma.refreshSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, 'REFRESH_REUSE_DETECTED', 'Session revoked due to token reuse');
  }

  if (session.expiresAt <= new Date() || !session.user.isActive) {
    throw new AppError(401, 'REFRESH_EXPIRED', 'Refresh token expired');
  }

  const newRawRefresh = crypto.randomBytes(48).toString('hex');
  const newExpiresAt = new Date(Date.now() + env.jwtRefreshExpiresDays * 86400 * 1000);

  const nextSession = await prisma.$transaction(async (tx) => {
    const created = await tx.refreshSession.create({
      data: {
        userId: session.userId,
        tokenHash: hashToken(newRawRefresh),
        familyId: session.familyId,
        userAgent: session.userAgent,
        ipAddress: session.ipAddress,
        expiresAt: newExpiresAt,
      },
    });
    await tx.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date(), replacedById: created.id },
    });
    return created;
  });

  const roles = session.user.roles.map((r) => r.role.name);
  const accessToken = signAccessToken(session.user.id, session.user.email, roles);

  return {
    accessToken,
    refreshToken: newRawRefresh,
    sessionId: nextSession.id,
    user: { id: session.user.id, email: session.user.email, fullName: session.user.fullName, roles },
  };
}

export async function revokeRefreshToken(rawRefreshToken?: string) {
  if (!rawRefreshToken) return;
  await prisma.refreshSession.updateMany({
    where: { tokenHash: hashToken(rawRefreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
