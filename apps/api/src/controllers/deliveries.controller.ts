import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { DeliveriesModel } from '../models/deliveries.model';
import { PanelModel } from '../models/panel.model';
import { DeliveryView } from '../views/delivery.view';
import { CurrentUser, RequirePermissions } from './auth.guard';
import { ZodPipe } from './zod.pipe';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD');

const MyQuery = z
  .object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    scope: z.enum(['mine', 'team']).default('mine'),
    unitId: z.uuid().optional(),
    obligationTypeId: z.uuid().optional(),
    assigneeId: z.uuid().optional(),
  })
  .refine((q) => (q.month === undefined) === (q.year === undefined), 'Informe mês e ano juntos');

/** Atividade criada pela própria colaboradora: fica atribuída a ela. */
const OwnBody = z.object({
  unitId: z.uuid('Escolha o estabelecimento'),
  obligationTypeId: z.uuid('Escolha a obrigação'),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
  dueDate: isoDate.nullish(),
  notes: z
    .string()
    .trim()
    .max(1000)
    .nullish()
    .transform((v) => v || null),
});

const UpdateBody = z
  .object({
    status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']).optional(),
    forecastDate: isoDate.nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(1000)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v || null)),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), 'Nada para atualizar');

/**
 * Entregas. Não usam @RequirePermissions fixo: a visibilidade depende de ser o responsável
 * ou ter deliveries.view_all nas filiais vinculadas — regra aplicada na Model.
 */
@ApiTags('deliveries')
@Controller()
export class DeliveriesController {
  constructor(
    private readonly deliveries: DeliveriesModel,
    private readonly panel: PanelModel,
  ) {}

  /**
   * A colaboradora lança uma atividade própria (fica como responsável).
   * Mesmas validações da entrega criada pela coordenação: estabelecimento vinculado, obrigação ativa, sem duplicar.
   */
  @Post('my-deliveries')
  @RequirePermissions('deliveries.update')
  async createOwn(@Body(new ZodPipe(OwnBody)) body: z.infer<typeof OwnBody>, @CurrentUser() me: AuthUser) {
    const d = await this.panel.create(me, { ...body, assigneeId: me.id });
    return { id: d.id };
  }

  @Get('dashboard/my-deliveries')
  async my(@Query(new ZodPipe(MyQuery)) q: z.infer<typeof MyQuery>, @CurrentUser() me: AuthUser) {
    const r = await this.deliveries.myDeliveries(me, q);
    return { ...r, items: r.items.map((d) => DeliveryView.render(d, r.today)) };
  }

  @Patch('deliveries/:id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(UpdateBody)) body: z.infer<typeof UpdateBody>,
    @CurrentUser() me: AuthUser,
  ) {
    return DeliveryView.render(await this.deliveries.update(id, me, body));
  }

  @Get('deliveries/:id/history')
  async history(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return (await this.deliveries.history(id, me)).map(DeliveryView.history);
  }
}
