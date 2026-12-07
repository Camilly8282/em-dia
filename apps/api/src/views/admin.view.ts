import type { AuditLog, ObligationType, Permission, Unit } from '@prisma/client';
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
  render(u: Unit & { _count?: { users: number; deliveries: number } }) {
    return {
      id: u.id,
      code: u.code,
      name: u.name,
      companyName: u.companyName,
      groupName: u.groupName,
      address: u.address,
      active: u.active,
      usersCount: u._count?.users ?? 0,
      deliveriesCount: u._count?.deliveries ?? 0,
      createdAt: iso(u.createdAt),
      updatedAt: iso(u.updatedAt),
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
