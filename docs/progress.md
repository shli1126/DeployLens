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

## Phase 2 — Browser checks and evidence

Status: implemented and automated acceptance verified locally on 2026-12-21.

### Delivered

- Shared, validated JSON case and step protocol with all eight requested actions. The runner dispatches browser and HTTP operations, enforces case step limits, step timeouts and a suite deadline, and skips remaining steps in a failed case while continuing subsequent cases.
- Deterministic checkout pages for both fixture builds. Local cart and coupon state survive reload. Build A displays $18.00 and Build B displays $20.00.
- Seeded immutable Suite Version 2 with browser checkout and API quote cases. Version 1, its original JSON format, and historical run records remain available.
- Separate browser, HTTP and suite runners with fresh Chromium contexts, test-ID locators, auto-waiting, blocked service workers and WebSockets, fixture-origin request routing, and redirect blocking before following redirects.
- Additive migrations for CaseResult, StepResult case/step ordering and durations, a distinct StepOutcome including skipped, and Artifact metadata. Existing case summaries are backfilled from persisted results; old per-step duration defaults to zero where the original data was unavailable.
- Atomic nested persistence of run, case, step and artifact metadata. Browser failure screenshots are stored outside the web root under generated UUID keys. Run-scoped PNG retrieval checks ownership and expiration. Startup and hourly cleanup removes expired screenshots and old orphaned files; historical reports remain readable without images.
- Dashboard version selection, grouped cases, step outcomes and expected/observed values, failure summary, screenshot display, and a copyable text report. The original API-only report remains available.
- Playwright 1.56.1 moved from development dependencies to runtime dependencies so the server can use the existing pinned browser package. No additional package version was introduced.
- README setup, existing-database upgrade, Chromium installation, architecture, artifact retention, verification ports and manual demo updated.

### Observed verification

All commands used Node 22.22.0 and pnpm 10.28.2.

| Command                                                                           | Result                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docker compose ps`                                                               | PostgreSQL healthy; existing data volume retained                                                                                                                                                                                                                                                                                                                                               |
| `pnpm install --frozen-lockfile --offline --store-dir "$HOME/Library/pnpm/store"` | Passed; lockfile current and Prisma Client generated                                                                                                                                                                                                                                                                                                                                            |
| `pnpm db:migrate`                                                                 | Passed; both Phase 2 migrations applied to the existing database without resetting it                                                                                                                                                                                                                                                                                                           |
| `pnpm db:seed` (twice)                                                            | Passed; existing immutable versions preserved and repeat seed succeeded                                                                                                                                                                                                                                                                                                                         |
| `pnpm check`                                                                      | Passed lint, strict typecheck, five unit tests and production build                                                                                                                                                                                                                                                                                                                             |
| `pnpm verify:p1`                                                                  | Passed existing real HTTP/PostgreSQL acceptance, including error classification, selected fields, response limit, route validation and history after API restart                                                                                                                                                                                                                                |
| `pnpm verify:p2`                                                                  | Passed real Chromium and PostgreSQL checks. A has two passing cases; B has two independent failed cases with expected and observed values. Verified persisted case and step summaries, PNG bytes, run ownership, browser isolation, skipped steps and subsequent case execution, external subresource and redirect blocking, deletion of expired screenshot files, and readable historical runs |
| `pnpm test:ui`                                                                    | Two real Chromium dashboard tests passed, covering the original Version 1 experience and Version 2 independent failures, screenshot rendering, report clipboard copy and reload                                                                                                                                                                                                                 |
| `git diff --check`                                                                | Passed                                                                                                                                                                                                                                                                                                                                                                                          |

The Phase 2 acceptance script owns its verification-only fixture and API processes. Dashboard tests used an isolated API on 4187, fixtures on 4113/4114 and Vite on 5174. These verification processes were stopped afterwards; the developer's existing development services were preserved. Restart those services to load the Phase 2 code. Verification intentionally retains synthetic run records, with one screenshot expired and removed to demonstrate cleanup.

### Implementation notes and known limitations

- The first controlled subresource test served HTML without its content type; the browser did not request the image as intended. The fixture now explicitly returns text/html, and the rerun verified the blocked request and continued API case.
- The sandbox selected a different pnpm store than the installed modules directory. The initial frozen install aborted before removing modules; using the existing pnpm store succeeded. As in Phase 1, Vite reports upstream module-directive warnings while the build succeeds.
- Screenshot capture and storage are best effort. A missing or expired image does not invalidate the assertion results.
- Synchronous execution and application-level browser traffic restrictions are appropriate for the synthetic loopback fixtures. External staging targets, enforced network isolation, queue recovery, and remote deployment remain outside this phase.

### Next phase

Phase 3 introduces the project catalog, manual step editor, natural-language draft generation and explicit approval of new immutable versions. Begin only on the developer's instruction. Re-run the Phase 1 and Phase 2 verification commands before starting.

Phase 2 is complete. Phase 3 has not started.
