---
title: "Template: Threat Model"
version: "4.5.0"
updated: "2026-12-25"
tier: 2
---

# Threat Model Template

Save the block below as `THREAT-MODEL.md` in the root of the project. It tells reviewers,
people and agents, who can attack the system, what must stay true, and which findings you
want. The [security review](../guides/security-review.md) reads it.

- An agent may write a draft from the code. It marks each guess with `(assumed)`.
- An owner then corrects `Wanted`, `Not wanted`, and `Validation`, and removes the marks.
  Only the owner knows those answers, and they change the result the most.
- For each asset, say how long it must stay secret. Someone can record traffic now and open it years
  later, so a long time needs the
  [post-quantum key exchange](../stack/security.md#post-quantum-key-exchange) on every connection that
  carries it.
- Do not write open defects, secrets, internal hostnames, or customer names in the file.
- Keep it under 250 lines, and update it in the pull request that changes a surface.

The headings and the `paths:` lines are a format that the `security-audit` skill reads, so
keep them as they are.

```markdown
# Threat model: <system name>

<!-- threat-model-format: 1 -->

## System

A web application with an HTTP API. It is on the public internet, behind Cloudflare. Each
customer sees only their own data. Tests and `scripts/` do not ship.

## Principals

- P1 Visitor: anyone on the internet. Controls: every request field. Trusted for: nothing.
- P2 Customer: a signed-in user. Controls: their own records. Trusted for: their own data.
- P3 Operator: a member of the team. Controls: configuration. Trusted for: every record.

## Assets

- A1 Customer records: a leak exposes personal data. Secret for: 10 years.
- A2 Sessions: a stolen session acts as the customer. Secret for: 1 day.

## Wanted

- W1 A customer reads or changes the records of another customer. Where: S1. Why: privacy.
- W2 A visitor gets a session without valid credentials. Where: S2. Why: full access.

## Not wanted

- N1 An operator can break the service with wrong configuration.
  Reason: trusted principal. Source: this file.

## Validation

- V1 A finding names the request, who sends it, and the code path to the effect.

## Surfaces

### S1 Records API

- paths: `src/records/**`
- reached by: P1, P2
- input: path identifiers and JSON bodies
- invariants:
  - I1 Every query filters by the customer in the session. Enforced: `src/records/store.ts` `forCustomer`.
- sinks: SQL queries

### S2 Login

- paths: `src/auth/**`
- reached by: P1
- input: credentials, cookies, and redirect addresses
- invariants:
  - I2 The session identifier changes at login. Enforced: `src/auth/session.ts` `signIn`.
- sinks: session store, redirects

## Global invariants

- G1 No secret reaches the browser or the logs. Enforced: `src/config/env.ts` `publicEnv`.
```
