import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { ids, type Run } from "../packages/contracts/src/index.js";

const base = "http://127.0.0.1:4188";
let api: ChildProcess | undefined;
let mode: "timeout" | "redirect" | "oversized" | "selected" = "redirect";
let redirectedRequests = 0;
const controlledFixture = createServer((req, res) => {
  if (req.url === "/redirected") {
    redirectedRequests++;
    res.end();
    return;
  }
  if (mode === "redirect") {
    res.writeHead(302, { location: "/redirected" }).end();
  } else if (mode === "oversized") {
    res.end("x".repeat(16_385));
  } else if (mode === "selected") {
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({ totalCents: 2000, extra: "synthetic-private-field" }),
    );
  }
  // Timeout mode leaves the connection open until the runner aborts.
});
async function start(fixturePort = "4102") {
  api = spawn(process.execPath, ["--import", "tsx", "apps/api/src/server.ts"], {
    env: { ...process.env, API_PORT: "4188", FIXTURE_B_PORT: fixturePort },
    stdio: "inherit",
  });
  let failure = "No response";
  for (let attempt = 0; attempt < 50; attempt++) {
    if (api.exitCode !== null) throw new Error("Verification API exited");
    try {
      const response = await fetch(base + "/readyz");
      if (response.ok) return;
      failure = `HTTP ${response.status}: ${await response.text()}`;
    } catch (error) {
      failure = String(error);
    }
    await delay(100);
  }
  throw new Error(`Verification API did not become ready: ${failure}`);
}
async function stop() {
  if (api && api.exitCode === null && api.signalCode === null) {
    const exited = once(api, "exit");
    api.kill("SIGTERM");
    await exited;
  }
  api = undefined;
}
async function submit(targetId: string) {
  return fetch(base + "/api/runs", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ suiteVersionId: ids.version, targetId }),
  });
}
async function run(targetId: string): Promise<Run> {
  const response = await submit(targetId);
  assert.equal(response.status, 201);
  return response.json() as Promise<Run>;
}
try {
  await start();
  assert.equal((await fetch(base + "/healthz")).status, 200);
  assert.equal((await fetch(base + "/api/projects/invalid/runs")).status, 400);
  assert.equal((await fetch(base + "/api/runs/invalid")).status, 400);
  const missingId = "10000000-0000-4000-8000-000000000099";
  assert.equal(
    (await fetch(base + "/api/projects/" + missingId + "/runs")).status,
    404,
  );
  assert.equal((await fetch(base + "/api/runs/" + missingId)).status, 404);
  const malformed = await fetch(base + "/api/runs", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { error: "Invalid request body" });
  console.log("PASS: route validation, not found responses, malformed JSON");
  const projects = await (await fetch(base + "/api/projects")).json();
  assert.ok(
    projects.some((project: { id: string }) => project.id === ids.project),
  );
  const a = await run(ids.a);
  assert.equal(a.outcome, "passed");
  assert.deepEqual(a.results[0].observed, { status: 200, totalCents: 1800 });
  const b = await run(ids.b);
  assert.equal(b.outcome, "failed");
  assert.deepEqual(b.results[0].observed, { status: 200, totalCents: 2000 });
  assert.equal(b.results[0].expected.totalCents, 1800);
  assert.equal(
    (await submit("10000000-0000-4000-8000-000000000099")).status,
    400,
  );
  console.log("PASS: Build A, Build B, unknown target");
  await stop();
  controlledFixture.listen(0, "127.0.0.1");
  await once(controlledFixture, "listening");
  const address = controlledFixture.address();
  assert.ok(address && typeof address === "object");
  await start(String(address.port));
  const redirect = await run(ids.b);
  assert.equal(redirect.outcome, "error");
  assert.equal(redirect.results[0].error, "Redirect blocked");
  assert.equal(redirectedRequests, 0);
  mode = "oversized";
  const oversized = await run(ids.b);
  assert.equal(oversized.outcome, "error");
  assert.equal(oversized.results[0].error, "Response exceeded byte limit");
  mode = "selected";
  const selected = await run(ids.b);
  assert.equal(selected.outcome, "failed");
  assert.deepEqual(selected.results[0].observed, {
    status: 200,
    totalCents: 2000,
  });
  console.log("PASS: redirect blocked, response cap, selected fields only");
  mode = "timeout";
  const timeout = await run(ids.b);
  assert.equal(timeout.outcome, "error");
  assert.equal(timeout.results[0].error, "Request timed out");
  const history: Run[] = await (
    await fetch(base + "/api/projects/" + ids.project + "/runs")
  ).json();
  assert.ok(history.some((item) => item.id === a.id));
  assert.ok(history.some((item) => item.id === b.id));
  assert.deepEqual(await (await fetch(base + "/api/runs/" + b.id)).json(), b);
  console.log("PASS: real HTTP timeout, persisted history after API restart");
} finally {
  await stop();
  controlledFixture.closeAllConnections();
  if (controlledFixture.listening) controlledFixture.close();
}
