// Builds the Rust project documented in templates/, runs the checker on it with
// --run, and starts its image, so a template that does not work fails CI.
// The jobs page extends the same project, and the MCP server is a second one.
// Docker and DATABASE_URL are optional on a workstation and required in CI.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { TLSSocket, createSecureContext } from "node:tls";
import {
  applyDocumentedChanges,
  root,
  stack,
  template,
  writeDocumentedFiles,
  writeFile,
} from "./template-project.mjs";

const directory = mkdtempSync(resolve(tmpdir(), "blueprint-rust-"));
let project = resolve(directory, "api");
const { blueprint_version } = stack;
const image = "blueprint-rust-template";
const databaseUrl = process.env.DATABASE_URL;
const documentation = [];
const API_ONLY = [
  "src/",
  "tests/",
  "worker/",
  "Cargo.toml",
  "Dockerfile",
  ".dockerignore",
  "wrangler.jsonc",
];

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

function writeFiles(name, options) {
  documentation.push(template(name));
  writeDocumentedFiles(name, project, options);
}

function writeConfig(profiles) {
  writeFile(
    project,
    "blueprint.config.json",
    JSON.stringify({ blueprint_version, profiles }),
  );
}

function addCrates(name) {
  for (const [, args] of template(name).matchAll(/^ *cargo (add .+)$/gm)) {
    run("cargo", args.split(" "));
  }
}

// The command that `just openapi` runs, which must also work without a lockfile.
function updateContract() {
  const command = template("rust-api").match(
    /^openapi:\n +UPDATE_OPENAPI=1 cargo (.+)$/m,
  )[1];
  run("cargo", command.split(" "), { env: { UPDATE_OPENAPI: "1" } });
}

function migrate(file) {
  run("psql", [databaseUrl, "--set=ON_ERROR_STOP=1", `--file=${file}`]);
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
    for (const path of ["/health", "/api/clock/America/Sao_Paulo"]) {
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
  writeFiles("rust-postgres");
  applyDocumentedChanges("rust-postgres", project);
  migrate("migrations/0001_notes.sql");
  updateContract();
  check();
}

function testJobs() {
  writeFiles("rust-jobs");
  addCrates("rust-jobs");
  applyDocumentedChanges("rust-jobs", project);
  migrate("migrations/0002_receipts.sql");
  // In the environment, the variable would also reach the queries inside apalis.
  writeFile(project, ".env", `DATABASE_URL="${databaseUrl}"\n`);
  delete process.env.DATABASE_URL;
  check();
}

// Starts the worker against a server that accepts only the post-quantum key exchange.
// Any crate can turn on `ring` in sqlx, and nothing else would show it.
async function testKeyExchange() {
  const [key, cert] = ["key.pem", "cert.pem"].map((name) =>
    resolve(directory, name),
  );
  run("openssl", [
    ...["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=test"],
    ...["-keyout", key, "-out", cert],
  ]);
  const secureContext = createSecureContext({
    key: readFileSync(key),
    cert: readFileSync(cert),
    minVersion: "TLSv1.3",
    ecdhCurve: "X25519MLKEM768",
  });
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const metadata = JSON.parse(
    run("cargo", ["metadata", "--format-version=1", "--no-deps"], {
      capture: true,
    }),
  );
  const worker = spawn(resolve(metadata.target_directory, "debug/worker"), {
    env: {
      DATABASE_URL: `postgres://a:b@127.0.0.1:${server.address().port}/c?sslmode=require`,
    },
  });
  try {
    const signal = AbortSignal.timeout(10_000);
    const [socket] = await once(server, "connection", { signal });
    // Postgres answers "S" to the request for TLS, and then the handshake starts.
    await once(socket, "data", { signal });
    socket.write("S");
    const secure = new TLSSocket(socket, { isServer: true, secureContext });
    await once(secure, "secure", { signal });
    console.log("The worker offers the post-quantum key exchange.");
    secure.destroy();
  } finally {
    worker.kill("SIGKILL");
    server.close();
  }
}

function testMcpServer() {
  project = resolve(directory, "mcp");
  // The page reuses the policy of the API, without its code and its image.
  writeFiles("rust-api", { skip: API_ONLY });
  writeFiles("rust-mcp");
  writeConfig(["rust"]);
  run("cargo", ["build"]);
  check();
}

try {
  writeFiles("rust-api");
  writeConfig(["rust-api"]);
  updateContract();
  check();
  const docker = spawnSync("docker", ["version"]).status === 0;
  // sqlx brings aws-lc-rs, which is C code, so the image build must be able to compile it.
  addCrates("rust-postgres");
  if (available("Docker", docker)) await testImage();
  if (available("DATABASE_URL", databaseUrl)) {
    testPostgres();
    testJobs();
    await testKeyExchange();
  }
  testMcpServer();
  console.log("Rust templates OK.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
