# DeployLens — Phase 2

DeployLens runs approved browser and API regression checks against two local builds and records expected and observed values in PostgreSQL. Browser failures include screenshot evidence and a copyable report. The deterministic checkout demo uses a 2000-cent item and the SAVE10 coupon. Build A returns 1800 cents. Build B deliberately returns 2000 cents while still returning HTTP 200. The browser displays $18.00 on A and $20.00 on B after the coupon is applied and the page is refreshed.

## Prerequisites

- Node.js 22.22.0 (LTS), pinned in `.nvmrc`.
- pnpm 10.28.2, pinned in `package.json`.
- Docker Engine with Docker Compose v2 and a running Docker daemon.
- Free local ports listed below.

For example, with nvm installed:

```sh
nvm install
nvm use
npm install -g pnpm@10.28.2
```

## Start from a clean checkout

Run these commands from the repository root. Copy the example environment file once. For a new database, replace the example password in both `POSTGRES_PASSWORD` and `DATABASE_URL` with your own local-only value before initializing PostgreSQL. Preserve your existing local environment if one already exists.

```sh
cp .env.example .env
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
docker compose up -d --wait db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [http://127.0.0.1:5173/projects](http://127.0.0.1:5173/projects).

On Linux, install browser system dependencies when needed with `pnpm exec playwright install --with-deps chromium`. If upgrading an existing checkout, keep the existing `.env` and PostgreSQL volume, stop the previous development processes, install dependencies and Chromium, apply the migrations, run the seed, and restart development.

The development command launches the API, both fixtures, and Vite together. Prisma Client is generated during dependency installation. The seed uses stable UUIDs and can be repeated without deleting or changing approved versions or previous runs. Database migrations are checked in and applied forward using the deploy command.

| Service                       | Loopback port |
| ----------------------------- | ------------- |
| React dashboard               | 5173          |
| Express API                   | 4100          |
| Fixture A                     | 4101          |
| Fixture B                     | 4102          |
| PostgreSQL                    | 54329         |
| Phase 1 verification API      | 4188          |
| Phase 2 verification API      | 4189          |
| Phase 2 verification fixtures | 4111, 4112    |

`POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` initialize the Compose database. `DATABASE_URL` connects the API and Prisma to it. Keep those values consistent. PostgreSQL initialization variables apply when the volume is first created. The example environment contains only public placeholders. Keep actual credentials in the ignored `.env` file. The API accepts operator-managed `API_PORT`, `FIXTURE_A_PORT` and `FIXTURE_B_PORT` process environment settings for isolated verification. Fixture ports are also configurable through the same fixture process environment variables. Fixture origins always use loopback. `ARTIFACT_DIR` optionally configures a local screenshot directory outside the web root (default `artifacts/` relative to the repository root). Keep that directory private and persistent.

## Manual demo

1. Open Projects and choose **Checkout demo**. Version 2 is selected by default and contains a browser checkout case followed by an API quote case.
2. Verify the Run check button is disabled until an approved target is selected.
3. Choose **Build A** and click **Run check**. Both cases should pass with $18.00 and 1800 cents respectively.
4. Return to project history, choose **Build B**, and run again. Both cases should fail independently. The browser observes $20.00, while the API observes 2000 cents despite HTTP 200.
5. Open the browser failure screenshot, inspect per-step outcomes, durations, and Case snapshot, then click **Copy report**.
6. Return to project history and select **Version 1** to repeat the original API-only check. Expand Request snapshot to see its saved request and expectations.
7. Refresh a historical report, then stop and restart development to confirm the database and local screenshots persist.

The fixture checkout pages are also available at [Build A](http://127.0.0.1:4101/) and [Build B](http://127.0.0.1:4102/). A fresh browser context starts with an empty cart. The demo uses localStorage to preserve the cart and coupon through reload.

Direct HTTP checks:

```sh
curl -fsS http://127.0.0.1:4100/healthz
curl -fsS http://127.0.0.1:4100/readyz
curl -fsS http://127.0.0.1:4100/api/projects
curl -fsS -H 'Content-Type: application/json' \
  -d '{"sku":"demo","quantity":1,"coupon":"SAVE10"}' \
  http://127.0.0.1:4101/api/quote
curl -fsS -H 'Content-Type: application/json' \
  -d '{"sku":"demo","quantity":1,"coupon":"SAVE10"}' \
  http://127.0.0.1:4102/api/quote
