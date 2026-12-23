import {
  suiteDefinitionSchema,
  type RunInput,
} from "../../../../packages/contracts/src/index.js";
import {
  executeSuite,
  targets,
} from "../../../../packages/runner/src/index.js";

import { storeEvidence, removeEvidence } from "./artifacts.service.js";
import { db } from "../lib/prisma.js";

const includeResults = {
  results: { orderBy: { position: "asc" as const } },
  cases: { orderBy: { position: "asc" as const } },
  artifacts: { orderBy: { casePosition: "asc" as const } },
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
  const steps = suiteDefinitionSchema.parse(version.steps);
  const createdAt = new Date();
  const execution = await executeSuite(targetId, steps);
  const artifacts = await storeEvidence(execution.evidence);
  try {
    return await db.run.create({
      data: {
        projectId: target.projectId,
        suiteVersionId,
        targetId,
        buildLabel: target.buildLabel,
        expectedSteps: steps,
        createdAt,
        durationMs: Date.now() - createdAt.getTime(),
        outcome: execution.outcome,
        results: { create: execution.results },
        artifacts: { create: artifacts },
        cases: { create: execution.cases },
      },
      include: includeResults,
    });
  } catch (error) {
    await removeEvidence(artifacts.map((artifact) => artifact.id));
    throw error;
  }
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
