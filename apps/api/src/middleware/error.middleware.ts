import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error.status === 400 || error.status === 413) {
    res.status(error.status).json({ error: "Invalid request body" });
    return;
  }

  console.error("API request failed");
  res.status(500).json({ error: "Internal server error" });
};
