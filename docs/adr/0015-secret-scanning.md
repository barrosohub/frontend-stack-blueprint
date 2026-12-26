---
title: "ADR-041: Secret Scanning with Gitleaks"
version: "4.3.0"
updated: "2026-12-25"
tier: 3
---

# ADR-041: Secret Scanning with Gitleaks

- **Status:** Accepted (`2026-12-25`)
- **Related:** Complements [ADR-036](0010-security-review.md), which reviews changes for other flaws.

## Context

The blueprint asked for GitHub secret scanning where the plan supports it. Projects without it, and
projects on other hosts, had no check. A secret also stays in the Git history after someone deletes
it from the code.

## Decision

1. **Every production repository runs Gitleaks in CI**, on the code and the whole history. GitHub push
   protection stays recommended, because it stops the secret before it reaches the server.
2. **Run the official container image, pinned by digest**, and not `gitleaks-action`. The action has its
   own license and needs a key in repositories of an organization. The image is MIT.
3. **A secret that was found must be replaced first.** Deleting it from the code is not enough.

## Alternatives

- **Betterleaks:** the successor by the author of Gitleaks, who now adds only security fixes to
  Gitleaks. It is active and under MIT. It found the same fake secret in our test, but its version 2
  is new. See [under evaluation](../../backlog/under-evaluation.md).
- **TruffleHog:** can check whether a secret still works, but uses the AGPL license.
- **Only GitHub secret scanning:** depends on the plan and on the host.

## Consequences

- **MINOR.** The checker does not look for the job, so no project stops conforming.
- A project with old secrets in its history fails until it replaces them and records each finding in
  `.gitleaksignore`.
- This repository runs the same job.
