-- CreateTable
CREATE TABLE "leaks" (
    "id" SERIAL NOT NULL,
    "publisher_id" INTEGER,
    "external_id" TEXT NOT NULL,
    "claim_type" TEXT NOT NULL,
    "claim_specificity" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_tier" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "corrob_count" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "published_at" TIMESTAMP(3) NOT NULL,
    "confirmed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_accuracy" (
    "id" SERIAL NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_name" TEXT NOT NULL,
    "total_leaks" INTEGER NOT NULL DEFAULT 0,
    "confirmed" INTEGER NOT NULL DEFAULT 0,
    "denied" INTEGER NOT NULL DEFAULT 0,
    "accuracy_pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "source_accuracy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leaks_external_id_key" ON "leaks"("external_id");

-- CreateIndex
CREATE INDEX "leaks_publisher_id_status_idx" ON "leaks"("publisher_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "source_accuracy_source_id_key" ON "source_accuracy"("source_id");

-- AddForeignKey
ALTER TABLE "leaks" ADD CONSTRAINT "leaks_publisher_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "publishers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
