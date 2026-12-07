-- CreateEnum
CREATE TYPE "Recurrence" AS ENUM ('MONTHLY', 'QUARTERLY', 'ANNUAL');

-- AlterTable
ALTER TABLE "obligation_types" ADD COLUMN     "due_day" SMALLINT,
ADD COLUMN     "due_month_offset" SMALLINT NOT NULL DEFAULT 1,
ADD COLUMN     "recurrence" "Recurrence" NOT NULL DEFAULT 'MONTHLY';
