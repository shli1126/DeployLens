# DeployLens MVP1 | Codex implementation plan

## Working agreement

Read this file, repository instructions, git status and docs/progress.md if present. Implement only the requested phase. If asked to start, default to Phase 1. Preserve unrelated work. Reuse existing tooling when compatible. For an empty repo use the defaults below. Write working code and tests, run them, fix failures, and update docs/progress.md with commands, observed results, pending checks and the next phase. Never mark unrun tests as passing. Stop at the phase boundary. Report changed files, a short manual demo, one DevOps concept to practice, and any blockers in Chinese. Do not push, provision paid resources or deploy externally without a specific request.

## Product acceptance story

A solo developer wants to know whether a new build broke checkout. In the dashboard they select an approved staging project and describe a flow in Chinese or English. They review and approve explicit steps and expected values. The service executes the saved version against two builds. The report shows exactly which assertion changed, the expected and observed values, and evidence suitable for a coding agent. Re-running never requires an LLM.

Use a deterministic fixture throughout. One product costs 2000 cents. Coupon SAVE10 reduces it to 1800. The browser adds the product, applies the coupon and verifies "$18.00" after refresh. POST /api/quote with {"sku":"demo","quantity":1,"coupon":"SAVE10"} should return HTTP 200 and {"totalCents":1800}. Fixture build B deliberately returns 2000 with HTTP 200 and displays "$20.00". Both builds must be available concurrently under separate approved target IDs. No real payments. The final demo must catch both regressions independently even if the UI case fails first.

## Boundaries and defaults

- Single operator, private deployment, first-party demo and operator-owned staging only. No public signup, billing, production writes, arbitrary destinations, arbitrary code, login automation, visual diffs, performance testing, Kubernetes or automatic repairs.
- pnpm workspaces, TypeScript strict, pinned compatible Node LTS and dependencies, lockfile. apps/web (Vite, React, React Router, TanStack Query), apps/api (Node, Express, Prisma), apps/worker (Node, Playwright Chromium), apps/fixture (Node), packages/contracts (Zod), packages/runner, infra. PostgreSQL is the source of truth. Add Redis/BullMQ in Phase 4. Use Vitest and Playwright for platform tests. No external service needed for CI.
- Define root scripts below as deliverables. From Phase 1 onward keep pnpm check (lint, typecheck, unit tests, build) and all earlier verification scripts working. Document prerequisites, ports, env, clean setup, teardown and data preservation. Never reset a non-test database.
- UI routes /projects, /projects/:id, /suites/:id/edit, /runs/:id. Prioritize the failing step and evidence. Include loading, empty, error and disabled states. Status must be readable without color.

## Phase 1 — A working API regression check

1. Scaffold workspaces, .env.example, Postgres Compose service with persistent volume and health check, initial migrations and idempotent demo seed. Bind local services to loopback. Start fixture A and B. Implement GET /healthz, GET /readyz, GET /api/projects, GET /api/projects/:id/runs, POST /api/runs and GET /api/runs/:id.
2. Seed Project, Target, Suite, immutable SuiteVersion, Run and StepResult. Use UUIDs, UTC timestamps, foreign keys and an index on (projectId, createdAt). Run references a suite version and target and snapshots build label and expected steps. Validate project ownership of both IDs. Seed one API case. POST accepts {suiteVersionId,targetId}. Run synchronously for now and return the persisted run. Show target selector, Run button, history, status, expected and actual values in React.
3. Only resolve server-configured fixture IDs. Allow relative paths from a route catalog, no redirects or caller-supplied headers. Cap timeout and response bytes. Separate assertion failure from infrastructure error. Store only selected observed fields.
4. Verify from a clean checkout with pnpm install, docker compose up -d --wait db, pnpm db:migrate, pnpm db:seed, pnpm dev. In a second terminal run pnpm check and pnpm verify:p1. Test A passes, B fails despite 200, unknown target rejected, timeout reports error, history survives API restart. Include a manual restart check if needed.

## Phase 2 — Browser checks and evidence

1. Extract a shared runner with a typed JSON step format. Implement goto, click, fill, expectText, reload, request, expectStatus and expectJsonEquals. Use stable test IDs or accessible role and name. No eval, generated JS, shell, arbitrary selectors or unbounded loops. Require at least one assertion per case. Limit 20 steps per case, 5 seconds per step and 60 seconds per suite. Use Playwright auto-waiting.
2. Add the UI case to a new seeded version alongside the API case. Persist case and step order, duration, outcome and safe error details. Stop the failed case, mark remaining steps skipped and continue other cases. Use a fresh browser context per case and close it on every exit. Restrict browser traffic to fixture origin, disable service workers and block unapproved navigation and subresources.
3. Capture a screenshot on UI failure. Store outside the web root with generated keys, serve through a run-scoped endpoint and remove after 7 days. Keep the run readable when missing. Use synthetic data only. Add a copyable text report with build, steps, expected and actual values. Do not claim a root cause.
4. Document Chromium installation. pnpm verify:p2 must run real Chromium against both builds and verify two passes on A, two independent failures on B, screenshot retrieval, and isolation between runs.

