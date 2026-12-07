import { Injectable } from '@nestjs/common';
import { Prisma, UnitKind } from '@prisma/client';
import { AuditModel } from './audit.model';
import { checkUnitCnpj } from './client-rules';
import { diff, DomainError, uniqueViolation } from './domain-error';
import { PrismaService } from './prisma.service';

export interface UnitFilters {
  search?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

/** Estabelecimento (CNPJ) de uma empresa cliente. */
export interface UnitInput {
  companyId: string;
  code: string;
  name: string;
  cnpj?: string | null;
  kind: UnitKind;
  responsibleId?: string | null;
  address?: string | null;
}

interface Actor {
  id: string;
  ip: string | null;
}

const include = {
  company: { select: { id: true, legalName: true, tradeName: true, cnpjRoot: true, client: { select: { id: true, name: true } } } },
  responsible: { select: { id: true, name: true } },
  _count: { select: { users: true, deliveries: true } },
} satisfies Prisma.UnitInclude;

export type UnitWithRelations = Prisma.UnitGetPayload<{ include: typeof include }>;

@Injectable()
export class UnitsModel {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditModel,
  ) {}

  async list(f: UnitFilters) {
    const digits = f.search?.replace(/[.\-/\s]/g, '').toUpperCase();
    const where: Prisma.UnitWhereInput = {
      active: f.active,
      OR: f.search
        ? [
            { name: { contains: f.search, mode: 'insensitive' } },
            { code: { contains: f.search, mode: 'insensitive' } },
            { cnpj: { contains: digits } },
            { company: { legalName: { contains: f.search, mode: 'insensitive' } } },
            { company: { tradeName: { contains: f.search, mode: 'insensitive' } } },
            { company: { client: { name: { contains: f.search, mode: 'insensitive' } } } },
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

  /** Lista enxuta para selects (vínculo usuário-estabelecimento, filtros), com o cliente para agrupar. */
  async options() {
    const units = await this.prisma.unit.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        cnpj: true,
        active: true,
        company: { select: { tradeName: true, legalName: true, client: { select: { name: true } } } },
      },
      orderBy: { code: 'asc' },
    });
    return units.map(({ company, ...u }) => ({
      ...u,
      clientName: company?.client.name ?? null,
      companyName: company ? (company.tradeName ?? company.legalName) : null,
    }));
  }

  /** Quem pode ser responsável por um estabelecimento: usuários ativos. */
  responsibleOptions() {
    return this.prisma.user.findMany({
      where: { active: true },
      select: { id: true, name: true, role: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async get(id: string) {
    const u = await this.prisma.unit.findUnique({ where: { id }, include });
    if (!u) throw new DomainError('not_found', 'Estabelecimento não encontrado');
    return u;
  }

  /** Valida empresa, CNPJ, matriz única e responsável. Devolve os dados prontos para gravar. */
  private async prepare(input: UnitInput, currentId?: string) {
    const company = await this.prisma.company.findUnique({ where: { id: input.companyId } });
    if (!company) throw new DomainError('invalid', 'Empresa não encontrada');

    const c = checkUnitCnpj(input.cnpj, company.cnpjRoot);
    if (!c.ok) throw new DomainError('invalid', c.error);

    if (input.kind === 'HEADQUARTERS') {
      const other = await this.prisma.unit.findFirst({
        where: { companyId: company.id, kind: 'HEADQUARTERS', id: currentId ? { not: currentId } : undefined },
        select: { code: true, name: true },
      });
      if (other) throw new DomainError('conflict', `Esta empresa já tem matriz: ${other.code} · ${other.name}`);
    }

    if (input.responsibleId) {
      const r = await this.prisma.user.findUnique({ where: { id: input.responsibleId }, select: { active: true } });
      if (!r?.active) throw new DomainError('invalid', 'Responsável precisa ser um usuário ativo');
    }

    return {
      data: { ...input, cnpj: c.cnpj, responsibleId: input.responsibleId ?? null },
      adoptRoot: c.adoptRoot ? { companyId: company.id, root: c.adoptRoot } : null,
    };
  }

  /**
   * Grava o estabelecimento. Efeitos junto, na mesma transação:
   * - empresa sem raiz passa a usar a raiz do primeiro CNPJ informado;
   * - o responsável ganha vínculo (acesso) ao estabelecimento, se ainda não tiver.
   */
  private async save(id: string | null, input: UnitInput) {
    const { data, adoptRoot } = await this.prepare(input, id ?? undefined);
    const duplicate = 'Já existe um estabelecimento com esse código ou CNPJ';
    return this.prisma
      .$transaction(async (tx) => {
        if (adoptRoot) {
          await tx.company.update({ where: { id: adoptRoot.companyId }, data: { cnpjRoot: adoptRoot.root } });
        }
        const unit = id
          ? await tx.unit.update({ where: { id }, data, include })
          : await tx.unit.create({ data, include });
        if (data.responsibleId) {
          await tx.userUnit.upsert({
            where: { userId_unitId: { userId: data.responsibleId, unitId: unit.id } },
            update: {},
            create: { userId: data.responsibleId, unitId: unit.id },
          });
        }
        return unit;
      })
      .catch((e) => uniqueViolation(e, duplicate));
  }

  async create(input: UnitInput, actor: Actor) {
    const unit = await this.save(null, input);
    await this.audit.log({
      userId: actor.id,
      action: 'CREATE',
      resourceType: 'UNIT',
      resourceId: unit.id,
      details: { ...input, cnpj: unit.cnpj },
      ip: actor.ip,
    });
    return unit;
  }

  async update(id: string, input: UnitInput, actor: Actor) {
    const before = await this.get(id);
    const unit = await this.save(id, input);
    const changes = diff(
      before as unknown as Record<string, unknown>,
      { ...input, cnpj: unit.cnpj } as unknown as Record<string, unknown>,
    );
    if (Object.keys(changes).length) {
      await this.audit.log({ userId: actor.id, action: 'UPDATE', resourceType: 'UNIT', resourceId: id, details: changes, ip: actor.ip });
    }
    return unit;
  }

  /** Estabelecimentos nunca são excluídos fisicamente: apenas ativados/inativados, preservando entregas e histórico. */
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
