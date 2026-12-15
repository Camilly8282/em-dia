import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'node:crypto';
import { PasswordResetEmailView } from '../views/password-reset-email.view';
import { isDeliverableEmail } from './alert-rules';
import { AuditModel } from './audit.model';
import { AuthModel, passwordProblems } from './auth.model';
import { DomainError } from './domain-error';
import { MailerService } from './mailer.service';
import { PrismaService } from './prisma.service';

const RESET_MINUTES = 30;
const PURPOSE = 'password-reset';
const MAX_REQUESTS = 3;
const WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_APP_URL = 'https://em-dia-six.vercel.app';

/** Impressão digital da senha atual: o link deixa de valer assim que a senha muda (uso único). */
/** e-mail mascarado para os logs: ca***@gmail.com */
const mask = (email: string) => email.replace(/^(.{2}).*(@.*)$/, '$1***$2');

const fingerprint = (passwordHash: string) => createHash('sha256').update(passwordHash).digest('hex').slice(0, 24);

/**
 * "Esqueci minha senha": link por e-mail, válido por 30 minutos e uma única vez.
 * Sem tabela nova: o link é um token assinado com JWT_SECRET, com finalidade própria
 * (não serve como sessão) e preso à senha atual.
 */
@Injectable()
export class PasswordResetModel {
  private readonly log = new Logger(PasswordResetModel.name);
  private readonly requests = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mailer: MailerService,
    private readonly audit: AuditModel,
    private readonly config: ConfigService,
  ) {}

  private tooMany(key: string) {
    const now = Date.now();
    const e = this.requests.get(key);
    if (!e || e.resetAt <= now) {
      this.requests.set(key, { count: 1, resetAt: now + WINDOW_MS });
      return false;
    }
    e.count++;
    return e.count > MAX_REQUESTS;
  }

  /**
   * Pede o link. Responde sempre igual (não revela se o e-mail existe).
   * @returns se o envio de e-mail está configurado (para a tela avisar quando não estiver).
   */
  async request(email: string, ip: string | null) {
    const configured = this.mailer.configured();
    if (this.tooMany(`ip|${ip ?? 'unknown'}`) || this.tooMany(`email|${email}`)) {
      throw new DomainError('rate_limited', 'Muitos pedidos. Aguarde alguns minutos e tente novamente.');
    }
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Para a pessoa a resposta é sempre igual; nos logs da Vercel fica o motivo (e-mail mascarado).
    if (!configured) {
      this.log.warn('Pedido de nova senha sem envio: e-mail (SMTP) não configurado.');
      return { configured };
    }
    if (!user?.active || !isDeliverableEmail(user.email)) {
      this.log.warn(`Pedido de nova senha para ${mask(email)}: e-mail sem acesso ativo no sistema, nada enviado.`);
      return { configured };
    }

    const token = await this.jwt.signAsync(
      { sub: user.id, purpose: PURPOSE, fp: fingerprint(user.passwordHash) },
      { expiresIn: `${RESET_MINUTES}m` },
    );
    const appUrl = (this.config.get<string>('APP_URL') || DEFAULT_APP_URL).replace(/\/$/, '');
    const link = `${appUrl}/redefinir-senha?token=${encodeURIComponent(token)}`;
    try {
      await this.mailer.send({ to: user.email, ...PasswordResetEmailView.render(user.name, link, RESET_MINUTES) });
      this.log.warn(`Link de nova senha enviado para ${mask(user.email)}.`);
      await this.audit.log({ userId: user.id, action: 'PASSWORD_RESET_REQUEST', resourceType: 'AUTH', resourceId: user.id, ip });
    } catch (e) {
      this.log.error(`Falha ao enviar o link de nova senha para ${mask(user.email)}: ${(e as Error).message}`);
    }
    return { configured };
  }

  /** Define a nova senha a partir do link. Encerra as sessões abertas (passwordChangedAt). */
  async reset(token: string, newPassword: string, ip: string | null) {
    const invalid = () => new DomainError('invalid', 'Este link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".');
    let payload: { sub: string; purpose?: string; fp?: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw invalid();
    }
    if (payload.purpose !== PURPOSE || !payload.fp) throw invalid();
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user?.active || fingerprint(user.passwordHash) !== payload.fp) throw invalid();

    const problems = passwordProblems(newPassword, user.email);
    if (problems.length) throw new DomainError('invalid', problems.join('; '));

    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await AuthModel.hashPassword(newPassword), mustChangePassword: false, passwordChangedAt: new Date() },
    });
    await this.audit.log({
      userId: user.id,
      action: 'PASSWORD_CHANGE',
      resourceType: 'USER',
      resourceId: user.id,
      details: { name: user.name, via: 'link por e-mail' },
      ip,
    });
    return { ok: true };
  }
}