## Phase 3 — Natural language to reviewed tests

1. Add a project catalog of supported paths, controls, fields and API routes. Provide a structured step editor with reorder, delete, add, validation and a readable expected-result summary. Support manual authoring without a model key.
2. POST /api/suites/:id/drafts accepts a description and returns an editable draft. Implement a server-side model adapter with structured JSON output, configured model, timeout and usage limit. Provide a deterministic fake adapter for CI clearly labeled demo mode. Never send secrets, screenshots or live page content. Validate output through the same Zod schema and catalog as manual steps. Missing expectations become clarification questions. Never infer expected values from current build output.
3. POST /api/suites/:id/versions explicitly approves a reviewed draft as a new immutable version. Reject unresolved questions, unsupported actions and invalid targets. Run only approved versions. Re-runs use the original version. Show a diff before approval.
4. pnpm verify:p3 tests Chinese and English fixture prompts with fake outputs, malformed output, missing price, model timeout, manual fallback, draft execution rejection and unchanged old results after editing. Document a separate live smoke test with a user-configured key. Mark live generation unverified until actually tested.

## Phase 4 — Queue, worker and recovery

1. Add Redis and BullMQ. POST /api/runs now returns 202 with runId. Update earlier scripts to poll GET /api/runs/:id until terminal. React polls every 2 seconds only while active. Support queued, running, passed, failed, error. Show queue delay separately from execution time.
2. Insert queued run and outbox row in one PostgreSQL transaction. Dispatch with run UUID as job ID. Deduplicate submissions by project and idempotency key. Atomically claim runs with an expiring lease and attempt token, heartbeat while running, reject stale writes and reconcile expired leases. Unique step keys per attempt. Handle shutdown and cap worker concurrency at 2 by default.
3. Retry transient infrastructure failures once with backoff only for replay-safe cases. Never retry assertion failures automatically. Keep attempt history. Implement comparison against the last passing run of the same project and suite version, showing both target labels. No baseline means no regression claim.
4. pnpm verify:p4 submits 10 fixture jobs, simulates duplicate delivery, pauses Redis and kills a worker mid-run in an isolated test stack. Verify recovery, bounded concurrency, no duplicate final results and no permanently running jobs. Document how to inspect queue depth and scale to two workers.

## Phase 5 — Private staging deployment and CI/CD

1. Build pinned Docker images, match Chromium image and Playwright package versions. Compose the full stack with a reverse proxy, persistent DB and artifact volumes, pinned Redis, health checks and a one-shot migration job. Keep DB and queue ports private. Use non-root sandboxed browser execution, resource limits and no Docker socket. Keep operator credentials out of the browser runner.
2. Keep the dashboard private via loopback plus SSH tunnel or authenticated HTTPS proxy. For an owned staging target require an operator-managed origin and route catalog, synthetic data, isolated browser network with enforced egress allowlist and no access to internal services or cloud metadata. Apply restrictions to API requests, redirects and browser traffic. Keep external targets disabled until isolation tests pass. Do not expose an anonymous test runner.
3. GitHub Actions on PR runs frozen install, checks, migrations on disposable Postgres and p1–p4 tests. On main build images tagged by commit SHA. Add a manual staging workflow with protected secrets, migration, smoke test and previous-image rollback for compatible schema changes. Document forward-only migrations, backup/restore to a separate DB and deployment failure recovery. No live deployment by default.
4. Emit structured logs with runId and attempt, redact secrets, record queue depth, duration and outcomes. Provide pnpm verify:p5 for clean local Compose startup, readiness, browser-driven dashboard demo, artifact persistence, backup restore and rollback rehearsal. Document a separate remote smoke test. Distinguish local, CI and remote results.

## Definition of done

A fresh clone can run the two-build demo from the README. A user can review a generated suite, approve once, run against A and B, see two regressions and copy a reproducible report. The system recovers from a worker interruption. All automated checks are repeatable without paid keys. Record any unverified live model, hosted CI or remote deployment checks explicitly.

## Prompts for Codex

First session: Read DeployLens-MVP1.md. Implement Phase 1 only, including the fixture, real database, React UI and verification scripts. Run the checks and show me how to reproduce a failing assertion. Stop before Phase 2.

Later sessions: Read DeployLens-MVP1.md and docs/progress.md. Verify the previous phase, then implement the next incomplete phase only. Run its acceptance tests and earlier checks. Update progress and stop at the phase boundary.
