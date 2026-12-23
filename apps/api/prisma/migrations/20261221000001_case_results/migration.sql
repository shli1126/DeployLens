CREATE TABLE "CaseResult" (
  "id" UUID NOT NULL,
  "runId" UUID NOT NULL,
  "position" INTEGER NOT NULL,
  "outcome" "Outcome" NOT NULL,
  "durationMs" INTEGER NOT NULL,
  "error" TEXT,
  CONSTRAINT "CaseResult_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CaseResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CaseResult_runId_position_key" ON "CaseResult"("runId", "position");

-- Existing single-step and multi-step runs remain readable.
INSERT INTO "CaseResult" ("id", "runId", "position", "outcome", "durationMs", "error")
SELECT gen_random_uuid(), s."runId", s."casePosition",
  CASE WHEN bool_or(s."outcome" = 'error') THEN 'error'::"Outcome"
       WHEN bool_or(s."outcome" = 'failed') THEN 'failed'::"Outcome"
       ELSE 'passed'::"Outcome" END,
  CASE WHEN jsonb_array_length(r."expectedSteps") = 1 AND s."casePosition" = 0
       AND r."expectedSteps"->0 ? 'method' THEN r."durationMs"
       ELSE sum(s."durationMs")::integer END,
  max(s."error")
FROM "StepResult" s JOIN "Run" r ON r."id" = s."runId"
GROUP BY s."runId", s."casePosition", r."expectedSteps", r."durationMs";
