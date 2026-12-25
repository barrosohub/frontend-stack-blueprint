---
title: "Template: Security Review of Pull Requests"
version: "4.2.0"
updated: "2026-12-25"
tier: 2
---

# Security Review Template

One agent reads each pull request and comments on the security defects that the change
introduces. It is optional. Read the [security review guide](../guides/security-review.md)
first, for the cost, the privacy limits, and when to block a merge.

Before you copy the workflow:

1. Add `THREAT-MODEL.md` from the [threat model template](threat-model.md) to the default
   branch. The review works without it, but reports more that you will not act on.
2. Create an API key only for this workflow, with a spending limit, and save it as the
   repository secret `ANTHROPIC_API_KEY`.

The workflow starts as advice: `FAIL_ON: never` comments and never fails. After a few weeks
of useful comments, change it to `high` and make the check required.

```yaml
# .github/workflows/security-review.yml
name: Security review

on:
  # Never use pull_request_target here: it would give the change access to secrets.
  pull_request:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

env:
  FAIL_ON: never # "high" blocks the merge
  MODEL: claude-opus-5-6
  MAX_USD: "5" # the agent stops at this cost

jobs:
  review:
    # Pull requests from forks and Dependabot get no secrets, so there is no review.
    if: >-
      github.event.pull_request.head.repo.full_name == github.repository &&
      github.event.pull_request.user.login != 'dependabot[bot]'
    runs-on: ubuntu-latest
    timeout-minutes: 20
    outputs:
      reviewed: ${{ steps.packet.outputs.reviewed }}
    steps:
      - name: Check out the change
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: Check out the review skill
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          repository: cloudflare/security-audit-skill
          ref: ff8913ca900023b4b50b7d0db54fb9c321d7d29f
          path: .security-audit-skill
          persist-credentials: false

      - name: Move the skill out of the change
        run: mv .security-audit-skill "$RUNNER_TEMP/skill"

      - name: Build the review packet
        id: packet
        run: |
          status=0
          node "$RUNNER_TEMP/skill/skills/security-audit/diff-review/build-packet.cjs" \
            --base "origin/$GITHUB_BASE_REF" --head HEAD \
            --out "$RUNNER_TEMP/review-packet.md" \
            --meta "$RUNNER_TEMP/review-meta.json" || status=$?
          # 10 means that only documentation, tests, or generated files changed.
          if [ "$status" -eq 10 ]; then exit 0; fi
          if [ "$status" -ne 0 ]; then exit "$status"; fi
          echo "reviewed=true" >> "$GITHUB_OUTPUT"

      - name: Install the agent
        if: steps.packet.outputs.reviewed
        run: npm install --global @anthropic-ai/claude-code@2.1.358

      # The agent can only read files: no shell, no network, and no instructions or
      # settings from the change. Without a reply, the gate reports a failed review.
      - name: Review the change
        if: steps.packet.outputs.reviewed
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          claude --print --bare --model "$MODEL" --max-budget-usd "$MAX_USD" \
            --tools Read,Grep,Glob --permission-mode dontAsk --strict-mcp-config \
            --disable-slash-commands --no-session-persistence \
            < "$RUNNER_TEMP/review-packet.md" > "$RUNNER_TEMP/review-output.txt" ||
            : > "$RUNNER_TEMP/review-output.txt"

      - name: Check the findings
        id: gate
        if: steps.packet.outputs.reviewed
        run: |
          status=0
          node "$RUNNER_TEMP/skill/skills/security-audit/diff-review/gate.cjs" \
            --input "$RUNNER_TEMP/review-output.txt" \
            --meta "$RUNNER_TEMP/review-meta.json" \
            --repo . --fail-on "$FAIL_ON" \
            --markdown "$RUNNER_TEMP/review-comment.md" || status=$?
          echo "status=$status" >> "$GITHUB_OUTPUT"

      - name: Keep the comment for the next job
        if: steps.packet.outputs.reviewed
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: security-review
          path: ${{ runner.temp }}/review-comment.md
          retention-days: 1

      - name: Apply the policy
        if: steps.packet.outputs.reviewed && env.FAIL_ON != 'never' && steps.gate.outputs.status != '0'
        run: exit 1

  # Only this job can write to the pull request, and it does not run the agent.
  comment:
    needs: review
    if: ${{ !cancelled() && needs.review.outputs.reviewed }}
    runs-on: ubuntu-latest
    timeout-minutes: 5
    permissions:
      pull-requests: write
    steps:
      - name: Get the comment
        uses: actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2
        with:
          name: security-review

      - name: Post the comment
        env:
          GH_TOKEN: ${{ github.token }}
          PR: ${{ github.event.pull_request.number }}
        run: gh pr comment "$PR" --repo "$GITHUB_REPOSITORY" --body-file review-comment.md
```

To use another agent, replace the install and review steps. The command must read the prompt
from standard input, print the reply, and have only tools that read and search files.
