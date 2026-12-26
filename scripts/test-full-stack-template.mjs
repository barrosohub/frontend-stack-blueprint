// Builds the repository documented in templates/react-rust.md, reads the API through
// the web app, sends a request through the Worker of production, and proves that a
// changed Rust type cannot reach a screen unnoticed.
import { deepStrictEqual as deepEqual } from "node:assert";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import {
  root,
  stack,
  template,
  writeDocumentedFiles,
  writeFrontend,
} from "./template-project.mjs";

const project = mkdtempSync(resolve(tmpdir(), "blueprint-full-stack-"));
const api = resolve(project, "apps/api");
const web = resolve(project, "apps/web");
const schemas = resolve(web, "src/shared/api/generated/schemas.ts");
const WEB_PORT = 4173;
const WORKER_PORT = 4174;

function run(command, args, { cwd = project, fails, env } = {}) {
  console.log(`$ ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, CI: "true", ...env },
  });
  if (result.error) throw result.error;
  const output = `${result.stdout}${result.stderr}`;
  const expected = fails
    ? result.status !== 0 && fails.test(output)
    : result.status === 0;
  if (!expected) {
    throw new Error(
      `${command} should ${fails ? `fail with ${fails}` : "pass"} (exit ${result.status})\n${output}`,
    );
  }
}

function conforms(directory, profiles, ...options) {
  writeFileSync(
    resolve(directory, "blueprint.config.json"),
    JSON.stringify({ blueprint_version: stack.blueprint_version, profiles }),
  );
  run(process.execPath, [
    resolve(root, "scripts/check-project-conformance.mjs"),
    "--project",
    directory,
    ...options,
  ]);
}

// Answers like an API after a login, and says what it received.
async function startEcho() {
  const server = createServer(async (request, response) => {
    const { method, url, headers } = request;
    const body = await text(request);
    response.writeHead(302, {
      location: "/after-login",
      "set-cookie": ["session=new; HttpOnly", "theme=dark"],
    });
    response.end(JSON.stringify({ method, url, cookie: headers.cookie, body }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
}

// The Worker must change nothing in the request, or in the answer.
async function sendThroughWorker() {
  const response = await fetch(
    `http://localhost:${WORKER_PORT}/api//login?next=%2Fa&b=1`,
    {
      method: "POST",
      headers: { cookie: "session=old" },
      body: "user=ana",
      redirect: "manual",
    },
  );
  deepEqual(
    {
      status: response.status,
      location: response.headers.get("location"),
      cookies: response.headers.getSetCookie(),
      received: await response.json(),
    },
    {
      status: 302,
      location: "/after-login",
      cookies: ["session=new; HttpOnly", "theme=dark"],
      received: {
        method: "POST",
        url: "/api//login?next=%2Fa&b=1",
        cookie: "session=old",
        body: "user=ana",
      },
    },
  );
  // Only /api/* goes to the API. Every other path is the React app.
  const page = await fetch(`http://localhost:${WORKER_PORT}/health`);
  if (!page.headers.get("content-type")?.startsWith("text/html")) {
    throw new Error("The Worker sent /health to the API");
  }
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const response = await fetch(url).catch(() => null);
    if (response?.ok) return response;
    await new Promise((done) => setTimeout(done, 200));
  }
  throw new Error(`${url} did not answer`);
}

async function testServers() {
  const echo = await startEcho();
  // Its own process group, so that stopping it also stops what it started.
  const start = (command, args, cwd) =>
    spawn(command, args, { cwd, detached: true, stdio: "inherit" });
  const servers = [
    start("cargo", ["run", "--locked"], api),
    start(
      "pnpm",
      ["exec", "vite", "preview", "--port", String(WEB_PORT), "--strictPort"],
      web,
    ),
    start(
      "npx",
      [
        ...["--yes", template("react-rust").match(/wrangler@\d+\.\d+\.\d+/)[0]],
        ...["dev", "--port", String(WORKER_PORT)],
        ...["--var", `API_ORIGIN:http://127.0.0.1:${echo.address().port}`],
      ],
      web,
    ),
  ];
  try {
    const clock = await waitFor(
      `http://localhost:${WEB_PORT}/api/clock/America/Sao_Paulo`,
    );
    const { time_zone } = await clock.json();
    if (time_zone !== "America/Sao_Paulo") throw new Error(`Read ${time_zone}`);
    await waitFor(`http://localhost:${WORKER_PORT}`);
    await sendThroughWorker();
  } finally {
    echo.close();
    for (const { pid } of servers) {
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        // It already stopped.
      }
    }
  }
}

function changeRustType() {
  const source = resolve(api, "src/clock.rs");
  const before = readFileSync(source, "utf8");
  const field = "pub time_zone: String,";
  if (!before.includes(field)) throw new Error(`clock.rs has no ${field}`);
  const after = before.replace(field, `#[serde(rename = "zone")]\n${field}`);
  writeFileSync(source, after);

  run("cargo", ["test", "--test", "openapi", "--locked"], {
    cwd: api,
    fails: /openapi\.json is stale/,
  });
  const old = readFileSync(schemas, "utf8");
  run("pnpm", ["contract"]);
  if (readFileSync(schemas, "utf8") === old) {
    throw new Error("pnpm contract did not update the schemas");
  }
  run("pnpm", ["--filter", "web", "typecheck"], { fails: /time_zone/ });
}

try {
  mkdirSync(resolve(project, ".git"));
  writeDocumentedFiles("rust-api", api, { skip: [".github/", "wrangler"] });
  const orval = template("react-rust").match(/orval@\^(\d+\.\d+\.\d+)/)[1];
  writeFrontend(web, {
    name: "web",
    packageManager: undefined,
    scripts: { contract: "orval" },
    devDependencies: { orval },
  });
  // Last, because it replaces files of both apps.
  writeDocumentedFiles("react-rust", project);

  run("pnpm", ["install", "--no-frozen-lockfile"]);
  run("pnpm", ["contract"]);
  if (!existsSync(schemas)) throw new Error("Orval wrote no schemas");

  conforms(web, ["frontend"], "--run");
  conforms(api, ["rust-api"]);
  run("cargo", ["test", "--locked"], { cwd: api });
  run("cargo", ["build", "--locked"], { cwd: api });
  await testServers();
  changeRustType();
  console.log("React and Rust template OK.");
} finally {
  rmSync(project, { recursive: true, force: true });
}
