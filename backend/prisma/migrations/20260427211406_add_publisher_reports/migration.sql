-- CreateTable
CREATE TABLE "publisher_reports" (
    "id" SERIAL NOT NULL,
    "publisher_id" INTEGER,
    "game_name" TEXT NOT NULL,
    "health_grade" TEXT NOT NULL,
    "report_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "publisher_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "publisher_reports_publisher_id_idx" ON "publisher_reports"("publisher_id");

-- AddForeignKey
ALTER TABLE "publisher_reports" ADD CONSTRAINT "publisher_reports_publisher_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "publishers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
