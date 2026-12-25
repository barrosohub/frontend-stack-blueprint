// Runs the shell steps of templates/security-review-ci.md against the pinned skill,
// with a stand-in for the agent, so that an upgrade of the skill cannot break them.
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const temporary = mkdtempSync(resolve(tmpdir(), "blueprint-security-"));
const project = resolve(temporary, "project");
const bin = resolve(temporary, "bin");

const read = (path) => readFileSync(resolve(root, path), "utf8");
const block = (path, language) =>
  read(path).match(
    new RegExp(`^\`\`\`${language}\\n([\\s\\S]*?)^\`\`\`$`, "m"),
  )[1];

const workflow = YAML.parse(block("templates/security-review-ci.md", "yaml"));
const { source, commit } = YAML.parse(read("stack.yaml")).security.review_skill;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: project,
    encoding: "utf8",
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

function git(...args) {
  const identity = ["-c", "user.name=test", "-c", "user.email=test@localhost"];
  const { status, stderr } = run("git", [...identity, ...args]);
  assert.equal(status, 0, `git ${args[0]}: ${stderr}`);
}

function write(path, content, mode) {
  const target = resolve(project, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content, { mode });
}

// Runs one named step as GitHub Actions does, and returns its outputs.
function step(name, runner, env = {}) {
  const { run: script } = workflow.jobs.review.steps.find(
    (candidate) => candidate.name === name,
  );
  const output = resolve(runner, "output");
  writeFileSync(output, "");
  const { status, stdout, stderr } = run("bash", ["-e", "-c", script], {
    env: {
      ...process.env,
      ...workflow.env,
      ...env,
      PATH: `${bin}:${process.env.PATH}`,
      GITHUB_BASE_REF: "main",
      GITHUB_OUTPUT: output,
      RUNNER_TEMP: runner,
    },
  });
  assert.equal(status, 0, `${name}: ${stdout}${stderr}`);
  return readFileSync(output, "utf8").trim();
}

const finding = {
  title: "Any customer can read any record",
  severity: "high",
  confidence: "high",
  change: "introduced",
  category: "authorization",
  file: "src/records/store.ts",
  line: 2,
  attacker: "P2 Customer",
  path: "The route passes the identifier to the query.",
  missing_control: "The query does not filter by customer.",
  impact: "A customer reads the records of another customer.",
  fix: "Filter by the customer in the session.",
};

// Each case starts from the packet, so it also proves that the skill reads our files.
function review(name, reply, env) {
  const runner = resolve(temporary, name);
  mkdirSync(runner);
  run("ln", ["-s", resolve(temporary, "skill"), resolve(runner, "skill")]);
  const packet = step("Build the review packet", runner);
  if (packet === "") return { packet };
  write(
    resolve(bin, "claude"),
    reply === null
      ? "#!/bin/sh\nexit 1\n"
      : `#!/bin/sh\ncat > /dev/null\ncat <<'REPLY'\n${JSON.stringify(reply)}\nREPLY\n`,
    0o755,
  );
  step("Review the change", runner);
  return {
    packet: readFileSync(resolve(runner, "review-packet.md"), "utf8"),
    gate: step("Check the findings", runner, env),
    comment: readFileSync(resolve(runner, "review-comment.md"), "utf8"),
  };
}

try {
  for (const job of Object.values(workflow.jobs)) {
    for (const { uses } of job.steps) {
      if (uses) assert.match(uses, /@[0-9a-f]{40}$/, `${uses} is not pinned`);
    }
  }

  for (const path of ["skill", "project"]) {
    mkdirSync(resolve(temporary, path));
  }
  const skill = { cwd: resolve(temporary, "skill") };
  run("git", ["init", "--quiet"], skill);
  const url = `https://github.com/${source}.git`;
  const fetched = run(
    "git",
    ["fetch", "--quiet", "--depth=1", url, commit],
    skill,
  );
  assert.equal(fetched.status, 0, fetched.stderr);
  run("git", ["checkout", "--quiet", "FETCH_HEAD"], skill);

  git("init", "--quiet", "--initial-branch=main");
  write("THREAT-MODEL.md", block("templates/threat-model.md", "markdown"));
  write("src/records/store.ts", "export const table = 'records';\n");
  git("add", ".");
  git("commit", "--quiet", "--message=base");
  git("update-ref", "refs/remotes/origin/main", "HEAD");

  write("README.md", "Only documentation.\n");
  git("add", ".");
  git("commit", "--quiet", "--message=docs");
  assert.equal(
    review("docs-only", null).packet,
    "",
    "documentation is skipped",
  );

  write(
    "src/records/store.ts",
    "export const table = 'records';\nexport const byId = (sql, id) => sql`select * from records where id = ${id}`;\n",
  );
  git("commit", "--quiet", "--all", "--message=change");

  const advice = review("advice", { findings: [finding] });
  assert.match(advice.packet, /Every query filters by the customer/);
  assert.equal(advice.gate, "status=0", "FAIL_ON: never does not block");
  assert.match(advice.comment, /Any customer can read any record/);

  const blocking = { FAIL_ON: "high" };
  assert.equal(
    review("blocks", { findings: [finding] }, blocking).gate,
    "status=1",
  );
  assert.equal(review("safe", { findings: [] }, blocking).gate, "status=0");

  // A failed agent must never look like a review without findings.
  const failed = review("agent-failed", null, blocking);
  assert.equal(failed.gate, "status=2");
  assert.match(failed.comment, /not complete/i);

  console.log(
    `Security review template OK with ${source}@${commit.slice(0, 7)}.`,
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
