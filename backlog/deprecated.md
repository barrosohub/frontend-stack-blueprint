---
title: "Deprecated / Decided Against"
version: "4.6.0"
updated: "2026-12-26"
tier: 4
---

# Deprecated / Decided Against

Technologies that were evaluated and explicitly rejected from the stack. The checker reads its list from
`stack.yaml`, which also has the banned Rust crates and Go modules.

| Technology                | Reason                                                                     | Use Instead                               |
| ------------------------- | -------------------------------------------------------------------------- | ----------------------------------------- |
| **Redux**                 | Excessive boilerplate, over-engineered for most apps                       | Zustand + Query                           |
| **MobX**                  | Magic-heavy, harder to debug and reason about                              | Zustand                                   |
| **styled-components**     | Runtime JS overhead, conflicts with Tailwind approach                      | Tailwind CSS                              |
| **Emotion**               | Same runtime overhead issues as styled-components                          | Tailwind CSS                              |
| **Jest**                  | Slower, requires extra config for ESM/TypeScript                           | Vitest                                    |
| **Moment.js**             | Deprecated by maintainers, mutable, not tree-shakable                      | date-fns                                  |
| **Day.js**                | date-fns tree-shakes better in most scenarios                              | date-fns                                  |
| **Formik**                | More re-renders, larger bundle, less maintained                            | React Hook Form + Zod                     |
| **Yup**                   | Weaker TypeScript inference than Zod                                       | Zod                                       |
| **webpack**               | Slower JavaScript pipeline; outside the Vite-First Build Policy            | Vite (Rolldown/Oxc)                       |
| **Rspack / Rsbuild**      | Separate webpack-compatible ecosystem; outside the Vite-First Build Policy | Vite (Rolldown/Oxc)                       |
| **Parcel**                | Smaller plugin ecosystem, no shared test pipeline                          | Vite (Rolldown/Oxc)                       |
| **Create React App**      | Deprecated by the React team                                               | `pnpm create vite`                        |
| **Next.js**               | Non-Vite meta-framework (Turbopack/webpack)                                | Vite SPA or React Router 8 framework mode |
| **chrono** (Rust)         | Unmaintained (RUSTSEC-2026-0543)                                           | jiff                                      |
| **dgrijalva/jwt-go** (Go) | Archived, with an authorization bypass (GO-2020-0017)                      | golang-jwt/jwt                            |
| **golang/mock** (Go)      | Archived                                                                   | go.uber.org/mock                          |
| **golang/protobuf** (Go)  | Superseded                                                                 | google.golang.org/protobuf                |

## Rules

- Technologies on this list are **banned** from new projects
- If an existing project uses them, see [guides/migration-paths.md](../guides/migration-paths.md)
- Agents MUST NOT suggest or install banned technologies
- Reversal requires RFC + MAJOR version bump
- Build-tool bans (webpack, Rspack/Rsbuild, Parcel, Create React App, Next.js) allow only a time-boxed `core.no-banned-packages` waiver that records explicit developer approval ([ADR-030](../docs/adr/0004-vite-first-native-speed-tooling.md))
