# DeployLens — Phase 1

DeployLens runs a saved API regression check against two approved local builds and records the expected and observed values in PostgreSQL. The deterministic checkout demo uses a 2000-cent item and the SAVE10 coupon. Build A returns 1800 cents. Build B deliberately returns 2000 cents while still returning HTTP 200.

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
docker compose up -d --wait db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [http://127.0.0.1:5173/projects](http://127.0.0.1:5173/projects).

The development command launches the API, both fixtures, and Vite together. Prisma Client is generated during dependency installation. The seed uses stable UUIDs and can be repeated without deleting or changing approved versions or previous runs. Database migrations are checked in and applied forward using the deploy command.

| Service               | Loopback port |
| --------------------- | ------------- |
| React dashboard       | 5173          |
| Express API           | 4100          |
| Fixture A             | 4101          |
| Fixture B             | 4102          |
| PostgreSQL            | 54329         |
| Verification-only API | 4188          |

`POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` initialize the Compose database. `DATABASE_URL` connects the API and Prisma to it. Keep those values consistent. PostgreSQL initialization variables apply when the volume is first created. The example environment contains only public placeholders. Keep actual credentials in the ignored `.env` file. The API also accepts operator-managed `API_PORT` and `FIXTURE_B_PORT` process environment settings for the isolated verification process. Fixture origins always use loopback.

## Manual demo

1. Open Projects and choose **Checkout demo**.
2. Verify the Run check button is disabled until an approved target is selected.
3. Choose **Build A** and click **Run check**. The report should show PASSED, HTTP 200 versus 200 and 1800 versus 1800 cents.
4. Return to project history, choose **Build B**, and run again. The report should show FAILED, HTTP 200 versus 200 and 1800 expected versus 2000 observed cents.
5. Expand Request snapshot to see the saved request and expectations.
6. Return to the project. Both reports should appear in history. Open either report and refresh the page.
7. Stop `pnpm dev` with Ctrl+C, then run it again. Check that both historical reports remain available.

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

The run endpoint returns HTTP 201 for a completed persisted run regardless of its assertion outcome. Use its returned ID with `GET /api/runs/:id`. For an unknown target, change the final digits of the target ID to `099`; expect HTTP 400.

The automated verification demonstrates a timeout against a real HTTP server that deliberately leaves the response pending. To inspect it manually, run the verification command, refresh history, and open the newest ERROR report. It should display Request timed out and unavailable observed fields.

## Verification

Keep `pnpm dev` running in one terminal. In another:

```sh
pnpm check
pnpm verify:p1
pnpm exec playwright install chromium
pnpm test:ui
```

Use `pnpm format` to format project code and documentation with Prettier.

`check` runs ESLint, strict TypeScript checking, Vitest unit tests, and production compilation for the server and dashboard. The verification script launches a separate API on port 4188 using the same PostgreSQL database, exercises both real fixture HTTP services, rejects invalid IDs, unknown targets and malformed JSON, verifies missing-resource responses, restarts its API, and exercises a real controlled HTTP server on an ephemeral loopback port for timeout, redirect blocking, response byte limits and selective observation storage. It verifies persisted run details and project history after restart. It leaves verification run records in history as observable demo evidence and closes its own services automatically. The Playwright platform test drives the real dashboard against both builds, checks the disabled Run button, reports, snapshots, reload and history. On Linux, install Chromium system dependencies as needed with `pnpm exec playwright install --with-deps chromium`.

## Architecture

```text
Browser / React + TanStack Query
          |
          | same-origin /api (Vite proxy)
          v
Express API ---- Prisma ---- PostgreSQL
          |
          | HTTP execution / approved target IDs
          v
Fixture A :4101     Fixture B :4102
```

| Directory          | Responsibility                                                 |
| ------------------ | -------------------------------------------------------------- |
| apps/api           | HTTP routes, persistence, migration and seed                   |
| apps/web           | React project selection, execution, reports and history        |
| apps/fixture       | Deterministic quote endpoints for both builds                  |
| apps/worker        | Reserved workspace for background execution                    |
| packages/contracts | Shared Zod schemas, identifiers and DTO types                  |
| packages/runner    | Bounded HTTP request and assertion execution                   |
| scripts            | Development process launcher and real integration verification |
| infra              | Infrastructure notes; root Compose definition                  |
| docs               | Phase progress and verification status                         |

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

For example, `POST /api/runs` is defined in `routes/runs.routes.ts`. The controller validates the request and delegates to `services/runs.service.ts`, which verifies target and suite ownership, executes the approved quote check, and writes the resulting run with Prisma. The controller returns the persisted record. Prisma models live in `prisma/schema.prisma` and are exposed by the generated client. The seed and application use the same Prisma client module within their respective processes.

## Database schema

All IDs are UUIDs and creation timestamps are timezone-aware PostgreSQL timestamps. The API serializes timestamps in UTC.

| Table        | Purpose                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| Project      | Owns targets, suites, and runs                                                                                |
| Target       | Approved fixture identity and build label, belongs to a project                                               |
| Suite        | Named grouping of test versions, belongs to a project                                                         |
| SuiteVersion | Immutable approved steps in JSONB, unique suite/version number                                                |
| Run          | References project, version and target; stores build label and expected steps snapshots, outcome and duration |
| StepResult   | Belongs to run; stores position, expected values, selected observed fields and safe error                     |

Foreign keys protect the relationships. The API checks that the requested target and suite version belong to the same project before executing. The index on `Run(projectId, createdAt)` supports history retrieval. A unique run/position constraint prevents duplicate result positions. A database trigger prevents updating or deleting approved SuiteVersion rows. Run and result insertion happens together in a Prisma nested write, keeping the terminal result consistent.

## Engineering choices

- PostgreSQL is the durable source of truth. No in-memory run history is needed.
- Approved steps are validated against a narrow Zod schema and relative route catalog. The caller provides UUIDs only. The server resolves fixed loopback fixture identities, supplies its own headers and blocks redirects.
- Requests have a three-second timeout and a 16 KiB streamed response limit. Only HTTP status and numeric totalCents are persisted as observations.
- Assertion mismatches are FAILED; timeout, redirects, transport failures and oversized responses are ERROR. A completed run is stored atomically with its result.
- Synchronous execution keeps Phase 1 small. The API awaits bounded HTTP work, writes one terminal result, then responds.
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

Phase 1 implements API checks against the two synthetic fixture builds. The browser checkout test runner, evidence capture, suite authoring, model generation, asynchronous workers and deployment automation are future phases. See [docs/progress.md](docs/progress.md).
