// Builds a throwaway project from the documented templates and runs the
// documented scripts, so a template that does not work fails CI.
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawn } from "node:child_process";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const project = mkdtempSync(resolve(tmpdir(), "blueprint-templates-"));
const stack = YAML.parse(readFileSync(resolve(root, "stack.yaml"), "utf8"));

function template(name) {
  return readFileSync(resolve(root, "templates", `${name}.md`), "utf8");
}

function block(name, startsWith) {
  for (const [, code] of template(name).matchAll(/```\w+\n([\s\S]*?)```/g)) {
    if (code.trimStart().startsWith(startsWith)) return code;
  }
  throw new Error(
    `templates/${name}.md: no code block starts with ${startsWith}`,
  );
}

function section(name, heading) {
  const code = template(name)
    .split(`## \`${heading}\``)[1]
    ?.match(/```\w+\n([\s\S]*?)```/)?.[1];
  if (!code) throw new Error(`templates/${name}.md: no block for ${heading}`);
  return code;
}

function write(path, content) {
  const target = resolve(project, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

// The lowest documented version of each package, for reproducible runs.
function documentedPackages(names) {
  const packages = {};
  for (const name of names) {
    for (const [, line] of template(name).matchAll(/^pnpm add (.+)$/gm)) {
      for (const raw of line.split(/\s+/)) {
        const spec = raw.replaceAll('"', "");
        if (spec.startsWith("-")) continue;
        const at = spec.indexOf("@", 1);
        if (at === -1) {
          throw new Error(`templates/${name}.md: ${spec} has no version`);
        }
        packages[spec.slice(0, at)] = spec.slice(at + 1).replace(/[\^~]/, "");
      }
    }
  }
  return packages;
}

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

// One check per two cores: tsc, ESLint, Vitest, and Vite are each CPU-bound.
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
  const { scripts } = JSON.parse(block("github-actions-ci", "{"));
  write(
    "package.json",
    JSON.stringify({
      private: true,
      type: "module",
      packageManager: `pnpm@${stack.tooling.pnpm.current}`,
      scripts,
      dependencies: {
        react: stack.core.react.current,
        "react-dom": stack.core.react.current,
      },
      devDependencies: {
        "@types/react": "19.3.4",
        "@types/react-dom": "19.3.0",
        "@vitejs/plugin-react": stack.build.vite.plugin_react_current,
        vite: stack.build.vite.current,
        ...documentedPackages([
          "tsconfig.json",
          "eslint.config",
          "vitest.config",
          "tailwind.config",
          "playwright.config",
          "cn-utility",
          "zod-form-example",
          "loading-skeleton",
        ]),
        // This checkout, packed like the release that the template pins.
        "stack-blueprint": `file:${root}`,
      },
    }),
  );

  for (const name of [
    "tsconfig.json",
    "tsconfig.app.json",
    "tsconfig.node.json",
  ]) {
    write(name, section("tsconfig.json", name));
  }
  write("eslint.config.js", block("eslint.config", "import js"));
  write("vite.config.ts", block("vite.config", "import"));
  write("vitest.config.ts", block("vitest.config", "import react"));
  write("src/test/setup.ts", block("vitest.config", "// src/test/setup.ts"));
  write(
    "playwright.config.ts",
    block("playwright.config", "// playwright.config.ts"),
  );
  write("e2e/accessibility.spec.ts", block("playwright.config", "// e2e/"));
  write("src/app/app.css", block("tailwind.config", "/* src/app/app.css */"));
  write("src/shared/utils/cn.ts", block("cn-utility", "import { clsx"));
  write("src/shared/api/request.ts", block("api-client", "// src/shared/api/"));
  write("src/config/env.ts", block("env-contract", "// src/config/env.ts"));
  write(
    "src/features/contact/ContactForm.tsx",
    block("zod-form-example", "import { useForm }"),
  );

  for (const path of [
    "src/shared/components/ui/skeleton.tsx",
    "src/features/users/components/UserList.tsx",
    "src/features/users/components/UserList.test.tsx",
  ]) {
    write(path, block("loading-skeleton", `// ${path}`));
  }

  write(
    "index.html",
    '<!doctype html><html lang="en"><head><title>Fixture</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n',
  );
  write(
    "src/App.tsx",
    `import { ContactForm } from "@/features/contact/ContactForm";

export function App(): React.JSX.Element {
  return (
    <main>
      <ContactForm onSubmitForm={() => Promise.resolve()} />
    </main>
  );
}
`,
  );
  write(
    "src/main.tsx",
    `import "@/app/app.css";

import { createRoot } from "react-dom/client";

import { App } from "@/App";

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root");
createRoot(container).render(<App />);
`,
  );
  write(
    "src/App.test.tsx",
    `import { render, screen } from "@testing-library/react";

import { App } from "@/App";

describe("App", () => {
  it("renders the contact form", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: "Send Message" })).toBeVisible();
  });
});
`,
  );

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
  for (const [index, code] of Object.values(rejected).entries()) {
    write(`src/rejected/a/b/${index}.ts`, `${code}\n`);
  }
  results.push(
    ...(await runAll([
      ["typecheck rejects", ["typecheck"], false, /TS2322/],
      [
        "lint rejects",
        ["exec", "eslint", "src/rejected"],
        false,
        // Every rule must appear, in any order.
        new RegExp(
          Object.keys(rejected)
            .map((name) => `(?=[\\s\\S]*${name})`)
            .join(""),
        ),
      ],
    ])),
  );

  if (results.includes(false)) process.exitCode = 1;
  else
    console.log(
      `Template tests OK: ${results.length} checks on a generated project.`,
    );
} finally {
  rmSync(project, { recursive: true, force: true });
}
