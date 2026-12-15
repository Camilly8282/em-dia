import { Injectable } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { canUpdateDelivery, defaultCompetence, isOwnDelivery, type Actor } from './delivery-rules';
import { summarize, toDateKey, todayInManaus } from './delivery-status.model';
import { DomainError } from './domain-error';
import { PrismaService } from './prisma.service';

export interface MyDeliveriesFilters {
  month?: number;
  year?: number;
  /** mine = atribuídas a mim; team = todas das filiais vinculadas (exige deliveries.view_all). */
  scope: 'mine' | 'team';
  unitId?: string;
  obligationTypeId?: string;
  /** Só na visão da equipe: filtra por responsável. */
  assigneeId?: string;
}

export interface DeliveryUpdate {
  status?: DeliveryStatus;
  /** AAAA-MM-DD, ou null para limpar. */
  forecastDate?: string | null;
  notes?: string | null;
}

const include = {
  unit: { select: { id: true, code: true, name: true } },
  obligationType: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true } },
  /** Última alteração (quem atualizou e quando), para mostrar na tela. */
  history: {
    take: 1,
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true, changedBy: { select: { id: true, name: true } } },
  },
} satisfies Prisma.DeliveryInclude;

export type DeliveryWithRelations = Prisma.DeliveryGetPayload<{ include: typeof include }>;

const dateOrNull = (d: string | null | undefined) => (d ? new Date(`${d}T00:00:00Z`) : null);

@Injectable()
export class DeliveriesModel {
  constructor(private readonly prisma: PrismaService) {}

  /** Painel "Minhas entregas": entregas da competência + indicadores calculados no backend. */
  async myDeliveries(actor: Actor, f: MyDeliveriesFilters) {
    const today = todayInManaus();
    const competence = f.month && f.year ? { month: f.month, year: f.year } : defaultCompetence(today);
    const canSeeTeam = actor.permissions.includes('deliveries.view_all');
    if (f.scope === 'team' && !canSeeTeam) {
      throw new DomainError('forbidden', 'Seu perfil só permite ver as entregas atribuídas a você.');
    }
    if (f.unitId && !actor.unitIds.includes(f.unitId)) {
      throw new DomainError('forbidden', 'Você não tem acesso a esta filial.');
    }

    // Escopo de filial sempre aplicado, inclusive em "minhas" (vínculo removido = acesso removido).
    const base: Prisma.DeliveryWhereInput = {
      competenceMonth: competence.month,
      competenceYear: competence.year,
      unitId: f.unitId ?? { in: actor.unitIds },
    };
    // "Minhas": as que foram atribuídas a mim e as que eu mesma criei.
    const where: Prisma.DeliveryWhereInput = {
      ...base,
      obligationTypeId: f.obligationTypeId,
      ...(f.scope === 'mine' ? { OR: [{ assigneeId: actor.id }, { createdById: actor.id }] } : { assigneeId: f.assigneeId }),
    };
    const items = await this.prisma.delivery.findMany({
      where,
      include,
      orderBy: [{ dueDate: 'asc' }, { unit: { code: 'asc' } }, { obligationType: { name: 'asc' } }],
      take: 2000,
    });
    const units = await this.prisma.unit.findMany({
      where: { id: { in: actor.unitIds } },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    });
    // Opções do filtro "Responsável": quem tem entregas na competência, dentro das filiais visíveis.
    const assignees =
      f.scope === 'team'
        ? (
            await this.prisma.delivery.findMany({
              where: { ...base, assigneeId: { not: null } },
              distinct: ['assigneeId'],
              select: { assignee: { select: { id: true, name: true } } },
            })
          )
            .map((d) => d.assignee!)
            .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        : [];

    return {
      today,
      competence,
      scope: f.scope,
      canSeeTeam,
      summary: summarize(items, today),
      items,
      units,
      assignees,
    };
  }

  private async getVisible(id: string, actor: Actor) {
    const d = await this.prisma.delivery.findUnique({ where: { id }, include });
    const visible =
      d &&
      (isOwnDelivery(actor, d) ||
        (actor.permissions.includes('deliveries.view_all') && actor.unitIds.includes(d.unitId)));
    // Mesmo erro para "não existe" e "não é sua", para não revelar entregas de outras filiais.
    if (!d || !visible) throw new DomainError('not_found', 'Entrega não encontrada');
    return d;
  }

  /** Atualiza status, previsão ou observação e grava o histórico campo a campo. */
  async update(id: string, actor: Actor, input: DeliveryUpdate) {
    const before = await this.getVisible(id, actor);
    if (!canUpdateDelivery(actor, before)) {
      throw new DomainError('forbidden', 'Você não pode alterar esta entrega.');
    }

    const data: Prisma.DeliveryUpdateInput = {};
    const history: { fieldName: string; oldValue: string | null; newValue: string | null }[] = [];

    if (input.status && input.status !== before.status) {
      data.status = input.status;
      data.completedAt = input.status === 'COMPLETED' ? new Date() : null;
      history.push({ fieldName: 'status', oldValue: before.status, newValue: input.status });
    }
    if (input.forecastDate !== undefined) {
      const old = before.forecastDate ? toDateKey(before.forecastDate) : null;
      if (old !== input.forecastDate) {
        data.forecastDate = dateOrNull(input.forecastDate);
        history.push({ fieldName: 'forecastDate', oldValue: old, newValue: input.forecastDate });
      }
    }
    if (input.notes !== undefined && (input.notes ?? null) !== (before.notes ?? null)) {
      data.notes = input.notes;
      history.push({ fieldName: 'notes', oldValue: before.notes, newValue: input.notes });
    }
    if (!history.length) return before;

    // Histórico gravado junto com a alteração (mesma operação), para a resposta já vir com "atualizado por".
    const updated = await this.prisma.delivery.update({
      where: { id },
      data: { ...data, history: { createMany: { data: history.map((h) => ({ ...h, changedById: actor.id })) } } },
      include,
    });
    return updated;
  }

  async history(id: string, actor: Actor) {
    await this.getVisible(id, actor);
    return this.prisma.deliveryHistory.findMany({
      where: { deliveryId: id },
      include: { changedBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
