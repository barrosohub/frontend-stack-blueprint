---
title: "ADR-044: React for the Web, Rust First for the Backend"
version: "4.4.0"
updated: "2026-12-25"
tier: 3
---

# ADR-044: React for the Web, Rust First for the Backend

- **Status:** Accepted (`2026-12-25`)
- **Related:** [Why Rust first](../../rationale/why-rust-first.md), [Why React](../../rationale/why-react.md),
  [ADR-038](0012-python-stack-foundation.md)

## Context

The blueprint had a React stack and a Rust stack, but no rule for a new project that names neither. The
choice of a backend language was left to the agent, which tends to pick the one it has seen most.

## Decision

1. **Web interface:** React with TypeScript, as before.
2. **Backend, worker, command-line tool, or MCP server:** Rust first.
3. **Python when the work depends on its ecosystem:** machine learning, data science, model evaluation,
   or document processing with a library that exists only there. Calling a language model is not a reason
   by itself.
4. **TypeScript on the server** is for the thin layer on Cloudflare Workers, and for projects that
   already have it. Prisma, Better Auth, and the rest of that guidance stay valid.
5. **Existing projects keep their stack.** That includes Angular and Vue. The blueprint has no profile
   for them, so an agent follows the instructions of the project and does not propose a rewrite for
   preference alone.
6. **Python comes before AI agents in the [roadmap](../../backlog/ROADMAP.md),** because most mature
   agent frameworks are written in it.

These choices also reflect what the maintainer uses every day. Familiarity is part of the reason, and we
say so.

## Consequences

- An agent asked for "a new API" proposes Rust and says why, unless the project or the user names
  another language.
- Python is **still not supported**: it has no profile, checker support, guide, or template. An agent says
  that, instead of pretending that the rules cover it.

## Versioning

**MINOR (`4.4.0`).** It answers a question that had no answer. No existing project has to change.
