import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomInt } from 'node:crypto';
import { DomainError } from './domain-error';
import { PrismaService } from './prisma.service';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  permissions: string[];
  unitIds: string[];
}

export const SESSION_COOKIE = 'emdia_session';
export const SESSION_HOURS = 8;

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

@Injectable()
export class AuthModel {
  /** Limite de tentativas de login por IP + e-mail (memória do processo). */
  private readonly attempts = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  static hashPassword(plain: string) {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  /** Senha temporária legível (sem caracteres ambíguos), exibida uma única vez ao administrador. */
  static temporaryPassword(length = 12) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    return Array.from({ length }, () => chars[randomInt(chars.length)]).join('');
  }

  private checkRateLimit(key: string) {
    const now = Date.now();
    const entry = this.attempts.get(key);
    if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
      throw new DomainError('rate_limited', 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.');
    }
  }

  private registerFailure(key: string) {
    const now = Date.now();
    const entry = this.attempts.get(key);
    if (!entry || entry.resetAt <= now) this.attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    else entry.count++;
  }

  /**
   * Valida credenciais. Em caso de falha devolve `ok: false` (com o id, se o e-mail existir,
   * só para auditoria interna) — o controller responde com mensagem genérica.
   */
  async login(
    email: string,
    password: string,
    ip: string,
  ): Promise<{ ok: true; token: string; user: AuthUser } | { ok: false; userId?: string }> {
    const key = `${ip}|${email.toLowerCase()}`;
    this.checkRateLimit(key);
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const valid = !!user?.active && (await argon2.verify(user.passwordHash, password).catch(() => false));
    const loaded = valid ? await this.loadUser(user!.id) : null;
    if (!loaded) {
      this.registerFailure(key);
      return { ok: false, userId: user?.id };
    }
    this.attempts.delete(key);
    const token = await this.jwt.signAsync({ sub: loaded.id }, { expiresIn: `${SESSION_HOURS}h` });
    return { ok: true, token, user: loaded };
  }

  /** Lê o token e recarrega o usuário do banco (desativação vale na hora). */
  async fromToken(token: string): Promise<AuthUser | null> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token);
      return await this.loadUser(payload.sub);
    } catch {
      return null;
    }
  }

  async loadUser(id: string): Promise<AuthUser | null> {
    const u = await this.prisma.user.findUnique({
      where: { id },
      include: {
        role: { include: { permissions: { include: { permission: true } } } },
        units: { select: { unitId: true } },
      },
    });
    if (!u || !u.active) return null;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      roleId: u.roleId,
      roleName: u.role.name,
      permissions: u.role.permissions.map((rp) => rp.permission.key),
      unitIds: u.units.map((x) => x.unitId),
    };
  }
}
