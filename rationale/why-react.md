---
title: "Why React"
updated: "2026-12-26"
tier: 3
---

# Why React

## Decision

React ≥19.2.9 as the UI rendering framework for every new web interface.

## Reasons

1. **Ecosystem dominance** — Largest ecosystem of libraries, tools, and community support in the frontend space. More packages, tutorials, and battle-tested solutions than any alternative.

2. **Talent pool** — Most frontend developers know React. Hiring, onboarding, and team scaling are significantly easier.

3. **Corporate backing** — Meta-maintained with consistent releases and long-term commitment. React 19 introduced significant improvements (Server Components, Actions, use() hook).

4. **Component model** — Function components + hooks provide a clean, composable architecture that aligns with modern JavaScript patterns.

5. **AI agent compatibility** — React is the framework with the most training data for LLMs. AI coding agents generate better React code than any alternative.

6. **Framework flexibility** — React is a library, not a framework. It works with any routing, state management, or build tool — aligning with our modular stack philosophy.

7. **React Compiler** — The stable 1.x compiler can be adopted incrementally after compatibility checks; it is an optimization tool, not a reason to remove measurement.

## Alternatives Considered

| Alternative | Why Not                                                 |
| ----------- | ------------------------------------------------------- |
| Vue 3       | Smaller ecosystem, fewer AI training examples           |
| Svelte 5    | Promising but ecosystem still maturing                  |
| Solid.js    | Excellent performance but tiny ecosystem                |
| Angular     | Opinionated framework conflicts with modular philosophy |

## When Another Framework Is Right

- **The project already uses Angular or Vue.** Keep it. A rewrite is expensive and rarely gives users
  anything new.
- **A new project has a concrete reason,** such as a team that knows only Vue, a requirement of the
  client, or a product it must fit into. Record the reason.

The blueprint has no profile, template, or check for Angular or Vue. Follow the instructions of the
project for the interface. The [backend rules](../agents/rust.md) still apply to a Rust API behind it.

## Status

✅ Core — This decision is unlikely to change in the foreseeable future.
