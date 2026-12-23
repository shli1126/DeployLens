import { cleanExpiredEvidence } from "./services/artifacts.service.js";
import { app } from "./app.js";
import { db } from "./lib/prisma.js";

const cleanup = () =>
  void cleanExpiredEvidence().catch(() =>
    console.error("Evidence cleanup failed"),
  );
cleanup();
const cleanupTimer = setInterval(cleanup, 60 * 60 * 1000);
cleanupTimer.unref();

const server = app.listen(
  Number(process.env.API_PORT ?? 4100),
  "127.0.0.1",
  () => console.log("API listening"),
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    clearInterval(cleanupTimer);
    server.close(() => {
      void db.$disconnect();
    });
  });
}
