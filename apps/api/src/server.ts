import { app } from "./app.js";
import { db } from "./lib/prisma.js";

const server = app.listen(
  Number(process.env.API_PORT ?? 4100),
  "127.0.0.1",
  () => console.log("API listening"),
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () =>
    server.close(() => {
      void db.$disconnect();
    }),
  );
}
