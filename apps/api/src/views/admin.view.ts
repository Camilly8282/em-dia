import type { AuditLog, Client, Company, ObligationType, Permission } from '@prisma/client';
import type { ClientTree } from '../models/clients.model';
import type { UnitWithRelations } from '../models/units.model';
import type { RoleWithRelations } from '../models/roles.model';
import type { UserWithRelations } from '../models/users.model';

const iso = (d: Date) => d.toISOString();

/** Presenters da área administrativa. Nunca expõem hash de senha. */
export const UserView = {
  render(u: UserWithRelations) {
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      active: u.active,
      pendingPasswordChange: u.mustChangePassword,
      role: u.role,
      units: u.units.map((x) => x.unit),
      createdAt: iso(u.createdAt),
      updatedAt: iso(u.updatedAt),
    };
  },
};

export const UnitView = {
  render(u: UnitWithRelations) {
    return {
      id: u.id,
      code: u.code,
      name: u.name,
      cnpj: u.cnpj,
      kind: u.kind,
      company: u.company
        ? { id: u.company.id, legalName: u.company.legalName, tradeName: u.company.tradeName, cnpjRoot: u.company.cnpjRoot }
        : null,
      client: u.company?.client ?? null,
      responsible: u.responsible,
      address: u.address,
      active: u.active,
      usersCount: u._count.users,
      deliveriesCount: u._count.deliveries,
      createdAt: iso(u.createdAt),
      updatedAt: iso(u.updatedAt),
    };
  },
};

/** Árvore cliente → empresas → estabelecimentos (tela Clientes e CNPJs). */
export const ClientTreeView = {
  render(c: ClientTree) {
    const companies = c.companies.map((co) => ({
      id: co.id,
      legalName: co.legalName,
      tradeName: co.tradeName,
      cnpjRoot: co.cnpjRoot,
      taxRegime: co.taxRegime,
      active: co.active,
      units: co.units.map((u) => ({
        id: u.id,
        code: u.code,
        name: u.name,
        cnpj: u.cnpj,
        kind: u.kind,
        responsible: u.responsible,
        address: u.address,
        active: u.active,
        usersCount: u._count.users,
        deliveriesCount: u._count.deliveries,
      })),
    }));
    return {
      id: c.id,
      name: c.name,
      notes: c.notes,
      active: c.active,
      companies,
      unitsCount: companies.reduce((n, co) => n + co.units.length, 0),
    };
  },
  client(c: Client) {
    return { id: c.id, name: c.name, notes: c.notes, active: c.active, updatedAt: iso(c.updatedAt) };
  },
  company(c: Company) {
    return {
      id: c.id,
      clientId: c.clientId,
      legalName: c.legalName,
      tradeName: c.tradeName,
      cnpjRoot: c.cnpjRoot,
      taxRegime: c.taxRegime,
      active: c.active,
      updatedAt: iso(c.updatedAt),
    };
  },
};

export const RoleView = {
  render(r: RoleWithRelations) {
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      system: r.name === 'ADMIN',
      permissions: r.permissions.map((p) => p.permission.key).sort(),
      usersCount: r._count.users,
      updatedAt: iso(r.updatedAt),
    };
  },
  permission(p: Permission) {
    return { key: p.key, module: p.module, description: p.description };
  },
};

export const ObligationTypeView = {
  render(o: ObligationType & { _count?: { deliveries: number } }) {
    return {
      id: o.id,
      name: o.name,
      description: o.description,
      dueDay: o.dueDay,
      dueMonthOffset: o.dueMonthOffset,
      recurrence: o.recurrence,
      active: o.active,
      deliveriesCount: o._count?.deliveries ?? 0,
      updatedAt: iso(o.updatedAt),
    };
  },
};

export const AuditView = {
  render(a: AuditLog & { user: { id: string; name: string; email: string } | null }) {
    return {
      id: a.id,
      action: a.action,
      resourceType: a.resourceType,
      resourceId: a.resourceId,
      details: a.details,
      ipAddress: a.ipAddress,
      user: a.user,
      createdAt: iso(a.createdAt),
    };
  },
};

export const PageView = {
  render<T, R>(page: { total: number; items: T[] }, f: { page: number; pageSize: number }, map: (t: T) => R) {
    return { total: page.total, page: f.page, pageSize: f.pageSize, items: page.items.map(map) };
  },
};
