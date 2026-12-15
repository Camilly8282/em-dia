/**
 * Seed de desenvolvimento: permissões, perfis padrão e dados FICTÍCIOS.
 * Idempotente — pode rodar várias vezes. Não usar dados reais aqui.
 *
 * A senha dos usuários de teste vem de SEED_ADMIN_PASSWORD (.env).
 */
import { DeliveryStatus, PrismaClient, Recurrence, TaxRegime, UnitKind } from '@prisma/client';
import * as argon2 from 'argon2';
import { buildCnpj } from '../src/models/cnpj';
import { defaultCompetence } from '../src/models/delivery-rules';
import { todayInManaus } from '../src/models/delivery-status.model';
import { dueDateFor } from '../src/models/due-date.model';
import { ADMIN_ROLE, DEFAULT_ROLES, PERMISSIONS } from '../src/models/permissions.catalog';

const prisma = new PrismaClient();

/**
 * Carteira FICTÍCIA do escritório: clientes → empresas → estabelecimentos.
 * As raízes 11.222.333 e 11.444.777 são exemplos clássicos de documentação, não empresas reais.
 */
const CLIENTS: {
  name: string;
  companies: {
    legalName: string;
    tradeName: string;
    cnpjRoot: string | null;
    taxRegime: TaxRegime;
    units: { code: string; name: string; order: string | null; kind: UnitKind }[];
  }[];
}[] = [
  {
    name: 'Grupo Exemplo',
    companies: [
      {
        legalName: 'Empresa Exemplo Ltda',
        tradeName: 'Exemplo',
        cnpjRoot: '11222333',
        taxRegime: 'LUCRO_REAL',
        units: [
          { code: 'F001', name: 'Matriz Centro', order: '1', kind: 'HEADQUARTERS' },
          { code: 'F002', name: 'Filial Zona Sul', order: '2', kind: 'BRANCH' },
          { code: 'F003', name: 'Filial Zona Leste', order: '3', kind: 'BRANCH' },
        ],
      },
    ],
  },
  {
    name: 'Marca Teste',
    companies: [
      {
        legalName: 'Exemplo Comércio S.A.',
        tradeName: 'Marca Teste',
        cnpjRoot: '11444777',
        taxRegime: 'LUCRO_PRESUMIDO',
        units: [
          { code: 'F004', name: 'Loja Shopping Norte', order: '1', kind: 'HEADQUARTERS' },
          { code: 'F005', name: 'Centro de Distribuição', order: '2', kind: 'DISTRIBUTION_CENTER' },
        ],
      },
    ],
  },
  {
    name: 'Padaria Modelo',
    companies: [
      {
        legalName: 'Padaria Modelo ME',
        tradeName: 'Padaria Modelo',
        cnpjRoot: null, // "CNPJ a cadastrar"
        taxRegime: 'SIMPLES_NACIONAL',
        units: [{ code: 'S001', name: 'Padaria Modelo', order: null, kind: 'HEADQUARTERS' }],
      },
    ],
  },
];

const UNITS = CLIENTS.flatMap((c) => c.companies.flatMap((co) => co.units));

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

  // SEED_EXEMPLOS=0 (produção): só permissões, perfis e obrigações; nada de empresas, usuários ou entregas fictícias.
  const exemplos = process.env.SEED_EXEMPLOS !== '0';

  // 3. Filiais e tipos de obrigação fictícios.
  for (const c of exemplos ? CLIENTS : []) {
    const client = await prisma.client.upsert({ where: { name: c.name }, update: {}, create: { name: c.name } });
    for (const co of c.companies) {
      // Procura pela raiz ou pelo nome (a migração criou empresas só com o nome).
      const existing = await prisma.company.findFirst({
        where: { OR: [...(co.cnpjRoot ? [{ cnpjRoot: co.cnpjRoot }] : []), { clientId: client.id, legalName: co.legalName }] },
      });
      // Só completa o que estiver vazio: não desfaz ajustes feitos na tela.
      const company = existing
        ? await prisma.company.update({
            where: { id: existing.id },
            data: {
              tradeName: existing.tradeName ?? co.tradeName,
              cnpjRoot: existing.cnpjRoot ?? co.cnpjRoot,
              taxRegime: existing.cnpjRoot ? existing.taxRegime : co.taxRegime,
            },
          })
        : await prisma.company.create({
            data: { clientId: client.id, legalName: co.legalName, tradeName: co.tradeName, cnpjRoot: co.cnpjRoot, taxRegime: co.taxRegime },
          });
      for (const u of co.units) {
        const cnpj = co.cnpjRoot && u.order ? buildCnpj(co.cnpjRoot, u.order) : null;
        const found = await prisma.unit.findUnique({ where: { code: u.code } });
        if (found) {
          await prisma.unit.update({
            where: { id: found.id },
            data: { companyId: found.companyId ?? company.id, cnpj: found.cnpj ?? cnpj, kind: found.cnpj ? found.kind : u.kind },
          });
        } else {
          await prisma.unit.create({ data: { code: u.code, name: u.name, companyId: company.id, cnpj, kind: u.kind } });
        }
      }
    }
  }
  for (const o of OBLIGATIONS) {
    await prisma.obligationType.upsert({ where: { name: o.name }, update: {}, create: o });
  }

  if (!exemplos) {
    console.log(`Seed concluída sem dados de exemplo: ${PERMISSIONS.length} permissões, ${DEFAULT_ROLES.length} perfis, ${OBLIGATIONS.length} obrigações.`);
    return;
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

  const created = await seedDeliveries();

  console.log(
    `Seed concluída: ${PERMISSIONS.length} permissões, ${DEFAULT_ROLES.length} perfis, ${CLIENTS.length} clientes, ${UNITS.length} estabelecimentos, ` +
      `${OBLIGATIONS.length} obrigações, ${USERS.length} usuários de teste, ${created} entregas novas.`,
  );
}

