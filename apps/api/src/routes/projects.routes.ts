import { Router } from "express";
import {
  getProjects,
  getProjectRuns,
} from "../controllers/projects.controller.js";

export const projectRoutes = Router();

projectRoutes.get("/", getProjects);
projectRoutes.get("/:id/runs", getProjectRuns);
