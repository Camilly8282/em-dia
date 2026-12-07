import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { RolesModel } from '../models/roles.model';
import { RoleView } from '../views/admin.view';
import { ClientIp, CurrentUser, RequireAnyPermission, RequirePermissions } from './auth.guard';
import { ZodPipe } from './zod.pipe';

const RoleBody = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe o nome')
    .max(40)
    .regex(/^[A-Za-z0-9_ -]+$/, 'Use letras, números, espaço, _ ou -'),
  description: z
    .string()
    .trim()
    .max(255)
    .nullish()
    .transform((v) => v || null),
});

const PermissionsBody = z.object({ permissions: z.array(z.string().max(60)).max(200) });

@ApiTags('admin/roles')
@Controller('admin')
export class AdminRolesController {
  constructor(private readonly roles: RolesModel) {}

  @Get('roles')
  @RequireAnyPermission('roles.view', 'users.view')
  async list() {
    return (await this.roles.list()).map(RoleView.render);
  }

  @Get('roles/:id')
  @RequirePermissions('roles.view')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return RoleView.render(await this.roles.get(id));
  }

  @Post('roles')
  @RequirePermissions('roles.manage')
  async create(
    @Body(new ZodPipe(RoleBody)) body: z.infer<typeof RoleBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return RoleView.render(await this.roles.create(body, { id: me.id, ip }));
  }

  @Patch('roles/:id')
  @RequirePermissions('roles.manage')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(RoleBody)) body: z.infer<typeof RoleBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return RoleView.render(await this.roles.update(id, body, { id: me.id, ip }));
  }

  @Put('roles/:id/permissions')
  @RequirePermissions('roles.manage')
  async setPermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(PermissionsBody)) body: z.infer<typeof PermissionsBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return RoleView.render(await this.roles.setPermissions(id, body.permissions, { id: me.id, ip }));
  }

  @Get('permissions')
  @RequirePermissions('roles.view')
  async permissions() {
    return (await this.roles.permissionsCatalog()).map(RoleView.permission);
  }
}
