---
title: "ADR-036: Security Review with an External Skill (v4.2.0)"
version: "4.2.0"
updated: "2026-12-25"
tier: 3
---

# ADR-036: Security Review with an External Skill

- **Status:** Accepted (`2026-12-25`)
- **Related:** Builds on ADR-034 (what a linter can prove).

## Context

The blueprint has security rules, but nothing checks whether the code follows them. The
conformance checker reads files, versions, and commands. ESLint and cargo-deny find a few
patterns and known advisories. None of them sees a missing authorization check.

Cloudflare publishes `security-audit`, an agent skill under the MIT license that reviews a
change or a whole codebase. It works in the agents that the blueprint supports.

## Decision

1. **Reference, not copy.** `stack.yaml` records one commit in `security.review_skill`, and
   `pnpm check` fails when a document names another. A copy would leave us maintaining
   about 2 MB of code that is not ours.
2. **One rule for every stack.** A change to login, permissions, uploads, secrets,
   payments, or personal data needs a review of the diff. The rule does not require the
   skill.
3. **The threat model is a warning.** `production.threat-model` in `production-service`
   does not fail a project. An error would break projects that conform to 4.1.
4. **The pull request workflow is an optional template.** It costs money and sends code to a
   model provider, so each project decides. It starts as advice and may block later.
5. **A full audit is a recommendation** before a release with login, payments, or personal
   data. The checker does not ask for a report, because a report lists open defects.

## Alternatives

- **A security skill of our own.** Rejected: more work, and less tested.
- **CodeQL only.** It stays recommended in `stack/security.md`. It finds known patterns, not
  a rule of the product that the code forgot.

## Consequences

- We review each new commit of the skill before we move the pin.
- `pnpm test:security-template` downloads the skill and runs the workflow's scripts with a
  stand-in for the agent. It does not measure how good the reviews are.
