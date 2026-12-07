import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditModel } from './audit.model';
import { AuthModel } from './auth.model';
import { diff, DomainError, uniqueViolation } from './domain-error';
import { ADMIN_ROLE } from './permissions.catalog';
import { PrismaService } from './prisma.service';

export interface UserFilters {
  search?: string;
  roleId?: string;
  unitId?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface UserInput {
  name: string;
  email: string;
  roleId: string;
  active?: boolean;
  unitIds: string[];
}

interface Actor {
  id: string;
  ip: string | null;
}

const include = {
  role: { select: { id: true, name: true } },
  units: { include: { unit: { select: { id: true, code: true, name: true, active: true } } } },
} satisfies Prisma.UserInclude;

export type UserWithRelations = Prisma.UserGetPayload<{ include: typeof include }>;

@Injectable()
export class UsersModel {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditModel,
  ) {}

  async list(f: UserFilters) {
    const where: Prisma.UserWhereInput = {
      roleId: f.roleId,
      active: f.active,
      units: f.unitId ? { some: { unitId: f.unitId } } : undefined,
      OR: f.search
        ? [
            { name: { contains: f.search, mode: 'insensitive' } },
            { email: { contains: f.search, mode: 'insensitive' } },
          ]
        : undefined,
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        include,
        orderBy: [{ active: 'desc' }, { name: 'asc' }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
    ]);
    return { total, items };
  }

  async get(id: string) {
    const u = await this.prisma.user.findUnique({ where: { id }, include });
    if (!u) throw new DomainError('not_found', 'Usuário não encontrado');
    return u;
  }

  private async assertRoleAndUnits(roleId: string, unitIds: string[]) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new DomainError('invalid', 'Perfil inválido');
    if (unitIds.length) {
      const found = await this.prisma.unit.count({ where: { id: { in: unitIds } } });
      if (found !== new Set(unitIds).size) throw new DomainError('invalid', 'Uma ou mais filiais não existem');
    }
    return role;
  }

  /** Quantos administradores ativos existem, excluindo um usuário específico. */
  private activeAdminsExcept(userId: string) {
    return this.prisma.user.count({ where: { active: true, role: { name: ADMIN_ROLE }, id: { not: userId } } });
  }

  /** Cria o usuário com senha temporária, devolvida uma única vez para o administrador repassar. */
  async create(input: UserInput, actor: Actor) {
    await this.assertRoleAndUnits(input.roleId, input.unitIds);
    const temporaryPassword = AuthModel.temporaryPassword();
    const user = await this.prisma.user
      .create({
        data: {
          name: input.name,
          email: input.email,
          roleId: input.roleId,
          active: input.active ?? true,
          passwordHash: await AuthModel.hashPassword(temporaryPassword),
          mustChangePassword: true,
          units: { create: [...new Set(input.unitIds)].map((unitId) => ({ unitId })) },
        },
        include,
      })
      .catch((e) => uniqueViolation(e, 'Já existe um usuário com este e-mail'));
    await this.audit.log({
      userId: actor.id,
      action: 'CREATE',
      resourceType: 'USER',
      resourceId: user.id,
      details: { name: user.name, email: user.email, role: user.role.name, unitIds: input.unitIds },
      ip: actor.ip,
    });
    return { user, temporaryPassword };
  }

  async update(id: string, input: UserInput, actor: Actor) {
    const before = await this.get(id);
    const role = await this.assertRoleAndUnits(input.roleId, input.unitIds);
    if (before.role.name === ADMIN_ROLE && role.name !== ADMIN_ROLE && before.active) {
      if ((await this.activeAdminsExcept(id)) === 0) {
        throw new DomainError('invalid', 'Não é possível remover o perfil do último administrador ativo');
      }
    }
    const unitIds = [...new Set(input.unitIds)];
    const user = await this.prisma
      .$transaction(async (tx) => {
        await tx.userUnit.deleteMany({ where: { userId: id, unitId: { notIn: unitIds } } });
        await tx.userUnit.createMany({ data: unitIds.map((unitId) => ({ userId: id, unitId })), skipDuplicates: true });
        return tx.user.update({
          where: { id },
          data: { name: input.name, email: input.email, roleId: input.roleId },
          include,
        });
      })
      .catch((e) => uniqueViolation(e, 'Já existe um usuário com este e-mail'));

    const changes = diff(
      { name: before.name, email: before.email, role: before.role.name, unitIds: before.units.map((u) => u.unitId).sort() },
      { name: user.name, email: user.email, role: user.role.name, unitIds: [...unitIds].sort() },
    );
    if (Object.keys(changes).length) {
      await this.audit.log({
        userId: actor.id,
        action: changes.role ? 'PERMISSION_CHANGE' : 'UPDATE',
        resourceType: 'USER',
        resourceId: id,
        details: changes,
        ip: actor.ip,
      });
    }
    return user;
  }

  async setStatus(id: string, active: boolean, actor: Actor) {
    const before = await this.get(id);
    if (before.active === active) return before;
    if (!active) {
      if (id === actor.id) throw new DomainError('invalid', 'Você não pode desativar o próprio usuário');
      if (before.role.name === ADMIN_ROLE && (await this.activeAdminsExcept(id)) === 0) {
        throw new DomainError('invalid', 'Não é possível desativar o último administrador ativo');
      }
    }
    const user = await this.prisma.user.update({ where: { id }, data: { active }, include });
    await this.audit.log({
      userId: actor.id,
      action: active ? 'ACTIVATE' : 'DEACTIVATE',
      resourceType: 'USER',
      resourceId: id,
      details: { name: user.name },
      ip: actor.ip,
    });
    return user;
  }

  /** Gera nova senha temporária. A anterior deixa de funcionar imediatamente. */
  async resetPassword(id: string, actor: Actor) {
    const user = await this.get(id);
    const temporaryPassword = AuthModel.temporaryPassword();
    await this.prisma.user.update({
      where: { id },
      // Senha temporária: obriga a troca no próximo acesso e encerra as sessões abertas.
      data: {
        passwordHash: await AuthModel.hashPassword(temporaryPassword),
        mustChangePassword: true,
        passwordChangedAt: new Date(),
      },
    });
    await this.audit.log({
      userId: actor.id,
      action: 'PASSWORD_RESET',
      resourceType: 'USER',
      resourceId: id,
      details: { name: user.name },
      ip: actor.ip,
    });
    return { temporaryPassword };
  }
}