/** Número pseudoaleatório estável (0–99) a partir de um texto, para a seed ser reproduzível. */
function bucket(key: string) {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 100;
}

/**
 * 5. Entregas FICTÍCIAS da competência atual do painel e da anterior, para cada filial × obrigação.
 * Responsável: o primeiro auxiliar da filial; sem auxiliar, a coordenação; sem coordenação, o admin de teste.
 */
async function seedDeliveries() {
  const today = todayInManaus();
  const current = defaultCompetence(today);
  const previous = current.month === 1 ? { month: 12, year: current.year - 1 } : { month: current.month - 1, year: current.year };

  const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@emdia.local' } });
  const seedUsers = await prisma.user.findMany({
    where: { email: { in: USERS.map((u) => u.email) } },
    include: { role: true, units: true },
  });
  const assigneeFor = (unitId: string) => {
    const linked = seedUsers.filter((u) => u.units.some((x) => x.unitId === unitId));
    return (
      linked.find((u) => u.role.name === 'ASSISTANT') ?? linked.find((u) => u.role.name === 'COORDINATOR') ?? admin
    );
  };

  const units = await prisma.unit.findMany({ where: { active: true } });
  // O admin de teste enxerga todos os estabelecimentos, inclusive os criados depois dele.
  await prisma.userUnit.createMany({
    data: units.map((u) => ({ userId: admin.id, unitId: u.id })),
    skipDuplicates: true,
  });
  for (const unit of units.filter((u) => !u.responsibleId)) {
    unit.responsibleId = assigneeFor(unit.id).id;
    await prisma.unit.update({ where: { id: unit.id }, data: { responsibleId: unit.responsibleId } });
    // Responsável sempre tem acesso ao estabelecimento.
    await prisma.userUnit.createMany({ data: [{ userId: unit.responsibleId, unitId: unit.id }], skipDuplicates: true });
  }
  const types = await prisma.obligationType.findMany({ where: { active: true, dueDay: { not: null } } });
  let created = 0;

  for (const competence of [previous, current]) {
    for (const unit of units) {
      for (const type of types) {
        const exists = await prisma.delivery.findFirst({
          where: {
            unitId: unit.id,
            obligationTypeId: type.id,
            competenceMonth: competence.month,
            competenceYear: competence.year,
          },
        });
        if (exists) continue;

        const due = dueDateFor(type, competence)!;
        const r = bucket(`${unit.code}|${type.name}|${competence.month}/${competence.year}`);
        // Prazo vencido: a maioria concluída, algumas atrasadas. Prazo futuro: mistura de andamentos.
        const status: DeliveryStatus =
          due < today ? (r < 85 ? 'COMPLETED' : r < 93 ? 'IN_PROGRESS' : 'NOT_STARTED') : r < 25 ? 'COMPLETED' : r < 60 ? 'IN_PROGRESS' : 'NOT_STARTED';
        const dueAt = new Date(`${due}T00:00:00Z`);
        const forecast =
          status === 'IN_PROGRESS' ? new Date(dueAt.getTime() - ((r % 3) + 1) * 86_400_000) : null;

        await prisma.delivery.create({
          data: {
            unitId: unit.id,
            obligationTypeId: type.id,
            assigneeId: unit.responsibleId ?? assigneeFor(unit.id).id,
            competenceMonth: competence.month,
            competenceYear: competence.year,
            dueDate: dueAt,
            forecastDate: forecast,
            status,
            completedAt: status === 'COMPLETED' ? new Date(Math.min(dueAt.getTime(), Date.now()) - 86_400_000) : null,
            createdById: admin.id,
          },
        });
        created++;
      }
    }
  }
  return created;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
