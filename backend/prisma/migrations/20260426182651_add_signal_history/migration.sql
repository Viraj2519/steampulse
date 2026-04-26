-- CreateTable
CREATE TABLE "signal_history" (
    "id" SERIAL NOT NULL,
    "publisher_id" INTEGER NOT NULL,
    "signal_type" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "metadata" JSONB,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signal_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "signal_history_publisher_id_signal_type_idx" ON "signal_history"("publisher_id", "signal_type");

-- AddForeignKey
ALTER TABLE "signal_history" ADD CONSTRAINT "signal_history_publisher_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "publishers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
