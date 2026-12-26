// Runs the tests of the two TypeScript job templates: Cloudflare Queues in the official
// emulator, and pg-boss against a real Postgres. The Rust template has its own script.
// DATABASE_URL is optional on a workstation and required in CI.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import {
  documentedPackages,
  writeDocumentedFiles,
  writeFile,
} from "./template-project.mjs";

const directory = mkdtempSync(resolve(tmpdir(), "blueprint-queues-"));

function run(project, command, args) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { cwd: project });
    let output = `$ ${command} ${args.join(" ")}\n`;
    const read = (data) => {
      output += data;
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("error", fail);
    child.on("close", (status) => {
      if (status === 0) done();
      else fail(new Error(output));
    });
  });
}

async function test(name, prepare = []) {
  const project = resolve(directory, name);
  writeDocumentedFiles(name, project);
  writeFile(
    project,
    "package.json",
    JSON.stringify({
      name,
      private: true,
      type: "module",
      dependencies: documentedPackages([name]),
    }),
  );
  // workerd is the emulator, so its install script must run.
  writeFile(
    project,
    "pnpm-workspace.yaml",
    "allowBuilds:\n  workerd: true\n  esbuild: false\n  sharp: false\n",
  );
  await run(project, "pnpm", ["install", "--no-frozen-lockfile"]);
  for (const args of prepare) await run(project, "pnpm", ["exec", ...args]);
  await run(project, "pnpm", ["exec", "tsc"]);
  await run(project, "pnpm", ["exec", "vitest", "run"]);
  console.log(`${name} OK.`);
}

const tests = [test("cloudflare-queues", [["wrangler", "types"]])];
if (process.env.DATABASE_URL) tests.push(test("postgres-jobs"));
else if (process.env.CI) throw new Error("DATABASE_URL is required in CI");
else console.log("Skipped postgres-jobs: DATABASE_URL is not available.");

// Waits for both, so that one failure does not hide the other.
for (const { status, reason } of await Promise.allSettled(tests)) {
  if (status === "fulfilled") continue;
  console.error(reason.message);
  process.exitCode = 1;
}
rmSync(directory, { recursive: true, force: true });
