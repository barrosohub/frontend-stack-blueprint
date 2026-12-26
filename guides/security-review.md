---
title: "Security Review"
version: "4.2.0"
updated: "2026-12-25"
tier: 2
---

# Security Review

The conformance checker sees files, versions, and commands. It cannot see that a route
forgot to check who owns a record. A security review reads the code for that.

The blueprint uses [`security-audit`](https://github.com/cloudflare/security-audit-skill),
an agent skill from Cloudflare under the MIT license. The blueprint does not copy it. It
points to one commit, recorded in `stack.yaml` as `security.review_skill`, that was read
before it was recommended.

## When to do what

| When                                                                                              | What                                                                        | Level           |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------- |
| A change touches login, permissions, uploads, secrets, payments, or personal data                 | Review the diff before you finish                                           | Required        |
| The project runs in production                                                                    | Keep a [threat model](../templates/threat-model.md)                         | Checker warning |
| Each pull request                                                                                 | One agent comments, with the [workflow](../templates/security-review-ci.md) | Optional        |
| Before the first release with login, payments, or personal data, and after a large change to them | Full audit                                                                  | Recommended     |

A review of the diff needs no installation: read the change as someone who wants to abuse
it, and check who can reach the code, which input they control, and which check stops them.
The skill does the same with more method.

## Install the skill

```sh
npx skills add 'cloudflare/security-audit-skill#ff8913ca900023b4b50b7d0db54fb9c321d7d29f' --skill security-audit --copy
```

Then ask your agent, for example: "security review of this branch against main" or
"security audit this codebase". It needs Node.js and git.

Scan any other skill [before you install it](../stack/security.md#third-party-agent-skills).

The installer shows risk ratings. On 2026-12-22 Snyk rated the skill High, while Socket and
Gen found nothing. Snyk's reasons are what an audit does: it reads files that may hold
credentials, and it reads code that other people wrote. Reduce both risks:

- **Use a disposable container** for a full audit, with the project mounted read-only. The
  skill has a [setup for it](https://github.com/cloudflare/security-audit-skill/tree/ff8913ca900023b4b50b7d0db54fb9c321d7d29f/containers).
- **Keep real secrets out of the checkout**, including an untracked `.env`. What the agent
  reads goes to its model provider.
- **Start the agent outside the project**, so that it does not load instructions from the
  code that it reviews.

## Cost and limits

- Cloudflare measured US$17 to US$51 and 1 to 2.6 hours for a full audit of a service or a
  framework. A review of one pull request is one agent and takes minutes. Before it starts,
  the skill shows an estimate and asks.
- One run finds about half of what repeated runs find together. No finding does not mean
  that the code is safe, and a finding is a lead to confirm, not proof.
- The skill has specific rules for Vite and Cloudflare. It has none for axum, React,
  Prisma, or Better Auth, where it uses general rules.
- The dependency check reads `pnpm-lock.yaml` and `Cargo.lock`. It does not replace
  Dependabot or cargo-deny, which run without an agent.

## Keep the results private

A report lists defects that are still open. Do not commit it, and do not publish it as an
artifact of a public repository. In a public repository, comments on pull requests are
public too: run the review locally when that is a problem.

## Upgrade the skill

The skill runs with the permissions of your agent, so treat a new commit like a new
dependency. Read the difference between the two commits, update `security.review_skill` in
`stack.yaml`, and run `pnpm test:security-template`, which runs the workflow's scripts
against the new commit.