```

Create a persisted run using the seeded suite version and target:

```sh
curl -i -H 'Content-Type: application/json' \
  -d '{"suiteVersionId":"10000000-0000-4000-8000-000000000005","targetId":"10000000-0000-4000-8000-000000000003"}' \
  http://127.0.0.1:4100/api/runs
```

Use suite version ID `10000000-0000-4000-8000-000000000006` instead to run both cases. The run endpoint returns HTTP 201 for a completed persisted run regardless of its assertion outcome. Use its returned ID with `GET /api/runs/:id`. Screenshot metadata is included in the run response. Retrieve a PNG using `GET /api/runs/:id/artifacts/:artifactId`; expired, missing, or unrelated artifacts return HTTP 404. For an unknown target, change the final digits of the target ID to `099`; expect HTTP 400.

The automated verification demonstrates a timeout against a real HTTP server that deliberately leaves the response pending. To inspect it manually, run the verification command, refresh history, and open the newest ERROR report. It should display Request timed out and unavailable observed fields.

## Verification

Keep `pnpm dev` running in one terminal. In another:

```sh
pnpm check
pnpm verify:p1
pnpm verify:p2
pnpm test:ui
```

Use `pnpm format` to format project code and documentation with Prettier.

`check` runs ESLint, strict TypeScript checking, Vitest unit tests, and production compilation for the server and dashboard. The verification script launches a separate API on port 4188 using the same PostgreSQL database, exercises both real fixture HTTP services, rejects invalid IDs, unknown targets and malformed JSON, verifies missing-resource responses, restarts its API, and exercises a real controlled HTTP server on an ephemeral loopback port for timeout, redirect blocking, response byte limits and selective observation storage. It verifies persisted run details and project history after restart. It leaves verification run records in history as observable demo evidence and closes its own services automatically. The Phase 2 verification script launches its own fixture services on 4111 and 4112 and an API on 4189. It checks both cases against real Chromium and HTTP, independent regression results, PNG retrieval and run ownership, fresh browser state across cases and runs, skipped steps, blocked cross-origin subresources and redirects, and expiration of its own screenshot. It stops its processes and retains synthetic run history. The Playwright dashboard tests cover Version 1, Version 2, disabled controls, reports, clipboard copy, screenshot display, snapshots, reload, and history. To target an isolated dashboard set `PLAYWRIGHT_BASE_URL`; its Vite proxy can use an operator-managed `API_PORT`. On Linux, install Chromium system dependencies as needed with `pnpm exec playwright install --with-deps chromium`.

## Architecture

```text
Browser / React + TanStack Query
          |
          | same-origin /api (Vite proxy)
          v
Express API ---- Prisma ---- PostgreSQL
          |
          | approved suite snapshot / target ID
          v
Shared Suite Runner
    |              |
HTTP executor     Chromium executor ---- PNG files (private artifacts/)
    |              |
    +------ Fixtures A :4101, B :4102
```

| Directory          | Responsibility                                                     |
| ------------------ | ------------------------------------------------------------------ |
| apps/api           | HTTP routes, persistence, migration and seed                       |
| apps/web           | React project selection, execution, reports and history            |
| apps/fixture       | Deterministic browser checkout and quote endpoints for both builds |
| apps/worker        | Reserved workspace for background execution                        |
| packages/contracts | Shared Zod schemas, identifiers and DTO types                      |
| packages/runner    | Bounded suite, HTTP and browser execution                          |
| scripts            | Development process launcher and real integration verification     |
| infra              | Infrastructure notes; root Compose definition                      |
| docs               | Phase progress and verification status                             |

Workspace packages share pinned dependencies and tooling from the root manifest. The server compilation preserves source module layout in root `dist/`. Vite builds the dashboard in `apps/web/dist/`.

### Backend layers

```text
apps/api/
├── prisma/schema.prisma     # Models and relations
└── src/
    ├── server.ts            # Start and stop the HTTP server
    ├── app.ts               # Express configuration and route registration
    ├── routes/              # URL paths and HTTP methods
    ├── controllers/         # Request validation and HTTP responses
    ├── services/            # Business logic and database queries
    ├── middleware/          # Shared HTTP error handling
    ├── lib/prisma.ts        # Shared Prisma Client and readiness query
    └── seed.ts              # Demo data initialization
