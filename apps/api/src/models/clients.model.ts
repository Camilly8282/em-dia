import { Injectable } from '@nestjs/common';
import { Prisma, TaxRegime } from '@prisma/client';
import { AuditModel } from './audit.model';
import { filterTree, parseCompanyRoot, type TreeFilters } from './client-rules';
import { diff, DomainError, uniqueViolation } from './domain-error';
import { PrismaService } from './prisma.service';

export interface ClientInput {
  name: string;
  notes?: string | null;
}

export interface CompanyInput {
  clientId: string;
  legalName: string;
  tradeName?: string | null;
  /** Raiz (8) ou CNPJ completo (14); vazio = "CNPJ a cadastrar". */
  cnpjRoot?: string | null;
  taxRegime: TaxRegime;
}

interface Actor {
  id: string;
  ip: string | null;
}

const treeInclude = {
  companies: {
    orderBy: [{ active: 'desc' }, { legalName: 'asc' }],
    include: {
      units: {
        orderBy: [{ kind: 'asc' }, { cnpj: 'asc' }, { code: 'asc' }],
        include: {
          responsible: { select: { id: true, name: true } },
          _count: { select: { users: true, deliveries: true } },
        },
      },
    },
  },
} satisfies Prisma.ClientInclude;

export type ClientTree = Prisma.ClientGetPayload<{ include: typeof treeInclude }>;

/** Cadastro de clientes do escritório e das empresas (raiz do CNPJ) de cada um. */
@Injectable()
export class ClientsModel {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditModel,
  ) {}

  /** Árvore cliente → empresas → estabelecimentos, já filtrada. O volume é pequeno (centenas de CNPJs). */
  async tree(f: TreeFilters) {
    const all = await this.prisma.client.findMany({
      include: treeInclude,
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
    return filterTree(all, f);
  }

  // ---------- Clientes ----------

  private async getClient(id: string) {
    const c = await this.prisma.client.findUnique({ where: { id } });
    if (!c) throw new DomainError('not_found', 'Cliente não encontrado');
    return c;
  }

  async createClient(input: ClientInput, actor: Actor) {
    const client = await this.prisma.client
      .create({ data: input })
      .catch((e) => uniqueViolation(e, `Já existe um cliente chamado ${input.name}`));
    await this.audit.log({ userId: actor.id, action: 'CREATE', resourceType: 'CLIENT', resourceId: client.id, details: input, ip: actor.ip });
    return client;
  }

  async updateClient(id: string, input: ClientInput, actor: Actor) {
    const before = await this.getClient(id);
    const client = await this.prisma.client
      .update({ where: { id }, data: input })
      .catch((e) => uniqueViolation(e, `Já existe um cliente chamado ${input.name}`));
    const changes = diff(before as unknown as Record<string, unknown>, input as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) {
      await this.audit.log({ userId: actor.id, action: 'UPDATE', resourceType: 'CLIENT', resourceId: id, details: changes, ip: actor.ip });
    }
    return client;
  }

  /** Inativar o cliente não mexe nas empresas nem nos CNPJs: só tira o cliente das listas de ativos. */
  async setClientStatus(id: string, active: boolean, actor: Actor) {
    const before = await this.getClient(id);
    if (before.active === active) return before;
    const client = await this.prisma.client.update({ where: { id }, data: { active } });
    await this.audit.log({
      userId: actor.id,
      action: active ? 'ACTIVATE' : 'DEACTIVATE',
      resourceType: 'CLIENT',
      resourceId: id,
      details: { name: client.name },
      ip: actor.ip,
    });
    return client;
  }

  // ---------- Empresas ----------

  private async getCompany(id: string) {
    const c = await this.prisma.company.findUnique({ where: { id }, include: { units: { select: { cnpj: true } } } });
    if (!c) throw new DomainError('not_found', 'Empresa não encontrada');
    return c;
  }

  private parseRoot(value: string | null | undefined) {
    const r = parseCompanyRoot(value);
    if (!r.ok) throw new DomainError('invalid', r.error);
    return r.root;
  }

  async createCompany(input: CompanyInput, actor: Actor) {
    await this.getClient(input.clientId);
    const data = { ...input, cnpjRoot: this.parseRoot(input.cnpjRoot) };
    const company = await this.prisma.company
      .create({ data })
      .catch((e) => uniqueViolation(e, 'Já existe uma empresa com essa raiz de CNPJ'));
    await this.audit.log({ userId: actor.id, action: 'CREATE', resourceType: 'COMPANY', resourceId: company.id, details: data, ip: actor.ip });
    return company;
  }

  async updateCompany(id: string, input: CompanyInput, actor: Actor) {
    const before = await this.getCompany(id);
    await this.getClient(input.clientId);
    const cnpjRoot = this.parseRoot(input.cnpjRoot);
    // A raiz não pode deixar de bater com os CNPJs já cadastrados nos estabelecimentos.
    const conflicting = before.units.filter((u) => u.cnpj && u.cnpj.slice(0, 8) !== cnpjRoot);
    if (conflicting.length) {
      throw new DomainError(
        'conflict',
        `A raiz não confere com ${conflicting.length} CNPJ(s) já cadastrado(s) nesta empresa. Corrija os estabelecimentos primeiro.`,
      );
    }
    const data = { ...input, cnpjRoot };
    const company = await this.prisma.company
      .update({ where: { id }, data })
      .catch((e) => uniqueViolation(e, 'Já existe uma empresa com essa raiz de CNPJ'));
    const { units: _units, ...plain } = before;
    const changes = diff(plain as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) {
      await this.audit.log({ userId: actor.id, action: 'UPDATE', resourceType: 'COMPANY', resourceId: id, details: changes, ip: actor.ip });
    }
    return company;
  }

  async setCompanyStatus(id: string, active: boolean, actor: Actor) {
    const before = await this.getCompany(id);
    if (before.active === active) return before;
    const company = await this.prisma.company.update({ where: { id }, data: { active } });
    await this.audit.log({
      userId: actor.id,
      action: active ? 'ACTIVATE' : 'DEACTIVATE',
      resourceType: 'COMPANY',
      resourceId: id,
      details: { legalName: company.legalName },
      ip: actor.ip,
    });
    return company;
  }
}
