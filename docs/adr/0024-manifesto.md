---
title: "ADR-050: One Manifesto, With an Order"
version: "4.6.0"
updated: "2026-12-26"
tier: 3
---

# ADR-050: One Manifesto, With an Order

- **Status:** Accepted (`2026-12-26`)
- **Related:** [Manifesto](../../MANIFESTO.md), [cost guide](../../guides/cost.md),
  [ADR-043](0017-lowest-total-cost.md), [ADR-051](0025-own-server-for-rust.md)

## Context

ADR-043 made cost a criterion for each recommendation. Three things were missing:

- **The sum.** Each part had a free option, but nobody added them up. A Rust API had free parts and a
  default host that costs US$5 a month.
- **An order.** Nothing said what wins when safety, cost, and speed conflict.
- **One place.** The principles were spread over the cost guide, the ADRs, and the README.

## Decision

1. **[`MANIFESTO.md`](../../MANIFESTO.md) holds the principles and their order.** Other documents link to
   it and do not repeat the list. The exception is one rule in `agent-contract.json`, because an agent reads
   the generated guide and not this file.
2. **The order decides a conflict.** Safety is first, so no saving pays for a security gap.
3. **The complete stack starts at zero.** The cost guide [adds up](../../guides/cost.md#complete-stacks-at-zero)
   four common stacks, with the first limit of each one and the next price.
4. **An agent that proposes a new stack shows its total,** in a table with each part, its cost today, its
   limit, and the next price.

The owner of the project decided this on `2026-12-26`: the complete stack adds up to R$ 0 and, when that
is not possible, the lowest cost wins, or the option that delivers more with fewer resources.

## Alternatives

- **Add the order to the cost guide:** safety and simplicity are not about cost, so few people would look
  for them there.
- **Let the checker measure cost:** it reads files, and the price of a project depends on its traffic.

## Consequences

- A recommendation without its total and its limits is not ready to merge.
- Prices change. Each table has the date when we read it, and the source.
- ADR-043 stays valid. Its rule for existing projects does not change: nobody has to migrate for cost
  alone.

## Versioning

**MINOR.** It adds an order and a table. No project that passes today fails because of it.
