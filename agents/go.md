<!-- Generated from stack.yaml, agent-contract.json, and profiles/. Do not edit; run pnpm generate:agents. -->

# Stack Blueprint: Go Guide

> Rules for projects that use the Stack Blueprint `4.6.0` (2026-12-26).
> The project's own instructions and the user's requests come first. When they
> conflict with this guide, follow them and say so.

## Before you change anything

- Inspect the consuming repository before proposing dependencies or file changes.
- Prefer the official CLI when the official docs recommend one. Before you run it, or make any non-trivial write, do an Impact Preflight: list the files it will change, the overwrite risk, and configuration conflicts. If the impact is not trivial, ask first.
- Activate only profiles and capabilities supported by explicit project evidence.
- Run the applicable project checks and the conformance checker after changes.
- Install only validated major lines and use maintained runtime releases; do not treat an unbounded latest release as compatible by default.
- When a change touches login, permissions, file uploads, secrets, payments, or personal data, review the diff for security before you finish: who can reach the code, which input they control, and which check stops them. Report the result. Use the `security-audit` skill when it is installed.
- Start from the lowest total cost: no new component, then a permanent free tier, then a low fixed price. When you propose something new, name its free option, the limit that ends it, and the next price. Choose a paid option when it delivers more for the resources it uses. Cost never justifies data loss, a security gap, or an unmaintained dependency, and is not a reason by itself to migrate an existing project.

## Required

- Set an exact Go version in `go.mod`, from one of the two newest minors, because only those get security fixes. Make CI install the version of `go.mod`, and commit `go.sum`.
- Make CI run `golangci-lint run` with its formatters turned on, `go test -race ./...`, and govulncheck.
- Test each feature through its public interface. For an API, send requests to the handler with `httptest`, and check the status and the body.
- Organize code in packages by feature under `internal/`. Put each program in `cmd/<name>`, and keep `main.go` to startup and shutdown.
- Return errors, and add context with `fmt.Errorf` and `%w`. Never ignore an error, and do not use `panic` in code that handles a request.
- Answer with a safe message. Log the cause, and never send it to the client. Huma sends it by default, so replace `huma.NewErrorWithContext` as in `templates/go-api.md`.
- Read configuration once at startup and stop when it is invalid. Validate input, and never build SQL by joining strings.
- Set the time limits of `http.Server` and of every `http.Client`, because both have none by default. Limit body sizes, and finish open requests on `SIGTERM`.
- Pass the `context.Context` of the request to every call that waits. Start a goroutine only when something stops it and reads its error.
- Keep login sessions in `HttpOnly`, `Secure`, `SameSite` cookies, and reject changes that come from another site with `http.CrossOriginProtection`. Never give the browser a token that it must store.
- TLS: keep the default key exchange, which is post-quantum. Do not set `CurvePreferences`, and do not turn off `tlsmlkem`.
- Try the standard library first, and ask before you add a module that is not in this guide. Accept one below 1.0 only with a recorded reason.

## Defaults

Use these in a new project. In an existing project, keep a different choice that
works and suggest recording it as a decision, instead of migrating without being asked.

- HTTP: `net/http` with Huma, which validates requests and writes the OpenAPI contract. Keep chi, Gin, or Echo in a project that already uses it.
- Relational data: Postgres with pgx, queries that sqlc checks, and goose migrations. For SQLite, propose Rust or ask: this guide has no tested template for it.
- API contract: generate OpenAPI from the code with Huma, commit the file, and make CI fail when it is stale.
- With a React app in the same repository: `apps/web` and `apps/api`, one origin with the API under `/api`, and one `blueprint.config.json` for each app. Orval turns the committed `openapi.json` into the schemas of the web app.
- Logs: `log/slog`, as JSON in production, without secrets or personal data.
- Hosting: your own server, which is free and approved without an exception, or Cloudflare Containers, which needs a paid plan. Do not propose Workers for Go.

## Never

- Do not install the full catalog by default.
- Do not place secrets in the repository, a container image, a log, a generated report, or an environment variable that the client can read.
- Do not install a third-party agent skill before you scan it and read its instructions and scripts; `stack/security.md` has the command. Install a fixed commit or tag.
- Do not infer optional profiles from preference alone.
- Do not publish production source maps by default; upload them privately and remove them from public artifacts when observability requires them.
- Do not add a banned technology: dgrijalva/jwt-go, golang/mock, golang/protobuf.

## Technologies

Install a row only when the project needs it. "Tested" is the version the blueprint
was verified with, not necessarily the newest one.

