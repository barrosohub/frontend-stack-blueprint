// Builds the Rust project documented in templates/, runs the checker on it with
// --run, and starts its image, so a template that does not work fails CI.
// Each part is one project: "api" adds Postgres, jobs, and vector search, "sqlite"
// adds SQLite, its jobs, and its search, "mcp" is a tool, and "optional" compiles the crates that
// stack/rust.md documents without a template. Name parts to run only those.
// Docker, DATABASE_URL, and QDRANT_URL are optional on a workstation and required in CI.
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { DatabaseSync } from "node:sqlite";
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
let project;
const { blueprint_version } = stack;
const image = "blueprint-rust-template";
const databaseUrl = process.env.DATABASE_URL;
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

// The API of rust-api.md, which the other pages extend.
function startApi(name) {
  project = resolve(directory, name);
  writeDocumentedFiles("rust-api", project);
  writeConfig(["rust-api"]);
}

// Follows a page that adds files, crates, and changes to the project.
function addPage(name) {
  writeDocumentedFiles(name, project);
  addCrates(name);
  applyDocumentedChanges(name, project);
}

// In the environment, the variable would also reach the queries inside apalis.
function moveDatabaseUrl(url) {
  writeFile(project, ".env", `DATABASE_URL="${url}"\n`);
  delete process.env.DATABASE_URL;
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

function hasDocker() {
  return spawnSync("docker", ["version"]).status === 0;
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

function compose(args, options) {
  return run("docker", ["compose", "--project-name", image, ...args], options);
}

// Reads compose.yaml as Docker does, which needs no running Docker.
function readCompose() {
  writeFile(project, "tunnel.env", "TUNNEL_TOKEN=not-a-token\n");
  writeFile(project, "api.env", "DATABASE_URL=from-api-env\n");
  const { services } = JSON.parse(
    compose(["--file", "compose.yaml", "config", "--format", "json"], {
      capture: true,
    }),
  );
  for (const [name, { ports, read_only }] of Object.entries(services)) {
    if (ports) throw new Error(`compose.yaml: ${name} opens a port`);
    if (!read_only) throw new Error(`compose.yaml: ${name} can write its disk`);
  }
  return services;
}

// Starts the project as on a server. The tunnel stays out, because it needs an account.
async function testCompose(names, use) {
  readCompose();
  // The real file opens no port, so only this test can reach the API from outside.
  const services = Object.fromEntries(names.map((name) => [name, { image }]));
  services.api.ports = ["127.0.0.1::8080"];
  writeFile(project, "compose.test.yaml", JSON.stringify({ services }));
  const files = ["--file", "compose.yaml", "--file", "compose.test.yaml"];
  const docker = (...args) =>
    compose([...files, ...args], { capture: args[0] === "port" });
  const start = async () => {
    docker("up", "--detach", "--no-build", "--force-recreate", ...names);
    const origin = `http://${docker("port", "api", "8080")}`;
    const response = await waitFor(`${origin}/health`);
    if (!response.ok) throw new Error(`compose: ${response.status}`);
    return origin;
  };
  try {
    const origin = await start();
    await use?.({ docker, origin, start });
  } finally {
    docker("logs");
    docker("down", "--volumes");
  }
}

// The data and the worker must survive a deploy, which replaces the containers.
async function testSqliteOnServer() {
  // sqlx writes the same files for `cargo sqlx prepare`, but that command takes minutes to build.
  const cache = resolve(project, ".sqlx");
  mkdirSync(cache);
  run("cargo", ["clean", "--package", "api"]);
  run("cargo", ["check", "--locked"], { env: { SQLX_OFFLINE_DIR: cache } });
  run("docker", ["build", "--platform", "linux/amd64", "--tag", image, "."]);
  await testCompose(["api", "worker"], async ({ docker, origin, start }) => {
    const text = "written before the deploy";
    const created = await fetch(`${origin}/api/notes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (created.status !== 201) throw new Error(`note: ${created.status}`);
    const { id } = await created.json();
    docker("run", "--rm", "--no-deps", "api", "backup", "/data/backups");

    const response = await fetch(`${await start()}/api/notes/${id}`);
    const note = await response.json();
    if (note.text !== text) throw new Error(`read ${JSON.stringify(note)}`);
    // `restart` hides a worker that fails, but Docker counts how many times it started.
    const restarts = run(
      "docker",
      ["inspect", "--format", "{{.RestartCount}}", `${image}-worker-1`],
      { capture: true },
    );
    if (restarts !== "0") throw new Error(`the worker failed ${restarts}x`);
  });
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
  await testCompose(["api"]);
  // Bundles the Worker and validates wrangler.jsonc without an account.
  const wrangler = template("rust-api").match(/wrangler@\d+\.\d+\.\d+/)[0];
  run("npx", ["--yes", wrangler, "deploy", "--dry-run"]);
}

function testPostgres() {
  addPage("rust-postgres");
  migrate("migrations/0001_notes.sql");
  migrate("migrations/0003_note_links.sql");
  updateContract();
  check();
}

// The jobs, and the two pages about vector search.
function testJobsAndSearch() {
  for (const name of ["rust-jobs", "rust-vector-search", "rust-qdrant"]) {
    addPage(name);
  }
  migrate("migrations/0002_receipts.sql");
  migrate("migrations/0004_passages.sql");
  moveDatabaseUrl(databaseUrl);
  check();
  const cli = spawnSync("docker", ["compose", "version"]).status === 0;
  if (!available("Docker Compose", cli)) return;
  const { api, worker } = readCompose();
  for (const { environment } of [api, worker]) {
    if (environment.DATABASE_URL !== "from-api-env") {
      throw new Error("compose.yaml: a service has no DATABASE_URL");
    }
  }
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

async function testApi() {
  startApi("api");
  updateContract();
  check();
  // sqlx brings aws-lc-rs, which is C code, so the image build must be able to compile it.
  addCrates("rust-postgres");
  if (available("Docker", hasDocker())) await testImage();
  if (!available("DATABASE_URL", databaseUrl)) return;
  testPostgres();
  if (!available("QDRANT_URL", process.env.QDRANT_URL)) return;
  testJobsAndSearch();
  await testKeyExchange();
}

async function testSqlite() {
  const url = "sqlite://dev.db";
  const migrateFile = (...names) => {
    const database = new DatabaseSync(resolve(project, "dev.db"));
    for (const name of names) {
      const file = resolve(project, `migrations/${name}.sql`);
      database.exec(readFileSync(file, "utf8"));
    }
    database.close();
  };
  startApi("sqlite");
  addPage("rust-sqlite");
  migrateFile("0001_notes", "0002_note_links");
  process.env.DATABASE_URL = url;
  updateContract();
  check();

  addPage("rust-sqlite-jobs");
  addPage("rust-sqlite-vector-search");
  migrateFile("0003_receipts", "0004_passages");
  moveDatabaseUrl(url);
  check();
  if (available("Docker", hasDocker())) await testSqliteOnServer();
}

function testMcpServer() {
  project = resolve(directory, "mcp");
  // The page reuses the policy of the API, without its code and its image.
  writeDocumentedFiles("rust-api", project, { skip: API_ONLY });
  writeDocumentedFiles("rust-mcp", project);
  writeConfig(["rust"]);
  run("cargo", ["build"]);
  check();
}

// The HTTP client for openidconnect, its exceptions in deny.toml, and SeaORM.
function testOptionalCrates() {
  const page = readFileSync(resolve(root, "stack/rust.md"), "utf8");
  // The page shows this code inside a list, so every line has two more spaces.
  const documented = (language, start) => {
    for (const [, code] of page.matchAll(
      new RegExp(`^  \`\`\`${language}\\n([\\s\\S]*?)^  \`\`\`$`, "gm"),
    )) {
      const text = code.replace(/^ {2}/gm, "");
      if (text.startsWith(start)) return text;
    }
    throw new Error(`stack/rust.md: no ${language} block with ${start}`);
  };
  project = resolve(directory, "optional");
  writeDocumentedFiles("rust-api", project);

  // A project with SeaORM needs no exception.
  addCrates("rust-postgres");
  const { install } = stack.rust.crates["sea-orm"];
  run("cargo", ["add", ...install.split(" ")]);
  run("cargo", ["deny", "check"]);

  for (const line of documented("sh", "cargo add openidconnect")
    .trim()
    .split("\n"))
    run("cargo", line.split(" ").slice(1));
  const file = resolve(project, "deny.toml");
  const [, ignore, bans] = documented("toml", "[advisories]").match(
    /^\[advisories\]\n([\s\S]*?)\n\[bans\]\n([\s\S]*)$/,
  );
  const policy = readFileSync(file, "utf8")
    .replace("[advisories]\n", () => `[advisories]\n${ignore}`)
    .replace(/^deny = \[\n[\s\S]*?^\]\n/m, () => bans);
  writeFile(project, "deny.toml", policy);
  run("cargo", ["deny", "check"]);

  writeFile(
    project,
    "src/login_client.rs",
    `${documented("rust", "use openidconnect")}
pub async fn discover(
    client: Client,
    issuer: openidconnect::IssuerUrl,
) -> anyhow::Result<openidconnect::core::CoreProviderMetadata> {
    let http = &move |request| send(client.clone(), request);
    Ok(openidconnect::core::CoreProviderMetadata::discover_async(issuer, http).await?)
}
`,
  );
  const library = readFileSync(resolve(project, "src/lib.rs"), "utf8");
  writeFile(
    project,
    "src/lib.rs",
    library.replace(
      "pub mod error;\n",
      "pub mod error;\npub mod login_client;\n",
    ),
  );
  run("cargo", ["clippy", "--all-targets", "--", "--deny", "warnings"]);
}

const parts = {
  api: testApi,
  sqlite: testSqlite,
  mcp: testMcpServer,
  optional: testOptionalCrates,
};
const names = process.argv.slice(2);
const unknown = names.filter((name) => !(name in parts));
if (unknown.length > 0) {
  console.error(
    `Unknown part: ${unknown.join(", ")}. Use ${Object.keys(parts).join(", ")}.`,
  );
  process.exit(2);
}

try {
  for (const name of names.length > 0 ? names : Object.keys(parts)) {
    await parts[name]();
  }
  console.log("Rust templates OK.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
