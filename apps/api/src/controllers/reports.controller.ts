import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../models/auth.model';
import { ReportsModel } from '../models/reports.model';
import { CurrentUser, RequireAnyPermission } from './auth.guard';
import { ZodPipe } from './zod.pipe';

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês no formato AAAA-MM');

const ReportQuery = z.object({ from: month, to: month });

@ApiTags('reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsModel) {}

  /**
   * Relatório de entregas por mês de vencimento.
   * Liberado para quem vê relatórios (coordenação) e para quem atualiza entregas (auxiliares);
   * o escopo (equipe x só as próprias) é decidido na Model.
   */
  @Get('deliveries')
  @RequireAnyPermission('reports.view', 'deliveries.update')
  deliveries(@Query(new ZodPipe(ReportQuery)) q: z.infer<typeof ReportQuery>, @CurrentUser() me: AuthUser) {
    return this.reports.deliveries(me, q);
  }
}
