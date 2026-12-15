import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Actor } from './delivery-rules';
import { todayInManaus, toDateKey } from './delivery-status.model';
import { PrismaService } from './prisma.service';
import { completedDay, countSituations, monthSpan, situationOf } from './report-rules';

const MAX_ROWS = 5000;
const MAX_MONTHS = 24;

export interface ReportFilters {
  /** Mês inicial do vencimento (AAAA-MM). */
  from: string;
  /** Mês final do vencimento (AAAA-MM). */
  to: string;
}

/**
 * Relatório de entregas por mês de vencimento.
 * Escopo: quem tem deliveries.view_all vê as entregas das filiais vinculadas;
 * os demais (auxiliares) veem as entregas atribuídas a si e as que criaram — mesma regra de "Minhas entregas".
 */
@Injectable()
export class ReportsModel {
  constructor(private readonly prisma: PrismaService) {}

  async deliveries(actor: Actor, f: ReportFilters) {
    if (f.from > f.to) throw new BadRequestException('O mês inicial deve ser antes do mês final.');
    const [fy, fm] = f.from.split('-').map(Number);
    const [ty, tm] = f.to.split('-').map(Number);
    if ((ty - fy) * 12 + (tm - fm) + 1 > MAX_MONTHS) {
      throw new BadRequestException(`Escolha no máximo ${MAX_MONTHS} meses por relatório.`);
    }

    const team = actor.permissions.includes('deliveries.view_all');
    const where: Prisma.DeliveryWhereInput = {
      dueDate: monthSpan(f.from, f.to),
      ...(team ? { unitId: { in: actor.unitIds } } : { OR: [{ assigneeId: actor.id }, { createdById: actor.id }] }),
    };

    const rows = await this.prisma.delivery.findMany({
      where,
      take: MAX_ROWS + 1,
      orderBy: [{ dueDate: 'asc' }, { obligationType: { name: 'asc' } }],
      select: {
        id: true,
        status: true,
        dueDate: true,
        forecastDate: true,
        completedAt: true,
        competenceMonth: true,
        competenceYear: true,
        notes: true,
        unit: {
          select: {
            id: true,
            code: true,
            name: true,
            cnpj: true,
            company: { select: { tradeName: true, legalName: true, client: { select: { name: true } } } },
          },
        },
        obligationType: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true } },
      },
    });

    const today = todayInManaus();
    const items = rows.slice(0, MAX_ROWS).map((d) => {
      const s = situationOf(d, today);
      return {
        id: d.id,
        client: d.unit.company?.client?.name ?? null,
        company: d.unit.company?.tradeName || d.unit.company?.legalName || null,
        unit: { id: d.unit.id, code: d.unit.code, name: d.unit.name, cnpj: d.unit.cnpj },
        obligation: d.obligationType,
        competence: `${String(d.competenceMonth).padStart(2, '0')}/${d.competenceYear}`,
        dueDate: toDateKey(d.dueDate),
        forecastDate: d.forecastDate ? toDateKey(d.forecastDate) : null,
        completedOn: completedDay(d.completedAt),
        status: d.status,
        situation: s.situation,
        daysLate: s.daysLate,
        assignee: d.assignee,
        notes: d.notes,
      };
    });

    const byAssignee = new Map<string, typeof items>();
    for (const i of items) {
      const k = i.assignee?.name ?? 'Sem responsável';
      byAssignee.set(k, [...(byAssignee.get(k) ?? []), i]);
    }

    return {
      today,
      from: f.from,
      to: f.to,
      scope: team ? ('team' as const) : ('mine' as const),
      truncated: rows.length > MAX_ROWS,
      summary: countSituations(items),
      byAssignee: team
        ? [...byAssignee.entries()]
            .map(([name, list]) => ({ name, ...countSituations(list) }))
            .sort((a, b) => b.overdue - a.overdue || a.name.localeCompare(b.name, 'pt-BR'))
        : [],
      items,
    };
  }
}
