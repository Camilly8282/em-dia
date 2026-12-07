import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { ClientsModel } from '../models/clients.model';
import { ClientTreeView } from '../views/admin.view';
import { ClientIp, CurrentUser, RequirePermissions } from './auth.guard';
import { zBoolQuery, ZodPipe } from './zod.pipe';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const TaxRegime = z.enum(['SIMPLES_NACIONAL', 'LUCRO_PRESUMIDO', 'LUCRO_REAL']);

const TreeQuery = z.object({
  search: z.string().trim().max(100).optional(),
  active: zBoolQuery,
  taxRegime: TaxRegime.optional(),
});

const ClientBody = z.object({
  name: z.string().trim().min(2, 'Informe o nome do cliente').max(120),
  notes: optionalText(1000),
});

const CompanyBody = z.object({
  clientId: z.uuid('Escolha o cliente'),
  legalName: z.string().trim().min(2, 'Informe a razão social').max(160),
  tradeName: optionalText(120),
  cnpjRoot: optionalText(20),
  taxRegime: TaxRegime,
});

const StatusBody = z.object({ active: z.boolean() });

/**
 * Clientes do escritório e suas empresas. Usa as permissões do módulo "units"
 * (Clientes e CNPJs), que também cobrem os estabelecimentos.
 */
@ApiTags('admin/clients')
@Controller('admin')
export class AdminClientsController {
  constructor(private readonly clients: ClientsModel) {}

  @Get('clients/tree')
  @RequirePermissions('units.view')
  async tree(@Query(new ZodPipe(TreeQuery)) q: z.infer<typeof TreeQuery>) {
    return (await this.clients.tree(q)).map(ClientTreeView.render);
  }

  @Post('clients')
  @RequirePermissions('units.create')
  async createClient(
    @Body(new ZodPipe(ClientBody)) b: z.infer<typeof ClientBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ClientTreeView.client(await this.clients.createClient(b, { id: me.id, ip }));
  }

  @Patch('clients/:id')
  @RequirePermissions('units.update')
  async updateClient(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ClientBody)) b: z.infer<typeof ClientBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ClientTreeView.client(await this.clients.updateClient(id, b, { id: me.id, ip }));
  }

  @Patch('clients/:id/status')
  @RequirePermissions('units.deactivate')
  async clientStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(StatusBody)) b: z.infer<typeof StatusBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ClientTreeView.client(await this.clients.setClientStatus(id, b.active, { id: me.id, ip }));
  }

  @Post('companies')
  @RequirePermissions('units.create')
  async createCompany(
    @Body(new ZodPipe(CompanyBody)) b: z.infer<typeof CompanyBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ClientTreeView.company(await this.clients.createCompany(b, { id: me.id, ip }));
  }

  @Patch('companies/:id')
  @RequirePermissions('units.update')
  async updateCompany(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(CompanyBody)) b: z.infer<typeof CompanyBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ClientTreeView.company(await this.clients.updateCompany(id, b, { id: me.id, ip }));
  }

  @Patch('companies/:id/status')
  @RequirePermissions('units.deactivate')
  async companyStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(StatusBody)) b: z.infer<typeof StatusBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ClientTreeView.company(await this.clients.setCompanyStatus(id, b.active, { id: me.id, ip }));
  }
}
