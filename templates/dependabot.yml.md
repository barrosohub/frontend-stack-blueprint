---
title: "Template: Dependabot Configuration"
version: "4.6.0"
updated: "2026-12-26"
tier: 2
---

# Dependabot Template

Keep only the entries that the repository has: `npm` for a `package.json`, `cargo` and `rust-toolchain` for a
Rust project, `gomod` for a Go project, and `docker` for a `Dockerfile`. `github-actions` applies to every project.

```yaml
# .github/dependabot.yml
version: 2

updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
      day: monday
      time: "09:00"
      timezone: Etc/UTC
    open-pull-requests-limit: 10
    groups:
      development-dependencies:
        dependency-type: development
        update-types: [minor, patch]
      production-dependencies:
        dependency-type: production
        update-types: [minor, patch]

  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
      day: monday
      time: "09:30"
      timezone: Etc/UTC
    open-pull-requests-limit: 5

  # The entries below are for a Rust project. In a repository with both, use /apps/api.
  - package-ecosystem: cargo
    directory: /
    schedule:
      interval: weekly
      day: monday
      time: "10:00"
      timezone: Etc/UTC
    open-pull-requests-limit: 10
    groups:
      crates:
        update-types: [minor, patch]

  - package-ecosystem: rust-toolchain
    directory: /
    schedule:
      interval: weekly
      day: monday
      time: "10:30"
      timezone: Etc/UTC

  # For a Go project, instead of the two entries above. It also updates govulncheck.
  - package-ecosystem: gomod
    directory: /
    schedule:
      interval: weekly
      day: monday
      time: "10:00"
      timezone: Etc/UTC
    open-pull-requests-limit: 10
    groups:
      modules:
        update-types: [minor, patch]

  - package-ecosystem: docker
    directory: /
    schedule:
      interval: weekly
      day: monday
      time: "11:00"
      timezone: Etc/UTC
```

For a crate below 1.0, a new minor may break the API, so read its changelog before you merge.

Dependabot pull requests pass the full Production Reliability gate. Review major
upgrades and security-sensitive runtime packages manually. Keep GitHub Actions
pinned to full verified commit SHAs; the comment may record the corresponding tag.
