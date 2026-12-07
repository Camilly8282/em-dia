import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { ObligationTypesModel } from '../models/obligation-types.model';
import { ObligationTypeView } from '../views/admin.view';
import { ClientIp, CurrentUser, RequirePermissions } from './auth.guard';
import { zBoolQuery, ZodPipe } from './zod.pipe';

const ListQuery = z.object({ search: z.string().trim().max(100).optional(), active: zBoolQuery });

const ObligationBody = z.object({
  name: z.string().trim().min(2, 'Informe o nome').max(80),
  description: z
    .string()
    .trim()
    .max(255)
    .nullish()
    .transform((v) => v || null),
  dueDay: z.number().int().min(1, 'Dia entre 1 e 31').max(31, 'Dia entre 1 e 31').nullable().default(null),
  dueMonthOffset: z.number().int().min(0).max(12).default(1),
  recurrence: z.enum(['MONTHLY', 'QUARTERLY', 'ANNUAL']).default('MONTHLY'),
});

const StatusBody = z.object({ active: z.boolean() });

@ApiTags('obligation-types')
@Controller('obligation-types')
export class ObligationTypesController {
  constructor(private readonly obligations: ObligationTypesModel) {}

  /** Leitura liberada a qualquer usuário autenticado (usado em filtros e formulários de entrega). */
  @Get()
  async list(@Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>) {
    return (await this.obligations.list(q)).map(ObligationTypeView.render);
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return ObligationTypeView.render(await this.obligations.get(id));
  }

  @Post()
  @RequirePermissions('obligations.manage')
  async create(
    @Body(new ZodPipe(ObligationBody)) body: z.infer<typeof ObligationBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ObligationTypeView.render(await this.obligations.create(body, { id: me.id, ip }));
  }

  @Patch(':id')
  @RequirePermissions('obligations.manage')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ObligationBody)) body: z.infer<typeof ObligationBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ObligationTypeView.render(await this.obligations.update(id, body, { id: me.id, ip }));
  }

  @Patch(':id/status')
  @RequirePermissions('obligations.manage')
  async status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(StatusBody)) body: z.infer<typeof StatusBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
  ) {
    return ObligationTypeView.render(await this.obligations.setStatus(id, body.active, { id: me.id, ip }));
  }
}
