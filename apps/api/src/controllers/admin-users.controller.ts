import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { UsersModel } from '../models/users.model';
import { PageView, UserView } from '../views/admin.view';
import { ClientIp, CurrentUser, RequirePermissions } from './auth.guard';
import { zBoolQuery, ZodPipe, zPage } from './zod.pipe';

const ListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  roleId: z.uuid().optional(),
  unitId: z.uuid().optional(),
  active: zBoolQuery,
  ...zPage,
});

const UserBody = z.object({
  name: z.string().trim().min(2, 'Informe o nome').max(120),
  email: z.email('E-mail inválido').transform((e) => e.toLowerCase()),
  roleId: z.uuid('Selecione o perfil'),
  active: z.boolean().optional(),
  unitIds: z.array(z.uuid()).max(500).default([]),
});

const StatusBody = z.object({ active: z.boolean() });
const UnitsBody = z.object({ unitIds: z.array(z.uuid()).max(500) });

@ApiTags('admin/users')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersModel) {}

  @Get()
  @RequirePermissions('users.view')
  async list(@Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>) {
    return PageView.render(await this.users.list(q), q, UserView.render);
  }

  @Get(':id')
  @RequirePermissions('users.view')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return UserView.render(await this.users.get(id));
  }

  /** Cria o usuário e devolve a senha temporária uma única vez. */
  @Post()
  @RequirePermissions('users.create')
  async create(
    @Body(new ZodPipe(UserBody)) body: z.infer<typeof UserBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    const { user, temporaryPassword } = await this.users.create(body, { id: me.id, ip });
    return { user: UserView.render(user), temporaryPassword };
  }

  @Patch(':id')
  @RequirePermissions('users.update')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(UserBody)) body: z.infer<typeof UserBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return UserView.render(await this.users.update(id, body, { id: me.id, ip }));
  }

  @Patch(':id/status')
  @RequirePermissions('users.deactivate')
  async status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(StatusBody)) body: z.infer<typeof StatusBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return UserView.render(await this.users.setStatus(id, body.active, { id: me.id, ip }));
  }

  @Put(':id/units')
  @RequirePermissions('users.update')
  async units(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(UnitsBody)) body: z.infer<typeof UnitsBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    const u = await this.users.get(id);
    return UserView.render(
      await this.users.update(
        id,
        { name: u.name, email: u.email, roleId: u.roleId, unitIds: body.unitIds },
        { id: me.id, ip },
      ),
    );
  }

  @Post(':id/reset-password')
  @RequirePermissions('users.update')
  resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return this.users.resetPassword(id, { id: me.id, ip });
  }
}
