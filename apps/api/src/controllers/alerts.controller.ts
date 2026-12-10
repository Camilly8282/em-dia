import { Controller, Get, Headers, Post, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { timingSafeEqual } from 'node:crypto';
import type { AuthUser } from '../models/auth.model';
import { AlertsModel } from '../models/alerts.model';
import { CurrentUser, Public, RequirePermissions } from './auth.guard';

/** Compara o segredo sem vazar o tamanho/tempo da comparação. */
function sameSecret(given: string | undefined, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(`Bearer ${expected}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

@ApiTags('alerts')
@Controller()
export class AlertsController {
  constructor(
    private readonly alerts: AlertsModel,
    private readonly config: ConfigService,
  ) {}

  /**
   * Chamado pelo agendamento da Vercel (vercel.json → crons), 1x por dia.
   * A Vercel envia `Authorization: Bearer <CRON_SECRET>`; sem o segredo, ninguém dispara e-mails.
   */
  @Public()
  @Get('cron/alerts')
  cron(@Headers('authorization') authorization?: string) {
    const secret = this.config.get<string>('CRON_SECRET');
    if (!secret || !sameSecret(authorization, secret)) throw new UnauthorizedException('Acesso negado.');
    return this.alerts.run();
  }

  /** Prévia para o admin: quem receberia o alerta de hoje e quantas demandas cada um, sem enviar. */
  @Get('admin/alerts/preview')
  @RequirePermissions('settings.manage')
  preview() {
    return this.alerts.run({ dryRun: true });
  }

  /** Envio manual pelo admin (mesmo que o automático de hoje já tenha saído). */
  @Post('admin/alerts/send')
  @RequirePermissions('settings.manage')
  send(@CurrentUser() me: AuthUser) {
    return this.alerts.run({ force: true, actorId: me.id });
  }
}
