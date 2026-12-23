CREATE TYPE "StepOutcome" AS ENUM ('passed', 'failed', 'error', 'skipped');
ALTER TABLE "StepResult"
  ALTER COLUMN "outcome" TYPE "StepOutcome" USING "outcome"::text::"StepOutcome",
  ADD COLUMN "casePosition" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "stepPosition" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "action" TEXT NOT NULL DEFAULT 'quote',
  ADD COLUMN "durationMs" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "Artifact" (
  "id" UUID NOT NULL,
  "runId" UUID NOT NULL,
  "casePosition" INTEGER NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Artifact_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Artifact_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Artifact_runId_casePosition_key" ON "Artifact"("runId", "casePosition");
CREATE INDEX "Artifact_expiresAt_idx" ON "Artifact"("expiresAt");
