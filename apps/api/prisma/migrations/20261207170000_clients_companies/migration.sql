-- Clientes (grupo econômico) → empresas (raiz do CNPJ) → estabelecimentos (units, CNPJ completo).

-- CreateEnum
CREATE TYPE "TaxRegime" AS ENUM ('SIMPLES_NACIONAL', 'LUCRO_PRESUMIDO', 'LUCRO_REAL');

-- CreateEnum
CREATE TYPE "UnitKind" AS ENUM ('HEADQUARTERS', 'BRANCH', 'DISTRIBUTION_CENTER');

-- CreateTable
CREATE TABLE "clients" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "legal_name" TEXT NOT NULL,
    "trade_name" TEXT,
    "cnpj_root" VARCHAR(8),
    "tax_regime" "TaxRegime" NOT NULL DEFAULT 'LUCRO_PRESUMIDO',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "units" ADD COLUMN     "cnpj" VARCHAR(14),
ADD COLUMN     "company_id" TEXT,
ADD COLUMN     "kind" "UnitKind" NOT NULL DEFAULT 'BRANCH',
ADD COLUMN     "responsible_id" TEXT;

-- Migração de dados: os textos "grupo" e "empresa" das filiais viram cadastros de cliente e empresa.
INSERT INTO "clients" ("id", "name", "updated_at")
SELECT gen_random_uuid()::text, x.g, CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT COALESCE(NULLIF(TRIM("group_name"), ''), NULLIF(TRIM("company_name"), ''), 'Sem cliente') AS g
  FROM "units"
) x;

INSERT INTO "companies" ("id", "client_id", "legal_name", "updated_at")
SELECT gen_random_uuid()::text, c."id", x.cn, CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT
    COALESCE(NULLIF(TRIM("group_name"), ''), NULLIF(TRIM("company_name"), ''), 'Sem cliente') AS g,
    COALESCE(NULLIF(TRIM("company_name"), ''), NULLIF(TRIM("group_name"), ''), 'Sem empresa') AS cn
  FROM "units"
) x
JOIN "clients" c ON c."name" = x.g;

UPDATE "units" u
SET "company_id" = co."id"
FROM "companies" co
JOIN "clients" c ON c."id" = co."client_id"
WHERE c."name" = COALESCE(NULLIF(TRIM(u."group_name"), ''), NULLIF(TRIM(u."company_name"), ''), 'Sem cliente')
  AND co."legal_name" = COALESCE(NULLIF(TRIM(u."company_name"), ''), NULLIF(TRIM(u."group_name"), ''), 'Sem empresa');

-- Textos antigos substituídos pelos cadastros acima.
ALTER TABLE "units" DROP COLUMN "company_name",
DROP COLUMN "group_name";

-- CreateIndex
CREATE UNIQUE INDEX "clients_name_key" ON "clients"("name");

-- CreateIndex
CREATE UNIQUE INDEX "companies_cnpj_root_key" ON "companies"("cnpj_root");

-- CreateIndex
CREATE INDEX "companies_client_id_idx" ON "companies"("client_id");

-- CreateIndex
CREATE UNIQUE INDEX "units_cnpj_key" ON "units"("cnpj");

-- CreateIndex
CREATE INDEX "units_company_id_idx" ON "units"("company_id");

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "units" ADD CONSTRAINT "units_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "units" ADD CONSTRAINT "units_responsible_id_fkey" FOREIGN KEY ("responsible_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
