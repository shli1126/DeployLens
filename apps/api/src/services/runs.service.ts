import {
  stepsSchema,
  type RunInput,
} from "../../../../packages/contracts/src/index.js";
import {
  executeQuote,
  targets,
} from "../../../../packages/runner/src/index.js";

import { db } from "../lib/prisma.js";

const includeResults = {
  results: { orderBy: { position: "asc" as const } },
};

export async function createRun(input: RunInput) {
  const { suiteVersionId, targetId } = input;
  const [version, target] = await Promise.all([
    db.suiteVersion.findUnique({
      where: { id: suiteVersionId },
      include: { suite: true },
    }),
    db.target.findUnique({ where: { id: targetId } }),
  ]);
  if (
    !version ||
    !target ||
    !targets.has(targetId) ||
    target.projectId !== version.suite.projectId
  ) {
    return null;
  }
  const steps = stepsSchema.parse(version.steps);
  const createdAt = new Date();
  const result = await executeQuote(targetId, steps[0]);
  return db.run.create({
    data: {
      projectId: target.projectId,
      suiteVersionId,
      targetId,
      buildLabel: target.buildLabel,
      expectedSteps: steps,
      createdAt,
      durationMs: Date.now() - createdAt.getTime(),
      outcome: result.outcome,
      results: { create: result },
    },
    include: includeResults,
  });
}

export async function listProjectRuns(projectId: string) {
  const project = await db.project.findUnique({ where: { id: projectId } });
  if (!project) return null;

  return db.run.findMany({
    where: { projectId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: includeResults,
  });
}

export async function findRun(id: string) {
  return db.run.findUnique({
    where: { id },
    include: includeResults,
  });
}
