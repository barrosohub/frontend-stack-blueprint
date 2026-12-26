// Builds the repository documented in templates/react-rust.md, reads the API through
// the web app and through the Worker of production, and proves that a changed Rust type
// cannot reach a screen unnoticed.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawn, spawnSync } from "node:child_process";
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

async function readThroughWebApp() {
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
        ...["--var", "API_ORIGIN:http://localhost:8080"],
      ],
      web,
    ),
  ];
  const readClock = async (port) => {
    const url = `http://localhost:${port}/api/clock/America/Sao_Paulo`;
    for (let attempt = 0; attempt < 150; attempt += 1) {
      const response = await fetch(url).catch(() => null);
      if (response?.ok) {
        const body = await response.json();
        if (body.time_zone === "America/Sao_Paulo") return;
        throw new Error(`Unexpected body: ${JSON.stringify(body)}`);
      }
      await new Promise((done) => setTimeout(done, 200));
    }
    throw new Error(`${url} did not answer`);
  };
  try {
    await readClock(WEB_PORT);
    await readClock(WORKER_PORT);
    // Only /api/* goes to the API. Every other path is the React app.
    const page = await fetch(`http://localhost:${WORKER_PORT}/health`);
    if (!page.headers.get("content-type")?.startsWith("text/html")) {
      throw new Error("The Worker sent /health to the API");
    }
  } finally {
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
  await readThroughWebApp();
  changeRustType();
  console.log("React and Rust template OK.");
} finally {
  rmSync(project, { recursive: true, force: true });
}
