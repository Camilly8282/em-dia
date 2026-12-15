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
  mustChangePassword: boolean;
}

export const SESSION_COOKIE = 'emdia_session';
export const SESSION_HOURS = 8;

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

/**
 * Política de senha. Retorna a lista de problemas (vazia = senha aceita).
 * Exportada para ser testada e reutilizada na validação do controller.
 */
export function passwordProblems(password: string, email?: string): string[] {
  const problems: string[] = [];
  if (password.length < 8) problems.push('Use pelo menos 8 caracteres');
  if (password.length > 128) problems.push('Use no máximo 128 caracteres');
  if (!/[A-Za-zÀ-ÿ]/.test(password)) problems.push('Inclua ao menos uma letra');
  if (!/\d/.test(password)) problems.push('Inclua ao menos um número');
  const login = email?.split('@')[0]?.toLowerCase();
  if (login && login.length >= 3 && password.toLowerCase().includes(login)) {
    problems.push('Não use o seu e-mail na senha');
  }
  return problems;
}

@Injectable()
export class AuthModel {
  /** Limite de tentativas por chave (login: IP + e-mail; troca de senha: usuário). Memória do processo. */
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
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const chars = letters + digits;
    const out = Array.from({ length }, () => chars[randomInt(chars.length)]);
    // Garante letra e número para atender à própria política de senha.
    out[randomInt(length)] = digits[randomInt(digits.length)];
    if (!out.some((c) => letters.includes(c))) out[0] = letters[randomInt(letters.length)];
    return out.join('');
  }

  private checkRateLimit(key: string, message: string) {
    const now = Date.now();
    const entry = this.attempts.get(key);
    if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
      throw new DomainError('rate_limited', message);
    }
  }

  private registerFailure(key: string) {
    const now = Date.now();
    const entry = this.attempts.get(key);
    if (!entry || entry.resetAt <= now) this.attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    else entry.count++;
  }

  private issueToken(userId: string) {
    return this.jwt.signAsync({ sub: userId }, { expiresIn: `${SESSION_HOURS}h` });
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
    const key = `login|${ip}|${email.toLowerCase()}`;
    this.checkRateLimit(key, 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.');
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const valid = !!user?.active && (await argon2.verify(user.passwordHash, password).catch(() => false));
    const loaded = valid ? await this.loadUser(user!.id) : null;
    if (!loaded) {
      this.registerFailure(key);
      return { ok: false, userId: user?.id };
    }
    this.attempts.delete(key);
    return { ok: true, token: await this.issueToken(loaded.id), user: loaded };
  }

  /**
   * Troca a senha do próprio usuário. Exige a senha atual, encerra as outras sessões
   * (tokens emitidos antes da troca deixam de valer) e devolve um token novo para a sessão atual.
   */
  async changePassword(userId: string, current: string, next: string) {
    const key = `change|${userId}`;
    this.checkRateLimit(key, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.active) throw new DomainError('forbidden', 'Usuário inativo');

    if (!(await argon2.verify(user.passwordHash, current).catch(() => false))) {
      this.registerFailure(key);
      throw new DomainError('invalid', 'A senha atual está incorreta');
    }
    this.attempts.delete(key);
    if (current === next) throw new DomainError('invalid', 'A nova senha precisa ser diferente da atual');
    const problems = passwordProblems(next, user.email);
    if (problems.length) throw new DomainError('invalid', problems.join('; '));

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await AuthModel.hashPassword(next),
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
    });
    return { token: await this.issueToken(userId), user: (await this.loadUser(userId))! };
  }

  /** Lê o token e recarrega o usuário do banco (desativação e troca de senha valem na hora). */
  async fromToken(token: string): Promise<AuthUser | null> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; iat: number; purpose?: string }>(token);
      // Tokens com finalidade própria (ex.: link de nova senha) nunca valem como sessão.
      if (payload.purpose) return null;
      return await this.loadUser(payload.sub, payload.iat);
    } catch {
      return null;
    }
  }

  /** @param issuedAt `iat` do token (segundos); se anterior à última troca de senha, a sessão é recusada. */
  async loadUser(id: string, issuedAt?: number): Promise<AuthUser | null> {
    const u = await this.prisma.user.findUnique({
      where: { id },
      include: {
        role: { include: { permissions: { include: { permission: true } } } },
        units: { select: { unitId: true } },
      },
    });
    if (!u || !u.active) return null;
    if (issuedAt !== undefined && u.passwordChangedAt && issuedAt < Math.floor(u.passwordChangedAt.getTime() / 1000)) {
      return null;
    }
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      roleId: u.roleId,
      roleName: u.role.name,
      permissions: u.role.permissions.map((rp) => rp.permission.key),
      unitIds: u.units.map((x) => x.unitId),
      mustChangePassword: u.mustChangePassword,
    };
  }
}
