---
title: "Why Vite"
updated: "2026-12-11"
tier: 3
---

# Why Vite

## Decision

Vite ≥8 is the **mandatory, top-priority build foundation** for every web UI:
the dev server, production build tool, and plugin host, with Vitest running on
the same pipeline. This is the Vite-First Build Policy (ADR-002, reinforced by
[ADR-030](../docs/adr/0004-vite-first-native-speed-tooling.md)).

## Reasons

1. **Native-speed toolchain** — Vite 8 bundles with Rolldown and transforms and
   minifies with Oxc, both written in Rust. Lightning CSS minifies CSS. This is
   the core of the Native-Speed Tooling Policy.
2. **Instant dev server** — Native ESM serving and fast Hot Module Replacement,
   even in large projects.
3. **One pipeline for build and test** — Vitest reuses the Vite config,
   resolver, and transforms, so tests run the same code path as the app.
4. **Plugin host for the whole stack** — React (`@vitejs/plugin-react`),
   Tailwind 4 (`@tailwindcss/vite`), Cloudflare Workers
   (`@cloudflare/vite-plugin`), PWA (`vite-plugin-pwa`), Storybook
   (`@storybook/react-vite`), TanStack Router, and the Electron and Tauri
   renderers all integrate through Vite.
5. **Vite-based SSR** — The Environment API lets frameworks such as React Router
   8 framework mode, TanStack Start, and Void run SSR on Vite, so SSR does not
   require leaving the Vite foundation.
6. **Ecosystem stability** — Vite is the shared foundation of most modern
   frontend frameworks, and its ecosystem CI tests changes against downstream
   projects.
7. **Security posture** — Vite 8.4 added an opt-in allow-list file-serve check
   for `server.fs`, planned as the next-major default.

## Alternatives Considered

| Alternative       | Why Not                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| webpack           | Slower JavaScript pipeline and heavier configuration; banned                                       |
| Rspack / Rsbuild  | Native speed, but webpack-compatible ecosystem separate from Vite, Vitest, and our plugins; banned |
| Parcel            | Smaller plugin ecosystem and no shared test pipeline; banned                                       |
| Create React App  | Deprecated by the React team; banned                                                               |
| Next.js/Turbopack | Non-Vite meta-framework coupling routing, rendering, and hosting; banned without a recorded waiver |
| esbuild (direct)  | Builder only, and Vite 8 no longer depends on it for bundling or minification                      |

## Evidence Snapshot (2026-12-11)

| Component                | Version                  | Status                                 |
| ------------------------ | ------------------------ | -------------------------------------- |
| Vite                     | `8.4.2`                  | ✅ GA                                  |
| Rolldown (standalone)    | `1.5.0`                  | ✅ GA; Vite 8.4.2 bundles the 1.4 line |
| `@vitejs/plugin-react`   | `6.3.1`                  | ✅ GA; Oxc-based Fast Refresh          |
| Vitest                   | `5.1.2` (`5.2.0-beta.2`) | ✅ GA; beta tracked only               |
| `create-vite`            | `9.4.0`                  | ✅ GA                                  |
| Vite+ (`vite-plus`)      | `1.10.0`                 | 🔬 Under evaluation                    |
| Oxlint                   | `1.99.0`                 | ✅ Default linter since `2026-12-25`   |
| Oxfmt                    | `0.84.0`                 | 🔬 Under evaluation (pre-1.0)          |
| Bundled dev mode for SSR | Vite 8.4                 | 🧪 Highly experimental; not promoted   |

See the
[Vite ecosystem and 2027 horizon research](../docs/research/2026-12-vite-ecosystem-and-2027-horizon.md).

## Status

⭐ Mandatory (top priority) — Standard build, dev, and test foundation.
