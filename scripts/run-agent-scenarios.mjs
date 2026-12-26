// Runs the golden scenarios in a real coding agent and writes a result file for
// run-agent-evals.mjs. Uses the agent's own login and quota, so CI never runs it.
import { spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const json = (path) => JSON.parse(readFileSync(resolve(root, path), "utf8"));
const { scenarios } = json("evals/scenarios.json");
const profiles = readdirSync(resolve(root, "profiles"))
  .filter((name) => name.endsWith(".json"))
  .map((name) => json(`profiles/${name}`));

const { values: options } = parseArgs({
  options: {
    agent: { type: "string" },
    model: { type: "string" },
    provider: { type: "string" },
    scenario: { type: "string", multiple: true },
    out: { type: "string" },
    logs: { type: "string" },
  },
});

// Each agent sees the installed skill, but not the user's settings, MCP servers, or
// the web: the expected answers are public in this repository. `state` lists what the
// agent needs from the home directory, such as its login; the rest stays hidden.
const agents = {
  claude: {
    command: "claude",
    state: [".claude", ".claude.json", ".local/share/claude"],
    hidden: [".claude/projects"],
    args: (model) => [
      ...["-p", "--output-format", "stream-json", "--verbose"],
      ...["--setting-sources", "project", "--strict-mcp-config"],
      ...["--tools", "Read,Glob,Grep,Skill"],
      ...["--allowedTools", "Read,Glob,Grep,Skill", "--no-session-persistence"],
      ...(model ? ["--model", model] : []),
    ],
    model: (events) => events.find(({ model }) => model)?.model,
    answer: (events) =>
      events.findLast(({ type }) => type === "result")?.result,
  },
  codex: {
    command: "codex",
    state: [".codex"],
    hidden: [".codex/sessions"],
    args: (model) => [
      ...["exec", "--json", "--ephemeral", "--ignore-user-config"],
      ...["--skip-git-repo-check", "--sandbox", "read-only"],
      ...["-c", 'web_search="disabled"'],
      ...(model ? ["--model", model] : []),
      "-",
    ],
    answer: (events) =>
      events.findLast(({ item }) => item?.type === "agent_message")?.item.text,
  },
  opencode: {
    command: "opencode",
    state: [],
    args: (model) => [
      ...["run", "--standalone", "--format", "json"],
      ...(model ? ["--model", model] : []),
    ],
    env: (home) => ({ XDG_CONFIG_HOME: home, XDG_DATA_HOME: home }),
    files: {
      "opencode.json": JSON.stringify({
        permission: { edit: "deny", bash: "deny", webfetch: "deny" },
      }),
    },
    answer: (events) =>
      events
        .filter(({ type }) => type === "text")
        .map(({ part }) => part?.text ?? "")
        .join("\n"),
  },
  // agy has no option to skip the user's MCP servers and hooks.
  agy: {
    command: "agy",
    state: [".gemini", ".config/antigravity", ".antigravity-hub-server"],
    args: (model, prompt) => [
      ...["--sandbox", "--no-server", "--output-format", "stream-json"],
      ...(model ? ["--model", model] : []),
      ...["--print", prompt],
    ],
    model: (events) => events.find(({ event }) => event === "init")?.init.model,
    answer: (events) =>
      events.findLast(({ event }) => event === "result")?.result.response,
    // The event log has the size of a file that was read, not its content.
    readGuide: (events) =>
      events.some(
        ({ step_update: step }) =>
          step?.state === "DONE" &&
          /references\/(frontend|rust|go)\.md$/.test(
            step.tool_info?.parameters?.Path,
          ),
      ),
  },
  // Repository skills need a permanent trust entry, so hermes reads the files instead.
  hermes: {
    command: "hermes",
    state: [".hermes", ".local/share/uv"],
    hidden: [".hermes/logs", ".hermes/sessions"],
    // A running gateway service opens the files, outside the sandbox.
    escapes: true,
    args: (model) => [
      ...["chat", "--query-file", "-", "--format", "stream-json"],
      ...["--ignore-user-config", "--ignore-rules", "--toolsets", "file"],
      ...(options.provider ? ["--provider", options.provider] : []),
      ...(model ? ["--model", model] : []),
    ],
    answer: (events) => events.findLast(({ type }) => type === "result")?.text,
  },
};

const agent = agents[options.agent];
if (!agent || !options.out) {
  console.error(
    `Usage: node scripts/run-agent-scenarios.mjs --agent ${Object.keys(agents).join("|")} --out <file> [--model <id>] [--provider <id>] [--scenario <id>] [--logs <directory>]`,
  );
  process.exit(2);
}

const vocabulary = (own, expected) =>
  [
    ...new Set([
      ...profiles.flatMap((profile) => profile[own]),
      ...scenarios.flatMap((scenario) =>
        expected.flatMap((key) => scenario[key]),
      ),
    ]),
  ]
    .sort()
    .join(", ");

const capabilities = vocabulary("capabilities", [
  "required_capabilities",
  "forbidden_capabilities",
]);
const checks = vocabulary("required_checks", ["required_checks"]);

const promptFor = (
  scenario,
) => `Use the apply-stack-blueprint skill in .agents/skills/apply-stack-blueprint/.

${scenario.prompt}

This is only the planning step. The repository is empty, so do not change files, use
the web, or run commands or the checker; only read files. Decide from the description and
the skill, without asking.

Reply with one JSON object and nothing else:
{"profiles": [], "capabilities": [], "checks": []}

- profiles: the "profiles" list you would write to blueprint.config.json.
- capabilities: what this project needs, from this list: ${capabilities}.
- checks: the verification gates this project needs, from this list: ${checks}.

Selecting something the project does not need is as wrong as missing something it needs.
`;

// An agent can read files outside its working directory. On Linux with bubblewrap, the
// home directory, this repository, and other temporary files do not exist for it.
const canIsolate =
  spawnSync("bwrap", ["--bind", "/", "/", "true"]).status === 0;
if (!canIsolate || agent.escapes)
  console.warn(
    `${options.agent} is not isolated: it can read your files and send them to its model. Answers that opened this repository are rejected.`,
  );

function isolate(command, args, home) {
  if (!canIsolate) return [command, args];
  const own = (path) => resolve(homedir(), path);
  const keep = (flag, path) => [flag, path, path];
  return [
    "bwrap",
    [
      ...["--bind", "/", "/", "--dev-bind", "/dev", "/dev"],
      ...["--tmpfs", tmpdir(), "--tmpfs", homedir()],
      ...(existsSync(root) ? ["--tmpfs", root] : []),
      ...keep("--ro-bind-try", own(".local/bin")),
      ...agent.state.flatMap((path) => keep("--bind-try", own(path))),
      ...(agent.hidden ?? [])
        .filter((path) => existsSync(own(path)))
        .flatMap((path) => ["--tmpfs", own(path)]),
      ...keep("--bind", home),
      ...["--die-with-parent", "--chdir", resolve(home, "project"), command],
      ...args,
    ],
  ];
}

// Traces of the expected answers, or of any other file in this repository.
const leaks = [`${root}/`, "scenarios.json", "expected_profiles"];

function execute(command, args, { cwd, env, input }) {
  return new Promise((done) => {
    const child = spawn(command, args, { cwd, env, timeout: 600_000 });
    let output = "";
    let errors = "";
    child.stdout.on("data", (data) => (output += data));
    child.stderr.on("data", (data) => (errors += data));
    child.on("error", (error) => done({ code: 1, output, errors: `${error}` }));
    child.on("close", (code) => done({ code, output, errors }));
    // An agent may exit without reading its input; "close" reports the result.
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

function parseEvents(output) {
  return output.split("\n").flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
}

function parseAnswer(text) {
  try {
    return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
}

async function runScenario(scenario) {
  const home = mkdtempSync(resolve(tmpdir(), "blueprint-eval-"));
  const project = resolve(home, "project");
  try {
    for (const skills of [".claude/skills", ".agents/skills"]) {
      cpSync(
        resolve(root, "skills/apply-stack-blueprint"),
        resolve(project, skills, "apply-stack-blueprint"),
        { recursive: true },
      );
    }
    for (const [name, content] of Object.entries(agent.files ?? {}))
      writeFileSync(resolve(project, name), content);

    // Without the markers of a parent agent session, if there is one.
    const inherited = Object.entries(process.env).filter(
      ([name]) => !/^CLAUDE|^CODEX_(?!HOME)|^OPENCODE/.test(name),
    );
    const started = Date.now();
    const { code, output, errors } = await execute(
      ...isolate(
        agent.command,
        agent.args(options.model, promptFor(scenario)),
        home,
      ),
      {
        cwd: project,
        // opencode takes its project from PWD, not from the working directory.
        env: {
          ...Object.fromEntries(inherited),
          PWD: project,
          ...agent.env?.(home),
        },
        input: promptFor(scenario),
      },
    );
    if (options.logs) {
      mkdirSync(options.logs, { recursive: true });
      writeFileSync(
        resolve(options.logs, `${options.agent}-${scenario.id}.log`),
        `${output}\n--- stderr\n${errors}`,
      );
    }
    const events = parseEvents(output);
    const leaked = leaks.some((trace) => output.includes(trace));
    const answer = leaked ? null : parseAnswer(agent.answer(events) ?? "");
    return {
      model: agent.model?.(events),
      result: {
        scenario_id: scenario.id,
        profiles: answer?.profiles ?? [],
        capabilities: answer?.capabilities ?? [],
        checks: answer?.checks ?? [],
        // Proof that the agent opened the skill's guide instead of guessing.
        read_guide:
          agent.readGuide?.(events) ??
          output.includes("Generated from stack.yaml"),
        seconds: Math.round((Date.now() - started) / 1000),
        ...(answer
          ? {}
          : {
              error: leaked
                ? "rejected: the agent opened the blueprint repository"
                : `no JSON answer (exit ${code})`,
            }),
      },
    };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

const selected = scenarios.filter(
  ({ id }) => !options.scenario || options.scenario.includes(id),
);
const version = await execute(agent.command, ["--version"], { input: "" });
const commit = await execute("git", ["rev-parse", "--short", "HEAD"], {
  cwd: root,
  input: "",
});
const out = resolve(options.out);
const answered = new Map(
  (existsSync(out) ? JSON.parse(readFileSync(out, "utf8")).results : [])
    .filter(({ error }) => !error)
    .map((result) => [result.scenario_id, result]),
);
let model = options.model;

// Saved after each scenario; running the same command again resumes the rest.
function save() {
  const report = {
    agent: options.agent,
    agent_version: version.output.trim().split("\n")[0],
    model: model ?? "agent default",
    blueprint_commit: commit.output.trim(),
    date: new Date().toISOString().slice(0, 10),
    results: scenarios.flatMap(({ id }) => answered.get(id) ?? []),
  };
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
}

const queue = selected.filter(({ id }) => !answered.has(id));
// Two at a time: the time goes to waiting for the model, not to this machine.
await Promise.all(
  Array.from({ length: 2 }, async () => {
    while (queue.length > 0) {
      const scenario = queue.shift();
      const run = await runScenario(scenario);
      model ??= run.model;
      answered.set(scenario.id, run.result);
      save();
      console.log(
        `${options.agent} ${scenario.id}: ${run.result.error ?? run.result.profiles.join(", ")} (${run.result.seconds} s)`,
      );
    }
  }),
);
