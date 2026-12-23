import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { ids, demoCases, type Run } from "../packages/contracts/src/index.js";

const fixtureA = "4111";
const fixtureB = "4112";
const base = "http://127.0.0.1:4189";
const children: ChildProcess[] = [];
const env = {
  ...process.env,
  FIXTURE_A_PORT: fixtureA,
  FIXTURE_B_PORT: fixtureB,
  API_PORT: "4189",
};

function launch(path: string, overrides: NodeJS.ProcessEnv = {}) {
  const child = spawn(process.execPath, ["--import", "tsx", path], {
    env: { ...env, ...overrides },
    stdio: "inherit",
  });
  children.push(child);
  return child;
}
async function ready(child: ChildProcess, url: string) {
  for (let i = 0; i < 70; i++) {
    if (child.exitCode !== null) throw new Error("Verification process exited");
    const response = await fetch(url).catch(() => null);
    if (response?.ok) return;
    await delay(100);
  }
  throw new Error("Service unavailable: " + url);
}
async function stop(child: ChildProcess) {
  if (child.exitCode === null && child.signalCode === null) {
    const exit = once(child, "exit");
    child.kill("SIGTERM");
    await exit;
  }
}
async function run(targetId: string): Promise<Run> {
  const response = await fetch(base + "/api/runs", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ suiteVersionId: ids.version2, targetId }),
  });
  assert.equal(response.status, 201);
  return response.json() as Promise<Run>;
}

let disallowedRequests = 0;
const forbidden = createServer((_req, res) => {
  disallowedRequests++;
  res.end("blocked");
});
let controlled: ReturnType<typeof createServer> | undefined;

