import express from "express";
import { quoteBody } from "../../../packages/contracts/src/index.js";

for (const [port, totalCents] of [
  [4101, 1800],
  [4102, 2000],
]) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "4kb" }));
  app.get("/healthz", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.post("/api/quote", (req, res) => {
    if (!quoteBody.safeParse(req.body).success) {
      res.status(400).json({ error: "Invalid demo quote" });
      return;
    }
    res.json({ totalCents });
  });
  app.listen(port, "127.0.0.1", () =>
    console.log(`Fixture listening on ${port}`),
  );
}
