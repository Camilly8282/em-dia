import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditModel } from './audit.model';
import { diff, DomainError, uniqueViolation } from './domain-error';
import { ADMIN_ROLE } from './permissions.catalog';
import { PrismaService } from './prisma.service';

export interface RoleInput {
  name: string;
  description?: string | null;
}

interface Actor {
  id: string;
  ip: string | null;
}

const include = {
  permissions: { include: { permission: { select: { key: true } } } },
  _count: { select: { users: true } },
} satisfies Prisma.RoleInclude;

export type RoleWithRelations = Prisma.RoleGetPayload<{ include: typeof include }>;

@Injectable()
export class RolesModel {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditModel,
  ) {}

  list() {
    return this.prisma.role.findMany({ include, orderBy: { name: 'asc' } });
  }

  permissionsCatalog() {
    return this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { key: 'asc' }] });
  }

  async get(id: string) {
    const r = await this.prisma.role.findUnique({ where: { id }, include });
    if (!r) throw new DomainError('not_found', 'Perfil não encontrado');
    return r;
  }

  private assertEditable(role: { name: string }) {
    if (role.name === ADMIN_ROLE) {
      throw new DomainError('invalid', 'O perfil ADMIN é do sistema e sempre possui todas as permissões');
    }
  }

  async create(input: RoleInput, actor: Actor) {
    const role = await this.prisma.role
      .create({ data: { name: input.name.toUpperCase(), description: input.description }, include })
      .catch((e) => uniqueViolation(e, 'Já existe um perfil com este nome'));
    await this.audit.log({
      userId: actor.id,
      action: 'CREATE',
      resourceType: 'ROLE',
      resourceId: role.id,
      details: { name: role.name },
      ip: actor.ip,
    });
    return role;
  }

  async update(id: string, input: RoleInput, actor: Actor) {
    const before = await this.get(id);
    this.assertEditable(before);
    const data = { name: input.name.toUpperCase(), description: input.description ?? null };
    if (data.name === ADMIN_ROLE) throw new DomainError('invalid', 'Nome reservado ao perfil do sistema');
    const role = await this.prisma.role
      .update({ where: { id }, data, include })
      .catch((e) => uniqueViolation(e, 'Já existe um perfil com este nome'));
    const changes = diff({ name: before.name, description: before.description }, data);
    if (Object.keys(changes).length) {
      await this.audit.log({
        userId: actor.id,
        action: 'UPDATE',
        resourceType: 'ROLE',
        resourceId: id,
        details: changes,
        ip: actor.ip,
      });
    }
    return role;
  }

  /** Substitui o conjunto de permissões do perfil e registra o que entrou e o que saiu. */
  async setPermissions(id: string, keys: string[], actor: Actor) {
    const before = await this.get(id);
    this.assertEditable(before);
    const wanted = [...new Set(keys)];
    const perms = await this.prisma.permission.findMany({ where: { key: { in: wanted } } });
    if (perms.length !== wanted.length) throw new DomainError('invalid', 'Uma ou mais permissões não existem');

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId: id } }),
      this.prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: id, permissionId: p.id })) }),
    ]);
    const old = before.permissions.map((p) => p.permission.key);
    const added = wanted.filter((k) => !old.includes(k));
    const removed = old.filter((k) => !wanted.includes(k));
    if (added.length || removed.length) {
      await this.audit.log({
        userId: actor.id,
        action: 'PERMISSION_CHANGE',
        resourceType: 'ROLE',
        resourceId: id,
        details: { role: before.name, added, removed },
        ip: actor.ip,
      });
    }
    return this.get(id);
  }
}
