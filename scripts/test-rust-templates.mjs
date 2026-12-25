// Builds the Rust project documented in templates/, runs the checker on it with
// --run, and starts its image, so a template that does not work fails CI.
// Docker and DATABASE_URL are optional on a workstation and required in CI.
import {
  appendFileSync,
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
const project = mkdtempSync(resolve(tmpdir(), "blueprint-rust-"));
const { blueprint_version } = YAML.parse(
  readFileSync(resolve(root, "stack.yaml"), "utf8"),
);
const image = "blueprint-rust-template";
const documentation = [];

function run(command, args, options = {}) {
  console.log(`$ ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: project,
    encoding: "utf8",
    stdio: options.capture ? ["ignore", "pipe", "inherit"] : "inherit",
    env: { ...process.env, ...options.env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (options.capture) console.error(result.stdout);
    throw new Error(`${command} ${args[0]} failed`);
  }
  return result.stdout?.trim();
}

// Every "### `path`" heading is followed by the content of that file.
function writeFiles(template) {
  const source = readFileSync(resolve(root, "templates", template), "utf8");
  documentation.push(source);
  let count = 0;
  for (const section of source.split(/^### `/m).slice(1)) {
    const path = section.slice(0, section.indexOf("`"));
    // A block that contains ``` has a longer fence.
    const code = section.match(/^(`{3,})\w+\n([\s\S]*?)^\1$/m)?.[2];
    if (!code) throw new Error(`templates/${template}: no block for ${path}`);
    const target = resolve(project, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, code);
    count += 1;
  }
  if (count === 0) throw new Error(`templates/${template}: no files`);
}

function available(name, ready) {
  if (ready) return true;
  if (process.env.CI) throw new Error(`${name} is required in CI`);
  console.log(`Skipped: ${name} is not available.`);
  return false;
}

function check() {
  run(process.execPath, [
    resolve(root, "scripts/check-project-conformance.mjs"),
    "--project",
    project,
    "--run",
  ]);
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
  run("docker", ["build", "--platform", "linux/amd64", "--tag", image, "."]);
  const id = run(
    "docker",
    ["run", "--detach", "--publish", "127.0.0.1::8080", image],
    { capture: true },
  );
  try {
    const address = run("docker", ["port", id, "8080"], { capture: true });
    // The second path also proves that the image has a time zone database.
    for (const path of ["/health", "/clock/America/Sao_Paulo"]) {
      const response = await waitFor(`http://${address}${path}`);
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
    }
    // Exit code 137 would mean that the API ignored SIGTERM.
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
  // Bundles the Worker and validates wrangler.jsonc without an account.
  const wrangler = documentation[0].match(/wrangler@\d+\.\d+\.\d+/)[0];
  run("npx", ["--yes", wrangler, "deploy", "--dry-run"]);
}

function testPostgres() {
  writeFiles("rust-postgres.md");
  for (const [, args] of documentation[1].matchAll(/^ *cargo (add .+)$/gm)) {
    run("cargo", args.split(" "));
  }
  appendFileSync(
    resolve(project, "src/lib.rs"),
    "\npub mod db;\npub mod notes;\n",
  );
  run("psql", [
    process.env.DATABASE_URL,
    "--set=ON_ERROR_STOP=1",
    "--file=migrations/0001_notes.sql",
  ]);
  run("cargo", ["fmt", "--all"]);
  check();
}

try {
  writeFiles("rust-api.md");
  writeFileSync(
    resolve(project, "blueprint.config.json"),
    JSON.stringify({ blueprint_version, profiles: ["rust-api"] }),
  );
  run("cargo", ["test", "--test", "openapi"], { env: { UPDATE_OPENAPI: "1" } });
  check();
  const docker = spawnSync("docker", ["version"]).status === 0;
  if (available("Docker", docker)) await testImage();
  if (available("DATABASE_URL", process.env.DATABASE_URL)) testPostgres();
  console.log("Rust templates OK.");
} finally {
  rmSync(project, { recursive: true, force: true });
}
