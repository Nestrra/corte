-- CreateEnum
CREATE TYPE "movement_type" AS ENUM ('income', 'expense');

-- CreateEnum
CREATE TYPE "tag_system_key" AS ENUM ('adjustment', 'cards', 'recurring');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "tags_seeded_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "tags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "type" "movement_type" NOT NULL,
    "name" VARCHAR(20) NOT NULL,
    "name_key" VARCHAR(20) NOT NULL,
    "system_key" "tag_system_key",
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "type" "movement_type" NOT NULL,
    "amount" BIGINT NOT NULL,
    "concept" VARCHAR(60) NOT NULL,
    "date" DATE NOT NULL,
    "tag_id" UUID NOT NULL,
    "statement_id" UUID,
    "recurring_occurrence_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tags_user_id_type_name_key_key" ON "tags"("user_id", "type", "name_key");

-- CreateIndex
CREATE UNIQUE INDEX "tags_user_id_type_system_key_key" ON "tags"("user_id", "type", "system_key");

-- CreateIndex
CREATE UNIQUE INDEX "movements_statement_id_key" ON "movements"("statement_id");

-- CreateIndex
CREATE UNIQUE INDEX "movements_recurring_occurrence_id_key" ON "movements"("recurring_occurrence_id");

-- CreateIndex
CREATE INDEX "movements_user_id_date_created_at_idx" ON "movements"("user_id", "date" DESC, "created_at" DESC);

-- CreateIndex
CREATE INDEX "movements_tag_id_idx" ON "movements"("tag_id");

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "statements"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_recurring_occurrence_id_fkey" FOREIGN KEY ("recurring_occurrence_id") REFERENCES "recurring_occurrences"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Checks of data-model.md → Tag and Movement (added by hand; Prisma cannot declare CHECK constraints).
ALTER TABLE "tags" ADD CONSTRAINT "tags_name_length" CHECK (char_length(btrim("name")) BETWEEN 1 AND 20);
ALTER TABLE "tags" ADD CONSTRAINT "tags_system_key_type" CHECK ("system_key" IS NULL OR "system_key" = 'adjustment' OR "type" = 'expense');
ALTER TABLE "movements" ADD CONSTRAINT "movements_amount_range" CHECK ("amount" BETWEEN 1 AND 9999999999);
ALTER TABLE "movements" ADD CONSTRAINT "movements_concept_length" CHECK (char_length(btrim("concept")) BETWEEN 1 AND 60);
ALTER TABLE "movements" ADD CONSTRAINT "movements_single_origin" CHECK (num_nonnulls("statement_id", "recurring_occurrence_id") <= 1);
