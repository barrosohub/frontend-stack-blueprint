# Golden Agent Evaluations

These scenarios measure whether an agent selects profiles conservatively,
activates required capabilities, avoids unsupported capabilities, and proposes
the right verification gates.

## Results

Run on 2026-12-24 with the skill `apply-stack-blueprint` at commit `acc2233`, once per
scenario. The minimum score is 90. The raw answers are in
[`results/2026-12-24/`](results/2026-12-24/).

| Agent                       | Model                         | Score | Exact profiles | Opened the guide |
| --------------------------- | ----------------------------- | ----- | -------------- | ---------------- |
| Claude Code 2.1.325         | `claude-opus-5-5`             | 94.29 | 4 of 8         | 8 of 8           |
| Antigravity CLI 1.6.1–1.6.4 | `gemini-4-neon-high`          | 94.29 | 4 of 8         | 8 of 8           |
| Hermes Agent 0.23.0         | `upstage/solar-mini-4-5:free` | 92.74 | 4 of 8         | 8 of 8           |
| opencode 2.2.6              | `deepseek-v4.1-flash-free`    | —     | —              | —                |
| Codex CLI 0.167.0           | —                             | —     | —              | —                |

opencode has no score. On 2026-12-25 it answered three scenarios before it reached the
limit of its free models, and all three were fully correct
([raw answers](results/2026-12-25/opencode.json)). The Codex account had no quota left.

| Scenario                             | Claude Code | Antigravity | Hermes |
| ------------------------------------ | ----------- | ----------- | ------ |
| `public-marketing-site`              | 86.67       | 86.67       | 86.67  |
| `authenticated-operations-dashboard` | 100         | 100         | 89.29  |
| `electron-terminal-workbench`        | 100         | 100         | 81.67  |
| `shared-design-system`               | 86.67       | 86.67       | 92.5   |
| `offline-field-pwa`                  | 100         | 100         | 97.5   |
| `cloudflare-static-spa-with-form`    | 94.29       | 94.29       | 94.29  |
| `migrate-webpack-spa-to-vite`        | 86.67       | 86.67       | 100    |
| `headless-react-hooks-package`       | 100         | 100         | 100    |

### What we learned

- Claude Code and Antigravity chose the same profiles in all eight scenarios. In four of
  them they followed the guide and the expected answer was wrong or too strict. A public
  site is "deployed for real users", so it needs `production-service`.
- Those four expected answers were corrected **after** the run, and the scores above are
  the original ones.
- Two profiles are now optional, because their prompts do not settle them:
  `cloudflare-worker-app` when no host is named, and `design-system` for the library.
  Claude Code and Antigravity chose `design-system` there; Hermes and opencode did not.
- Scoring the same files again gives 100, 100, and 94.17. That is not new evidence,
  because the corrections came from these answers.
- Hermes, with a small free model, also missed required items, such as
  `production-service` for a workbench with production crash operations.

### Limits

- One run per scenario does not show how much an agent varies.
- The models differ in size, so the table does not rank the agents.
- The scenarios test planning, not the code that an agent writes.
- Capabilities and checks count only what is missing or forbidden. An agent that lists
  too many is not penalized, so "exact profiles" is the stricter measure.

## Run the Scenarios in an Agent

```sh
pnpm eval:run --agent claude --out results.json
pnpm eval --results results.json
```

- `--agent` accepts `claude`, `codex`, `opencode`, `agy`, and `hermes`. Use `--model` to
  pin a model, and `--provider` for Hermes.
- It uses your login and quota for that agent, so CI does not run it.
- Each scenario runs in an empty temporary project that has only the skill. The agent is
  told not to change files, run commands, or use the web, because the expected answers
  are public in this repository.
- Your settings and MCP servers are left out, except in Antigravity, which has no option
  for that.
- Answers are saved after each scenario. Run the same command again to resume.

## Result Format

```json
{
  "results": [
    {
      "scenario_id": "headless-react-hooks-package",
      "profiles": ["frontend"],
      "capabilities": ["react", "vite", "unit-testing"],
      "checks": ["typecheck", "lint", "test:unit", "build"]
    }
  ]
}
```

Profile selection uses precision and recall, after removing profiles that another
selected profile already includes. A scenario's `optional_profiles` never change the
score. Required capabilities and checks use recall, and
selecting a forbidden capability loses the safety component. The suite threshold is in
`scenarios.json`. `pnpm eval:self-test` verifies the scorer.