try {
  const fixture = launch("apps/fixture/src/index.ts");
  await ready(fixture, "http://127.0.0.1:" + fixtureA + "/healthz");
  await ready(fixture, "http://127.0.0.1:" + fixtureB + "/healthz");
  const api = launch("apps/api/src/server.ts");
  await ready(api, base + "/readyz");

  const a = await run(ids.a);
  assert.equal(a.outcome, "passed");
  assert.equal(a.results.length, 9);
  assert.deepEqual(
    a.cases?.map((item) => item.outcome),
    ["passed", "passed"],
  );
  assert.ok(a.cases?.every((item) => item.durationMs >= 0));
  assert.ok(a.results.every((step) => step.outcome === "passed"));
  assert.equal(
    a.results.find((step) => step.action === "expectText")?.observed.text,
    "$18.00",
  );
  assert.equal(
    a.results.find((step) => step.action === "expectJsonEquals")?.observed
      .totalCents,
    1800,
  );
  const b = await run(ids.b);
  assert.equal(b.outcome, "failed");
  assert.deepEqual(
    b.cases?.map((item) => item.outcome),
    ["failed", "failed"],
  );
  const failures = b.results.filter((step) => step.outcome === "failed");
  assert.equal(failures.length, 2);
  assert.deepEqual(
    failures.map((step) => step.casePosition),
    [0, 1],
  );
  assert.equal(failures[0].expected.text, "$18.00");
  assert.equal(failures[0].observed.text, "$20.00");
  assert.equal(failures[1].expected.totalCents, 1800);
  assert.equal(failures[1].observed.totalCents, 2000);
  assert.equal(
    b.results.find((step) => step.action === "expectStatus")?.outcome,
    "passed",
  );
  assert.ok(
    b.results.every(
      (step, index) =>
        step.position === index && typeof step.durationMs === "number",
    ),
  );
  console.log(
    "PASS: two passing cases on A, two independent assertion failures on B",
  );

  assert.equal(b.artifacts?.length, 1);
  const artifact = b.artifacts![0];
  assert.equal(artifact.casePosition, 0);
  const url = base + "/api/runs/" + b.id + "/artifacts/" + artifact.id;
  const screenshotPath = resolve(
    process.env.ARTIFACT_DIR ?? "artifacts",
    artifact.id + ".png",
  );
  await access(screenshotPath);
  const screenshot = await fetch(url);
  assert.equal(screenshot.status, 200);
  assert.equal(screenshot.headers.get("content-type"), "image/png");
  const bytes = Buffer.from(await screenshot.arrayBuffer());
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(
    (await fetch(base + "/api/runs/" + a.id + "/artifacts/" + artifact.id))
      .status,
    404,
  );
  assert.deepEqual(await (await fetch(base + "/api/runs/" + b.id)).json(), b);
  console.log("PASS: persisted detail, PNG retrieval, run ownership");

  process.env.FIXTURE_A_PORT = fixtureA;
  process.env.FIXTURE_B_PORT = fixtureB;
  const { executeSuite } = await import("../packages/runner/src/index.js");
  const probe = {
    name: "Fresh cart",
    kind: "browser" as const,
    steps: [
      { action: "goto" as const, path: "/" as const },
      {
        action: "expectText" as const,
        testId: "total" as const,
        expected: "$0.00",
      },
    ],
  };
  const isolation = await executeSuite(ids.a, [demoCases[0], probe]);
  assert.ok(isolation.results.every((step) => step.outcome === "passed"));
  const isolatedRun = await executeSuite(ids.a, [probe]);
  assert.equal(isolatedRun.outcome, "passed");
  const failureThenSkip = await executeSuite(ids.a, [
    {
      ...probe,
      steps: [
        ...probe.steps.slice(0, 1),
        { action: "expectText", testId: "total", expected: "$99.00" },
        { action: "click", testId: "add-product" },
      ],
    },
    demoCases[1],
  ]);
  assert.deepEqual(
    failureThenSkip.results.map((step) => step.outcome),
    ["passed", "failed", "skipped", "passed", "passed", "passed"],
  );
  console.log(
    "PASS: fresh browser state between cases and runs, skipped step and continued case",
  );

  // Redirects and cross-origin subresources must never reach the other server.
  forbidden.listen(0, "127.0.0.1");
  await once(forbidden, "listening");
  const forbiddenAddress = forbidden.address();
  assert.ok(forbiddenAddress && typeof forbiddenAddress === "object");
  const forbiddenUrl = "http://127.0.0.1:" + forbiddenAddress.port;
  let redirect = false;
  controlled = createServer((req, res) => {
    if (req.url === "/api/quote") {
      res.setHeader("content-type", "application/json");
      res.end('{"totalCents":1800}');
    } else if (redirect) res.writeHead(302, { location: forbiddenUrl }).end();
    else {
      res.setHeader("content-type", "text/html");
      res.end(
        '<img src="' +
          forbiddenUrl +
          '/image"><strong data-testid="total">$0.00</strong>',
      );
    }
  });
  controlled.listen(0, "127.0.0.1");
  await once(controlled, "listening");
  const address = controlled.address();
  assert.ok(address && typeof address === "object");
  await stop(api);
  const blockedApi = launch("apps/api/src/server.ts", {
    FIXTURE_B_PORT: String(address.port),
  });
  await ready(blockedApi, base + "/readyz");
  const blocked = await run(ids.b);
  assert.equal(blocked.outcome, "error");
  assert.equal(blocked.results[0].outcome, "error");
  assert.equal(blocked.results[1].outcome, "skipped");
  assert.equal(blocked.results.at(-1)?.outcome, "passed");
  redirect = true;
  const redirected = await run(ids.b);
  assert.equal(redirected.outcome, "error");
  assert.equal(disallowedRequests, 0);
  console.log(
    "PASS: external subresource and redirect blocked; API case still ran",
  );

  // Test expiry against only the artifact created by this verification run.
  const { db } = await import("../apps/api/src/lib/prisma.js");
  try {
    await db.artifact.update({
      where: { id: artifact.id },
      data: { expiresAt: new Date(0) },
    });
    const { cleanExpiredEvidence } = await import(
      "../apps/api/src/services/artifacts.service.js"
    );
    await cleanExpiredEvidence();
    await assert.rejects(access(screenshotPath), { code: "ENOENT" });
    assert.equal((await fetch(url)).status, 404);
    assert.equal((await fetch(base + "/api/runs/" + b.id)).status, 200);
  } finally {
    await db.$disconnect();
  }
  console.log(
    "PASS: expired evidence unavailable; historical run remains readable",
  );
} finally {
  await Promise.all(children.map(stop));
  for (const server of [forbidden, controlled]) {
    if (server?.listening) {
      server.closeAllConnections();
      server.close();
    }
  }
}
