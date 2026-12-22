import type { Request, Response } from "express";
import { checkDatabase } from "../lib/prisma.js";

export function getHealth(_req: Request, res: Response) {
  res.json({ status: "ok" });
}

export async function getReadiness(_req: Request, res: Response) {
  try {
    await checkDatabase();
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ error: "Database unavailable" });
  }
}
