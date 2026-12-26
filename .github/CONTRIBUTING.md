# Contributing to Stack Blueprint

Thank you for your interest in improving the Stack Blueprint! Read the [manifesto](../MANIFESTO.md) first:
it decides what wins when two goals conflict.

## Types of Contributions

### 📦 Propose an Addition

Want to add a new technology to the stack? Open an issue using the
[Propose Addition](ISSUE_TEMPLATE/propose-addition.md) template.

### 🗑️ Propose a Removal

Think a technology should be removed? Open an issue using the
[Propose Removal](ISSUE_TEMPLATE/propose-removal.md) template.

### ⬆️ Propose a Version Upgrade

Want to bump a minimum version? Open an issue using the
[Propose Upgrade](ISSUE_TEMPLATE/propose-upgrade.md) template.

### 📝 Documentation Fixes

For typos, clarity improvements, or broken links — open a PR directly.

## Contribution Rules

1. **Evidence-based** — All proposals must include data/reasoning
2. **Production-proven** — Only propose tech with production track record
3. **Ecosystem fit** — Technology must work with the existing stack
4. **AI-friendly** — Sufficient LLM training data for quality code generation
5. **Lowest total cost** — State the free option, its limit, and the next price ([guide](../guides/cost.md))
6. **One change per PR** — Keep changes focused and reviewable
7. **Reliability impact** — State activation profile, CI/test evidence, accessibility,
   performance, security/privacy, compatibility, and recovery implications
8. **Capability-gated by default** — New dependencies need a concrete product
   capability unless they are essential to every project

## Commit Messages

Every commit and pull request title must follow
[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<optional scope>): <what changes, in lowercase>
```

| Type                                                 | Use it for                                   |
| ---------------------------------------------------- | -------------------------------------------- |
| `feat`                                               | A new technology, profile, rule, or template |
| `fix`                                                | A wrong rule, version, link, or script       |
| `docs`                                               | Text that does not change a rule             |
| `ci`, `build`, `chore`, `test`, `refactor`, `revert` | Work on the repository itself                |

Add `!` when projects must change something to keep conforming, such as
`feat!: require Vite`. That is a MAJOR version.

`pnpm install` sets up a Git hook that checks each message. CI checks the commits and the title
again, because the title becomes the commit when the pull request is squashed. If a message is
rejected, fix it with `git commit --amend`; do not use `--no-verify`.

## Versioning Impact

| Change Type                             | Version Bump |
| --------------------------------------- | ------------ |
| New technology in stack                 | MINOR        |
| Remove technology from stack            | MAJOR        |
| New deployment target                   | MINOR        |
| Minimum version bump                    | PATCH        |
| Documentation fix                       | PATCH        |
| New backward-compatible category/policy | MINOR        |
| Breaking mandatory rule or core swap    | MAJOR        |

## Code of Conduct

Be respectful. Focus on technical merit. This is a collaborative project.
