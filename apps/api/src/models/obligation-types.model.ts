import { Injectable } from '@nestjs/common';
import { Prisma, Recurrence } from '@prisma/client';
import { AuditModel } from './audit.model';
import { diff, DomainError, uniqueViolation } from './domain-error';
import { PrismaService } from './prisma.service';

export { dueDateFor } from './due-date.model';

export interface ObligationTypeInput {
  name: string;
  description?: string | null;
  dueDay?: number | null;
  dueMonthOffset: number;
  recurrence: Recurrence;
}

interface Actor {
  id: string;
  ip: string | null;
}

const include = { _count: { select: { deliveries: true } } } satisfies Prisma.ObligationTypeInclude;

@Injectable()
export class ObligationTypesModel {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditModel,
  ) {}

  list(f: { active?: boolean; search?: string }) {
    return this.prisma.obligationType.findMany({
      where: {
        active: f.active,
        name: f.search ? { contains: f.search, mode: 'insensitive' } : undefined,
      },
      include,
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
  }

  async get(id: string) {
    const o = await this.prisma.obligationType.findUnique({ where: { id }, include });
    if (!o) throw new DomainError('not_found', 'Tipo de obrigação não encontrado');
    return o;
  }

  async create(input: ObligationTypeInput, actor: Actor) {
    const o = await this.prisma.obligationType
      .create({ data: input, include })
      .catch((e) => uniqueViolation(e, 'Já existe um tipo de obrigação com este nome'));
    await this.audit.log({
      userId: actor.id,
      action: 'CREATE',
      resourceType: 'OBLIGATION_TYPE',
      resourceId: o.id,
      details: input,
      ip: actor.ip,
    });
    return o;
  }

  async update(id: string, input: ObligationTypeInput, actor: Actor) {
    const before = await this.get(id);
    const o = await this.prisma.obligationType
      .update({ where: { id }, data: input, include })
      .catch((e) => uniqueViolation(e, 'Já existe um tipo de obrigação com este nome'));
    const changes = diff(before as unknown as Record<string, unknown>, input as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) {
      await this.audit.log({
        userId: actor.id,
        action: 'UPDATE',
        resourceType: 'OBLIGATION_TYPE',
        resourceId: id,
        details: changes,
        ip: actor.ip,
      });
    }
    return o;
  }

  async setStatus(id: string, active: boolean, actor: Actor) {
    const before = await this.get(id);
    if (before.active === active) return before;
    const o = await this.prisma.obligationType.update({ where: { id }, data: { active }, include });
    await this.audit.log({
      userId: actor.id,
      action: active ? 'ACTIVATE' : 'DEACTIVATE',
      resourceType: 'OBLIGATION_TYPE',
      resourceId: id,
      details: { name: o.name },
      ip: actor.ip,
    });
    return o;
  }
}
