// Builds a throwaway project from the documented templates and runs the
// documented scripts, so a template that does not work fails CI.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { availableParallelism, tmpdir } from "node:os";
import { resolve } from "node:path";
import {
  block,
  documentedPackages,
  writeFile,
  writeFrontend,
} from "./template-project.mjs";

const project = mkdtempSync(resolve(tmpdir(), "blueprint-templates-"));
const write = (path, content) => writeFile(project, path, content);

function run(command, args) {
  return new Promise((done) => {
    const child = spawn(command, args, {
      cwd: project,
      env: { ...process.env, CI: "true" },
    });
    let output = "";
    child.stdout.on("data", (data) => (output += data));
    child.stderr.on("data", (data) => (output += data));
    child.on("error", (error) => done({ code: 1, output: error.message }));
    child.on("close", (code) => done({ code, output }));
  });
}

// One check per two cores: tsc, the linters, Vitest, and Vite are each CPU-bound.
async function runAll(checks) {
  const results = [];
  const queue = [...checks];
  const workers = Math.max(1, Math.floor(availableParallelism() / 2));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (queue.length > 0)
        results.push(await expectResult(...queue.shift()));
    }),
  );
  return results;
}

async function expectResult(name, args, passes, pattern) {
  const { code, output } = await run("pnpm", args);
  const ok = (code === 0) === passes && (!pattern || pattern.test(output));
  if (!ok) {
    console.error(
      `Template check failed: ${name} (exit ${code}, expected ${passes ? "success" : "failure"})\n${output}`,
    );
  }
  return ok;
}

try {
  writeFrontend(project);

  write(
    "src/shared/api/request.test.ts",
    `import { z } from "zod";

import { request } from "@/shared/api/request";

const url = new URL("https://api.example.test/items");
const schema = z.object({ id: z.number() });

function stubFetch(respond: () => Response): void {
  vi.stubGlobal("fetch", (_url: URL, init: RequestInit) =>
    init.signal?.aborted
      ? Promise.reject(init.signal.reason as Error)
      : Promise.resolve(respond()),
  );
}

function stubPendingFetch(): void {
  vi.stubGlobal(
    "fetch",
    (_url: URL, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          reject(signal.reason as Error);
        });
      }),
  );
}

describe("request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns validated data", async () => {
    stubFetch(() => Response.json({ id: 1 }));
    await expect(request(url, schema)).resolves.toEqual({ id: 1 });
  });

  it("reports HTTP and contract failures", async () => {
    stubFetch(() => new Response(null, { status: 503 }));
    await expect(request(url, schema)).rejects.toMatchObject({
      kind: "http",
      status: 503,
    });
    stubFetch(() => Response.json({ id: "1" }));
    await expect(request(url, schema)).rejects.toMatchObject({ kind: "decode" });
  });

  it("separates timeouts from cancellation", async () => {
    stubPendingFetch();
    await expect(
      request(url, schema, { timeoutMs: 5 }),
    ).rejects.toMatchObject({ kind: "timeout" });

    const controller = new AbortController();
    const pending = request(url, schema, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ kind: "cancelled" });
  });
});
`,
  );

  const install = await run("pnpm", ["install", "--no-frozen-lockfile"]);
  if (install.code !== 0) {
    throw new Error(`Template project install failed:\n${install.output}`);
  }

  const results = await runAll([
    ["typecheck", ["typecheck"], true],
    ["lint", ["lint"], true],
    ["test:unit", ["test:unit"], true],
    ["build", ["build"], true],
  ]);

  // The gates must also reject bad code, not just accept good code.
  write("src/broken.ts", 'export const broken: number = "text";\n');
  const rejected = {
    "no-explicit-any": "export const unsafe = (value: any): unknown => value;",
    "stack-blueprint/no-deep-relative-imports":
      'export { cn } from "../../../shared/utils/cn";',
    "stack-blueprint/no-banned-packages": 'export { default } from "moment";',
    "stack-blueprint/no-raw-client-env":
      "export const url: unknown = import.meta.env.VITE_API_BASE_URL;",
  };
  const writeRejected = () => {
    for (const [index, code] of Object.values(rejected).entries())
      write(`src/rejected/a/b/${index}.ts`, `${code}\n`);
  };
  writeRejected();
  // Oxlint writes "plugin(rule)", and ESLint writes "plugin/rule". Every rule must
  // appear, in any order.
  const everyRule = new RegExp(
    Object.keys(rejected)
      .map((name) => `(?=[\\s\\S]*${name.replace("/", "[/(]")})`)
      .join(""),
  );
  results.push(
    ...(await runAll([
      ["typecheck rejects", ["typecheck"], false, /TS2322/],
      ["lint rejects", ["exec", "oxlint", "src/rejected"], false, everyRule],
    ])),
  );

  // The same project on ESLint, the approved alternative.
  rmSync(resolve(project, "src/rejected"), { recursive: true });
  rmSync(resolve(project, "src/broken.ts"));
  write("eslint.config.js", block("eslint.config", "import js"));
  const manifest = JSON.parse(readFileSync(resolve(project, "package.json")));
  Object.assign(
    manifest.devDependencies,
    documentedPackages(["eslint.config"]),
    {
      "stack-blueprint": manifest.devDependencies["stack-blueprint"],
    },
  );
  write("package.json", JSON.stringify(manifest));
  const eslintInstall = await run("pnpm", ["install", "--no-frozen-lockfile"]);
  if (eslintInstall.code !== 0) {
    throw new Error(`ESLint install failed:\n${eslintInstall.output}`);
  }
  const eslint = ["exec", "eslint", ".", "--max-warnings=0"];
  results.push(await expectResult("eslint", eslint, true));
  writeRejected();
  results.push(await expectResult("eslint rejects", eslint, false, everyRule));

  if (results.includes(false)) process.exitCode = 1;
  else
    console.log(
      `Template tests OK: ${results.length} checks on a generated project.`,
    );
} finally {
  rmSync(project, { recursive: true, force: true });
}
