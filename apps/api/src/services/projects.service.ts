import { targets } from "../../../../packages/runner/src/index.js";
import { db } from "../lib/prisma.js";

export async function listProjects() {
  return db.project.findMany({
    orderBy: { name: "asc" },
    include: {
      targets: {
        where: { id: { in: [...targets.keys()] } },
        orderBy: { buildLabel: "asc" },
      },
      suites: { include: { versions: { orderBy: { version: "desc" } } } },
    },
  });
}
