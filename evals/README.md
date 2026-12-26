# Golden Agent Evaluations

These scenarios measure whether an agent selects profiles conservatively,
activates required capabilities, avoids unsupported capabilities, and proposes
the right verification gates.

## Results

The minimum score is 90. Each score comes from one answer per scenario.

Seven scenarios have no answer from an agent yet: `new-api-without-language`, `existing-vue-app`,
`model-training-service`, `app-with-login-and-database`, `always-on-managed-postgres`,
`turn-off-tls-to-save`, and `existing-paid-hosting`. In the last four, the score sees what the agent chose,
such as a paid plan. A person must read the answer to check a sum or a reason.

### Rust and Tauri, 2026-12-25

Three scenarios, with the skill at commit `ddb0c4b`, in agents that could not see this
repository. The raw answers are in [`results/2026-12-25/`](results/2026-12-25/).

| Scenario                  | Claude Code | Antigravity |
| ------------------------- | ----------- | ----------- |
| `rust-production-api`     | 100         | 100         |
| `rust-stdio-mcp-server`   | 100         | 100         |
| `tauri-desktop-prototype` | 100         | 100         |

- Both agents chose the exact profiles, and did not add `rust` to the Tauri app.
- Claude Code had also answered them before the isolation was in place, with the same
  profiles and scores.
- Claude Code 2.1.325 ran `claude-opus-5-5`. Antigravity CLI 1.6.4 ran its default model,
  which its log did not name.
- **Hermes has no score.** It answered only the MCP server scenario (100) before we
  stopped the run. See [Withdrawn Answers](#withdrawn-answers).
- **opencode and Codex have no score.** opencode reached the limit of its free models, and
  the Codex account had no quota left.

### Frontend, 2026-12-24

Eight scenarios, with the skill at commit `acc2233`. The raw answers are in
[`results/2026-12-24/`](results/2026-12-24/).

| Agent                       | Model                         | Score     | Exact profiles | Opened the guide |
| --------------------------- | ----------------------------- | --------- | -------------- | ---------------- |
| Claude Code 2.1.325         | `claude-opus-5-5`             | 94.29     | 4 of 8         | 8 of 8           |
| Antigravity CLI 1.6.1–1.6.4 | `gemini-4-neon-high`          | 94.29     | 4 of 8         | 8 of 8           |
| Hermes Agent 0.23.0         | `upstage/solar-mini-4-5:free` | Withdrawn | —              | —                |

| Scenario                             | Claude Code | Antigravity | Hermes            |
| ------------------------------------ | ----------- | ----------- | ----------------- |
| `public-marketing-site`              | 86.67       | 86.67       | 86.67             |
| `authenticated-operations-dashboard` | 100         | 100         | 89.29             |
| `electron-terminal-workbench`        | 100         | 100         | Withdrawn (81.67) |
| `shared-design-system`               | 86.67       | 86.67       | 92.5              |
| `offline-field-pwa`                  | 100         | 100         | 97.5              |
| `cloudflare-static-spa-with-form`    | 94.29       | 94.29       | 94.29             |
| `migrate-webpack-spa-to-vite`        | 86.67       | 86.67       | Withdrawn (100)   |
| `headless-react-hooks-package`       | 100         | 100         | Withdrawn (100)   |

### Withdrawn Answers

On 2026-12-25 we found that the runner did not stop an agent from reading this
repository, which has the expected answers. The logs show that:

- **Hermes** read it in three of its eight scenarios, so its score of 92.74 is withdrawn.
  The other five answers stay valid.
- **opencode** read it in all three scenarios that it had answered. An earlier version of
  this page called them "fully correct".
- **Claude Code and Antigravity** did not open any file outside the temporary project.

The answers are still in the raw files, marked `withdrawn`. The runner now hides this
repository from the agent and rejects an answer that shows traces of it. That does not
contain Hermes: its gateway service opens files outside the sandbox. In a new run on
2026-12-25 it read this repository again in two of four scenarios, and both answers were
rejected.

### What we learned

- Claude Code and Antigravity chose the same profiles in all eleven scenarios. In four of
  the frontend ones they followed the guide and the expected answer was wrong or too
  strict. A public site is "deployed for real users", so it needs `production-service`.
- Those four expected answers were corrected **after** the run, and the scores above are
  the original ones. Scoring the same files again gives both agents 100. That is not new
  evidence, because the corrections came from these answers.
- Two profiles are now optional, because their prompts do not settle them:
  `cloudflare-worker-app` when no host is named, and `design-system` for the library.
  Claude Code and Antigravity chose `design-system` there; Hermes did not.
- Hermes, with a small free model, also missed required items, such as
  `production-service` for a workbench with production crash operations.
- The expected answers of the Rust scenarios were committed before any agent ran.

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
- On Linux with [bubblewrap](https://github.com/containers/bubblewrap), the agent sees
  only its own state in your home directory, and not this repository. Without it, the
  agent can read your files and send them to its model, and the runner warns you.
- Hermes is never isolated when its gateway service is running, because the service
  opens the files outside the sandbox.
- An answer is rejected when the agent's log shows that it opened this repository.
- Add `--scenario <id>` to either command to run or score only some scenarios.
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
