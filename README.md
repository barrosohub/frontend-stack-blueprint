<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-dark.svg">
  <img alt="Stack Blueprint" src="assets/brand/logo-light.svg" height="72">
</picture>

<h3>One tested stack that your coding agent can read, apply, and check.</h3>

<p>
  Decisions, versions, and rules for <strong>frontends in React</strong> and <strong>backends in Rust or Go</strong>.<br>
  Your agent follows them, and one command shows whether the project does.
</p>

<p>
  <a href="CHANGELOG.md"><img alt="Version 4.6.0" src="https://img.shields.io/badge/version-4.6.0-2563EB?style=flat-square&labelColor=111827"></a>
  <a href="#the-stacks"><img alt="Stacks: React, Rust, and Go" src="https://img.shields.io/badge/Stacks-React%20%C2%B7%20Rust%20%C2%B7%20Go-2563EB?style=flat-square&labelColor=111827"></a>
  <a href="llms.txt"><img alt="Available as llms.txt" src="https://img.shields.io/badge/LLMs-llms.txt-2563EB?style=flat-square&labelColor=111827"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/License-MIT-2563EB?style=flat-square&labelColor=111827"></a>
</p>

<p>
  <a href="#quick-start"><strong>Quick start</strong></a> &nbsp;·&nbsp;
  <a href="#the-stacks">The stacks</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#profiles">Profiles</a> &nbsp;·&nbsp;
  <a href="#documentation">Documentation</a> &nbsp;·&nbsp;
  <a href="#contributing">Contributing</a>
</p>

</div>

---

Ask a coding agent to start a project and it picks libraries from memory: some old, some abandoned, and different each time. Stack Blueprint gives it one set of choices that were already made and tested together.

- **Decided.** One default for each job, with [the reason written down](DECISIONS.md) and a list of what not to use.
- **Current.** Versions live in one file, [`stack.yaml`](stack.yaml), with the range that is supported and the version that was tested.
- **Checkable.** A command compares your project with the rules and points to the evidence for each one.
- **Light on cost.** It [starts at zero](guides/cost.md): nothing new to run, then a free tier, then the option that delivers more for the resources it uses.
- **Flexible.** Your project's own instructions come first. You can record a permanent decision or a temporary exception.

It is not a boilerplate: there is no app to clone. It works in new projects and in ones you already have.

## Quick start

### 1. Give it to your agent

Install the skill. The installer asks which agents you use:

```sh
npx skills add barrosohub/stack-blueprint --skill apply-stack-blueprint
```

Then ask for what you want, for example:

> Use the Stack Blueprint to start a dashboard with login. Show me the plan before you change anything.

<details>
<summary><strong>Prefer not to install a skill?</strong> Add one line to your project's <code>AGENTS.md</code></summary>

<br>

```md
Before you change dependencies, configuration, or project structure, read
https://raw.githubusercontent.com/barrosohub/stack-blueprint/main/agents/frontend.md
```

That address is for a React frontend. For a backend or a tool, end it with `agents/rust.md` or `agents/go.md`.

Codex, Cursor, Copilot, opencode, and Claude Code (v2.1.277 or later) read `AGENTS.md`. If your project also has a `CLAUDE.md`, add the line `@AGENTS.md` to it, because Claude Code then reads only that file by default.

</details>

### 2. Choose what applies to your project

