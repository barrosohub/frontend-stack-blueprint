import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";

// Proves that commitlint.config.js still rejects what CONTRIBUTING.md forbids, and
// accepts every example in the documents that teach how to change this repository.
const accepted = [
  "feat: add Rust profiles",
  "fix(checker): read workspace versions",
  "feat!: rename to Stack Blueprint",
  "chore(deps): bump yaml from 2.9.0 to 2.9.1",
  `docs: explain queues\n\n${"A long line with a link. ".repeat(8)}`,
];
const rejected = [
  "update readme",
  "Feat: add Rust profiles",
  "feature: add Rust profiles",
  "feat add Rust profiles",
  "fix:",
  "docs: Explain Queues.",
];

// Each type in the table of CONTRIBUTING.md must work.
const rows = readFileSync(".github/CONTRIBUTING.md", "utf8").matchAll(
  /^\| ((?:`[a-z]+`(?:, )?)+) +\|/gm,
);
const types = [...rows].flatMap(([, cell]) => cell.match(/[a-z]+/g));
if (types.length < 5) throw new Error("CONTRIBUTING.md has no table of types");
accepted.push(...types.map((type) => `${type}: explain queues`));

// So must each example, which starts with a type, or with one that a document once taught.
const example = new RegExp(
  `(?:^[\\s>*-]*|\`|-m ["'])((?:${types.join("|")}|perf|style|bump|audit)(?:\\([^)\\s]+\\))?!?: [^\`"'\\n]+)`,
  "gm",
);
const guides = execFileSync(
  "git",
  ["ls-files", "AGENTS.md", ".github/*.md", ".claude/skills/*.md"],
  { encoding: "utf8" },
);
const examples = guides
  .trim()
  .split("\n")
  .flatMap((path) => [...readFileSync(path, "utf8").matchAll(example)])
  .map(([, message]) => message);
if (examples.length === 0) throw new Error("no commit example in the guides");
accepted.push(...examples);

const passes = (message) =>
  new Promise((done, fail) => {
    const child = spawn("pnpm", ["exec", "commitlint"], {
      stdio: ["pipe", "ignore", "inherit"],
    });
    child.on("error", fail);
    child.on("close", (code) => done(code === 0));
    child.stdin.end(message);
  });

const results = await Promise.all([
  ...accepted.map(async (text) => [text, true, await passes(text)]),
  ...rejected.map(async (text) => [text, false, await passes(text)]),
]);
const wrong = results.filter(([, expected, actual]) => expected !== actual);

for (const [text, expected] of wrong) {
  console.error(
    `commitlint should ${expected ? "accept" : "reject"}: ${text.split("\n")[0]}`,
  );
}
if (wrong.length > 0) process.exit(1);
console.log(
  `Commit message rules OK: ${accepted.length} accepted, with ${examples.length} from the documents, and ${rejected.length} rejected.`,
);
