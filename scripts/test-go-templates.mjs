// Builds the Go project documented in templates/, runs the checker on it with --run,
// starts its image, and reads its contract from the web half of the React template.
// Docker and DATABASE_URL are optional on a workstation and required in CI.
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import {
  applyDocumentedChanges,
  block,
  root,
  stack,
  template,
  writeDocumentedFiles,
  writeFile,
  writeFrontend,
} from "./template-project.mjs";

const directory = mkdtempSync(resolve(tmpdir(), "blueprint-go-"));
const api = resolve(directory, "apps/api");
const web = resolve(directory, "apps/web");
const image = "blueprint-go-template";
const databaseUrl = process.env.DATABASE_URL;

function run(command, args, options = {}) {
  console.log(`$ ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? api,
    encoding: "utf8",
    stdio: options.capture ? ["ignore", "pipe", "inherit"] : "inherit",
    env: { ...process.env, ...options.env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args[0]} failed`);
  }
  return result.stdout?.trim();
}

function available(name, ready) {
  if (ready) return true;
  if (process.env.CI) throw new Error(`${name} is required in CI`);
  console.log(`Skipped: ${name} is not available.`);
  return false;
}

// The commands that a page tells the reader to run, in the same order.
function addModules(name) {
  for (const [, command] of template(name).matchAll(
    /^ *go ((?:mod|get) .+)$/gm,
  )) {
    run("go", command.split(" "));
  }
}

// The command of `just openapi`.
function updateContract() {
  const command = template("go-api").match(
    /^openapi:\n +UPDATE_OPENAPI=1 go (.+)$/m,
  )[1];
  run("go", command.split(" "), { env: { UPDATE_OPENAPI: "1" } });
}

function check() {
  run("go", ["mod", "tidy", "-diff"]);
  run(process.execPath, [
    resolve(root, "scripts/check-project-conformance.mjs"),
    "--project",
    api,
    "--run",
  ]);
}

function buildApi() {
  writeDocumentedFiles("go-api", api);
  writeFile(
    api,
    "blueprint.config.json",
    JSON.stringify({
      blueprint_version: stack.blueprint_version,
      profiles: ["go-api"],
    }),
  );
  addModules("go-api");
  updateContract();
  check();
}

// The same screen that react-rust.md reads from the Rust API.
function testContract() {
  const orval = template("react-rust").match(/orval@\^(\d+\.\d+\.\d+)/)[1];
  writeFrontend(web, {
    name: "web",
    packageManager: undefined,
    scripts: { contract: "orval" },
    devDependencies: { orval },
  });
  writeDocumentedFiles("react-rust", directory, {
    skip: ["apps/api/", ".github/", "package.json"],
  });
  writeFile(directory, "package.json", block("go-api", "{"));
  const env = { CI: "true" };
  run("pnpm", ["install", "--no-frozen-lockfile"], { cwd: directory, env });
  run("pnpm", ["contract"], { cwd: directory, env });
  run("pnpm", ["--filter", "web", "typecheck"], { cwd: directory, env });
}

function testPostgres() {
  writeDocumentedFiles("go-postgres", api);
  applyDocumentedChanges("go-postgres", api);
  run("sqlc", ["generate"]);
  addModules("go-postgres");
  updateContract();
  check();
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      return await fetch(url, { signal: AbortSignal.timeout(5000) });
    } catch {
      await new Promise((done) => setTimeout(done, 200));
    }
  }
  throw new Error(`${url} did not answer`);
}

async function testImage() {
  run("docker", ["build", "--tag", image, "."]);
  const id = run(
    "docker",
    ["run", "--detach", "--publish", "127.0.0.1::8080", image],
    { capture: true },
  );
  try {
    const address = run("docker", ["port", id, "8080"], { capture: true });
    // The second path also proves that the image has a time zone database.
    for (const path of ["/health", "/api/clock/America/Sao_Paulo"]) {
      const response = await waitFor(`http://${address}${path}`);
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
    }
    // Exit code 2 would mean that SIGTERM stopped the API before it could finish.
    run("docker", ["stop", "--time", "10", id]);
    const code = run(
      "docker",
      ["inspect", "--format", "{{.State.ExitCode}}", id],
      { capture: true },
    );
    if (code !== "0") throw new Error(`exit code ${code} after SIGTERM`);
  } finally {
    run("docker", ["logs", id]);
    run("docker", ["rm", "--force", id]);
  }
}

try {
  mkdirSync(resolve(directory, ".git"));
  buildApi();
  testContract();
  const docker = spawnSync("docker", ["version"]).status === 0;
  if (available("Docker", docker)) await testImage();
  if (available("DATABASE_URL", databaseUrl)) testPostgres();
  console.log("Go templates OK.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
