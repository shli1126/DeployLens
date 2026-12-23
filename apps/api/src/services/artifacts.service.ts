import { randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { resolve } from "node:path";
import { db } from "../lib/prisma.js";
import type { Evidence } from "../../../../packages/runner/src/suite-runner.js";

const root = resolve(process.env.ARTIFACT_DIR ?? "artifacts");
const retentionMs = 7 * 24 * 60 * 60 * 1000;
const pathFor = (id: string) => resolve(root, id + ".png");

export async function storeEvidence(evidence: Evidence[]) {
  const artifacts: { id: string; casePosition: number; expiresAt: Date }[] = [];
  for (const item of evidence) {
    const id = randomUUID();
    try {
      await mkdir(root, { recursive: true, mode: 0o700 });
      await writeFile(pathFor(id), item.screenshot, {
        flag: "wx",
        mode: 0o600,
      });
      artifacts.push({
        id,
        casePosition: item.casePosition,
        expiresAt: new Date(Date.now() + retentionMs),
      });
    } catch {
      console.error("Screenshot storage failed");
    }
  }
  return artifacts;
}

export async function removeEvidence(ids: string[]) {
  await Promise.all(ids.map((id) => unlink(pathFor(id)).catch(() => {})));
}

export async function readEvidence(runId: string, id: string) {
  const artifact = await db.artifact.findFirst({
    where: { id, runId, expiresAt: { gt: new Date() } },
  });
  if (!artifact) return null;
  try {
    return await readFile(pathFor(id));
  } catch {
    return null;
  }
}

export async function cleanExpiredEvidence() {
  const expired = await db.artifact.findMany({
    where: { expiresAt: { lte: new Date() } },
  });
  await removeEvidence(expired.map((item) => item.id));
  // Also collect orphaned files left by interrupted runs.
  const names = await readdir(root).catch(() => []);
  for (const name of names) {
    if (!/^[0-9a-f-]{36}\.png$/.test(name)) continue;
    const path = resolve(root, name);
    const info = await stat(path).catch(() => null);
    if (info && info.mtimeMs <= Date.now() - retentionMs)
      await unlink(path).catch(() => {});
  }
}
