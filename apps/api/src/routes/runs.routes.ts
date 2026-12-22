import { Router } from "express";
import { getRun, postRun } from "../controllers/runs.controller.js";

export const runRoutes = Router();

runRoutes.post("/", postRun);
runRoutes.get("/:id", getRun);