Create `blueprint.config.json` in the project, with the [profiles](#profiles) that describe it. The skill can do this for you:

```json
{
  "blueprint_version": "4.6.0",
  "profiles": ["browser-app", "production-service"]
}
```

For a Rust API, use `"profiles": ["rust-api"]`, and for a Go API, `"profiles": ["go-api"]`.

### 3. Check the project

You need Node.js, but no clone. npm 12 needs `--allow-git=root`, and older versions accept it:

```sh
npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.6.0 check --project .
```

This is part of the result for [Remote Jobs for Devs](https://github.com/barrosohub/remote-jobs-for-devs), on 2026-12-25:

```text
- Status: PASS
- Evidence score: 100% (files, versions, and scripts that exist)
- Profiles: core, frontend, browser-app, cloudflare-worker-app, production-service, design-system
- Findings: 33 passed, 0 failed, 0 waived, 2 decided, 1 warnings
```

The score shows that files, versions, and scripts exist, not that they work. Add `--run` to also run the project's own checks, only in projects you trust.

## The stacks

You install only what your project needs. Optional items stay out until something asks for them.

Starting from nothing? Use **React** for the interface and **[Rust first](rationale/why-rust-first.md)** for the backend. Python is for work that depends on its ecosystem, such as machine learning, and is [not supported yet](backlog/ROADMAP.md#planned). If your project already has a stack, keep it.

### Frontend: React and TypeScript

| Job             | Default                                                                                     | Also supported                          |
| --------------- | ------------------------------------------------------------------------------------------- | --------------------------------------- |
| Language and UI | [TypeScript ≥7, React ≥19.2.9](stack/core.md)                                               |                                         |
| Build and tests | [Vite ≥8.3.7, Vitest ≥5, Playwright ≥1.61](stack/build-and-test.md)                         |                                         |
| Packages        | [pnpm ≥12 on Node 26 LTS](stack/tooling.md)                                                 | Bun runtime                             |
| Routing         | [TanStack Router ≥1](stack/core.md)                                                         | React Router ≥8                         |
| Components      | [shadcn/ui on Base UI](stack/ui.md)                                                         | Radix, React Aria                       |
| Styling         | [Tailwind CSS ≥4, Motion](stack/styling.md)                                                 |                                         |
| Data and state  | [TanStack Query ≥5.60, Zustand](stack/state-and-data.md)                                    |                                         |
| Forms           | [React Hook Form, Zod](stack/forms.md)                                                      |                                         |
| Hosting         | [Cloudflare Workers Static Assets](targets/cloudflare-workers-static-assets.md)             | [Vercel, on request](targets/vercel.md) |
| Desktop and PWA | Optional: [Electron](targets/electron.md), [Tauri](targets/tauri.md), [PWA](targets/pwa.md) |                                         |

Also covered: [login](stack/auth.md), [databases](stack/databases.md), [database access](stack/data-access.md), [translations](stack/i18n.md), [dates](stack/dates.md), [icons](stack/icons.md), [rich text](stack/content.md), [charts, tables, and editors](stack/advanced-capabilities.md), [email](stack/email.md), [background jobs](stack/messaging.md), and [monitoring](stack/observability.md). See [the full frontend stack](stack/STACK.md).

### Backend and tools: Rust

For APIs, command-line tools, MCP servers, and libraries.

| Job           | Default                                                                    | Also supported                 |
| ------------- | -------------------------------------------------------------------------- | ------------------------------ |
| HTTP          | axum with tower-http, on tokio                                             | actix-web, Loco                |
| Database      | [sqlx with SQLite or Postgres](stack/databases.md)                         | SeaORM                         |
| API contract  | OpenAPI generated with utoipa                                              |                                |
| Login         | axum-login with tower-sessions                                             |                                |
| Dates         | jiff                                                                       |                                |
| Vector search | [pgvector](stack/vector-search.md)                                         | Vectorize, Qdrant              |
| Jobs          | [apalis with Postgres or SQLite, or Cloudflare Queues](stack/messaging.md) |                                |
| MCP servers   | [rmcp](templates/rust-mcp.md)                                              |                                |
| Checks        | rustfmt, clippy, cargo-nextest, cargo-deny                                 |                                |
| Hosting       | [Cloudflare Containers](targets/cloudflare-containers.md) (paid plan)      | For free: Workers, your server |

See [the Rust stack](stack/rust.md), or start from [a complete API](templates/rust-api.md) or [an MCP server](templates/rust-mcp.md).

### Backend and tools: Go, the second choice

Rust comes first for a new backend. Go is for a [reason that you can name](rationale/why-go-second.md), such as a Kubernetes operator, or a team that knows Go and not Rust.

| Job                   | Default                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| HTTP and API contract | `net/http` with Huma, which writes OpenAPI                                                      |
| Database              | [Postgres with pgx, sqlc, and goose](templates/go-postgres.md)                                  |
| Checks                | golangci-lint, the race detector, govulncheck                                                   |
| Hosting               | Your server, for free, or [Cloudflare Containers](targets/cloudflare-containers.md) (paid plan) |

See [the Go stack](stack/go.md), which also says what it does not cover yet, or start from [a complete API](templates/go-api.md).

### Web app and API in one repository

`apps/web` has the React frontend, and `apps/api` has the backend. The API publishes its contract, the web app gets validated types from it, and CI fails when a change in the API would break a screen. Start from [the template with Rust](templates/react-rust.md); [Go changes two files](templates/go-api.md#with-a-react-app).

## How it works

| Step           | What happens                                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Read**    | The agent reads a short guide: [React frontend](agents/frontend.md), [Rust](agents/rust.md), or [Go](agents/go.md). Each rule is marked as required or a default. |
| **2. Inspect** | It looks at your project and picks only the profiles that the project shows it needs.                                                                             |
| **3. Plan**    | It lists the files it will change and the risks, and asks you first when the impact is not trivial.                                                               |
| **4. Check**   | It runs your project's checks and the blueprint's checker, and reports what passed and what did not.                                                              |

The guides are generated from the same data that the checker reads, so they cannot disagree. We also [test the blueprint in real agents](evals/README.md#results) and publish the answers, including the ones that went wrong.

For code rules that a linter can prove, the [Oxlint configuration](templates/oxlint.config.md) rejects banned packages, deep relative imports, class components, and environment variables that nobody validated.

## Profiles

A profile is a set of requirements for one kind of project. `core` always applies, and the others add to it.

| Your project                              | Profile                     |
| ----------------------------------------- | --------------------------- |
| Runs in the browser                       | `browser-app`               |
| Is a React app that calls an API          | `networked-app`             |
| Is a React app on Cloudflare Workers      | `cloudflare-worker-app`     |
| Works offline or can be installed         | `pwa`                       |
| Is a desktop app                          | `electron-app`, `tauri-app` |
| Is a component library                    | `component-platform`        |
| Has a visual contract in `DESIGN.md`      | `design-system`             |
| Is a Rust API                             | `rust-api`                  |
| Is a Rust tool, MCP server, or library    | `rust`                      |
| Is a Go API                               | `go-api`                    |
| Is a Go tool, operator, or library        | `go`                        |
| Is another kind of React and Vite project | `frontend`                  |
| Has real users, in any stack              | `production-service`        |

If a requirement does not fit, record a decision (permanent) or a waiver (with an expiry date). See [how to use both](guides/agent-consumption.md#decisions).

## Documentation

| I want to                           | Read                                                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start a project                     | [React app](guides/new-project-setup.md), [Rust API](templates/rust-api.md), [Go API](templates/go-api.md), or [web and API](templates/react-rust.md) |
| Copy a configuration that works     | [Templates](templates/)                                                                                                                               |
| Know why something was chosen       | [Decisions](DECISIONS.md) and [rationale](rationale/)                                                                                                 |
| Use the checker in CI or a monorepo | [Agent-native consumption](guides/agent-consumption.md)                                                                                               |
| Review a change for security        | [Security review](guides/security-review.md)                                                                                                          |
| Upgrade from an older version       | [Migration paths](guides/migration-paths.md)                                                                                                          |
| Load everything into a model        | [`llms.txt`](llms.txt) (index) or [`llms-full.txt`](llms-full.txt) (all guides)                                                                       |
| See what comes next                 | [Roadmap](backlog/ROADMAP.md) and [technologies under evaluation](backlog/under-evaluation.md)                                                        |

This project was formerly `frontend-stack-blueprint`. If you use 3.x, see [how to upgrade to 4.0](guides/migration-paths.md#blueprint-34--40).

## Contributing

Suggestions to add, remove, or upgrade a technology are welcome, with evidence. Start with the [contributing guide](.github/CONTRIBUTING.md). To change this repository, read [`AGENTS.md`](AGENTS.md) and run `pnpm check` before you commit.

Versions follow [Semantic Versioning](https://semver.org): replacing a core technology is a major version, and a new option is a minor one. Every change is in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE)
