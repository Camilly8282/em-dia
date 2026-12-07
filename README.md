# Em Dia

Controle de obrigações fiscais/contábeis. Plano completo em [`docs/plan.md`](docs/plan.md).

## Requisitos
Node 22+, PostgreSQL 16 (via `docker compose up -d db` ou instância própria).

## Como rodar
```bash
cp .env.example .env          # ajuste DATABASE_URL e JWT_SECRET
npm install
npm run prisma:migrate -w apps/api   # cria as tabelas
npm run prisma:seed -w apps/api      # permissões, perfis e dados FICTÍCIOS de teste
npm run dev:api               # http://localhost:3000/api/v1/health (docs em /api/docs)
npm run dev:web               # http://localhost:5173
npm test                      # testes das regras de atraso e de prazo
```

Usuários de teste da seed: `admin@emdia.local`, `coordenacao@emdia.local`, `auxiliar1@emdia.local` e
`auxiliar2@emdia.local`, todos com a senha definida em `SEED_ADMIN_PASSWORD` no `.env` (somente desenvolvimento).

Portas ocupadas? Ajuste `PORT` (API) e `DB_PORT` (PostgreSQL do compose) no `.env`; o Vite lê o `PORT` para o proxy.

## Telas prontas
- Login (`/login`), com sessão em cookie `HttpOnly` e limite de tentativas.
- Área administrativa (`/admin`): visão geral, usuários (perfil, filiais, ativar/desativar, novo acesso
  com senha temporária), perfis e matriz de permissões, filiais, tipos de obrigação com regra de prazo
  e auditoria com filtros.
- Alterar senha (`/alterar-senha`), obrigatória no primeiro acesso com senha temporária.
- Minhas entregas (`/`): competência (padrão: mês anterior), indicadores, entregas agrupadas por
  vencimento com atrasadas primeiro, abas Pendentes/Atrasadas/Concluídas/Todas, filtros por filial,
  obrigação e responsável, visão da equipe (quem tem `deliveries.view_all`), ações rápidas
  Iniciar/Concluir e diálogo de atualização (status, previsão, observação) com histórico.
  A seed cria entregas fictícias para a competência atual do painel e a anterior.

## Estrutura
- `apps/api`: NestJS + Prisma + PostgreSQL (MVC, ver docs/architecture.md)
- `apps/web`: React + Vite + TanStack Query (MVC)

## Docker (stack completa)
```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker compose up --build   # web: http://localhost:8080 | api: http://localhost:3000/api/docs
```
