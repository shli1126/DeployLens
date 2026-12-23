import { Router } from "express";
import {
  getRun,
  postRun,
  getArtifact,
} from "../controllers/runs.controller.js";

export const runRoutes = Router();

runRoutes.post("/", postRun);
runRoutes.get("/:id", getRun);

runRoutes.get("/:id/artifacts/:artifactId", getArtifact);
