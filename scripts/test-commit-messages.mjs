import { spawn } from "node:child_process";

// Proves that commitlint.config.js still rejects what CONTRIBUTING.md forbids.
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
  `Commit message rules OK: ${accepted.length} accepted and ${rejected.length} rejected samples.`,
);
