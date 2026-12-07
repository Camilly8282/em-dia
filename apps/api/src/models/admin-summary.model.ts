import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Resumo de cadastros e acessos para a página inicial da área administrativa. */
@Injectable()
export class AdminSummaryModel {
  constructor(private readonly prisma: PrismaService) {}

  async get(includeAudit: boolean) {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [usersActive, usersInactive, unitsActive, unitsInactive, roles, obligationsActive, logins7d, failed7d, recent] =
      await Promise.all([
        this.prisma.user.count({ where: { active: true } }),
        this.prisma.user.count({ where: { active: false } }),
        this.prisma.unit.count({ where: { active: true } }),
        this.prisma.unit.count({ where: { active: false } }),
        this.prisma.role.count(),
        this.prisma.obligationType.count({ where: { active: true } }),
        this.prisma.auditLog.count({ where: { action: 'LOGIN', createdAt: { gte: since } } }),
        this.prisma.auditLog.count({ where: { action: 'LOGIN_FAILED', createdAt: { gte: since } } }),
        includeAudit
          ? this.prisma.auditLog.findMany({
              where: { action: { notIn: ['LOGIN', 'LOGOUT', 'LOGIN_FAILED'] } },
              include: { user: { select: { id: true, name: true, email: true } } },
              orderBy: { createdAt: 'desc' },
              take: 8,
            })
          : Promise.resolve([]),
      ]);
    const usersWithoutUnits = await this.prisma.user.count({ where: { active: true, units: { none: {} } } });
    return {
      users: { active: usersActive, inactive: usersInactive, withoutUnits: usersWithoutUnits },
      units: { active: unitsActive, inactive: unitsInactive },
      roles,
      obligationTypes: obligationsActive,
      access: includeAudit ? { logins7d, failed7d } : null,
      recentActivity: recent,
    };
  }
}
