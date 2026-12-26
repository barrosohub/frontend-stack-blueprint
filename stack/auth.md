---
title: "Authentication in TypeScript (optional)"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Authentication in TypeScript (optional)

> This page is for a TypeScript server or Worker. A new backend starts in Rust
> ([ADR-044](../docs/adr/0018-choose-a-stack.md)), and its login is [in the Rust page](rust.md#login).

## Better Auth ≥1.7.16

| Attribute   | Value                                                            |
| ----------- | ---------------------------------------------------------------- |
| Role        | Authentication and session management when a project needs login |
| Min Version | ≥1.7.16                                                          |
| Current     | `1.7.30`                                                         |
| Status      | ⭐ Recommended optional                                          |
| Install     | `pnpm add better-auth`                                           |
| Tooling     | `pnpm dlx auth@1.7.30 <command>`                                 |

Earlier releases have a critical flaw
([GHSA-965c-763c-88jm](https://github.com/advisories/GHSA-965c-763c-88jm)) and a high one
([GHSA-q747-mqgr-4gh7](https://github.com/advisories/GHSA-q747-mqgr-4gh7)).

### When to Use

- Use Better Auth when the project needs sign-up, sign-in, sessions, OAuth, passkeys, or auth plugins
- Do NOT install it for public or static apps that do not need authentication
- Treat authentication as a dedicated feature module: `src/features/auth/`

### Boundary

- Better Auth owns auth endpoints, session lifecycle, cookies/tokens, and auth-specific plugins
- A server-side runtime is required to mount the auth handler; frontend-only static apps are out of scope
- In React clients, create the client from `better-auth/react`
- Use Better Auth client APIs and `useSession()` for auth session state
- TanStack Query remains the standard for non-auth server state
- Zustand remains the standard for local UI state
- Never mirror auth session or tokens into Zustand

### Official CLI-First + Impact Preflight

- Better Auth provides an official CLI for `init`, `generate`, `migrate`, and `secret`
- Apply Impact Preflight before any Better Auth CLI command: files created/modified, overwrite risk, structural conflicts, and config compatibility
- If impact is non-trivial or uncertain, ask the developer before running the CLI
- As of `2026-12-26`, the official [`init` command](https://better-auth.com/docs/concepts/cli) supports Next.js only; generic Vite/React projects should follow the installation docs manually and use CLI commands such as `generate`, `migrate`, or `secret` only when applicable

### Rules

- If a TypeScript server needs authentication, Better Auth is the default recommendation
- Keep auth business logic in hooks and auth-specific utilities, never inline in components
- Keep the client instance in a dedicated shared/auth lib, then consume it from feature hooks/components
- Keep auth provider configuration, plugins, and secrets outside presentation components

### References

- Official docs: [Installation](https://better-auth.com/docs/installation)
- Official docs: [Client](https://better-auth.com/docs/concepts/client)
- Official docs: [CLI](https://better-auth.com/docs/concepts/cli)
