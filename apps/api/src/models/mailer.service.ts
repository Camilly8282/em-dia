import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Envio de e-mail por SMTP (Gmail, Outlook, Zoho, Resend etc.).
 * Configuração só por variáveis de ambiente — nunca no código:
 *   SMTP_HOST, SMTP_PORT (465 = SSL; 587 = STARTTLS), SMTP_USER, SMTP_PASS, MAIL_FROM (opcional).
 */
@Injectable()
export class MailerService {
  private readonly log = new Logger(MailerService.name);
  private transporter?: Transporter;

  constructor(private readonly config: ConfigService) {}

  configured(): boolean {
    return Boolean(this.config.get('SMTP_HOST') && this.config.get('SMTP_USER') && this.config.get('SMTP_PASS'));
  }

  /** Remetente exibido; por padrão o próprio usuário SMTP com o nome do sistema. */
  from(): string {
    return this.config.get<string>('MAIL_FROM') || `Em Dia · Denise Rocha <${this.config.get<string>('SMTP_USER')}>`;
  }

  private transport(): Transporter {
    if (!this.transporter) {
      const port = Number(this.config.get('SMTP_PORT') ?? 465);
      this.transporter = createTransport({
        host: this.config.get<string>('SMTP_HOST'),
        port,
        secure: port === 465,
        auth: { user: this.config.get<string>('SMTP_USER'), pass: this.config.get<string>('SMTP_PASS') },
      });
    }
    return this.transporter;
  }

  async send(mail: Mail): Promise<void> {
    if (!this.configured()) throw new Error('E-mail não configurado (SMTP_HOST, SMTP_USER e SMTP_PASS).');
    await this.transport().sendMail({ from: this.from(), ...mail });
    this.log.log(`Alerta enviado para ${mail.to}`);
  }
}