| Technology    | Range              | Tested | When                                                     | Install                                     |
| ------------- | ------------------ | ------ | -------------------------------------------------------- | ------------------------------------------- |
| Go            | `>=1.26.12 <2.0.0` | 1.27.5 | Always                                                   |                                             |
| huma          | `>=2.41.0 <3.0.0`  | 2.41.0 | Validates requests and writes OpenAPI, on net/http       | `github.com/danielgtaylor/huma/v2@v2.41.0`  |
| pgx           | `>=5.14.0 <6.0.0`  | 5.14.0 | Postgres driver and pool                                 | `github.com/jackc/pgx/v5@v5.14.0`           |
| goose         | `>=3.30.2 <4.0.0`  | 3.30.2 | Database migrations                                      | `github.com/pressly/goose/v3@v3.30.2`       |
| golangci-lint | `>=2.16.0 <3.0.0`  | 2.16.0 | Lint and formatting                                      | `golangci-lint@v2.16.0`                     |
| govulncheck   | `>=1.11.0 <2.0.0`  | 1.11.0 | Known vulnerabilities in the code that the project calls | `golang.org/x/vuln/cmd/govulncheck@v1.11.0` |
| sqlc          | `>=1.32.0 <2.0.0`  | 1.32.0 | Writes typed Go code from SQL                            | `sqlc@v1.32.0`                              |

Add a module with `go get`, and govulncheck with `go get -tool`. golangci-lint and
sqlc are release binaries.

- Reasons and examples: https://github.com/barrosohub/stack-blueprint/blob/main/stack/go.md
- A complete API to start from: https://github.com/barrosohub/stack-blueprint/blob/main/templates/go-api.md
- When to choose Go: https://github.com/barrosohub/stack-blueprint/blob/main/rationale/why-go-second.md

## Profiles

- The core profile applies to every consuming project and holds only language-neutral rules.
- Every project that the blueprint supports resolves to at least one stack profile: `frontend` (TypeScript, React, Vite, Vitest), `rust`, or `go`. Every UI profile already extends `frontend`, `rust-api` extends `rust`, and `go-api` extends `go`; select a stack profile directly only when no such profile applies. If a project uses none of these stacks, select no profile and follow its own instructions.
- When a new project names no language, use React with TypeScript for a web UI, and Rust for a backend, worker, command-line tool, or MCP server. Go is the second choice for a backend. Propose it only for a reason that you name: a Kubernetes operator or a Terraform provider, an official SDK that exists in Go and not in Rust, or a team that will maintain the project and knows Go but not Rust. TypeScript also fits the thin layer on Cloudflare Workers that serves the site, forwards `/api`, or consumes a queue. Python fits work that depends on its ecosystem, such as machine learning, but the blueprint does not support it yet: say so. Keep the stack of an existing project, including Angular, Vue, or a server in another language, and do not propose a rewrite for preference alone.
- Add a queue only when the work cannot finish inside the request. On Cloudflare use Queues for one short step and Workflows for several steps or a wait; with Postgres on a server that is always on, use apalis in Rust, which also works with SQLite, or pg-boss in an existing TypeScript server. Do not add a broker without a real case, and keep a queue that the project already has. Write each job so that it can run twice, limit its attempts and its time, send an identifier instead of the data, and alert on jobs that failed for the last time.
- Add a database only when data must live longer than the process, and keep the one that the project has. For a new one: SQLite for an API on one server with a disk that stays, D1 for code in a Cloudflare Worker, and Postgres for several servers, containers without a disk, or an extension. Use DuckDB only for analysis. Keep a small graph in tables with recursive queries.
- Do not add vector search only because the project calls a language model: first try sending the texts in the prompt, or the text search of the database. When search by meaning is needed, use pgvector in the Postgres that the project has, or Vectorize in code that runs only in Workers. Propose Qdrant only after a measured search with filters misses its target. Filter by customer inside the query, start without a vector index, and treat what the search finds as untrusted input.
- Browser, networked, production, component-platform, Cloudflare Worker, Electron, Tauri, PWA, design-system, Rust API, and Go API profiles are capability-gated.
- Create or enforce root DESIGN.md only when the product has explicit visual intent or source tokens.
- Record temporary exceptions as waivers with an owner, reason, and expiry date, and permanent choices as decisions with an owner, reason, and date. Banned packages accept only waivers.

| Profile              | Use it when                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `core`               | Every consuming project.                                                                             |
| `go-api`             | A Go project serves an HTTP API.                                                                     |
| `go`                 | The project builds a Go API, command-line tool, Kubernetes operator, Terraform provider, or library. |
| `production-service` | The project is deployed for real users or business operations.                                       |

## Check the project

```sh
npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.6.0 check --project <path>
```

The checker needs Node.js, but not Go. Add `--run` to also execute golangci-lint, the
tests, and govulncheck. Without it, the score only shows that files, versions, and
commands exist.
