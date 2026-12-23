import {
  ids,
  demoStep,
  demoCases,
} from "../../../packages/contracts/src/index.js";
import { db } from "./lib/prisma.js";

try {
  await db.$transaction(async (tx) => {
    await tx.project.upsert({
      where: { id: ids.project },
      update: {},
      create: { id: ids.project, name: "Checkout demo" },
    });
    for (const [id, buildLabel] of [
      [ids.a, "Build A"],
      [ids.b, "Build B"],
    ]) {
      await tx.target.upsert({
        where: { id },
        update: {},
        create: { id, projectId: ids.project, buildLabel },
      });
    }
    await tx.suite.upsert({
      where: { id: ids.suite },
      update: {},
      create: { id: ids.suite, projectId: ids.project, name: "Checkout quote" },
    });
    await tx.suiteVersion.upsert({
      where: { id: ids.version },
      update: {},
      create: {
        id: ids.version,
        suiteId: ids.suite,
        version: 1,
        steps: [demoStep],
      },
    });
    await tx.suiteVersion.upsert({
      where: { id: ids.version2 },
      update: {},
      create: {
        id: ids.version2,
        suiteId: ids.suite,
        version: 2,
        steps: demoCases,
      },
    });
  });
  console.log("Demo seeded");
} finally {
  await db.$disconnect();
}
