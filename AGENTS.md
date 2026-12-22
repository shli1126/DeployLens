# AGENTS.md

## 1. Project Overview

DeployLens is an AI-assisted regression testing platform
that helps developers detect behavioral changes between
application builds.

Users describe test scenarios in natural language,
review generated test steps, approve immutable test
versions, and execute them against approved targets.

The project also serves as a hands-on learning project
for software engineering, system design, and DevOps.

## 2. Before Starting Any Task

- Read DeployLens-MVP1.md for product requirements.
- Read docs/progress.md if it exists.
- Inspect the existing codebase and git status.
- Understand existing patterns before introducing new ones.
- Preserve unrelated changes made by the user.
- Clarify ambiguous requirements that significantly
  affect architecture or product behavior.

## 3. Development Workflow

- Implement only the requested task or phase.
- Do not implement future phases prematurely.
- Break large tasks into small, verifiable changes.
- Explain significant architectural decisions before
  implementing them.
- Keep changes focused and easy to review.
- Avoid unrelated refactoring.
- Do not commit, push, or deploy unless explicitly requested.

## 4. Technology Stack

Use the following technology stack unless explicitly
instructed otherwise.

### Frontend
- React
- TypeScript
- Vite
- React Router
- TanStack Query

### Backend
- Node.js
- Express
- TypeScript
- Prisma
- PostgreSQL

### Infrastructure
- Docker and Docker Compose
- Redis and BullMQ (Phase 4 onward)
- GitHub Actions (Phase 5)

### Testing
- Vitest
- Playwright

### Tooling
- pnpm workspaces
- TypeScript strict mode
- ESLint
- Prettier

Avoid introducing unnecessary dependencies.
Explain why a new dependency is needed.

## 5. Repository Structure

- apps/web           Frontend application
- apps/api           Backend API
- apps/worker        Background job execution
- apps/fixture       Deterministic demo application
- packages/contracts Shared schemas and types
- packages/runner    Test execution engine
- infra              Infrastructure configuration
- docs               Project documentation

Respect package boundaries.
Avoid circular dependencies.
Keep shared contracts in packages/contracts.

## 6. Engineering Principles

- Prefer simplicity, readability, and maintainability.
- Follow KISS, DRY, and YAGNI principles pragmatically.
- Avoid premature optimization and abstraction.
- Prefer explicit behavior over hidden magic.
- Use meaningful variable and function names.
- Keep functions focused on a single responsibility.
- Avoid TypeScript any unless justified.
- Handle errors explicitly.
- Validate external inputs with Zod.
- Keep business logic separate from HTTP handlers.
- Use environment variables for configuration.
- Never hardcode credentials or secrets.

## 7. Architecture Rules

- PostgreSQL is the source of truth.
- Redis is used for job distribution when introduced.
- Approved test versions must be immutable.
- Test execution must be deterministic.
- Re-running an approved test must not require an LLM.
- Separate assertion failures from infrastructure errors.
- Never automatically retry assertion failures.
- Never allow generated arbitrary code execution.
- Only execute tests against approved targets.
- Never infer expected results from observed results.

## 8. Testing and Verification

- Write tests for new functionality.
- Add regression tests when fixing bugs.
- Cover happy paths, edge cases, and failure scenarios.
- Prefer testing observable behavior.
- Do not weaken existing tests to make them pass.
- Do not mock the functionality being tested.
- Keep automated tests independent of paid services.

Before completing a task, run applicable checks:

- pnpm check
- pnpm verify:p1
- pnpm verify:p2
- pnpm verify:p3
- pnpm verify:p4
- pnpm verify:p5

Run verification scripts for implemented phases only.

Never claim that an unexecuted test has passed.
Report failed or skipped checks explicitly.

## 9. Database and Infrastructure

- Use migrations for database schema changes.
- Keep seed scripts idempotent.
- Preserve persistent data during development.
- Never reset a non-test database without approval.
- Never delete Docker volumes without approval.
- Maintain an up-to-date .env.example.
- Document infrastructure prerequisites.
- Do not provision paid cloud resources without approval.
- Do not deploy externally without approval.

## 10. Documentation

Update relevant documentation whenever changing:

- Setup instructions
- Environment variables
- API contracts
- Database schemas
- Infrastructure configuration
- Verification commands

After completing a development phase, update
docs/progress.md with:

- Completed tasks
- Important implementation decisions
- Verification commands and results
- Known issues
- Remaining tasks
- Recommended next steps

## 11. Learning and Collaboration

The developer is using this project to improve their
software engineering and DevOps skills.

- Explain important implementation decisions.
- Explain why a technology or pattern is appropriate.
- Discuss meaningful engineering trade-offs.
- Explain unfamiliar infrastructure concepts.
- Provide commands the developer can run manually.
- Explain what each important command does.
- Highlight common production failure scenarios.
- Avoid unnecessary complexity for demonstration purposes.

When the user asks a conceptual question, answer it
without modifying the codebase unless requested.

When the user requests hints or guidance, do not
implement the complete solution unless requested.

## 12. Communication

- Communicate with the user in Chinese by default.
- Write code, comments, and documentation in English.
- Keep explanations concise and practical.
- Use standard English technical terminology.
- Clearly state assumptions and uncertainties.
- Provide honest technical feedback.
- Challenge incorrect assumptions when appropriate.

## 13. Task Completion

For substantial implementation tasks, provide:

1. Summary of changes
2. Files added or modified
3. Important technical decisions
4. Test results
5. Manual verification instructions
6. Relevant engineering concepts
7. Remaining issues and next steps

Stop at the requested task or phase boundary.