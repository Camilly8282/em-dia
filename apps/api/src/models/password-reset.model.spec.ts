import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { AuthModel } from './auth.model';
import { PasswordResetModel } from './password-reset.model';

const jwt = new JwtService({ secret: 'segredo-de-teste-com-mais-de-32-caracteres' });

async function setup(opts: { configured?: boolean } = {}) {
  const user = {
    id: 'u1',
    name: 'Ana Souza',
    email: 'ana@gmail.com',
    active: true,
    passwordHash: await AuthModel.hashPassword('SenhaAntiga1'),
    mustChangePassword: true,
    passwordChangedAt: null as Date | null,
  };
  const sent: { to: string; text: string }[] = [];
  const prisma = {
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) =>
        where.id === user.id || where.email === user.email ? { ...user } : null,
      update: async ({ data }: { data: Partial<typeof user> }) => Object.assign(user, data),
    },
  };
  const mailer = {
    configured: () => opts.configured ?? true,
    send: async (m: { to: string; text: string }) => void sent.push(m),
  };
  const audit = { log: async () => undefined };
  const config = { get: () => 'https://em-dia.test' };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const model = new PasswordResetModel(prisma as any, jwt, mailer as any, audit as any, config as any);
  const tokenFrom = () => decodeURIComponent(/token=([^\s]+)/.exec(sent[0].text)![1]);
  return { model, user, sent, tokenFrom, prisma };
}

describe('esqueci minha senha', () => {
  it('envia o link e permite criar a nova senha uma única vez', async () => {
    const { model, user, sent, tokenFrom } = await setup();
    await model.request('ana@gmail.com', '1.1.1.1');
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('ana@gmail.com');

    const token = tokenFrom();
    await expect(model.reset(token, 'NovaSenha2026', null)).resolves.toEqual({ ok: true });
    expect(user.mustChangePassword).toBe(false);
    expect(user.passwordChangedAt).toBeInstanceOf(Date);

    // O mesmo link não funciona de novo (a senha mudou).
    await expect(model.reset(token, 'OutraSenha2027', null)).rejects.toThrow(/expirou ou já foi usado/);
  });

  it('não revela se o e-mail existe e não envia nada para e-mail desconhecido', async () => {
    const { model, sent } = await setup();
    await expect(model.request('ninguem@gmail.com', '1.1.1.1')).resolves.toEqual({ configured: true });
    expect(sent).toHaveLength(0);
  });

  it('recusa senha fraca e token de sessão comum', async () => {
    const { model, tokenFrom } = await setup();
    await model.request('ana@gmail.com', '1.1.1.1');
    await expect(model.reset(tokenFrom(), 'curta', null)).rejects.toThrow(/8 caracteres/);
    const session = await jwt.signAsync({ sub: 'u1' });
    await expect(model.reset(session, 'NovaSenha2026', null)).rejects.toThrow(/expirou ou já foi usado/);
  });

  it('o link de nova senha nunca vale como sessão de login', async () => {
    const { model, tokenFrom, prisma } = await setup();
    await model.request('ana@gmail.com', '1.1.1.1');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const auth = new AuthModel(prisma as any, jwt);
    await expect(auth.fromToken(tokenFrom())).resolves.toBeNull();
  });

  it('limita pedidos repetidos', async () => {
    const { model } = await setup();
    for (let i = 0; i < 3; i++) await model.request('ana@gmail.com', `ip-${i}`);
    await expect(model.request('ana@gmail.com', 'ip-9')).rejects.toThrow(/Muitos pedidos/);
  });
});
