import { Injectable } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { daysUntil, type Actor } from './delivery-rules';
import { isOverdue, toDateKey, todayInManaus } from './delivery-status.model';
import { dueDateFor } from './due-date.model';
import { DomainError } from './domain-error';
import { monthDays } from './holidays';
import {
  breakdown,
  countBy,
  deadlines,
  generationKey,
  isDueSoon,
  matchesSituation,
  panelSummary,
  planGeneration,
} from './panel-rules';
import { PrismaService } from './prisma.service';

/** Filtro de status da tabela, como no modelo: os calculados (atrasado, vence em 7 dias) e os gravados. */
export type ListStatus = 'OVERDUE' | 'DUE_SOON' | DeliveryStatus;

export interface ListFilters {
  /** Mês/ano de VENCIMENTO (o painel é "de dezembro", com prazos de dezembro). */
  month?: number;
  year?: number;
  clientId?: string;
  unitId?: string;
  obligationTypeId?: string;
  /** "none" = sem responsável. */
  assigneeId?: string;
  status?: ListStatus;
  search?: string;
  page: number;
  pageSize: number;
}

export interface NewDeliveryBatch extends Omit<NewDelivery, 'unitId'> {
  /** Vários estabelecimentos de uma vez (ex.: todas as lojas de uma empresa). */
  unitIds: string[];
}

export interface NewDelivery {
  unitId: string;
  obligationTypeId: string;
  /** Competência. */
  month: number;
  year: number;
  /** AAAA-MM-DD; se vazio, usa a regra do tipo de obrigação. */
  dueDate?: string | null;
  /** undefined = responsável do estabelecimento; null = sem responsável. */
  assigneeId?: string | null;
  notes?: string | null;
}

export interface BulkUpdate {
  ids: string[];
  /** null = tirar o responsável. */
  assigneeId?: string | null;
  status?: DeliveryStatus;
}

export const panelInclude = {
  unit: {
    select: {
      id: true,
      code: true,
      name: true,
      cnpj: true,
      kind: true,
      company: { select: { tradeName: true, legalName: true, client: { select: { id: true, name: true } } } },
    },
  },
  obligationType: { select: { id: true, name: true } },
  assignee: { select: { id: true, name: true } },
  /** Última alteração (quem atualizou e quando), para mostrar na tela. */
  history: {
    take: 1,
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true, changedBy: { select: { id: true, name: true } } },
  },
} satisfies Prisma.DeliveryInclude;

export type PanelDelivery = Prisma.DeliveryGetPayload<{ include: typeof panelInclude }>;

const MAX_BULK = 500;

const monthRange = (year: number, month: number) => ({
  gte: new Date(Date.UTC(year, month - 1, 1)),
  lt: new Date(Date.UTC(year, month, 1)),
});

export const clientOf = (d: PanelDelivery) => d.unit.company?.client ?? null;
const competenceLabel = (d: { competenceMonth: number; competenceYear: number }) =>
  `${String(d.competenceMonth).padStart(2, '0')}/${d.competenceYear}`;

/**
 * Painel da coordenação (mês de vencimento), lista de entregas com filtros, geração da competência
 * e ações em massa. Visibilidade: deliveries.view_all + estabelecimentos vinculados ao usuário.
 */
@Injectable()
export class PanelModel {
  constructor(private readonly prisma: PrismaService) {}

  private period(f: { month?: number; year?: number }, today: string) {
    const [y, m] = today.split('-').map(Number);
    return f.month && f.year ? { month: f.month, year: f.year } : { month: m, year: y };
  }

  private async monthItems(actor: Actor, period: { month: number; year: number }, extra: Prisma.DeliveryWhereInput = {}) {
    return this.prisma.delivery.findMany({
      where: { dueDate: monthRange(period.year, period.month), unitId: { in: actor.unitIds }, ...extra },
      include: panelInclude,
      orderBy: [{ dueDate: 'asc' }, { obligationType: { name: 'asc' } }, { unit: { code: 'asc' } }],
    });
  }

