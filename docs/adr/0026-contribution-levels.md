---
title: "ADR-052: Contribution Rules Grow With the Risk"
version: "4.6.0"
updated: "2026-12-26"
tier: 3
---

# ADR-052: Contribution Rules Grow With the Risk

- **Status:** Accepted (`2026-12-26`)
- **Related:** [CONTRIBUTING](../../.github/CONTRIBUTING.md), [security policy](../../.github/SECURITY.md),
  [ADR-050](0024-manifesto.md)

## Context

Reviews by an agent that did not write the change found failures that our tests did not see: messages
lost behind a redirect, a job that killed its worker without a limit, an API that did not start after a
rollback, and small customers with wrong search results. Most of them have the same few causes.

The rules did not help, and some of them disagreed:

- The maintenance skill taught the commit types `bump` and `audit`, which the hook rejects.
- The skill called a new template a PATCH. The contribution guide listed it under `feat`, and each release
  with new templates was a MINOR.
- A higher minimum was always a PATCH, and also a MAJOR when a project has to change.
- The skill asked for a `rationale/` page. apalis, pg-boss, SQLite, pgvector, Qdrant, Betterleaks, Semgrep, and
  Oxlint have an ADR and no such page.
- "Sufficient LLM training data" favors old technology.
- "One change per pull request" had no number. One release had 105 files.

## Decision

1. **One place.** [CONTRIBUTING](../../.github/CONTRIBUTING.md) has the rules. `AGENTS.md`, the skill, the
   roadmap, and the evaluation list link to it.
2. **Four levels.** Clearer text needs `pnpm check`. A new technology needs evidence, a failure checklist, an
   independent review, an issue, an ADR, and the owner's decision.
3. **A failure checklist** with the causes above, for templates, scripts, CI, and new technology.
4. **An independent review** for the same changes. The owner said yes on 2026-12-26 ("sim para tudo", on the
   question about a required review).
5. **Only the owner approves.** The brief of the owner of 2026-12-26 says: "Somente o dono (`@barrosohub`)
   aprova PR". An agent never approves. It merges or releases only when the owner asks for
   that one: "merge e release só com meu pedido explícito" (2026-12-26).
6. **A higher minimum because of a published vulnerability is a PATCH,** with the advisory and a migration
   step. Any other one that fails a conforming project is a MAJOR. Another default is a MINOR while the old
   choice still conforms, as with Oxlint (ADR-042) and your own server (ADR-051).
7. **A private channel** for vulnerabilities, the form of GitHub.

## Alternatives

- **The same rules for every change:** a typo would need a review, so people would skip the rules.
- **More tests, and no review:** the author writes the tests, with the same blind spots.
- **A MAJOR for each security minimum:** projects would wait before they take a correction that they need.

## Consequences

- A change of level 3 or 4 takes longer, and costs one more session of an agent or the time of a person.
- The review needs somebody who did not write the change. With one maintainer, that is often an agent.
- CI checks the form of a pull request: the checklist, the review, what was not verified, and the lowest level
  that the changed files allow. It cannot tell if an answer is true, and it only warns when a person has to
  judge the level. A pull request can also change the checker, so the approval of the owner stays necessary.
- The templates are tested every week, and one issue lists what stopped working. GitHub turns the schedule off
  after 60 days without activity in the repository.
- The private form works only after the owner turns it on in the settings of the repository.
- "Production-proven" is now a question, and not a rule: who runs it in production. Some approved crates are
  below 1.0. Pages that name training data as a reason keep it, because they record a past decision.

## Version

None. The rules are for this repository, and no project that uses the blueprint has to change.