```

For example, `POST /api/runs` is defined in `routes/runs.routes.ts`. The controller validates the request and delegates to `services/runs.service.ts`, which verifies target and suite ownership, executes the approved suite through the shared runner, stores screenshot files, and writes the run, case results, step results, and artifact metadata with Prisma. The controller returns the persisted record. Prisma models live in `prisma/schema.prisma` and are exposed by the generated client. The seed and application use the same Prisma client module within their respective processes.

## Database schema

All IDs are UUIDs and creation timestamps are timezone-aware PostgreSQL timestamps. The API serializes timestamps in UTC.

| Table        | Purpose                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Project      | Owns targets, suites, and runs                                                                                                               |
| Target       | Approved fixture identity and build label, belongs to a project                                                                              |
| Suite        | Named grouping of test versions, belongs to a project                                                                                        |
| SuiteVersion | Immutable approved steps in JSONB, unique suite/version number                                                                               |
| Run          | References project, version and target; stores build label and expected steps snapshots, outcome and duration                                |
| CaseResult   | Belongs to run; stores case position, outcome, duration and safe error                                                                       |
| StepResult   | Belongs to run; stores global position, case and step order, action, duration, expected and selected observed fields, outcome and safe error |
| Artifact     | Belongs to run; stores generated screenshot ID, case position and expiration                                                                 |

Foreign keys protect the relationships. The API checks that the requested target and suite version belong to the same project before executing. The index on `Run(projectId, createdAt)` supports history retrieval. A unique run/position constraint prevents duplicate result positions. A database trigger prevents updating or deleting approved SuiteVersion rows. Run, case, step and artifact metadata insertion happens together in a Prisma nested write. Screenshots are stored before insertion and removed if the write fails. Version 1 remains immutable; Version 2 is a new approved seed. The migrations preserve historical data and backfill case summaries. Older step durations were not recorded and use zero as a compatibility default.

## Engineering choices

- PostgreSQL is the durable source of truth. No in-memory run history is needed.
- Approved steps are validated against a narrow Zod schema and relative route catalog. The caller provides UUIDs only. The server resolves fixed loopback fixture identities, supplies its own headers and blocks redirects.
- Requests have a three-second timeout and a 16 KiB streamed response limit. Only HTTP status and numeric totalCents are persisted as observations.
- Assertion mismatches are FAILED; timeout, redirects, transport failures and oversized responses are ERROR. A completed run is stored atomically with its result.
- The typed JSON protocol supports `goto`, `click`, `fill`, `expectText`, `reload`, `request`, `expectStatus`, and `expectJsonEquals`. Each case requires an assertion and has at most 20 steps. Step work has a five-second timeout, HTTP requests retain the three-second limit, and the suite uses a 60-second execution deadline.
- Every browser case uses a fresh Chromium context. Stable test IDs and auto-waiting reduce race conditions. Browser traffic is restricted to the approved fixture origin, service workers and WebSockets are blocked, and redirects are blocked before following them. A failed or errored case skips its remaining steps while subsequent cases continue.
- Synchronous execution remains in Phase 2. The API awaits the bounded suite, stores terminal results, then responds. Case results include elapsed time including browser setup and teardown. If a run has any infrastructure error its outcome is ERROR; otherwise any assertion failure yields FAILED.
- Browser failure screenshots are best-effort evidence stored with generated UUID keys outside the web root. The API checks run ownership and expiration before returning image bytes. Files expire after seven days; cleanup runs at startup and hourly while the API is running, including orphaned PNG files older than seven days. Metadata stays with the historical report, which remains readable without its image. The report describes observed behavior without claiming a root cause.
- Liveness checks whether the HTTP process responds. Readiness queries PostgreSQL.
- The dashboard presents explicit outcome text alongside color, loading and empty states, disabled controls and errors.

## Repository hygiene

Commit the source code, Prisma schema and migrations, pnpm lockfile, Compose definition, documentation, and the public `.env.example` template. Keep actual environment files, credentials, private keys, database exports, dependencies, generated builds and test artifacts out of Git. Check `git status --short` and `git diff --cached` before committing. Never put real credentials in the example template.

## Stop and preserve data

Press Ctrl+C in the development terminal and stop the database:

```sh
docker compose down
```

The named PostgreSQL volume remains. Restart with `docker compose up -d --wait db`, apply migrations, seed, then launch development again. Avoid volume removal commands if you want to retain run history.

## Phase boundary

Phase 2 implements browser and API checks against the two synthetic fixture builds with screenshot evidence and copyable reports. Suite authoring, model generation, asynchronous workers and deployment automation are future phases. See [docs/progress.md](docs/progress.md).