  /** GET /dashboard/summary — tudo o que o painel mostra acima da tabela. */
  async summary(actor: Actor, f: { month?: number; year?: number }) {
    const today = todayInManaus();
    const period = this.period(f, today);
    const items = await this.monthItems(actor, period);
    const totals = panelSummary(items, today);
    const overdue = items.filter((d) => isOverdue(d, today));
    const dueSoon = items.filter((d) => isDueSoon(d, today));
    const rows = deadlines(
      items.map((d) => ({ ...d, obligationName: d.obligationType.name, competence: competenceLabel(d) })),
      today,
    );
    const next = rows.find((r) => r.dueDate >= today && r.total > r.completed);

    return {
      today,
      period,
      totals,
      obligationsCount: new Set(items.map((d) => d.obligationTypeId)).size,
      unitsCount: new Set(items.map((d) => d.unitId)).size,
      inProgressOverdue: items.filter((d) => d.status === 'IN_PROGRESS' && isOverdue(d, today)).length,
      dueSoonByObligation: countBy(dueSoon, (d) => d.obligationType.name),
      overdueByAssignee: countBy(overdue, (d) => d.assignee?.name ?? 'Sem responsável'),
      /** "Precisa da sua atenção": atrasadas, as mais antigas primeiro. */
      attention: overdue.slice(0, 8),
      attentionTotal: overdue.length,
      /** Hoje tem prazo? E qual é o próximo? */
      todayDeadlines: rows.filter((r) => r.dueDate === today).map((r) => ({ name: r.name, pending: r.total - r.completed })),
      nextDeadline: next ? { name: next.name, dueDate: next.dueDate, pending: next.total - next.completed } : null,
      deadlines: rows,
      byAssignee: breakdown(items, (d) => d.assignee ?? { id: null, name: 'Sem responsável' }, today),
      byClient: breakdown(items, (d) => clientOf(d) ?? { id: null, name: 'Sem cliente' }, today),
    };
  }

  /** GET /dashboard/calendar — dias do mês com fim de semana, feriado e prazos. */
  async calendar(actor: Actor, f: { month?: number; year?: number }) {
    const today = todayInManaus();
    const period = this.period(f, today);
    const items = await this.monthItems(actor, period);
    const rows = deadlines(
      items.map((d) => ({ ...d, obligationName: d.obligationType.name, competence: competenceLabel(d) })),
      today,
    );
    return {
      today,
      period,
      days: monthDays(period.year, period.month).map((day) => ({
        ...day,
        isToday: day.date === today,
        deadlines: rows
          .filter((r) => r.dueDate === day.date)
          .map((r) => ({ obligationTypeId: r.obligationTypeId, name: r.name, total: r.total, pending: r.total - r.completed, overdue: r.overdue })),
      })),
    };
  }

