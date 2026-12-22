import express from "express";
import { errorHandler } from "./middleware/error.middleware.js";
import { healthRoutes } from "./routes/health.routes.js";
import { projectRoutes } from "./routes/projects.routes.js";
import { runRoutes } from "./routes/runs.routes.js";

export const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "4kb" }));
app.use(healthRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/runs", runRoutes);
app.use(errorHandler);
