---
title: "ADR-041: Secret Scanning with Betterleaks"
version: "4.3.0"
updated: "2026-12-25"
tier: 3
---

# ADR-041: Secret Scanning with Betterleaks

- **Status:** Accepted (`2026-12-25`)
- **Related:** Complements [ADR-036](0010-security-review.md), which reviews changes for other flaws.

## Context

The blueprint asked for GitHub secret scanning where the plan supports it. Projects without it, and
projects on other hosts, had no check. A secret also stays in the Git history after someone deletes
it from the code.

## Decision

1. **Every production repository runs Betterleaks in CI**, on the code and the whole history. GitHub
   push protection stays recommended, because it stops the secret before it reaches the server.
2. **Betterleaks, and not Gitleaks.** Both have the same author and the MIT license. Gitleaks now
   receives only security fixes, and new work goes to Betterleaks. Gitleaks stays a supported
   alternative.
3. **Run the official image, pinned by digest, without network.** Version 2 can send a secret that it
   finds to its provider, to test it. The scan does not need that, and without network it cannot
   happen by mistake.
4. **Report every confidence level**, which is the default. In a test with five fake secrets,
   Betterleaks found all five, and Gitleaks found four: it missed the password inside a database URL.
   With a minimum of `medium`, Betterleaks found only two. Known test values go to
   `.betterleaksignore` instead.
5. **A secret that was found must be replaced first.** Deleting it from the code is not enough.

## Alternatives

- **Gitleaks:** stable and well known, but closed to new features.
- **`gitleaks-action`:** has its own license, and needs a key in repositories of an organization.
- **TruffleHog:** can also check whether a secret still works, but uses the AGPL license.
- **Only GitHub secret scanning:** depends on the plan and on the host.

## Consequences

- **MINOR.** The checker does not look for the job, so no project stops conforming.
- Version 2 of Betterleaks became stable on 2026-12-15, so a project should pin the exact version and
  read the release notes before an update.
- It reports more than Gitleaks, such as the password of a test database.
- This repository runs the same job.