  /** GET /deliveries — tabela do painel, paginada. */
  async list(actor: Actor, f: ListFilters) {
    const today = todayInManaus();
    const period = this.period(f, today);
    if (f.unitId && !actor.unitIds.includes(f.unitId)) {
      throw new DomainError('forbidden', 'Você não tem acesso a este estabelecimento.');
    }
    const search = f.search?.trim();
    const digits = search?.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    const items = await this.monthItems(actor, period, {
      ...(f.unitId ? { unitId: f.unitId } : {}),
      obligationTypeId: f.obligationTypeId,
      assigneeId: f.assigneeId === 'none' ? null : f.assigneeId,
      ...(f.status && f.status !== 'OVERDUE' && f.status !== 'DUE_SOON' ? { status: f.status } : {}),
      ...(f.clientId ? { unit: { company: { clientId: f.clientId } } } : {}),
      ...(search
        ? {
            OR: [
              { unit: { name: { contains: search, mode: 'insensitive' } } },
              { unit: { code: { contains: search, mode: 'insensitive' } } },
              ...(digits && digits.length >= 4 ? [{ unit: { cnpj: { contains: digits } } }] : []),
              { unit: { company: { client: { name: { contains: search, mode: 'insensitive' } } } } },
              { obligationType: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    });
    const filtered =
      f.status === 'OVERDUE'
        ? items.filter((d) => matchesSituation(d, 'overdue', today))
        : f.status === 'DUE_SOON'
          ? items.filter((d) => matchesSituation(d, 'due_soon', today))
          : items;
    // Como no modelo: atrasadas primeiro, depois por prazo.
    filtered.sort((a, b) => Number(isOverdue(b, today)) - Number(isOverdue(a, today)) || +a.dueDate - +b.dueDate);
    const start = (f.page - 1) * f.pageSize;
    return {
      today,
      period,
      total: filtered.length,
      pendingIds: filtered.filter((d) => d.status !== 'COMPLETED').map((d) => d.id),
      page: f.page,
      pageSize: f.pageSize,
      items: filtered.slice(start, start + f.pageSize),
    };
  }

  /** Opções dos filtros e formulários, sempre dentro dos estabelecimentos do usuário. */
  async options(actor: Actor) {
    const [units, obligationTypes, assignees] = await Promise.all([
      this.prisma.unit.findMany({
        where: { id: { in: actor.unitIds } },
        select: {
          id: true,
          code: true,
          name: true,
          cnpj: true,
          active: true,
          responsibleId: true,
          company: { select: { id: true, legalName: true, tradeName: true, client: { select: { id: true, name: true } } } },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.obligationType.findMany({
        where: { active: true },
        select: { id: true, name: true, dueDay: true, dueMonthOffset: true, recurrence: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.user.findMany({
        where: { active: true, units: { some: { unitId: { in: actor.unitIds } } } },
        select: { id: true, name: true, units: { select: { unitId: true } } },
        orderBy: { name: 'asc' },
      }),
    ]);
    const clients = new Map<string, { id: string; name: string }>();
    for (const u of units) if (u.company?.client) clients.set(u.company.client.id, u.company.client);
    return {
      clients: [...clients.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      units: units.map(({ company, ...u }) => ({
        ...u,
        clientName: company?.client.name ?? null,
        companyId: company?.id ?? null,
        companyName: company ? (company.tradeName ?? company.legalName) : null,
      })),
      obligationTypes,
      assignees: assignees.map((a) => ({ id: a.id, name: a.name, unitIds: a.units.map((x) => x.unitId) })),
    };
  }

  private async checkAssignee(assigneeId: string, unitIds: string[]) {
    const user = await this.prisma.user.findUnique({
      where: { id: assigneeId },
      select: { active: true, name: true, units: { select: { unitId: true } } },
    });
    if (!user?.active) throw new DomainError('invalid', 'Responsável inválido ou inativo');
    const access = new Set(user.units.map((u) => u.unitId));
    const missing = unitIds.filter((u) => !access.has(u));
    if (missing.length) {
      throw new DomainError(
        'invalid',
        `${user.name} não tem acesso a ${missing.length === 1 ? 'este estabelecimento' : `${missing.length} dos estabelecimentos`}. Vincule em Usuários antes de atribuir.`,
      );
    }
    return user;
  }

  /**
   * POST /deliveries/batch — a mesma entrega para vários estabelecimentos (ex.: todas as lojas da Alemã para a Jade).
   * Não duplica: o que já existe na competência fica de fora e volta na resposta.
   * Se a responsável ainda não tiver acesso a alguma loja e quem lança pode editar usuários, o acesso é liberado.
   */
  async createBatch(actor: Actor, input: NewDeliveryBatch) {
    const unitIds = [...new Set(input.unitIds)];
    if (!unitIds.length) throw new DomainError('invalid', 'Escolha ao menos um estabelecimento.');
    if (unitIds.length > MAX_BULK) throw new DomainError('invalid', `Escolha no máximo ${MAX_BULK} estabelecimentos por vez.`);
    if (unitIds.some((id) => !actor.unitIds.includes(id))) {
      throw new DomainError('forbidden', 'Você não tem acesso a um ou mais estabelecimentos.');
    }
    const [units, type] = await Promise.all([
      this.prisma.unit.findMany({ where: { id: { in: unitIds } }, select: { id: true, code: true, name: true, active: true, responsibleId: true } }),
      this.prisma.obligationType.findUnique({ where: { id: input.obligationTypeId } }),
    ]);
    if (units.length !== unitIds.length || units.some((u) => !u.active)) {
      throw new DomainError('invalid', 'Há estabelecimento inválido ou inativo na seleção.');
    }
    if (!type?.active) throw new DomainError('invalid', 'Tipo de obrigação inválido ou inativo');
    const dueDate = input.dueDate || dueDateFor(type, { month: input.month, year: input.year });
    if (!dueDate) throw new DomainError('invalid', 'Este tipo não tem regra de prazo: informe o vencimento.');

    const existing = await this.prisma.delivery.findMany({
      where: { unitId: { in: unitIds }, obligationTypeId: type.id, competenceMonth: input.month, competenceYear: input.year },
      select: { unitId: true },
    });
    const taken = new Set(existing.map((e) => e.unitId));
    const toCreate = units.filter((u) => !taken.has(u.id));
    const skipped = units.filter((u) => taken.has(u.id)).map((u) => `${u.code} · ${u.name}`);

    // Responsável escolhida: precisa ter acesso às lojas (liberado aqui se quem lança pode editar usuários).
    let granted = 0;
    if (input.assigneeId) {
      const user = await this.prisma.user.findUnique({
        where: { id: input.assigneeId },
        select: { active: true, name: true, units: { select: { unitId: true } } },
      });
      if (!user?.active) throw new DomainError('invalid', 'Responsável inválido ou inativo');
      const access = new Set(user.units.map((u) => u.unitId));
      const missing = toCreate.filter((u) => !access.has(u.id)).map((u) => u.id);
      if (missing.length) {
        if (!actor.permissions.includes('users.update')) await this.checkAssignee(input.assigneeId, missing);
        granted = missing.length;
      }
    }

    await this.prisma.$transaction(async (tx) => {
      if (input.assigneeId && granted) {
        const user = await tx.user.findUniqueOrThrow({ where: { id: input.assigneeId }, select: { units: { select: { unitId: true } } } });
        const access = new Set(user.units.map((u) => u.unitId));
        await tx.userUnit.createMany({
          data: toCreate.filter((u) => !access.has(u.id)).map((u) => ({ userId: input.assigneeId!, unitId: u.id })),
          skipDuplicates: true,
        });
      }
      for (const u of toCreate) {
        await tx.delivery.create({
          data: {
            unitId: u.id,
            obligationTypeId: type.id,
            competenceMonth: input.month,
            competenceYear: input.year,
            dueDate: new Date(`${dueDate}T00:00:00Z`),
            assigneeId: input.assigneeId === undefined ? u.responsibleId : input.assigneeId,
            notes: input.notes ?? null,
            createdById: actor.id,
            history: { create: { fieldName: 'created', oldValue: null, newValue: 'NOT_STARTED', changedById: actor.id } },
          },
        });
      }
    });
    return { created: toCreate.length, skipped, granted };
  }

  /** POST /deliveries — entrega avulsa (ou lançamento de um tipo sem regra de prazo). */
  async create(actor: Actor, input: NewDelivery) {
    if (!actor.unitIds.includes(input.unitId)) throw new DomainError('forbidden', 'Você não tem acesso a este estabelecimento.');
    const [unit, type] = await Promise.all([
      this.prisma.unit.findUnique({ where: { id: input.unitId }, select: { active: true, responsibleId: true } }),
      this.prisma.obligationType.findUnique({ where: { id: input.obligationTypeId } }),
    ]);
    if (!unit?.active) throw new DomainError('invalid', 'Estabelecimento inválido ou inativo');
    if (!type?.active) throw new DomainError('invalid', 'Tipo de obrigação inválido ou inativo');

    const dueDate = input.dueDate || dueDateFor(type, { month: input.month, year: input.year });
    if (!dueDate) throw new DomainError('invalid', 'Este tipo não tem regra de prazo: informe o vencimento.');

    const dup = await this.prisma.delivery.findFirst({
      where: { unitId: input.unitId, obligationTypeId: input.obligationTypeId, competenceMonth: input.month, competenceYear: input.year },
      select: { id: true },
    });
    if (dup) throw new DomainError('conflict', 'Já existe esta entrega para o estabelecimento nesta competência.');

    const assigneeId = input.assigneeId === undefined ? unit.responsibleId : input.assigneeId;
    if (assigneeId) await this.checkAssignee(assigneeId, [input.unitId]);

    return this.prisma.delivery.create({
      data: {
        unitId: input.unitId,
        obligationTypeId: input.obligationTypeId,
        competenceMonth: input.month,
        competenceYear: input.year,
        dueDate: new Date(`${dueDate}T00:00:00Z`),
        assigneeId,
        notes: input.notes ?? null,
        createdById: actor.id,
        history: { create: { fieldName: 'created', oldValue: null, newValue: 'NOT_STARTED', changedById: actor.id } },
      },
      include: panelInclude,
    });
  }

  /**
   * POST /deliveries/generate — entregas da competência: estabelecimentos ativos × tipos que se aplicam.
   * Com dryRun, só a prévia (quantas serão criadas e o que fica de fora). Nunca duplica.
   */
  async generate(actor: Actor, competence: { month: number; year: number }, dryRun: boolean) {
    const [units, types, existing] = await Promise.all([
      this.prisma.unit.findMany({
        where: { id: { in: actor.unitIds }, active: true, company: { active: true, client: { active: true } } },
        select: { id: true, responsibleId: true },
      }),
      this.prisma.obligationType.findMany({ where: { active: true } }),
      this.prisma.delivery.findMany({
        where: { competenceMonth: competence.month, competenceYear: competence.year, unitId: { in: actor.unitIds } },
        select: { unitId: true, obligationTypeId: true },
      }),
    ]);
    const plan = planGeneration(units, types, new Set(existing.map((e) => generationKey(e.unitId, e.obligationTypeId))), competence);
    const result = {
      competence,
      toCreate: plan.toCreate.length,
      existing: plan.existing,
      withoutRule: plan.withoutRule,
      notApplicable: plan.notApplicable,
      created: 0,
    };
    if (dryRun || !plan.toCreate.length) return result;

    await this.prisma.$transaction(async (tx) => {
      for (const p of plan.toCreate) {
        await tx.delivery.create({
          data: {
            ...p,
            competenceMonth: competence.month,
            competenceYear: competence.year,
            dueDate: new Date(`${p.dueDate}T00:00:00Z`),
            createdById: actor.id,
            history: { create: { fieldName: 'created', oldValue: null, newValue: 'NOT_STARTED', changedById: actor.id } },
          },
        });
      }
    });
    return { ...result, created: plan.toCreate.length };
  }

  /** PATCH /deliveries/bulk — reatribui e/ou muda o status de várias entregas, com histórico em cada uma. */
  async bulkUpdate(actor: Actor, input: BulkUpdate) {
    const ids = [...new Set(input.ids)];
    if (!ids.length) throw new DomainError('invalid', 'Selecione ao menos uma entrega.');
    if (ids.length > MAX_BULK) throw new DomainError('invalid', `Selecione no máximo ${MAX_BULK} entregas por vez.`);
    if (input.assigneeId !== undefined && !actor.permissions.includes('deliveries.assign')) {
      throw new DomainError('forbidden', 'Seu perfil não permite atribuir responsáveis.');
    }
    if (input.status && !actor.permissions.includes('deliveries.update')) {
      throw new DomainError('forbidden', 'Seu perfil não permite alterar o status.');
    }

    const items = await this.prisma.delivery.findMany({
      where: { id: { in: ids }, unitId: { in: actor.unitIds } },
      include: { assignee: { select: { id: true, name: true } } },
    });
    if (items.length !== ids.length) throw new DomainError('not_found', 'Uma ou mais entregas não foram encontradas.');

    const assignee = input.assigneeId
      ? await this.checkAssignee(input.assigneeId, [...new Set(items.map((d) => d.unitId))])
      : null;

    let changed = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const d of items) {
        const data: Prisma.DeliveryUpdateInput = {};
        const history: { fieldName: string; oldValue: string | null; newValue: string | null }[] = [];
        if (input.assigneeId !== undefined && input.assigneeId !== d.assigneeId) {
          data.assignee = input.assigneeId ? { connect: { id: input.assigneeId } } : { disconnect: true };
          history.push({ fieldName: 'assignee', oldValue: d.assignee?.name ?? null, newValue: assignee?.name ?? null });
        }
        if (input.status && input.status !== d.status) {
          data.status = input.status;
          data.completedAt = input.status === 'COMPLETED' ? new Date() : null;
          history.push({ fieldName: 'status', oldValue: d.status, newValue: input.status });
        }
        if (!history.length) continue;
        changed++;
        await tx.delivery.update({ where: { id: d.id }, data });
        await tx.deliveryHistory.createMany({ data: history.map((h) => ({ ...h, deliveryId: d.id, changedById: actor.id })) });
      }
    });
    return { selected: ids.length, changed };
  }

  /** Texto do aviso do dia (para colar no WhatsApp do grupo): prazos de hoje, próximos e atrasos. */
  async dailyNotice(actor: Actor) {
    const today = todayInManaus();
    const [y, m] = today.split('-').map(Number);
    const until = new Date(`${today}T00:00:00Z`);
    until.setUTCDate(until.getUTCDate() + 7);
    const items = await this.prisma.delivery.findMany({
      where: { unitId: { in: actor.unitIds }, status: { not: 'COMPLETED' }, dueDate: { lte: until } },
      include: panelInclude,
      orderBy: [{ dueDate: 'asc' }],
    });
    const rows = deadlines(
      items.map((d) => ({ ...d, obligationName: d.obligationType.name, competence: competenceLabel(d) })),
      today,
    );
    const overdue = items.filter((d) => isOverdue(d, today));
    return {
      today,
      period: { month: m, year: y },
      todayDeadlines: rows.filter((r) => r.dueDate === today),
      upcoming: rows.filter((r) => r.dueDate > today),
      overdueByAssignee: countBy(overdue, (d) => d.assignee?.name ?? 'Sem responsável'),
      overdue: overdue.map((d) => ({
        unit: d.unit.name,
        obligation: d.obligationType.name,
        dueDate: toDateKey(d.dueDate),
        assignee: d.assignee?.name ?? null,
        days: -daysUntil(d.dueDate, today),
      })),
    };
  }
}
