# Changelog

All notable changes to the Stack Blueprint (Frontend Stack Blueprint before `4.0.0`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

No existing project has to change.

### Added

- **[A manifesto](MANIFESTO.md):** seven principles and their order, for when safety, cost, and speed conflict (`ADR-050`).
- **[Complete stacks at zero](guides/cost.md#complete-stacks-at-zero):** four common stacks with their total, the first limit of each one, and the next price. An agent that proposes a new stack shows the same table.
- **[Your own server](targets/own-server.md):** how to publish a Rust API with Docker Compose and Cloudflare Tunnel, and the work that stays with you. The Rust templates have a `compose.yaml`, and CI starts the API with it. With SQLite, CI also starts the worker, makes a backup, and replaces the containers.
- **A Worker for React with a Rust API on your own server:** it serves the web app and sends `/api/*` to the tunnel. CI proves that it keeps the method, the body, the cookies, and the redirects.
- **[Search by meaning in SQLite](templates/rust-sqlite-vector-search.md)** (`ADR-053`): an exact search in the file that the project has, with no new crate and no server. The [guide](stack/vector-search.md) also has a place for LanceDB and Milvus. Both are still in test, so no project should use them yet.
- **A [security policy](.github/SECURITY.md),** with a private form for vulnerabilities, a form to report a defect, and a form for pull requests.

### Fixed

- **Going back to the previous version failed after a new migration:** sqlx refuses a database with a migration that it does not know. The templates for Postgres and SQLite now start, and a test proves it. If you copied one of them, copy the new `connect` in `src/db.rs`.
- **`cargo sqlx migrate run` stopped in a project with SQLite and jobs:** the jobs record their migrations in the same table. The [page](templates/rust-sqlite.md) now adds `--ignore-missing`.

### Changed

- **Your own server is the default host for Rust,** and Cloudflare Containers is the next step (`ADR-051`). A stack with a Rust API can now start at $0, if you have a machine. In return, updates and backups are your work.
- **[Contribution rules](.github/CONTRIBUTING.md) grow with the risk** (`ADR-052`): four levels, a failure checklist, and an independent review for templates, scripts, CI, and new technology. The commit types and the version table are in one place now.

## [4.5.1] — 2026-12-26

Corrects what a review of the templates found. Configurations stay valid. If you copied a template for jobs, a database, or vector search, follow [Blueprint 4.5.0 → 4.5.1](guides/migration-paths.md#blueprint-450--451).

### Fixed

- **Cloudflare Queues lost messages behind a login page:** `fetch` followed the redirect, the page answered 200, and the message was done. The Worker now refuses redirects, and a test proves it.
- **A job that kills its worker ran forever in Rust:** apalis counts those attempts but does not stop at the limit, with Postgres and with SQLite. The templates stop after five, and the job shows up in the alert.
- **Connections to Postgres could be read or answered by others:** sqlx and `pg` use plain text without `sslmode`. The templates now ask for `verify-full` outside your own machine, and stop at startup without it. [Security](stack/security.md#connections-to-the-database) explains each mode.
- **Two processes that start together could fail with SQLite:** sqlx has no lock for migrations there, so the API and the worker collided on a new file or a new migration. The templates now wait for each other.
- **A vector index gave wrong answers to small customers:** the page said that the query does not change after you add an index. With one index for everybody, a small customer got half of the right results, and more slowly. The page now gives an index only to the large customer, and a test proves that the others stay exact. [What we measured](stack/vector-search.md#what-we-measured) has the numbers and the script.
- **The Qdrant client sent its key to another server** when an answer was a redirect. It now refuses redirects, and shows an error that is not JSON.
- **The graph query did not work in Postgres,** although two pages said so. The Postgres template has its own version, with a test.
- **pg-boss ran one job a second:** the template now takes as many as the pool has connections, and does not wait while more jobs wait.
- **An API that answers 409 lost its retries:** 409 now means that the API still works on the same key, as in the [draft standard](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/).

### Added

- **The other half of a repeated message:** the Rust template with Postgres saves the `Idempotency-Key`, and the page about Cloudflare Queues says what the API must do.
- **A route to send messages to the Cloudflare Worker,** with its own token. The page recommended it, but the code did not have it.
- **A backup for SQLite that you can run:** `api backup <directory>`, the commands to keep the copies in R2, and the steps to restore one.
- **503 when SQLite is busy,** in place of 500, so that a client knows that it can try again.
- **Limits that the pages did not mention:** the time that a container needs to stop, how to delete finished jobs, and that an abandoned message lives only in the log.

### Changed

- **CI compiles what the Rust page documents without a template:** the client for openidconnect, its exceptions in `deny.toml`, and SeaORM.
- **Loco** also needs an exception for the license MPL-2.0.

## [4.5.0] — 2026-12-26

Adds a rule for choosing a database, SQLite, and vector search. Configurations for 4.0 to 4.4 stay valid. See [Blueprint 4.4 → 4.5](guides/migration-paths.md#blueprint-44--45).

### Added

- **Choose a database:** [a guide](stack/databases.md) that starts from where the code runs: SQLite on one server, D1 in a Worker, and Postgres for several servers. It also says how to keep a small graph in tables, and when DuckDB helps ([ADR-048](docs/adr/0022-choose-a-database.md)).
- **SQLite in Rust:** tested templates for [data, backups, and a small graph](templates/rust-sqlite.md), and for [background jobs](templates/rust-sqlite-jobs.md) without another server. A test kills a worker in the middle of a job.
- **Vector search:** [a guide](stack/vector-search.md) that first asks if you need it, with costs, seven rules, and what we measured. pgvector is the default, and the templates for [pgvector](templates/rust-vector-search.md) and [Qdrant](templates/rust-qdrant.md) are tested against real servers ([ADR-049](docs/adr/0023-vector-search.md)).

## [4.4.1] — 2026-12-26

Corrects what an audit of the whole repository found, and makes the Rust templates offer the post-quantum key exchange. Configurations for 4.0 to 4.4.0 stay valid. See [Blueprint 4.4.0 → 4.4.1](guides/migration-paths.md#blueprint-440--441).

**The checker now fails projects on versions with a known security flaw:** `vite` below 8.3.7, `zod` below 4.6.6, `@tauri-apps/api` and `@tauri-apps/cli` below 2.11.1, and `wrangler` below 4.59.1. Update the package; it needs no other change.

### Added

- **Post-quantum key exchange:** [Security](stack/security.md#post-quantum-key-exchange) says how to protect traffic that someone records today, on public endpoints and on connections to the database and the login provider. Cloudflare, Neon, and Node.js already offer it, and Cloudflare Tunnel brings it to [your own server](targets/cloudflare-containers.md#start-for-free) for free. The [threat model](templates/threat-model.md) now asks how long each asset must stay secret ([ADR-047](docs/adr/0021-post-quantum-key-exchange.md)).
- **Where a backend runs:** the [targets page](targets/TARGETS.md#backend-and-tools-where-it-runs) says where to host an API, a job worker, a command-line tool, and an MCP server.
- **Which project?** The [new project guide](guides/new-project-setup.md#which-project) sends each kind of project to its own page first.

### Changed

- **Minimum versions:** the four above, plus React Router 8.5.1, pnpm 12.10.0, Better Auth 1.7.16, PDF.js 6.2.108, ProseMirror View 1.42.3, and cargo-nextest 0.9.150. The checker does not read this second group.
- **Checker:** CI workflows and runbooks also count in the root of the Git repository, so a Rust API in `apps/api` no longer needs a workspace file. The `ci` command may be a task in `mise.toml`, and a `package.json` that only pins Wrangler no longer hides the recipes of the `justfile`. A project with neither stack gets a message that says to follow its own instructions.
- **Titles:** pages that are only about the frontend say so, such as [Frontend Core](stack/core.md) and [New Frontend Project](guides/new-project-setup.md). The file names did not change. `llms.txt` groups the pages by stack.
- **Prisma and Better Auth:** only for a server that is already TypeScript, or for a Worker. A new backend follows the [Rust guide](agents/rust.md).

### Fixed

- **TLS in the Rust templates:** the connection to Postgres did not offer the post-quantum key exchange, because the sqlx feature `tls-rustls` means `ring`. The templates now use `aws-lc-rs`, also in apalis-postgres, and [Login](stack/rust.md#login) shows how to do it in openidconnect. The template's `deny.toml` rejects `ring`, so change the two features before you copy it. CI tests the connection against a server that accepts only the hybrid exchange. SeaORM now has an install command that passes that policy; Loco always brings `ring` and needs an exception.
- **Rust templates:** the [Postgres](templates/rust-postgres.md) and [jobs](templates/rust-jobs.md) pages had steps missing, so a project that followed them did not compile. Each change to a file is now a `diff` block that CI applies as written. The image of the jobs template contains the worker, and `sqlx-cli` installs without OpenSSL.
- **Checker command:** npm 12 blocks packages from Git, so the documented `npx` command failed. It has `--allow-git=root` now, which also works on npm 10 and 11.
- **Frontend templates:** the CI template sets the variables that the build requires, `wrangler.jsonc` has the block that `wrangler preview` requires, Playwright starts Vite and not the Cloudflare preview, and a commit with only ignored files no longer fails in lint-staged.
- **Outdated facts:** KV Instant is a private beta, `cf` and Artifacts are generally available, Mermaid 13 has no `sandbox` mode, Containers go up to 24 GiB, and Temporal is in every major browser.
- **Electron:** the page recommended `electron-updater` with Electron Forge, which do not work together. It now says so; the new default is [under evaluation](backlog/under-evaluation.md).

## [4.4.0] — 2026-12-25

Adds queues and background jobs, a cost criterion, and a rule for choosing a stack, and makes Oxlint the default linter. Configurations for 4.0 to 4.3 stay valid. See [Blueprint 4.3 → 4.4](guides/migration-paths.md#blueprint-43--44).

### Added

- **Email providers:** Brevo, SMTP2GO, and Cloudflare Email Sending (beta) are supported options next to Resend, which stays the recommendation. The new [Email](stack/email.md) page compares them and has the rules for sending ([ADR-040](docs/adr/0014-email-providers.md)).
- **Secret scanning:** the CI templates run [Betterleaks](https://github.com/betterleaks/betterleaks), the successor of Gitleaks, on the code and the whole history, and [Security](stack/security.md#secrets-in-the-repository) says what to do when it finds a secret. This repository runs it too ([ADR-041](docs/adr/0015-secret-scanning.md)).
- **Cost criterion:** every new recommendation starts from the lowest total cost, beginning at zero, and states its free option, its limit, and the next price. The new [cost guide](guides/cost.md) has the steps and the free limits. It never fails an existing project ([ADR-043](docs/adr/0017-lowest-total-cost.md)).
- **Which stack to use:** React for the web and [Rust first](rationale/why-rust-first.md) for the backend, with Python for work that depends on its ecosystem. Existing projects keep their stack, including Angular and Vue ([ADR-044](docs/adr/0018-choose-a-stack.md)). Python is still not supported, and now comes before AI agents in the [roadmap](backlog/ROADMAP.md#planned).
- **Rust for free:** the hosting page explains [two ways without a paid plan](targets/cloudflare-containers.md#start-for-free), and the chrono exception that the `worker` crate needs.
- **Queues and background jobs:** a [guide](stack/messaging.md) that starts from the need, and one default for each: Cloudflare Queues, Cloudflare Workflows, or jobs in Postgres with apalis in Rust and pg-boss in an existing TypeScript server. CI tests the three templates, and for the job libraries it kills a worker in the middle of a job ([ADR-046](docs/adr/0020-queues-and-background-jobs.md)).
- **MCP servers in Rust:** a [template](templates/rust-mcp.md) with `rmcp`, the official SDK, without the features that bring chrono. Its test talks to the real binary over stdio.
- **Agent skills:** [Security](stack/security.md#third-party-agent-skills) says how to scan a third-party skill with SkillSpector before you install it, and agents have a rule for it ([ADR-045](docs/adr/0019-scan-agent-skills-and-code.md)).
- **Semgrep:** the alternative for [code scanning](stack/security.md#code-scanning-without-codeql) on a private repository without CodeQL.

### Changed

- **Linter:** Oxlint is the default. The [template](templates/oxlint.config.md) uses a shared configuration, `stack-blueprint/oxlint`, which found the same problems as ESLint in our trial and ran about 7 times faster. ESLint stays approved with the same rules, and no project has to move ([ADR-042](docs/adr/0016-oxlint-default-linter.md)).
- **TypeScript:** new projects install `typescript` 7 directly. Only projects on ESLint still need the [TypeScript 6 aliases](templates/tsconfig.json.md#typescript-6-api).
- **Agent evaluations:** two new scenarios expect no profile: an existing Vue application, which must not get a migration to React, and a model training service in Python. No agent has answered them yet.
- **`agent-contract.json`:** rules that a linter proves now say `linter` instead of `eslint` in `verified_by`.

### Fixed

- **Cloudflare compatibility date:** the [Rust API](templates/rust-api.md) and [React and Rust](templates/react-rust.md) templates used `2026-12-24`, which the runtime of the pinned Wrangler `4.173.1` rejects, so `wrangler dev` did not start. They use `2026-12-06` now, like the other templates, and CI starts a Worker with every documented date. If you copied one of these templates from 4.2.0 or 4.3.0, change the date in your `wrangler.jsonc`.
- **Checker command without a version:** the documented `npx` command always ran the newest code of this repository. It names the release now, and `pnpm check` rejects a command that does not.

## [4.3.0] — 2026-12-25

Adds React and Rust in one repository, with one contract that CI checks on both sides. Configurations for 4.0 to 4.2 stay valid. See [Blueprint 4.2 → 4.3](guides/migration-paths.md#blueprint-42--43).

### Added

- **React and Rust in one repository:** a [template](templates/react-rust.md) with `apps/web` and `apps/api` on one origin. CI builds it, reads the API through the web app, and proves that a changed Rust type fails the type check of the screen that uses it ([ADR-039](docs/adr/0013-react-and-rust-in-one-repository.md)).
- **Orval:** an optional generator of Zod schemas from the `openapi.json` of the API.
- **Logo:** a prompt chevron that fits into a stack of slabs, with [files and usage rules](assets/brand/README.md).
- **Conventional Commits:** required in this repository. `pnpm install` sets up a Git hook that rejects other messages, and CI checks the commits and the title of each pull request.
- **Python foundation:** the planned Python stack will use uv, Ruff, and ty, with FastAPI as the default for APIs ([ADR-038](docs/adr/0012-python-stack-foundation.md)). Python is not supported yet.
- **Next versions:** the [roadmap](backlog/ROADMAP.md#planned) has queues and messaging, then vector search, then AI agents in TypeScript and Rust, with Python later. The candidates for [queues](docs/research/2026-12-messaging-and-queues.md) and for [vectors and agents](docs/research/2026-12-vector-and-agent-candidates.md) are recorded; none is approved yet.

### Changed

- **README:** shorter, with a quick start in three steps, and tables instead of the ASCII diagram and the file tree.
- **`AGENTS.md` for every agent:** the README now gives one setup for all agents, instead of a separate import for Claude Code.
- The example route of the Rust API template lives under `/api`, so a web app can share its origin.

### Fixed

- **Rust API template:** `openapi.json` had the title, the author, and the e-mail address of the utoipa-axum library. It now takes the title and the version from `Cargo.toml`, and each response has a description.

### Removed

- **`CLAUDE.md`:** Claude Code v2.1.277 and later reads `AGENTS.md` directly, so the import is no longer needed ([ADR-037](docs/adr/0011-agents-md-only.md)). Maintainers with an older version must upgrade.

## [4.2.0] — 2026-12-25

Adds Rust as a second stack, for APIs, tools, MCP servers, and libraries. Configurations for 4.0 and 4.1 stay valid. See [Blueprint 4.1 → 4.2](guides/migration-paths.md#blueprint-41--42).

### Added

- **Rust profiles:** `rust` is a stack profile for APIs, command-line tools, MCP servers, and libraries, and `rust-api` adds the requirements of an HTTP API ([ADR-035](docs/adr/0009-rust-stack.md)).
- **Rust guide:** `agents/rust.md` has the rules, defaults, versions, and profiles for Rust projects. The installable skill carries a copy.
- **Rust documentation:** [the Rust stack](stack/rust.md), and [Cloudflare Containers](targets/cloudflare-containers.md) with the limits and cost of running Rust on Cloudflare.
- **Rust templates:** [an axum API](templates/rust-api.md) with its image, CI, and Cloudflare files, and [Postgres with sqlx](templates/rust-postgres.md). CI builds and runs both.
- **Cargo in the checker:** it reads `Cargo.toml`, `Cargo.lock`, and `rust-toolchain.toml`, resolves workspaces, and does not need Rust installed. With `--run` it executes the five cargo checks.
- **Rust versions:** `stack.yaml` (`schema_version` `1.3`) has a `rust` section. A crate below 1.0 needs a recorded reason and a range inside one minor.
- **Banned crate:** chrono, which is unmaintained (RUSTSEC-2026-0543). Use jiff.
- **Loading skeletons:** a required frontend rule. The UI shows a skeleton with the shape of the content while it loads data that it does not have yet, and keeps the current content during a refresh. See [Loading States](stack/ui.md#loading-states) and the [template](templates/loading-skeleton.md).
- **Security review:** a [guide](guides/security-review.md) for Cloudflare's `security-audit` skill, pinned to one commit, and a rule for every stack: a change to login, permissions, uploads, secrets, payments, or personal data needs a review of the diff ([ADR-036](docs/adr/0010-security-review.md)).
- **Security templates:** a [threat model](templates/threat-model.md), and an optional workflow that [reviews each pull request](templates/security-review-ci.md).
- **Threat model warning:** `production-service` warns when there is no `THREAT-MODEL.md`. It does not fail the project or lower its score.
- **Rust scenarios:** three golden scenarios for a Rust API, an MCP server, and a Tauri app, with [results from real agents](evals/README.md#results). `pnpm eval` accepts `--scenario` to score only some of them.

### Changed

- The ban on Cloudflare Containers for standard CRUD APIs now covers only TypeScript APIs. Containers is the default host of a Rust API.
- `llms-full.txt` holds both guides.
- The version drift check also reads crate and toolchain versions in `Cargo.toml` and `rust-toolchain.toml` examples.
- A project without `package.json` can satisfy `production.script-ci` with a `ci` recipe in a `justfile` or a `Makefile`.

### Fixed

- **Configuration without waivers:** the checker rejected a `blueprint.config.json` that left `waivers` out, although the skill says to do that when the list is empty.
- **Golden scenarios:** `cloudflare-worker-app` no longer counts for or against an answer when the prompt names no host, and neither does `design-system` in `shared-design-system`. Scenarios accept `optional_profiles`.
- **Contaminated eval answers:** some agents could open this repository, which has the expected answers. Three answers of Hermes from 2026-12-24 and all three of opencode are withdrawn ([details](evals/README.md#withdrawn-answers)). `pnpm eval:run` now hides the repository and the home directory with bubblewrap, and rejects an answer that shows traces of them.

## [4.1.0] — 2026-12-25

Makes the blueprint usable by any coding agent. Configurations for 4.0 stay valid. See [Blueprint 4.0 → 4.1](guides/migration-paths.md#blueprint-40--41).

### Added

- **Results from real agents:** `pnpm eval:run` runs the golden scenarios in Claude Code, Codex, opencode, Antigravity, or Hermes. The [first results](evals/README.md#results) cover three of them.
- **ESLint preset:** `stack-blueprint/eslint` rejects deep relative imports, banned packages, class components, and raw `import.meta.env.VITE_*` reads. The [ESLint template](templates/eslint.config.md) uses it ([ADR-034](docs/adr/0008-eslint-preset-and-installable-skill.md)).
- **Installable skill:** `npx skills add barrosohub/stack-blueprint --skill apply-stack-blueprint` installs the skill for the agents you choose. It now carries its own copy of the guide and needs no clone.
- **Project guide:** `agents/frontend.md` has the rules, defaults, versions, and profiles for projects that use the blueprint ([ADR-033](docs/adr/0007-generated-guides-and-rule-levels.md)).
- **Rule levels:** `agent-contract.json` (`schema_version` `1.1`) holds every rule as `required` or `default`, with how it is verified.
- **Version drift check:** `pnpm check` fails when a document shows a version that disagrees with `stack.yaml`.
- **Checker without a clone:** `npx --yes github:barrosohub/stack-blueprint check --project <path>`.
- **`--run`:** the checker also executes the project's `typecheck`, `lint`, `test:unit`, and `build` scripts. The report now separates the evidence score from executed checks, in `verification` and `checks`.
- **Permanent decisions:** `blueprint.config.json` accepts `decisions`, which have a reason, an owner, and a date and never expire. `core.no-banned-packages` still needs an expiring waiver.
- **Monorepos:** the lockfile, CI workflow, and runbooks may live in the workspace root.

### Changed

- `agents/frontend.md`, `llms.txt`, and `llms-full.txt` are now generated completely. The root `AGENTS.md` is only for maintainers; projects that import it must import `agents/frontend.md`.
- The Vite-First, Native-Speed, and Cloudflare-First rules moved from `foundations` to the frontend rules in `agent-contract.json`. Their content did not change.
- **Golden scenarios corrected:** four scenarios now expect the profiles that the guide asks for, such as `production-service` for a public site. The profile texts did not change.
- The scenario scorer treats an inherited profile as selected, so `pwa` and `browser-app` with `pwa` score the same.
- `pnpm check` fails when an install command in the documentation pins another release tag.
- Scripts that only print or return success, such as `echo ok`, no longer satisfy a script requirement.
- The JSON report is `schema_version` `1.1`, with the new fields `verification`, `summary.decided`, and, with `--run`, `checks`.

- `blueprint-maintenance` is marked as internal, so skill installers no longer offer it to other projects.

### Removed

- `.cursor/rules/stack-blueprint.mdc`. Cursor reads `AGENTS.md`; use `agents/frontend.md` in projects.

## [4.0.0] — 2026-12-24

**Breaking release.** No technology is swapped. See [Blueprint 3.4 → 4.0](guides/migration-paths.md#blueprint-34--40).

### Breaking

- **Renamed to Stack Blueprint (ADR-032):** the repository becomes `stack-blueprint`, the consumer skill `apply-stack-blueprint`, and the Cursor rule `.cursor/rules/stack-blueprint.mdc`.
- **Language-neutral `core`:** the React, TypeScript, Vite, and Vitest requirements moved to the new `frontend` stack profile, and their IDs changed from `core.*` to `frontend.*`. Every UI profile extends `frontend`; `production-service` extends only `core`.
- The conformance checker refuses configurations that resolve to no stack profile (exit code `2`), and 3.x configurations until `blueprint_version` is updated.

### Added

- [ADR-032](docs/adr/0006-stack-blueprint-rename-and-neutral-core.md), the `stack` activation mode, and the `activation.stack` rule in `agent-contract.json`.
- `former_ids` in profile requirements: waivers that use an ID from an earlier release keep working. Contract validation rejects duplicate requirement IDs.
- The golden scenario `headless-react-hooks-package`, and an integrity check that rejects the former name outside historical documents.
- `pnpm test:templates` builds a throwaway project from the documented templates and versions, runs its `typecheck`, `lint`, `test:unit`, and `build` scripts, and confirms that type and lint errors are rejected. CI runs it as a separate `templates` job.
- Stale-reference checks for the `tsc --noEmit` script, `@better-auth/cli`, `@opentelemetry/sdk-trace-web`, and `@tanstack/router-devtools`.

### Changed

- **TypeScript 7 with typescript-eslint:** installs now follow the official side-by-side setup (`@typescript/native` for `tsc` 7, `typescript` aliased to `@typescript/typescript6`), because `typescript-eslint` fails at startup on TypeScript 7.
- **Deprecated packages replaced:** `@better-auth/cli` → `auth`, `@opentelemetry/sdk-trace-web` 2.x → `@opentelemetry/sdk-trace` 3.x with `@opentelemetry/api` `~1.10.0`, and `@tanstack/router-devtools` → `@tanstack/react-router-devtools`.
- The conformance checker resolves `npm:` aliases to the package they install, so aliased banned packages and aliased `latest` versions now fail.
- `backlog/under-evaluation.md` records the GA releases of TypeScript 7.1, tsrs 7.1, Prisma 8, Mermaid 13, and react-intl 13; none is promoted.

### Fixed

- **Type checking checked nothing:** the CI template ran `tsc --noEmit` against a root `tsconfig.json` that only holds project references. It now runs `tsc -b`. Projects created from the template should change their `typecheck` script; hidden type errors may surface.
- The form and API client templates now pass the blueprint's own ESLint template. The API client uses `AbortSignal.timeout` and `AbortSignal.any` instead of manual timers and listeners.
- `templates/tsconfig.json.md` types the Vitest globals, covers `playwright.config.ts` and `e2e/`, and keeps build info out of the project root.
- `scripts/check-project-conformance.mjs` no longer accepts unbounded specifiers (`latest`, other dist-tags, `*`, or an empty value) for packages that declare a `min_version`. Indirect specifiers such as `catalog:` and `workspace:` are still accepted, because `package.json` alone cannot resolve them.

## [3.4.0] — 2026-12-11

### Added

- **Cloudflare-First Deployment Policy (ADR-031):** Cloudflare Workers Static Assets (with `@cloudflare/vite-plugin` when a Worker runtime is needed) is now the mandatory, top-priority default deployment target for every web front-end, via `foundation.cloudflare-first` in `agent-contract.json`, `stack.yaml` (`mandatory-default-top-priority`), `targets/`, `rationale/cloudflare-pages-vs-vercel.md`, and every entry point. Cloudflare Pages is for existing projects only; Vercel, Netlify, or other hosts need an explicit developer request or a recorded constraint that rules Cloudflare out.
- [ADR-031](docs/adr/0005-cloudflare-first-deployment-and-entrypoint-streamlining.md) and a required "Cloudflare-First Deployment Policy" parity term in `scripts/check-blueprint.mjs`.
- Integrity checks that `CLAUDE.md` is exactly `@AGENTS.md` and that the removed legacy entry points do not return.

### Changed

- **Entry points streamlined:** `AGENTS.md` is the canonical root entry point (now also carrying the "Agent skills" pointers and the build-and-test reference formerly only in `CLAUDE.md`); `CLAUDE.md` is a one-line `@AGENTS.md` import; the generated Agent-Native Contract now covers four files (`AGENTS.md`, `.cursor/rules/*.mdc`, `llms.txt`, `llms-full.txt`). `README.md`, `CONTEXT.md`, `stack/STACK.md`, guides, rationale, and the maintenance skill were updated to match.
- **CI:** `blueprint-integrity.yml` now runs on `pull_request` and manual `workflow_dispatch` (no duplicate run on merge), adds `concurrency` with `cancel-in-progress`, enables the pnpm cache in `actions/setup-node`, and pins pnpm `12.29.0` and `@google/design.md` `0.5.0`. `packageManager`, `pnpm-lock.yaml`, `stack.yaml`, and all docs follow the new pins.
- **Dependabot:** npm and github-actions schedules changed from weekly to monthly.
- `templates/DESIGN.example.md` places Motion before Components, matching the section order `@google/design.md` `0.5.0` expects (lint now reports 0 warnings); `stack/design-system.md` documents the order.
- Prettier-normalized `AGENTS.md`.
- Aligned the remaining Cloudflare Pages wording with the Cloudflare-First policy (Pages is legacy, for existing projects only, never for a new project even on request) in `stack.yaml`, `targets/`, `guides/`, and `llms-full.txt`; `rationale/cloudflare-pages-vs-vercel.md` now keeps its 2026-07-30 and 2026-03-09 decisions as dated history. `scripts/generate-agent-entrypoints.mjs` emits a blank line after the begin marker so generated `AGENTS.md` stays Prettier-clean.
- Roadmap: Extended Targets moved to v3.5.0.

### Removed

- `.cursorrules` (legacy Cursor format; `.cursor/rules/*.mdc` and `AGENTS.md` remain) and `.github/copilot-instructions.md` (Copilot reads `AGENTS.md`).

## [3.3.0] — 2026-12-11

### Added

- **Vite-First Build Policy (ADR-030):** Vite ≥8 (Rolldown + Oxc) + Vitest is now the mandatory, top-priority build foundation for every web UI, documented in [ADR-030](docs/adr/0004-vite-first-native-speed-tooling.md), `stack.yaml` (`build.vite` priority, scaffold, SSR policy), `stack/build-and-test.md`, `stack/STACK.md`, `rationale/why-vite.md`, and every agent entry point. SSR stays optional and Vite-based (React Router 8 framework mode; TanStack Start and Void under evaluation).
- **Native-Speed Tooling Policy:** GA Rust/native tooling (Rolldown, Oxc, Lightning CSS, Tailwind CSS 4 Oxide, pnpm 12) is preferred on the build and test critical path; pre-1.0 tools (Oxfmt, tsrs, Vite+) stay gated, with a new native-speed evaluation criterion in `backlog/under-evaluation.md`.
- **Agent-Native Contract foundations:** `foundation.vite-first` and `foundation.native-speed` in `agent-contract.json`, regenerated into all entry points.
- **Banned bundlers:** `webpack`, Rspack/Rsbuild, Parcel, Create React App (`react-scripts`), and Next.js (`next`) in `stack.yaml` `banned`, so `core.no-banned-packages` fails unless a time-boxed waiver records explicit developer approval. Added matching rows to `stack/STACK.md` and `backlog/deprecated.md`.
- **Conformance and evals:** `banned-bundler-fail` and `banned-next-fail` conformance cases and the 7th golden scenario `migrate-webpack-spa-to-vite`.
- **Integrity checks:** `scripts/check-blueprint.mjs` now requires the "Vite-First Build Policy" and "Native-Speed Tooling Policy" terms, bans the new bundler terms, flags documented installs of the deprecated `@vitejs/plugin-react-oxc` and esbuild minifier overrides, and requires the new ADR and research files.
- **Migration paths:** Blueprint 3.2 → 3.3, webpack/Rspack/Parcel → Vite, and Next.js → Vite in `guides/migration-paths.md`.
- **2027 horizon:** tracked items with promotion criteria (Vite 9, Vite bundled dev mode for SSR, Vitest 5.2, TypeScript 7.1, Node.js 27, Vercel CLI 69, pnpm 12.29, Lighthouse CI 0.17, Biome 2.6) in `backlog/under-evaluation.md` and `backlog/ROADMAP.md`, backed by the [Vite ecosystem and 2027 horizon research](docs/research/2026-12-vite-ecosystem-and-2027-horizon.md).

### Changed

- Clarified the optional, vendor-neutral visual prototyping workflow in the
  [design contract](stack/design-system.md#from-visual-reference-to-implementation).
  Stitch and its MCP are examples, not stack dependencies.
- **Patch refresh (npm, 2026-12-11):** Vite `8.4.2`, React Router `8.5.4`, Playwright `1.66.0`, MSW `3.0.10`, Storybook `11.0.5`, ESLint `10.17.0`, typescript-eslint `8.75.0`, Radix Dialog `1.3.4`, Motion `15.0.2`, `@hookform/resolvers` `7.0.13`, Better Auth `1.7.30`, TanStack Query `5.108.7`, Shiki `4.6.1`, `@codemirror/view` `6.44.3`, Sentry `11.27.0`, Statsig `3.33.9`, Lucide `1.90.0`, Tabler `3.57.0`, Wrangler `4.173.1`, `@cloudflare/vite-plugin` `1.72.2`, Electron `45.7.0`.
- **Under evaluation:** refreshed Vite+ (`1.10.0`), Oxlint (`1.97.0` GA) / Oxfmt (`0.82.0`), tsrs (`7.1.0-rc.3`), TanStack Start (GA `1.x`), `@cloudflare/vite-plugin` v2 (`2.0.3` npm latest), Cloudflare Agents SDK (`0.36.0`), and Prisma 8 (`rc.43`). Extended Targets moved to v3.4.0 on the roadmap.
- Tailwind CSS docs now name the Oxide (Rust) engine and the `@tailwindcss/vite`-only integration.

### Fixed

- `guides/package-versions.md` drift: CodeMirror (`6.43.7` → `6.44.3`) and Yjs (`13.6.31` → `13.6.33`) now match `stack.yaml` and npm.

## [3.2.0] — 2026-12-06

### Added

- **Icons (`iconoir-react` `7.12.2`):** Added **Iconoir** (`iconoir.com`, MIT license, `>=7.11.0 <8.0.0`, `react: 18 || 19`) as an approved alternative icon library alongside Phosphor and Tabler (Lucide remains default), synced across `stack.yaml`, `schemas/stack.schema.json`, `stack/icons.md`, `stack/STACK.md`, `guides/package-versions.md`, `README.md`, `backlog/ROADMAP.md`, and all agent entry points.

## [3.1.0] — 2026-12-06

### Added

- **Cloudflare 2026 GA portfolio & ADR:** ADR-029 ([docs/adr/0003-cloudflare-2026-ecosystem-expansion.md](docs/adr/0003-cloudflare-2026-ecosystem-expansion.md)) documenting the 12-specialist 2026 Cloudflare ecosystem evaluation while keeping `core` 100% platform-agnostic
- **Portable GA Cloudflare capabilities:** added **Cloudflare Hyperdrive** (Neon Postgres ↔ Workers pooling/cache bridge), **Cloudflare Turnstile** (privacy-first bot protection with mandatory server `siteverify`), **Cloudflare Images & Stream**, **Cloudflare AI Gateway**, and **Cloudflare Web Analytics** across `stack.yaml`, `stack/managed-services.md`, `stack/observability.md`, `stack/security.md`, `stack/data-access.md`, `stack/forms.md`, and new rationale docs (`why-cloudflare-turnstile.md`, `why-cloudflare-hyperdrive.md`)
- **Workers-only runtime catalog:** created [targets/cloudflare-platform-capabilities.md](targets/cloudflare-platform-capabilities.md) covering the storage/state decision matrix (`Neon+Hyperdrive` vs `D1` vs `Durable Objects SQLite` vs `KV Instant` vs `R2`) and strictly capability-gated GA extensions (**Durable Objects SQLite + WebSockets**, **Queues**, **Workflows**, **Workers AI**, **Vectorize**, **AI Search**, **Realtime TURN/SFU/RealtimeKit**, **Browser Run**, and **Containers & Sandboxes**)
- **Conformance profile & eval scenario:** added [profiles/cloudflare-worker-app.json](profiles/cloudflare-worker-app.json) (10th profile), corresponding conformance test cases in `scripts/test-conformance.mjs`, and 6th golden scenario `cloudflare-static-spa-with-form` in `evals/scenarios.json`

### Changed

- **Cloudflare Workers target & template:** updated [targets/cloudflare-workers-static-assets.md](targets/cloudflare-workers-static-assets.md) and [templates/wrangler.jsonc.md](templates/wrangler.jsonc.md) with `@cloudflare/vite-plugin@^1.72.0` (`1.x` GA), Worker Previews (`wrangler preview`), Version URLs, Cloudflare Access for private previews, Protected Quick Tunnels, Workers KV Instant (Quicksilver), and Workers Observability / Traces OTel export
- **Contracts & schemas:** updated `schemas/stack.schema.json`, `agent-contract.json`, `guides/`, `backlog/ROADMAP.md`, and all 7 agent entry points to `3.1.0`
- **Deferred Betas tracked in evaluation backlog:** registered **Cloudflare Flagship** (Public Beta / OpenFeature vs Statsig), **Cloudflare Email Service / Email Sending** (Public Beta vs Resend), **Secrets Store**, **Agents SDK** (`0.34.1`, pre-1.0), **`@cloudflare/vite-plugin@v2` + `cf` CLI**, and **K2 / Artifacts / Monetization Gateway** in `backlog/under-evaluation.md`

## [3.0.0] — 2026-12-06

### Added

- **Research & decision record:** [docs/research/2026-12-stack-refresh.md](docs/research/2026-12-stack-refresh.md) and ADR-028 ([docs/adr/0002-frontend-stack-3-modernization.md](docs/adr/0002-frontend-stack-3-modernization.md)) documenting the 2026-12-06 GA ecosystem audit and internal drift resolution
- **Evaluation protocol:** [docs/research/2026-11-tooling-and-data-evaluation.md](docs/research/2026-11-tooling-and-data-evaluation.md) and backlog entries for `tsrs`, `Oxlint`/`Oxfmt`, `Vite+` (refreshed against `v1.8.0` and updated to `1.9.0`), `fate`, and `Void`, with reproducible benchmark gates, evaluation sequence, and revisit triggers
- **Feature co-location guidance:** UI, feature query hooks, domain types, and behavior tests synchronized across project structure, architecture, state/data docs, and `llms-full.txt`
- **Profiles & templates:** added `profiles/tauri-app.json`, `profiles/design-system.json`, `templates/wrangler.jsonc.md`, and `.github/dependabot.yml` for blueprint self-maintenance
- **Hardened conformance & CI checks:** `scripts/check-project-conformance.mjs` now enforces banned-package detection from `stack.yaml`, `min_version` floors on profiles, glob patterns, and major-compatible semver versioning; `scripts/check-blueprint.mjs` now checks frontmatter consistency, example waiver expiry, and stale v1/v2 references; `schemas/stack.schema.json` now types manifest sections

### Changed

- **Runtime & tooling baseline:** Node.js 26 LTS (`>=22.22.0` floor, with Node 24/22.22 LTS maintained), `pnpm` 12 (`12.26.0`), and pinned GitHub Actions (`checkout v7.0.1`, `setup-node v7.2.0`, `pnpm/action-setup v6.1.1`, `upload-artifact v7.0.2`, `dependency-review-action v5.0.1`)
- **Core & security:** React `>=19.2.9 <20.0.0` (`19.3.1` GA, mitigating October 2026 RSC Flight `CVE-2026-126187` / `GHSA-xqc2-xf4c-x3h3` and `GHSA-h3gv-c5rc-p453`), Vite `8.4.1`, `@vitejs/plugin-react 6.3.1`, TanStack Router `1.171.0`, React Router `8.5.3`
- **Testing & mocks:** Vitest `>=5.0.5` (`5.1.2`, excluding `CVE-2026-112948`), `@testing-library/jest-dom 8.0.0`, `@testing-library/dom 10.4.2`, `@testing-library/react 16.3.3`, Playwright `1.65.2`, `@axe-core/playwright 4.14.1`, MSW `>=3.0.0` (`3.0.9`), Storybook `>=11.0.0` (`11.0.2`)
- **UI, styling, forms, state & content:** Base UI `1.9.0`, Radix Dialog `1.3.2`, React Aria `1.23.0`, shadcn CLI `4.24.1`, Tailwind CSS `4.3.5`, tailwind-merge `3.7.3`, Motion `>=15.0.0` (`15.0.1`), React Hook Form `7.93.0`, Zod `4.6.7`, `@hookform/resolvers 7.0.12`, Zustand `5.1.0`, TanStack Query `5.108.6`, Better Auth `1.7.29`, Lexical `0.54.0`, Shiki `4.6.0`, Lucide `1.88.0`
- **Data access & observability pins:** pinned `prisma@^7.10.1 @prisma/client@^7.10.1` so `prisma@latest` (`8.0.0-rc.40`) is not pulled accidentally; pinned `@opentelemetry/api@^1.9.1` alongside `@opentelemetry/sdk-trace-web@2.12.0` due to its `<1.10.0` peer cap; upgraded `@sentry/react` to `>=11.0.0` (`11.23.0`)
- **Advanced capabilities, i18n & targets:** `@tanstack/react-table >=9.0.0` (`9.3.1`), `recharts 3.11.3`, `mermaid >=12.0.0` (`12.4.1`), `pdfjs-dist 6.5.438`, `react-intl >=12.0.0` (`12.2.3`), `wrangler 4.171.0`, `vercel 68.6.0`, `electron >=45.0.0` (`45.6.1`) with `@electron-forge/cli 8.0.1`, `@tauri-apps/cli 2.13.0`, `vite-plugin-pwa >=2.0.0` (`2.0.0`)
- **Migration guide:** added Blueprint `2.0 → 3.0` migration steps in `guides/migration-paths.md`

### Fixed

- Aligned profile file/script requirements with blueprint guides and templates (`src/shared/api/request.ts`, `e2e/*.spec.ts`, `src/preload/index.ts`, `src/**/*.stories.tsx`, VitePWA inline manifest, `"ci"` script)
- Fixed Zod 4 breaking template errors (`errorMap` → `error`, `z.email()`, `z.url()`, `z.flattenError()`), missing `agreeToTerms` checkbox in `templates/zod-form-example.md`, deprecated `tseslint.config()` and `explicit-function-return-type` in `templates/eslint.config.md`, CommonJS `__dirname` in `templates/vitest.config.md`, and `npm install` commands in templates
- Replaced obsolete `: JSX.Element` annotations with `React.JSX.Element` across stack docs and templates
- Cleared residual v1.x/v2.0 drift across `llms-full.txt`, `CLAUDE.md`, Cursor rules, `targets/electron.md`, `targets/vercel.md`, `stack/dates.md`, `rationale/why-tanstack.md`, `rationale/why-date-fns.md`, and `backlog/under-evaluation.md`, and standardized frontmatter across all templates and rationale docs

## [2.0.0] — 2026-07-30

### Added

- **Research record:** primary-source review of the 2026 frontend ecosystem and
  migration constraints
- **Migration contract:** explicit 1.9 → 2.0 path for runtimes, build tools,
  TypeScript, routing, UI primitives, Prisma, CI, and deployments
- **Cloudflare target:** Workers Static Assets is documented for new projects
- **Agent operations:** GitHub issue-tracker and domain-documentation conventions
  adapted from the Matt Pocock skills repository

### Changed

- **Runtime baseline:** Node.js 24 LTS by default, Node.js ≥22.22 compatibility
  floor, pnpm 11.18, and conditional Corepack guidance
- **Core stack:** TypeScript 7.0.2, React 19.2.8, React Router 8.3, Vite 8.2,
  Vitest 4.1, Playwright 1.62, ESLint 10.8, and current supporting packages
- **UI:** Base UI is the new-project shadcn default; Radix UI and React Aria are
  explicit supported alternatives
- **Data:** Prisma 7 uses its ESM-first generated client and driver-adapter model
- **Build safety:** public production source maps are prohibited by default
- **Cloud deployment:** Workers Static Assets replaces Pages as the default for
  new Cloudflare projects; existing Pages projects remain supported

### Fixed

- Removed obsolete `baseUrl`, manual Vite alias duplication, and deprecated
  TypeScript configuration patterns
- Resolved the class-component prohibition conflict by allowing class-based
  React Error Boundaries where the framework API requires them
- Replaced automatic future-technology promises with evidence-based review gates

## [1.9.0] — 2026-07-13

### Added

- **Machine contracts:** JSON Schemas validate `stack.yaml`, project profiles, the canonical agent contract, consumer configuration, and eval scenarios
- **Composable profiles:** core, browser, networked, production, component-platform, Electron, and PWA evidence contracts with explicit activation rules
- **Consumer skill:** `apply-frontend-blueprint` guides inspection, profile selection, Impact Preflight, authorized changes, verification, and waiver handling
- **Conformance:** a dependency-light checker reports project file, package, script, and evidence compliance as JSON or Markdown
- **Golden evals:** five realistic scenarios score profile precision, required capabilities, prohibited capabilities, and verification selection
- **Decision record:** ADR-026 documents why portable contracts preserve the repository's contextual purpose

### Changed

- **Generated entry points:** a compact block in all seven agent surfaces now derives from `agent-contract.json`
- **Integrity CI:** installs pinned repository tooling, validates all contracts, checks generated drift, self-tests evals, and runs the existing blueprint audit
- **Supply chain:** the integrity workflow and production CI template pin current Checkout and Setup Node releases to verified full commit SHAs
- **Roadmap:** agent-native consumption becomes v1.9.0 and Extended Targets moves to v1.10.0

## [1.8.0] — 2026-07-13

### Added

- **Production Reliability:** profile-based Definition of Done covering deterministic CI, critical-path E2E, accessibility, performance, compatibility, release identity, rollout, and rollback
- **Security and API boundaries:** typed public environment contract, supply-chain controls, CSP/Trusted Types guidance, fetch cancellation/timeout, Zod response validation, error taxonomy, retry rules, and MSW scenarios
- **Browser target:** Baseline Widely Available default with explicit engine matrix, progressive enhancement, preview smoke, cache/security headers, and rollback requirements
- **Templates:** production GitHub Actions CI, Playwright + axe, typed environment, typed fetch client, and field/lab performance budgets
- **Decision record:** ADR-025 documents the reliability profiles, selected defaults, alternatives, and operational tradeoffs

### Changed

- **Build and test:** Playwright ≥1.61 and WCAG 2.2 AA evidence join Vitest; CI is now authoritative while Husky remains local feedback
- **Observability:** Sentry, OpenTelemetry, and Statsig are capability-gated with privacy, sampling, retention, ownership, and cost requirements
- **Machine-readable manifest:** `stack.yaml` records reliability, security, API, browser, package, and activation policies and bumps the blueprint to 1.8.0
- **Agent entry points:** all seven surfaces now apply the Production Reliability contract and explicit trusted-boundary rules
- **Migration guide:** adds Cypress, request client, environment, CI, and browser-support migration paths
- **Roadmap:** Production Reliability replaces the former Quality of Life milestone; extended targets remain planned for 1.9.0

## [1.7.0] — 2026-07-13

### Added

- **DESIGN.md Design Contract:** provisional, opt-in guidance for project-level visual intent, machine-readable tokens, agent precedence, and lifecycle rules
- **Template:** `templates/DESIGN.example.md` provides a lintable starting point that consuming projects must customize before use
- **Decision record:** ADR-024 and `rationale/why-design-md.md` document the fit, alternatives, alpha risk, and promotion gate
- **Tailwind 4 flow:** pinned CLI guidance exports DESIGN.md tokens into generated `src/app/design-tokens.css`

### Changed

- **Machine-readable manifest:** `stack.yaml` now records `@google/design.md` 0.3.0 as provisional optional tooling and bumps the blueprint to 1.7.0
- **Agent entry points:** all seven surfaces now require agents to read a root `DESIGN.md` before UI work when the contract is present
- **Integrity CI:** the official pinned CLI validates the example contract, while the local integrity checker enforces file and terminology parity
- **Roadmap:** remaining quality-of-life work moves to 1.8.0 and extended targets to 1.9.0

## [1.6.0] — 2026-07-13

### Added

- **Advanced capabilities:** capability-gated defaults for secure Markdown, data tables, business charts, Mermaid diagrams, CodeMirror editing, xterm.js/node-pty terminals, Yjs collaboration, and PDF.js viewing
- **Decision record:** `rationale/why-advanced-capabilities.md` and `ADR-023` document the selection criteria, boundaries, and rejected blanket-install approach
- **Integrity CI:** dependency-free `scripts/check-blueprint.mjs` validates version markers, entry-point parity, banned-list parity, required files, and internal Markdown links
- **GitHub Actions:** `blueprint-integrity.yml` runs the drift audit on pull requests and pushes to `main`

### Changed

- **Electron target:** expanded process isolation, typed IPC, CSP/navigation/permission controls, native-module release gates, signed updates, and packaged-build validation
- **Machine-readable manifest:** `stack.yaml` now includes the optional `advanced_capabilities` decision matrix and version `1.6.0`
- **Entry points:** synchronized all agent-facing surfaces with the optional capability layer
- **Evaluation backlog:** `better-sqlite3` remains under evaluation until native Electron ABI/prebuild compatibility is proven for the chosen release matrix

## [1.5.0] — 2026-03-09

### Added

- **Data Access:** `Prisma` added as the recommended optional TypeScript ORM for projects that need ORM-backed server-side or edge data access
- **Managed Services:** `Cloudflare D1` and `Cloudflare KV` added as optional Cloudflare-specific managed data services
- **Stack docs:** new `stack/data-access.md` Tier 1 specification for ORM boundary, Prisma usage, and the D1-specific caveat
- **Rationale:** `rationale/why-prisma.md`, `rationale/why-cloudflare-d1.md`, `rationale/why-cloudflare-kv.md`, plus `ADR-020` through `ADR-022`

### Changed

- **Machine-readable manifest:** `stack.yaml` now includes `data_access`, `cloudflare_d1`, `cloudflare_kv`, and blueprint version `1.5.0`
- **Managed service policy:** `stack/managed-services.md` now distinguishes Neon as the default for Postgres, D1 as Cloudflare-specific serverless SQL, and KV as key-value storage rather than relational storage
- **Evaluation policy:** `Drizzle ORM` moved into `backlog/under-evaluation.md` instead of being promoted into the approved stack because it is still on a pre-`v1` track in the official docs
- **Cloudflare target guidance:** `targets/cloudflare-pages.md` and `targets/TARGETS.md` now explicitly separate frontend hosting from optional Cloudflare data services

## [1.4.0] — 2026-03-09

### Added

- **Tooling:** `pnpm` is now the priority package manager and `Bun` is documented as an alternative runtime in the new `stack/tooling.md` layer
- **Cloud targets:** `Cloudflare Pages` added as the priority cloud frontend deployment target and `Vercel` as the secondary cloud frontend deployment target
- **Rationale:** `rationale/why-pnpm.md`, `rationale/why-bun-runtime.md`, `rationale/cloudflare-pages-vs-vercel.md`, plus `ADR-017` through `ADR-019`

### Changed

- **Machine-readable manifest:** `stack.yaml` now includes the top-level `tooling` block, Cloudflare Pages and Vercel target metadata, and blueprint version `1.4.0`
- **Package manager policy:** operational docs and install guidance are now `pnpm`-first, with `pnpm dlx` / `pnpm exec` replacing `npx` as the primary CLI pattern
- **Entry points:** synced `AGENTS.md`, `CLAUDE.md`, Cursor rules, `llms.txt`, `llms-full.txt`, Copilot instructions, and `README.md` with tooling defaults and cloud deployment targets
- **Setup and target docs:** `guides/new-project-setup.md`, `targets/TARGETS.md`, and related operational guides now document Cloudflare Pages first, Vercel second, and Bun as runtime-only alternative

## [1.3.0] — 2026-03-09

### Added

- **Managed Services:** Neon Postgres, Cloudflare R2, and Resend added as recommended optional providers for database, object storage, and email capabilities
- **Stack docs:** new `stack/managed-services.md` Tier 1 specification for managed-service boundaries, provider-first policy, and CLI guidance
- **Rationale:** `rationale/why-neon.md`, `rationale/why-cloudflare-r2.md`, `rationale/why-resend.md`, plus `ADR-014` through `ADR-016`

### Changed

- **Machine-readable manifest:** `stack.yaml` now includes `managed_services` and blueprint version `1.3.0`
- **Manifest philosophy:** `stack/STACK.md` now explicitly allows optional provider recommendations without prescribing backend architecture
- **Entry points:** synced `AGENTS.md`, `CLAUDE.md`, Cursor rules, `llms.txt`, `llms-full.txt`, Copilot instructions, and `README.md` with the new optional managed-services layer
- **Setup guide:** `guides/new-project-setup.md` now includes an explicit optional managed-services step without making providers part of the base install

## [1.2.0] — 2026-03-09

### Added

- **Authentication:** Better Auth added as the recommended optional authentication layer when a project needs login/session management
- **Stack docs:** new `stack/auth.md` Tier 1 specification for authentication boundary, React client usage, and Better Auth CLI guidance
- **Rationale:** `rationale/why-better-auth.md` and `ADR-013` documenting the Better Auth decision

### Changed

- **Machine-readable manifest:** `stack.yaml` now includes `auth.better_auth` and blueprint version `1.2.0`
- **Entry points:** synced `AGENTS.md`, `CLAUDE.md`, Cursor rules, `llms.txt`, `llms-full.txt`, Copilot instructions, and `README.md` with the new optional auth layer
- **Setup guide:** `guides/new-project-setup.md` now includes an explicit optional authentication step without making auth part of the base install

## [1.1.1] — 2026-03-01

### Added

- **Governance:** `Official CLI-First` policy across core docs and all agent entry points
- **Safety:** `Impact Preflight` mandatory checks before official CLI execution
- **Guidance:** explicit preflight checklist in `guides/new-project-setup.md`

### Changed

- **shadcn/ui behavior:** agents must use official CLI baseline setup (`npx shadcn@latest init`) and must not manually recreate CLI-generated base files
- **Agent contracts:** added confirmation requirement when Impact Preflight indicates non-trivial or uncertain risk
- **Release metadata:** blueprint bumped to `1.1.1` with date `2026-03-01`

## [1.1.0] — 2026-02-28

### Changed

- **State:** Zustand is now the primary client state manager (replaces TanStack Store which is alpha v0.x)
- **Animation:** Motion (successor to Framer Motion) — package `motion`, import from `motion/react`
- **Cursor IDE:** `.cursor/rules/*.mdc` replaces deprecated `.cursorrules` as modern entry point
- **Node.js:** Vite 7 requires Node.js >=20.19 or >=22.12 (documented across all entry points)
- **TanStack Store:** Moved to `backlog/under-evaluation.md` — designated priority successor to Zustand at v1 GA

### Added

- `.github/copilot-instructions.md` for GitHub Copilot onboarding
- `.claude/skills/blueprint-maintenance/` internal maintenance skill (with cross-agent symlinks)
- React Server Components (RSC) security advisory in `stack/core.md`
- Entry point drift warning in `README.md`
- TanStack Store succession plan documented across `state-and-data.md`, `rationale/why-tanstack.md`, `stack.yaml`
- Universal governance protocol blocks across agent entry points (`AGENTS.md`, `CLAUDE.md`, Cursor, Copilot, `llms.txt`, `llms-full.txt`)
- Drift-audit and tech-agnostic invariants added to `.claude/skills/blueprint-maintenance/SKILL.md`

### Fixed

- Path alias escaping (`@/*`) in agent-facing files
- Broken relative links in `.github/CONTRIBUTING.md`
- `react-intl` date formatting accuracy in `stack/i18n.md`
- Consumer boundary clarified: external agents consume `llms*`; local maintenance is delegated to `SKILL.md`

## [1.0.0] — 2026-02-28

### Added

- **Core Stack:** TypeScript ≥5.9, React ≥19.2, TanStack Router ≥1, React Router ≥7.1
- **Build & Test:** Vite ≥7, Vitest ≥3.2, Husky, lint-staged, ESLint, Prettier
- **UI Components:** Radix UI, shadcn/ui (recommended), Floating UI, Embla Carousel, cmdk
- **Styling & Animation:** Tailwind CSS ≥4, clsx, tailwind-merge (cn() utility), Framer Motion
- **Forms & Validation:** React Hook Form + Zod
- **Dates & Time:** date-fns ≥4.1, @date-fns/tz
- **State & Data:** TanStack Store (client), TanStack Query ≥5.60 (server)
- **Content & Editing:** Lexical (primary), ProseMirror (fallback), Shiki
- **Internationalization:** Format.js, react-intl
- **Observability:** Sentry, OpenTelemetry, Statsig
- **Icons:** Lucide (default), Phosphor, Tabler
- **Deployment Targets:** Browser (default), Electron ≥33, Tauri ≥2.10, PWA
- **Architecture Principles:** Modular by feature, Strong typing, DRY, KISS, YAGNI, React Compiler
- **Agent Entry Points:** CLAUDE.md, AGENTS.md, .cursorrules, llms.txt, llms-full.txt, stack.yaml
- **Guides:** New project setup, package versions, project structure, migration paths
- **Templates:** tsconfig, vite, vitest, tailwind, eslint, husky, cn-utility, zod-form
- **Rationale:** Why docs for every major technology decision
- **Backlog:** Roadmap, under evaluation, deprecated
