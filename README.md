# 🏗️ Stack Blueprint

> **The canonical stack reference for AI coding agents.** Frontend today; a Rust backend stack is planned for 4.2.0.

Formerly `frontend-stack-blueprint`. Upgrading from 3.x: see [Blueprint 3.4 → 4.0](guides/migration-paths.md#blueprint-34--40).

[![Version](https://img.shields.io/badge/version-4.0.0-blue.svg)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![LLM-Friendly](https://img.shields.io/badge/LLM-friendly-purple.svg)](llms.txt)

---

## What Is This?

A **public repository** that serves as the **single source of truth** for modern technology decisions. Designed from the ground up to be **read and applied by AI coding agents** (Claude Code, GitHub Copilot, Codex, Cursor, Gemini) when bootstrapping or contributing to **any new project it covers**.

### ✅ What It IS

- Specification of the recommended stack for new projects: frontend today, Rust backend planned
- Prescriptive, versioned documentation optimized for LLMs
- Architectural principles and quality rules that agents must follow
- An evolving reference with semantic versioning

### ❌ What It Is NOT

- Not a boilerplate/template with executable code
- Not specific to web OR desktop — the frontend stack covers both and more
- Not documentation for any single technology

---

## The Frontend Stack at a Glance

```
┌──────────────────────────────────────────────────────────────┐
│                       STACK BLUEPRINT                        │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  LANGUAGE       TypeScript ≥7 (strict, no `any`)            │
│  UI FRAMEWORK   React ≥19.2.9                               │
│  ROUTING        TanStack Router ≥1 (default)                │
│                 React Router ≥8 (alternative)                │
│  TOOLING        pnpm ≥12 · Node 26 LTS · Bun alt            │
│  BUILD          Vite ≥8 · Rolldown/Oxc (mandatory, top)     │
│  TEST           Vitest ≥5 · Playwright ≥1.61                │
│  QUALITY        CI merge gate · Husky · ESLint · Prettier   │
│  RELIABILITY    WCAG 2.2 AA · Web Vitals · rollback         │
│  SECURITY       typed env · supply chain · CSP              │
│                                                              │
│  COMPONENTS     Base UI · Radix/React Aria alt · Embla       │
│  UI PRE-STYLED  shadcn/ui (explicit base)                    │
│  STYLING        Tailwind CSS ≥4 + clsx + tailwind-merge      │
│  ANIMATION      Motion (`import from 'motion/react'`)        │
│  DESIGN (opt)   DESIGN.md contract (alpha, provisional)      │
│                                                              │
│  FORMS          React Hook Form + Zod                        │
│  DATA ACCESS    Prisma ≥7 (optional, pinned v7)              │
│  AUTH (opt)     Better Auth ≥1                               │
│  MANAGED (opt)  Neon Postgres · Cloudflare D1/R2/KV          │
│                 Hyperdrive · Turnstile · Images/Stream       │
│                 Cloudflare AI Gateway · Resend               │
│  DATES          date-fns ≥4.1 (+@date-fns/tz)               │
│  STATE          Zustand                                      │
│  SERVER STATE   TanStack Query ≥5.60                         │
│                                                              │
│  RICH TEXT      Lexical (primary) · ProseMirror (fallback)   │
│  SYNTAX         Shiki                                        │
│  ADVANCED (opt) Markdown · Tables · Charts · Mermaid         │
│                 CodeMirror · Terminal · Yjs · PDF.js         │
│  I18N           Format.js + react-intl                       │
│                                                              │
│  OBSERVABILITY  Sentry · OTel · CF Web Analytics · Statsig   │
│  ICONS          Lucide (default) | Phosphor | Tabler         │
│                 Iconoir (alternative)                        │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  DEPLOY #1      Cloudflare Workers Static Assets (mandatory) │
│  TARGETS (opt)  Browser · Workers Platform · Pages (existing)│
│                 Vercel (on request) · Electron · Tauri · PWA │
└──────────────────────────────────────────────────────────────┘
```

---

## For AI Agents

| File                                                                             | Read it to                                        |
| -------------------------------------------------------------------------------- | ------------------------------------------------- |
| [`agents/frontend.md`](agents/frontend.md)                                       | Follow the blueprint in a frontend project        |
| [`skills/apply-stack-blueprint/SKILL.md`](skills/apply-stack-blueprint/SKILL.md) | Inspect a project, plan changes, and verify them  |
| [`stack.yaml`](stack.yaml)                                                       | Get versions and install commands as data         |
| [`llms.txt`](llms.txt) and [`llms-full.txt`](llms-full.txt)                      | Browse the index, or load every guide as one file |
| [`AGENTS.md`](AGENTS.md)                                                         | Change this repository (maintainers only)         |

The guides and both `llms` files are generated from `stack.yaml`,
`agent-contract.json`, and `profiles/`, so they cannot disagree.

### How to Use in Your Project

**Check a project.** It needs no clone and no configuration beyond
`blueprint.config.json`:

```sh
npx --yes github:barrosohub/stack-blueprint check --project .
```

**Install the skill.** It lets your agent inspect the project, plan changes, and verify
them. The installer asks which agents to install it for:

```sh
npx skills add barrosohub/stack-blueprint --skill apply-stack-blueprint
```

**Enforce the code rules.** The [ESLint template](templates/eslint.config.md) includes
`stack-blueprint/eslint`, which rejects deep relative imports, banned packages, class
components, and unvalidated environment variables.

**Give the rules to your agent.** Claude Code can import the guide from a local clone in
`CLAUDE.md`:

```
@../stack-blueprint/agents/frontend.md
```

For Codex, Cursor, Copilot, opencode, and other tools that read `AGENTS.md`, add a line to
your project's `AGENTS.md` that tells the agent to read
`https://raw.githubusercontent.com/barrosohub/stack-blueprint/main/agents/frontend.md`
before it changes dependencies, configuration, or project structure.

See [Agent-Native Consumption](guides/agent-consumption.md) for profiles, decisions, and
waivers.

### Agent Installation Policy

- **Official CLI-First:** if official docs recommend a CLI, agents must
  prefer that CLI over manual scaffolding.
- **Impact Preflight:** before any official CLI execution, agents must
  evaluate file changes, overwrite risk, structural conflicts, and config
  compatibility.
- If impact is non-trivial or uncertain, agents must ask for developer
  confirmation before running the CLI.

---

## Visual Prototyping (Optional)

Start from an approved visual reference or a product brief. Use the
[visual prototyping workflow](stack/design-system.md#from-visual-reference-to-implementation)
to compare directions, capture the decisions in `DESIGN.md`, and validate a real
UI slice. Image generators and prototyping tools are interchangeable aids,
not required dependencies.

---

## Documentation Structure

```
stack-blueprint/
│
├── 📋 Entry Points (Tier 0)
│   ├── agents/frontend.md               Generated guide for projects
│   ├── llms.txt / llms-full.txt         Generated index and full text
│   ├── AGENTS.md / CLAUDE.md            For maintainers of this repository
│   ├── stack.yaml / agent-contract.json
│   └── schemas/ / profiles/ / blueprint.config.example.json
│
├── 🤖 Agent Execution
│   ├── skills/apply-stack-blueprint/     Consumer workflow, installable
│   ├── eslint/                          ESLint preset for projects
│   ├── scripts/check-project-conformance.mjs
│   ├── scripts/generate-agent-entrypoints.mjs
│   └── evals/                           Golden scenarios and scorer
│
├── 📦 stack/ (Tier 1 — The Stack)
│   ├── STACK.md          Full manifesto
│   ├── architecture.md   Mandatory principles
│   ├── core.md           TypeScript, React, Routing
│   ├── tooling.md        pnpm, Node.js, Bun
│   ├── build-and-test.md Vite-First, Native-Speed, Vitest, Quality
│   ├── reliability.md    Production Definition of Done
│   ├── security.md       Environment, browser, supply chain
│   ├── api-boundaries.md Fetch, validation, cancellation, MSW
│   ├── ui.md             Base UI, Radix, React Aria, shadcn/ui
│   ├── forms.md          RHF + Zod
│   ├── data-access.md    Data Access (optional)
│   ├── auth.md           Better Auth (optional)
│   ├── managed-services.md Managed Services (optional)
│   ├── styling.md        Tailwind, Motion
│   ├── design-system.md  DESIGN.md visual contract (optional)
│   ├── state-and-data.md Zustand + TanStack Query
│   ├── dates.md          date-fns
│   ├── content.md        Lexical, ProseMirror, Shiki
│   ├── advanced-capabilities.md Capability-gated workbench surfaces
│   ├── i18n.md           Format.js
│   ├── observability.md  Sentry, OTel, Statsig
│   └── icons.md          Lucide, Phosphor, Tabler, Iconoir
│
├── 🎯 targets/ (Tier 2 — Optional)
│   ├── browser.md / cloudflare-workers-static-assets.md
│   ├── cloudflare-platform-capabilities.md
│   ├── cloudflare-pages.md / vercel.md
│   └── electron.md / tauri.md / pwa.md
│
├── 📖 guides/ (Tier 2)
│   ├── new-project-setup.md
│   ├── package-versions.md
│   ├── project-structure.md
│   ├── agent-consumption.md
│   └── migration-paths.md
│
├── 🔧 templates/ (Tier 2)
│   ├── tsconfig / vite / vitest / Playwright / CI / wrangler configs
│   ├── env / API boundary / performance budgets
│   ├── Dependabot supply-chain updates
│   ├── cn-utility.md / zod-form-example.md
│   └── DESIGN.example.md
│
├── 💡 rationale/ (Tier 3 — Why Each Choice)
│   ├── why-pnpm.md / why-bun-runtime.md
│   ├── cloudflare-pages-vs-vercel.md
│   ├── why-prisma.md / why-cloudflare-d1.md / why-cloudflare-kv.md
│   ├── why-neon.md / why-cloudflare-r2.md / why-resend.md
│   ├── why-advanced-capabilities.md
│   ├── why-design-md.md
│   ├── why-production-reliability.md
│   ├── why-agent-native-contracts.md
│   └── why-*.md files for every technology
│
└── 🔮 backlog/ (Tier 4 — Evolution)
    ├── ROADMAP.md / under-evaluation.md / deprecated.md
```

---

## Versioning

| Type      | Bump  | Examples                                      |
| --------- | ----- | --------------------------------------------- |
| **MAJOR** | X.0.0 | Swap core tech (React → other), new principle |
| **MINOR** | 1.X.0 | New lib, new target, new category             |
| **PATCH** | 1.0.X | Version bump, docs fix                        |

See [`CHANGELOG.md`](CHANGELOG.md) for history.

---

## Contributing

See [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md) for guidelines on proposing additions, removals, and upgrades.

> **Note:** `agents/`, `llms.txt`, and `llms-full.txt` are generated. Change the source
> and run `pnpm generate:agents`; see [`AGENTS.md`](AGENTS.md).

---

## License

MIT — see [LICENSE](LICENSE) for details.
