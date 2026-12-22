import type { Request, Response } from "express";
import { z } from "zod";
import { runInput } from "../../../../packages/contracts/src/index.js";
import { createRun, findRun } from "../services/runs.service.js";

const uuid = z.string().uuid();

export async function postRun(req: Request, res: Response) {
  const input = runInput.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: "Invalid run request" });
    return;
  }

  const run = await createRun(input.data);
  if (!run) {
    res.status(400).json({ error: "Unapproved target or suite version" });
    return;
  }

  res.status(201).json(run);
}

export async function getRun(req: Request, res: Response) {
  const id = uuid.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: "Invalid run ID" });
    return;
  }

  const run = await findRun(id.data);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }

  res.json(run);
}
