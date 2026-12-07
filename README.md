# Em Dia

Controle de obrigações fiscais/contábeis. Plano completo em [`docs/plan.md`](docs/plan.md).

## Requisitos
Node 22+, PostgreSQL 16 (via `docker compose up -d db` ou instância própria).

## Como rodar
```bash
cp .env.example .env          # ajuste DATABASE_URL e JWT_SECRET
npm install
npm run prisma:migrate -w apps/api   # cria as tabelas
npm run dev:api               # http://localhost:3000/api/v1/health (docs em /api/docs)
npm run dev:web               # http://localhost:5173
npm test                      # testes da regra de atraso
```

## Estrutura
- `apps/api`: NestJS + Prisma + PostgreSQL (MVC, ver docs/architecture.md)
- `apps/web`: React + Vite + TanStack Query (MVC)

## Docker (stack completa)
```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker compose up --build   # web: http://localhost:8080 | api: http://localhost:3000/api/docs
```
