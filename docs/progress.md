# DeployLens progress

## Phase 1 — API regression check

Status: implemented and automated acceptance verified locally on 2026-12-20.

### Delivered

- pnpm workspace, pinned dependencies and lockfile, Node 22.22.0, strict TypeScript, ESLint and Prettier.
- Loopback PostgreSQL Compose service with persistent volume and initial migration.
- Six related tables, immutable suite version, repeatable seed and run snapshots.
- Two concurrent HTTP fixture builds; bounded synchronous API execution with selected observations.
- Project selection, target run, history, report and request snapshot in React.
- Worker workspace reserved for future background execution. The API run service owns synchronous orchestration; HTTP handlers validate input and return responses.
- Liveness, database readiness, validation and test scripts.
- Local setup and manual demo documentation.

### Observed verification

| Command                               | Result                                                                                                                                                                                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm install --frozen-lockfile        | Passed on Node 22.22.0; lockfile verified and Prisma Client generated                                                                                                                                                                                      |
| docker compose up -d --wait db        | Passed; PostgreSQL healthy                                                                                                                                                                                                                                 |
| pnpm db:migrate                       | Passed on newly created local PostgreSQL volume                                                                                                                                                                                                            |
| pnpm db:seed (twice)                  | Passed; repeat seed succeeded                                                                                                                                                                                                                              |
| pnpm dev                              | Passed startup; API, fixture A/B and Vite listening                                                                                                                                                                                                        |
| pnpm check                            | Passed lint, strict typecheck, 3 unit tests and production build under Node 22.22.0                                                                                                                                                                        |
| pnpm verify:p1                        | Passed on Node 22.22.0: A passed, B failed despite HTTP 200, unknown target rejected, redirects blocked, byte limit enforced, only selected observation fields stored, real HTTP timeout persisted as error, and history/detail remained after API restart |
| HTTP smoke through Vite proxy         | Passed; project and approved targets returned from real database                                                                                                                                                                                           |
| pnpm exec playwright install chromium | Passed; pinned Chromium installed into temporary browser cache for this session                                                                                                                                                                            |
| pnpm test:ui                          | Passed; one real Chromium dashboard test for both builds, disabled Run button, snapshot, reload and history                                                                                                                                                |

Initial verification encountered the Fetch implementation's blocked port 4190. The verification API now uses 4188, and the rerun passed. Vite emits harmless upstream module-directive warnings for client-side dependency modules during build.

Manual Chrome dashboard smoke passed: project selection, disabled Run check before selection, Build A PASSED with 1800 cents, history, Build B FAILED with 2000 cents despite HTTP 200, and saved request snapshot. Verification intentionally retains demo run records.

### Next phase

Phase 2 introduces the browser runner, browser fixtures, typed multi-step execution and screenshot evidence. Begin only when explicitly requested. Re-run `pnpm check` and `pnpm verify:p1` before starting.

### Local setup follow-up

A delayed earlier dependency installation overwrote the final lockfile. Regenerated the lockfile with Playwright, Prettier, and the worker workspace, verified the old installation process had exited, and reran `pnpm install --frozen-lockfile` successfully using the developer's installed Node 22.22.0 and default pnpm store. Typecheck also passed. Stopped the previous development processes so the developer can start a fresh session. The PostgreSQL data volume remains available.

### Backend layering refactor

Reorganized the Phase 1 API into server startup, Express application setup, resource routers, HTTP controllers, business services, shared error middleware, and a shared Prisma Client module. The Prisma schema remains the model layer. Updated the development launcher and integration verification to start `apps/api/src/server.ts`. The database schema, migrations, HTTP paths and persisted run behavior are preserved.

Verification on Node 22.22.0:

- `pnpm check` passed lint, typecheck, three unit tests and production build.
- `pnpm db:seed` passed using the shared Prisma client.
- `pnpm verify:p1` passed existing real HTTP and PostgreSQL checks, plus malformed JSON, invalid UUID and missing-resource response checks.
- `pnpm test:ui` passed the real Chromium dashboard test using an isolated verification API on 4189 and Vite on 5174. The developer's existing development processes were preserved; the isolated processes were stopped after verification.

Phase 1 remains complete. Phase 2 has not started.

### Repository publishing review

Expanded Git ignore rules for local credentials, private keys, database exports, generated dependencies and builds, test artifacts, and workstation configuration. Restored the root public environment template with placeholder credentials and documented repository hygiene. The live environment and PostgreSQL data were preserved.

A local Gitleaks 8.30.1 scan with network disabled reported no detected secrets in the 52 commit-candidate files or the single existing local Git commit. Git checks found no tracked files matching ignore rules and confirmed that actual environment files and representative secret, backup and artifact paths are excluded. The example environment, lockfile, schema and migrations remain eligible for version control.
