import type { Request, Response } from "express";
import { z } from "zod";
import { listProjects } from "../services/projects.service.js";
import { listProjectRuns } from "../services/runs.service.js";

const uuid = z.string().uuid();

export async function getProjects(_req: Request, res: Response) {
  res.json(await listProjects());
}

export async function getProjectRuns(req: Request, res: Response) {
  const id = uuid.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const runs = await listProjectRuns(id.data);
  if (!runs) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(runs);
}
