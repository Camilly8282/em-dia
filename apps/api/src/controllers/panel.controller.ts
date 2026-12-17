import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { PanelModel } from '../models/panel.model';
import { PanelDeliveryView } from '../views/delivery.view';
import { CurrentUser, RequirePermissions } from './auth.guard';
import { ZodPipe } from './zod.pipe';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD');
const Status = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']);

const Period = z
  .object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
  })
  .refine((q) => (q.month === undefined) === (q.year === undefined), 'Informe mês e ano juntos');

const ListQuery = z
  .object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    clientId: z.uuid().optional(),
    unitId: z.uuid().optional(),
    obligationTypeId: z.uuid().optional(),
    assigneeId: z.union([z.uuid(), z.literal('none')]).optional(),
    status: z.enum(['OVERDUE', 'DUE_SOON', 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(10).max(200).default(50),
  })
  .refine((q) => (q.month === undefined) === (q.year === undefined), 'Informe mês e ano juntos');

const CreateBody = z.object({
  unitId: z.uuid('Escolha o estabelecimento'),
  obligationTypeId: z.uuid('Escolha a obrigação'),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  dueDate: isoDate.nullish(),
  assigneeId: z.uuid().nullish(),
  notes: z
    .string()
    .trim()
    .max(1000)
    .nullish()
    .transform((v) => v || null),
});

const BatchBody = CreateBody.omit({ unitId: true }).extend({
  unitIds: z.array(z.uuid()).min(1, 'Escolha ao menos um estabelecimento').max(500),
  // undefined = responsável padrão de cada estabelecimento; null = sem responsável.
  assigneeId: z.uuid().nullable().optional(),
});

const GenerateBody = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  dryRun: z.boolean().default(false),
});

const BulkBody = z
  .object({
    ids: z.array(z.uuid()).min(1, 'Selecione ao menos uma entrega').max(500),
    assigneeId: z.uuid().nullable().optional(),
    status: Status.optional(),
  })
  .refine((b) => b.assigneeId !== undefined || b.status !== undefined, 'Nada para atualizar');

/** Painel da coordenação e gestão das entregas (rotas do plano: /dashboard/* e /deliveries). */
@ApiTags('panel')
@Controller()
export class PanelController {
  constructor(private readonly panel: PanelModel) {}

  @Get('dashboard/summary')
  @RequirePermissions('deliveries.view_all')
  async summary(@Query(new ZodPipe(Period)) q: z.infer<typeof Period>, @CurrentUser() me: AuthUser) {
    const r = await this.panel.summary(me, q);
    return { ...r, attention: r.attention.map((d) => PanelDeliveryView.render(d, r.today)) };
  }

  @Get('dashboard/calendar')
  @RequirePermissions('deliveries.view_all')
  calendar(@Query(new ZodPipe(Period)) q: z.infer<typeof Period>, @CurrentUser() me: AuthUser) {
    return this.panel.calendar(me, q);
  }

  @Get('dashboard/notice')
  @RequirePermissions('deliveries.view_all')
  notice(@CurrentUser() me: AuthUser) {
    return this.panel.dailyNotice(me);
  }

  @Get('deliveries')
  @RequirePermissions('deliveries.view_all')
  async list(@Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>, @CurrentUser() me: AuthUser) {
    const r = await this.panel.list(me, q);
    return { ...r, items: r.items.map((d) => PanelDeliveryView.render(d, r.today)) };
  }

  @Get('deliveries/options')
  @RequirePermissions('deliveries.view_all')
  options(@CurrentUser() me: AuthUser) {
    return this.panel.options(me);
  }

  @Post('deliveries')
  @RequirePermissions('deliveries.view_all', 'deliveries.create')
  async create(@Body(new ZodPipe(CreateBody)) body: z.infer<typeof CreateBody>, @CurrentUser() me: AuthUser) {
    return PanelDeliveryView.render(await this.panel.create(me, body));
  }

  @Post('deliveries/batch')
  @RequirePermissions('deliveries.view_all', 'deliveries.create')
  createBatch(@Body(new ZodPipe(BatchBody)) body: z.infer<typeof BatchBody>, @CurrentUser() me: AuthUser) {
    return this.panel.createBatch(me, body);
  }

  @Post('deliveries/generate')
  @RequirePermissions('deliveries.view_all', 'deliveries.create')
  generate(@Body(new ZodPipe(GenerateBody)) body: z.infer<typeof GenerateBody>, @CurrentUser() me: AuthUser) {
    return this.panel.generate(me, { month: body.month, year: body.year }, body.dryRun);
  }

  /** POST (e não PATCH /deliveries/bulk) para não colidir com PATCH /deliveries/:id. */
  @Post('deliveries/bulk-update')
  @RequirePermissions('deliveries.view_all')
  bulk(@Body(new ZodPipe(BulkBody)) body: z.infer<typeof BulkBody>, @CurrentUser() me: AuthUser) {
    return this.panel.bulkUpdate(me, body);
  }
}
