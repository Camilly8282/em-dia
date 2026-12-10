import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AlertEmailView } from '../views/alert-email.view';
import { buildDigests, countKinds, type Coordinator, type Recipient } from './alert-rules';
import { AuditModel } from './audit.model';
import { todayInManaus } from './delivery-status.model';
import { MailerService } from './mailer.service';
import { DUE_SOON_DAYS } from './panel-rules';
import { PrismaService } from './prisma.service';

const VIEW_ALL = 'deliveries.view_all';
const DEFAULT_APP_URL = 'https://em-dia-six.vercel.app';

export interface AlertRunOptions {
  /** Só monta e mostra quem receberia; não envia nada. */
  dryRun?: boolean;
  /** Envia mesmo que o alerta de hoje já tenha saído (botão "Enviar agora" do admin). */
  force?: boolean;
  /** Quem disparou manualmente (para a auditoria); vazio = agendamento automático. */
  actorId?: string | null;
}

/** Alertas diários por e-mail: demandas atrasadas, que vencem hoje e nos próximos dias. */
@Injectable()
export class AlertsModel {
  private readonly log = new Logger(AlertsModel.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    private readonly audit: AuditModel,
    private readonly config: ConfigService,
  ) {}

  private appUrl() {
    return this.config.get<string>('APP_URL') || DEFAULT_APP_URL;
  }

  /** Já saiu o alerta automático/manual de hoje? Evita e-mail duplicado se o agendamento rodar duas vezes. */
  private async alreadySent(today: string) {
    const n = await this.prisma.auditLog.count({
      where: { action: 'ALERT_EMAIL', resourceType: 'ALERT', resourceId: today },
    });
    return n > 0;
  }

  private async collect(today: string) {
    const until = new Date(`${today}T00:00:00Z`);
    until.setUTCDate(until.getUTCDate() + DUE_SOON_DAYS);

    const [deliveries, users] = await Promise.all([
      this.prisma.delivery.findMany({
        where: { status: { not: 'COMPLETED' }, dueDate: { lte: until } },
        select: {
          id: true,
          status: true,
          dueDate: true,
          assigneeId: true,
          unitId: true,
          competenceMonth: true,
          competenceYear: true,
          unit: { select: { name: true } },
          obligationType: { select: { name: true } },
          assignee: { select: { name: true } },
        },
      }),
      this.prisma.user.findMany({
        where: { active: true },
        select: {
          id: true,
          name: true,
          email: true,
          units: { select: { unitId: true } },
          role: { select: { permissions: { select: { permission: { select: { key: true } } } } } },
        },
      }),
    ]);

    const sources = deliveries.map((d) => ({
      id: d.id,
      status: d.status,
      dueDate: d.dueDate,
      assigneeId: d.assigneeId,
      assigneeName: d.assignee?.name ?? null,
      unitId: d.unitId,
      unitName: d.unit.name,
      obligation: d.obligationType.name,
      competence: `${String(d.competenceMonth).padStart(2, '0')}/${d.competenceYear}`,
    }));
    const assignees: Recipient[] = users.map((u) => ({ id: u.id, name: u.name, email: u.email }));
    const coordinators: Coordinator[] = users
      .filter((u) => u.role.permissions.some((p) => p.permission.key === VIEW_ALL))
      .map((u) => ({ id: u.id, name: u.name, email: u.email, unitIds: u.units.map((x) => x.unitId) }));

    return buildDigests(sources, assignees, coordinators, today);
  }

  async run(opts: AlertRunOptions = {}) {
    const today = todayInManaus();
    const digests = await this.collect(today);
    const recipients = digests.map((d) => ({
      name: d.recipient.name,
      email: d.recipient.email,
      audience: d.audience,
      ...countKinds(d.items),
      total: d.items.length,
    }));
    const base = { today, configured: this.mailer.configured(), recipients };

    if (opts.dryRun) return { ...base, status: 'preview' as const, sent: 0, failed: [] as string[] };
    if (!this.mailer.configured()) {
      this.log.warn('Alertas não enviados: e-mail (SMTP) não configurado.');
      return { ...base, status: 'not_configured' as const, sent: 0, failed: [] as string[] };
    }
    if (!opts.force && (await this.alreadySent(today))) {
      return { ...base, status: 'already_sent' as const, sent: 0, failed: [] as string[] };
    }

    let sent = 0;
    const failed: string[] = [];
    for (const d of digests) {
      try {
        await this.mailer.send({ to: d.recipient.email, ...AlertEmailView.render(d, today, this.appUrl()) });
        sent++;
      } catch (e) {
        failed.push(d.recipient.email);
        this.log.error(`Falha ao enviar alerta para ${d.recipient.email}: ${(e as Error).message}`);
      }
    }

    await this.audit.log({
      userId: opts.actorId ?? null,
      action: 'ALERT_EMAIL',
      resourceType: 'ALERT',
      resourceId: today,
      details: { automatic: !opts.actorId, sent, failed, recipients: recipients.map((r) => r.email) },
    });

    return { ...base, status: 'sent' as const, sent, failed };
  }
}
