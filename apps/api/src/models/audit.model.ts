import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'ACTIVATE'
  | 'DEACTIVATE'
  | 'LOGIN'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PASSWORD_RESET'
  | 'PASSWORD_CHANGE'
  | 'PERMISSION_CHANGE'
  | 'UNITS_CHANGE'
  | 'ALERT_EMAIL'
  | 'PASSWORD_RESET_REQUEST';

export type AuditResource = 'USER' | 'CLIENT' | 'COMPANY' | 'UNIT' | 'ROLE' | 'OBLIGATION_TYPE' | 'DELIVERY' | 'AUTH' | 'ALERT';

/** Campos que nunca podem ir para o log. */
const SECRET_KEYS = /password|senha|token|secret|hash/i;

function scrub(details: unknown): Prisma.InputJsonValue | undefined {
  if (details === undefined || details === null) return undefined;
  return JSON.parse(JSON.stringify(details, (k, v) => (k && SECRET_KEYS.test(k) ? undefined : v)));
}

export interface AuditFilters {
  userId?: string;
  action?: string;
  resourceType?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

@Injectable()
export class AuditModel {
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: {
    userId?: string | null;
    action: AuditAction;
    resourceType: AuditResource;
    resourceId?: string | null;
    details?: unknown;
    ip?: string | null;
  }) {
    await this.prisma.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId ?? null,
        details: scrub(entry.details),
        ipAddress: entry.ip ?? null,
      },
    });
  }

  async list(f: AuditFilters) {
    const where: Prisma.AuditLogWhereInput = {
      userId: f.userId,
      action: f.action,
      resourceType: f.resourceType,
      createdAt:
        f.from || f.to
          ? {
              gte: f.from ? new Date(`${f.from}T00:00:00-04:00`) : undefined,
              lte: f.to ? new Date(`${f.to}T23:59:59.999-04:00`) : undefined,
            }
          : undefined,
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
    ]);
    return { total, items };
  }
}
