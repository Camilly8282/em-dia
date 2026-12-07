import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { UnitsModel } from '../models/units.model';
import { PageView, UnitView } from '../views/admin.view';
import { ClientIp, CurrentUser, RequireAnyPermission, RequirePermissions } from './auth.guard';
import { zBoolQuery, ZodPipe, zPage } from './zod.pipe';

const ListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  active: zBoolQuery,
  ...zPage,
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const UnitBody = z.object({
  companyId: z.uuid('Escolha a empresa'),
  code: z
    .string()
    .trim()
    .min(1, 'Informe o código')
    .max(20)
    .transform((c) => c.toUpperCase()),
  name: z.string().trim().min(2, 'Informe o nome').max(120),
  cnpj: optionalText(20),
  kind: z.enum(['HEADQUARTERS', 'BRANCH', 'DISTRIBUTION_CENTER']).default('BRANCH'),
  responsibleId: z.uuid().nullish().transform((v) => v ?? null),
  address: optionalText(255),
});

const StatusBody = z.object({ active: z.boolean() });

@ApiTags('admin/units')
@Controller('admin/units')
export class AdminUnitsController {
  constructor(private readonly units: UnitsModel) {}

  @Get()
  @RequirePermissions('units.view')
  async list(@Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>) {
    return PageView.render(await this.units.list(q), q, UnitView.render);
  }

  /** Lista enxuta para selects (ex.: vincular filiais a um usuário). */
  @Get('options')
  @RequireAnyPermission('units.view', 'users.view')
  options() {
    return this.units.options();
  }

  /** Usuários ativos que podem ser responsáveis por um estabelecimento. */
  @Get('responsible-options')
  @RequireAnyPermission('units.create', 'units.update')
  async responsibleOptions() {
    return (await this.units.responsibleOptions()).map((u) => ({ id: u.id, name: u.name, role: u.role.name }));
  }

  @Get(':id')
  @RequirePermissions('units.view')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return UnitView.render(await this.units.get(id));
  }

  @Post()
  @RequirePermissions('units.create')
  async create(
    @Body(new ZodPipe(UnitBody)) body: z.infer<typeof UnitBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return UnitView.render(await this.units.create(body, { id: me.id, ip }));
  }

  @Patch(':id')
  @RequirePermissions('units.update')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(UnitBody)) body: z.infer<typeof UnitBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return UnitView.render(await this.units.update(id, body, { id: me.id, ip }));
  }

  @Patch(':id/status')
  @RequirePermissions('units.deactivate')
  async status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(StatusBody)) body: z.infer<typeof StatusBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return UnitView.render(await this.units.setStatus(id, body.active, { id: me.id, ip }));
  }

  /** "Excluir" uma filial = inativar. Nunca remove fisicamente (preserva entregas e histórico). */
  @Delete(':id')
  @RequirePermissions('units.deactivate')
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser, @ClientIp() ip: string | null) {
    return UnitView.render(await this.units.setStatus(id, false, { id: me.id, ip }));
  }
}
