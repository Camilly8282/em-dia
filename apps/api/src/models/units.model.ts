import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditModel } from './audit.model';
import { diff, DomainError, uniqueViolation } from './domain-error';
import { PrismaService } from './prisma.service';

export interface UnitFilters {
  search?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface UnitInput {
  code: string;
  name: string;
  companyName?: string | null;
  groupName?: string | null;
  address?: string | null;
}

interface Actor {
  id: string;
  ip: string | null;
}

const include = { _count: { select: { users: true, deliveries: true } } } satisfies Prisma.UnitInclude;

@Injectable()
export class UnitsModel {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditModel,
  ) {}

  async list(f: UnitFilters) {
    const where: Prisma.UnitWhereInput = {
      active: f.active,
      OR: f.search
        ? [
            { name: { contains: f.search, mode: 'insensitive' } },
            { code: { contains: f.search, mode: 'insensitive' } },
            { companyName: { contains: f.search, mode: 'insensitive' } },
            { groupName: { contains: f.search, mode: 'insensitive' } },
          ]
        : undefined,
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.unit.count({ where }),
      this.prisma.unit.findMany({
        where,
        include,
        orderBy: [{ active: 'desc' }, { code: 'asc' }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
    ]);
    return { total, items };
  }

  /** Lista enxuta para selects (vínculo usuário-filial, filtros). */
  options() {
    return this.prisma.unit.findMany({
      select: { id: true, code: true, name: true, active: true },
      orderBy: { code: 'asc' },
    });
  }

  async get(id: string) {
    const u = await this.prisma.unit.findUnique({ where: { id }, include });
    if (!u) throw new DomainError('not_found', 'Filial não encontrada');
    return u;
  }

  async create(input: UnitInput, actor: Actor) {
    const unit = await this.prisma.unit
      .create({ data: input, include })
      .catch((e) => uniqueViolation(e, `Já existe uma filial com o código ${input.code}`));
    await this.audit.log({
      userId: actor.id,
      action: 'CREATE',
      resourceType: 'UNIT',
      resourceId: unit.id,
      details: input,
      ip: actor.ip,
    });
    return unit;
  }

  async update(id: string, input: UnitInput, actor: Actor) {
    const before = await this.get(id);
    const unit = await this.prisma.unit
      .update({ where: { id }, data: input, include })
      .catch((e) => uniqueViolation(e, `Já existe uma filial com o código ${input.code}`));
    const changes = diff(before as unknown as Record<string, unknown>, input as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) {
      await this.audit.log({
        userId: actor.id,
        action: 'UPDATE',
        resourceType: 'UNIT',
        resourceId: id,
        details: changes,
        ip: actor.ip,
      });
    }
    return unit;
  }

  /** Filiais nunca são excluídas fisicamente: apenas ativadas/inativadas, preservando entregas e histórico. */
  async setStatus(id: string, active: boolean, actor: Actor) {
    const before = await this.get(id);
    if (before.active === active) return before;
    const unit = await this.prisma.unit.update({ where: { id }, data: { active }, include });
    await this.audit.log({
      userId: actor.id,
      action: active ? 'ACTIVATE' : 'DEACTIVATE',
      resourceType: 'UNIT',
      resourceId: id,
      details: { code: unit.code, name: unit.name },
      ip: actor.ip,
    });
    return unit;
  }
}
