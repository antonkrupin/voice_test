-- CreateTable
CREATE TABLE "profiles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keywords" JSONB NOT NULL DEFAULT '[]',
    "specific_rules" JSONB NOT NULL DEFAULT '[]',
    "terminology_hints" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recognition_history" (
    "id" BIGSERIAL NOT NULL,
    "profile_id" TEXT,
    "profile_name" TEXT,
    "ip_address" TEXT,
    "cabinet" TEXT NOT NULL DEFAULT 'ПК в сети',
    "speech_text" TEXT NOT NULL,
    "template_text" TEXT,
    "resolution_template" TEXT,
    "filled_slots" JSONB,
    "pathology" TEXT NOT NULL DEFAULT '',
    "resolution" TEXT NOT NULL DEFAULT '',
    "result_research" TEXT,
    "result_resolution" TEXT,
    "status" TEXT NOT NULL DEFAULT 'success',
    "error_message" TEXT,
    "llm_model" TEXT,
    "response_time_ms" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recognition_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recognition_history_created_at_idx" ON "recognition_history"("created_at" DESC);

-- CreateIndex
CREATE INDEX "recognition_history_profile_id_idx" ON "recognition_history"("profile_id");

-- CreateIndex
CREATE INDEX "recognition_history_status_idx" ON "recognition_history"("status");

-- CreateIndex
CREATE INDEX "recognition_history_ip_address_idx" ON "recognition_history"("ip_address");

-- AddForeignKey
ALTER TABLE "recognition_history" ADD CONSTRAINT "recognition_history_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
