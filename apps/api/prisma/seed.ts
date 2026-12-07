/**
 * Seed de desenvolvimento: permissões, perfis padrão e dados FICTÍCIOS.
 * Idempotente — pode rodar várias vezes. Não usar dados reais aqui.
 *
 * A senha dos usuários de teste vem de SEED_ADMIN_PASSWORD (.env).
 */
import { PrismaClient, Recurrence } from '@prisma/client';
import * as argon2 from 'argon2';
import { ADMIN_ROLE, DEFAULT_ROLES, PERMISSIONS } from '../src/models/permissions.catalog';

const prisma = new PrismaClient();

const UNITS = [
  { code: 'F001', name: 'Matriz Centro', companyName: 'Empresa Exemplo Ltda', groupName: 'Grupo Exemplo' },
  { code: 'F002', name: 'Filial Zona Sul', companyName: 'Empresa Exemplo Ltda', groupName: 'Grupo Exemplo' },
  { code: 'F003', name: 'Filial Zona Leste', companyName: 'Empresa Exemplo Ltda', groupName: 'Grupo Exemplo' },
  { code: 'F004', name: 'Loja Shopping Norte', companyName: 'Exemplo Comércio S.A.', groupName: 'Marca Teste' },
  { code: 'F005', name: 'Centro de Distribuição', companyName: 'Exemplo Comércio S.A.', groupName: 'Marca Teste' },
];

/** Regras de prazo de exemplo — validar com o fiscal antes de usar em produção. */
const OBLIGATIONS: { name: string; description: string; dueDay: number; dueMonthOffset: number; recurrence: Recurrence }[] = [
  { name: 'Fechamento de entrada', description: 'Conferência e fechamento das notas de entrada', dueDay: 5, dueMonthOffset: 1, recurrence: 'MONTHLY' },
  { name: 'Fechamento de saída', description: 'Conferência e fechamento das notas de saída', dueDay: 5, dueMonthOffset: 1, recurrence: 'MONTHLY' },
  { name: 'DAM', description: 'Documento de Arrecadação Municipal', dueDay: 10, dueMonthOffset: 1, recurrence: 'MONTHLY' },
  { name: 'ISSQN', description: 'Imposto Sobre Serviços', dueDay: 10, dueMonthOffset: 1, recurrence: 'MONTHLY' },
  { name: 'Imposto ICMS', description: 'Apuração e recolhimento do ICMS', dueDay: 15, dueMonthOffset: 1, recurrence: 'MONTHLY' },
  { name: 'SPED Fiscal', description: 'Escrituração Fiscal Digital (EFD ICMS/IPI)', dueDay: 20, dueMonthOffset: 1, recurrence: 'MONTHLY' },
];

const USERS = [
  { name: 'Administrador Teste', email: 'admin@emdia.local', role: ADMIN_ROLE, units: UNITS.map((u) => u.code) },
  { name: 'Coordenação Teste', email: 'coordenacao@emdia.local', role: 'COORDINATOR', units: ['F001', 'F002', 'F003'] },
  { name: 'Auxiliar Teste 1', email: 'auxiliar1@emdia.local', role: 'ASSISTANT', units: ['F001', 'F002'] },
  { name: 'Auxiliar Teste 2', email: 'auxiliar2@emdia.local', role: 'ASSISTANT', units: ['F003'] },
];

async function main() {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('Defina SEED_ADMIN_PASSWORD (mínimo 8 caracteres) no .env antes de rodar a seed.');
  }

  // 1. Permissões: sincroniza com o catálogo do código.
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: p.key },
      update: { module: p.module, description: p.description },
      create: { ...p },
    });
  }
  await prisma.permission.deleteMany({ where: { key: { notIn: PERMISSIONS.map((p) => p.key) } } });
  const allPerms = await prisma.permission.findMany();
  const permId = new Map(allPerms.map((p) => [p.key, p.id]));

  // 2. Perfis padrão. ADMIN sempre recebe todas; os demais só na criação (para não desfazer ajustes feitos na tela).
  for (const r of DEFAULT_ROLES) {
    const existing = await prisma.role.findUnique({ where: { name: r.name } });
    const role = existing ?? (await prisma.role.create({ data: { name: r.name, description: r.description } }));
    if (!existing || r.name === ADMIN_ROLE) {
      await prisma.rolePermission.createMany({
        data: r.permissions.map((k) => ({ roleId: role.id, permissionId: permId.get(k)! })),
        skipDuplicates: true,
      });
    }
  }

  // 3. Filiais e tipos de obrigação fictícios.
  for (const u of UNITS) {
    await prisma.unit.upsert({ where: { code: u.code }, update: {}, create: u });
  }
  for (const o of OBLIGATIONS) {
    await prisma.obligationType.upsert({ where: { name: o.name }, update: {}, create: o });
  }

  // 4. Usuários de teste (criados só se ainda não existirem).
  const hash = await argon2.hash(password, { type: argon2.argon2id });
  const units = await prisma.unit.findMany();
  for (const u of USERS) {
    if (await prisma.user.findUnique({ where: { email: u.email } })) continue;
    const role = await prisma.role.findUniqueOrThrow({ where: { name: u.role } });
    await prisma.user.create({
      data: {
        name: u.name,
        email: u.email,
        passwordHash: hash,
        roleId: role.id,
        units: { create: units.filter((x) => u.units.includes(x.code)).map((x) => ({ unitId: x.id })) },
      },
    });
  }

  console.log(`Seed concluída: ${PERMISSIONS.length} permissões, ${DEFAULT_ROLES.length} perfis, ${UNITS.length} filiais, ${OBLIGATIONS.length} obrigações, ${USERS.length} usuários de teste.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
