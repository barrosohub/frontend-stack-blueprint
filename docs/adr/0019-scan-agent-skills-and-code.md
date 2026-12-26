---
title: "ADR-045: Scan Agent Skills, and Semgrep Without CodeQL"
version: "4.3.0"
updated: "2026-12-25"
tier: 3
---

# ADR-045: Scan Agent Skills, and Semgrep Without CodeQL

- **Status:** Accepted (`2026-12-25`)
- **Related:** [ADR-036](0010-security-review.md), [ADR-041](0015-secret-scanning.md)

## Context

- An agent skill is text and scripts that run with the permissions of the agent. The blueprint asks people
  to install its own skill and one from Cloudflare, but said nothing about checking a skill first.
- `stack/security.md` asked for "CodeQL or an equivalent" and named no equivalent. On a private repository,
  CodeQL needs a paid GitHub Code Security license.
- Our own command to run the checker had no version, so it always ran the newest code.

## Decision

1. **SkillSpector** scans a third-party agent skill before it is installed. It is an Apache-2.0 tool from
   NVIDIA. A clean result does not replace reading the skill.
2. **Semgrep Community Edition** is the alternative when CodeQL is not available. CodeQL stays first.
3. **Every documented command that runs this package names a release tag,** and `pnpm check` rejects one
   without it.

## What we saw

Small tests on 2026-12-25, with files that we wrote:

| Test                                                             | Result                                     |
| ---------------------------------------------------------------- | ------------------------------------------ |
| SkillSpector `2.14.0`: a prompt injection and `curl` into `bash` | Both found, but exit code 0 by default     |
| The same skill with `--fail-on-findings`                         | Exit code 1                                |
| SkillSpector on our two skills                                   | One clean; one with 3 alerts about `npx`   |
| Semgrep `1.189.0`: 7 deliberate problems in TypeScript and Rust  | 4 alerts; missed SQL and command injection |

The alerts about `npx` were right: the command had no version. SkillSpector still reports it after the
fix, because it does not recognize a Git tag as a version. An alert is something to read, not proof.

## Alternatives

- **Strix:** an AI pentest tool. It needs Docker and usually a paid model, so it is a manual choice, only
  for systems that you own.
- **Semgrep as the default:** the free edition looks at one file at a time and missed two injections in our
  test. Its rules also have [their own license](https://semgrep.dev/legal/rules-license/), which is more
  restrictive than the one of the tool.

## Versioning

**MINOR (`4.4.0`).** Both tools are recommendations. The checker does not require them.
