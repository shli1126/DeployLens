import { spawn } from "node:child_process";
const children = [
  ["exec", "tsx", "--env-file=.env", "apps/api/src/server.ts"],
  ["exec", "tsx", "apps/fixture/src/index.ts"],
  ["exec", "vite", "apps/web"],
].map((args) => spawn("pnpm", args, { stdio: "inherit" }));
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill("SIGTERM");
}
for (const child of children) child.on("exit", (code) => stop(code ?? 1));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
