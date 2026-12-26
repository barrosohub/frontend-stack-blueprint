---
title: "Template: Frontend CI with GitHub Actions"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Frontend CI with GitHub Actions Template

Use this baseline for a React application. For a Rust project, use the workflow in the
[Rust API template](rust-api.md#ci). For both in one repository, use the one in
[React and Rust](react-rust.md#repository).

The baseline is for user-facing applications. Remove a capability-specific
step only when the project documents why that reliability profile does not apply.

The action references below are pinned to full commit SHAs verified on
2026-12-06. Dependabot must keep GitHub Actions references current.

```yaml
# .github/workflows/ci.yml
name: CI

on:
  pull_request:
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  quality:
    name: Production quality gate
    runs-on: ubuntu-latest
    timeout-minutes: 30
    # The build validates these values. They are public, so do not use secrets here.
    env:
      VITE_APP_ENV: preview
      VITE_APP_RELEASE: ${{ github.sha }}
      VITE_API_BASE_URL: http://localhost:8080

    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1

      - name: Set up pnpm
        uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1

      - name: Set up Node.js
        uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version-file: .nvmrc
          cache: pnpm

      - name: Install from lockfile
        run: pnpm install --frozen-lockfile

      - name: Typecheck
        run: pnpm typecheck

      - name: Lint
        run: pnpm lint

      - name: Unit and integration tests
        run: pnpm test:unit

      - name: Production build
        run: pnpm build

      - name: Install Playwright browsers
        run: pnpm exec playwright install --with-deps

      - name: Critical E2E and accessibility journeys
        run: pnpm test:e2e

      - name: Upload Playwright report
        if: ${{ !cancelled() }}
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: playwright-report
          path: playwright-report/
          if-no-files-found: ignore
          retention-days: 7

  # Needs a public repository or GitHub Code Security. Without both, remove this job and
  # add a step with `pnpm audit --audit-level high` to the job above.
  dependency-review:
    name: Dependency review
    if: ${{ github.event_name == 'pull_request' }}
    runs-on: ubuntu-latest
    permissions:
      contents: read

    steps:
      - name: Checkout
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1

      - name: Reject vulnerable dependency changes
        uses: actions/dependency-review-action@bbc44d14a204704ccc493733616cd1e93a0321ec # v5.0.1

  secret-scan:
    name: Secret scan
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Checkout with the whole history
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: Reject secrets in the code and its history
        run: >-
          docker run --rm --network none --volume "$PWD:/repo:ro"
          ghcr.io/betterleaks/betterleaks:v2.0.3@sha256:71cbc4c4a4e5778ee99f178c0ddd1cfd5c7df2619c95b159fe3514e0dab27cf3
          git /repo --redact
```

When the secret scan finds something, follow [Secrets in the repository](../stack/security.md#secrets-in-the-repository).

`pnpm/action-setup` reads the version of pnpm from `packageManager` in `package.json`.

## Required package scripts

Add these to `package.json`:

```json
{
  "scripts": {
    "dev": "vite",
    "preview": "vite preview",
    "typecheck": "tsc -b",
    "lint": "oxlint --deny-warnings",
    "test:unit": "vitest run",
    "build": "vite build",
    "test:e2e": "playwright test",
    "ci": "pnpm typecheck && pnpm lint && pnpm test:unit && pnpm build && pnpm test:e2e"
  }
}
```

Repository configuration outside the workflow:

1. Protect `main` and require the applicable jobs above.
2. Enable Dependabot alerts, security updates, and
   [weekly version updates](dependabot.yml.md).
3. Enable CodeQL default setup and secret scanning/push protection where available. Without
   CodeQL, add [Semgrep](../stack/security.md#code-scanning-without-codeql).
4. Grant the workflow token read-only access by default.
5. Never expose production secrets to pull requests from untrusted forks.
