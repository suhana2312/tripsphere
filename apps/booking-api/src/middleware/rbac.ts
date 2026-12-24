import { NextFunction, Request, Response } from 'express';
import { fail } from '../lib/response';
import { prisma } from '../lib/prisma';

export function requireRoles(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return fail(res, req, 401, 'UNAUTHORIZED', 'Authentication required');
    }
    const hasRole = req.user.roles.some((r) => allowedRoles.includes(r));
    if (!hasRole) {
      return fail(res, req, 403, 'FORBIDDEN', 'Insufficient permissions for this action');
    }
    return next();
  };
}

export async function requirePropertyAccess(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return fail(res, req, 401, 'UNAUTHORIZED', 'Authentication required');
  if (req.user.roles.includes('ADMIN')) return next();

  const propertyId = req.params.propertyId || req.body?.propertyId;
  if (!propertyId) return fail(res, req, 400, 'BAD_REQUEST', 'propertyId is required');

  const assignment = await prisma.propertyStaffAssignment.findUnique({
    where: { propertyId_userId: { propertyId, userId: req.user.id } },
  });
  if (!assignment) {
    return fail(res, req, 403, 'PROPERTY_FORBIDDEN', 'You are not assigned to manage this property');
  }
  return next();
}
