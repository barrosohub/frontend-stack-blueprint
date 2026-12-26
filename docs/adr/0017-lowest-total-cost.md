---
title: "ADR-043: Lowest Total Cost, Starting at Zero"
version: "4.4.0"
updated: "2026-12-25"
tier: 3
---

# ADR-043: Lowest Total Cost, Starting at Zero

- **Status:** Accepted (`2026-12-25`)
- **Related:** [Cost guide](../../guides/cost.md). [ADR-044](0018-choose-a-stack.md) applies it to
  the choice of a language.

## Context

The blueprint preferred cheap and light options in practice, such as static assets on Workers, but no
document said so. A reader could not tell why a free option came first, and a new recommendation could
arrive without its price.

## Decision

1. **Cost is a required criterion for every new recommendation.** Start with no new component, then a
   permanent free tier, then a low fixed price. The [cost guide](../../guides/cost.md) has the steps and
   the facts that each recommendation must state.
2. **Total cost, not only the invoice.** Compute, memory, storage, idle load, and the work to operate it
   count too.
3. **Paid is fine** when it delivers more for the resources it uses.
4. **Cost never justifies** data loss, a security gap, or an unmaintained dependency.
5. **It never fails an existing project.** The checker does not measure cost, and an agent does not
   propose a migration for cost alone.

## Consequences

- Cloudflare Containers stays the default host for Rust, as the **paid default with little to operate**.
  Your own server is the documented free path for the same image.
- Older recommendations get their cost facts when they are next reviewed, not all at once.

## Versioning

**MINOR (`4.4.0`).** It adds a criterion for this repository and guidance for agents. No project that
passes today fails because of it.
