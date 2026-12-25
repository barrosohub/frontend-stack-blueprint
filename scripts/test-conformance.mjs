import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = resolve(
  root,
  "tests/fixtures/conformance/compliant-browser-app",
);
const { version } = JSON.parse(
  readFileSync(resolve(root, "package.json"), "utf8"),
);
const checker = resolve(root, "scripts/check-project-conformance.mjs");
const temporaryRoot = mkdtempSync(resolve(tmpdir(), "blueprint-conformance-"));
const cases = [];

function run(project, flags) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [
      checker,
      "check",
      "--project",
      project,
      "--format",
      "json",
      ...flags,
    ]);
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", fail);
    child.on("close", (status) => done({ status, output }));
  });
}

function check(name, mutate, expectedStatus, expectedText, flags = []) {
  cases.push(async () => {
    const project = resolve(temporaryRoot, name);
    cpSync(fixture, project, { recursive: true });
    mutate(project);
    const { status, output } = await run(project, flags);
    assert.equal(
      status,
      expectedStatus,
      `${name}: expected exit ${expectedStatus}\n${output}`,
    );
    assert.match(output, expectedText, name);
  });
}

// Every case has its own project copy, so cases can run side by side.
async function runCases() {
  const queue = [...cases];
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      while (queue.length > 0) await queue.shift()();
    }),
  );
}

try {
  const fixtureLock = readFileSync(resolve(fixture, "pnpm-lock.yaml"), "utf8");
  assert.match(fixtureLock, /react:\s*\n\s*specifier: 19\.3\.1/);
  assert.match(fixtureLock, /typescript:\s*\n\s*specifier: 7\.0\.2/);
  assert.match(fixtureLock, /vite:\s*\n\s*specifier: 8\.4\.1/);
  assert.match(fixtureLock, /vitest:\s*\n\s*specifier: 5\.1\.2/);

  const fixtureTsconfig = readFileSync(
    resolve(fixture, "tsconfig.json"),
    "utf8",
  );
  assert.match(fixtureTsconfig, /"types": \["vite\/client"\]/);
  assert.doesNotMatch(fixtureTsconfig, /"baseUrl"/);

  const fixtureVite = readFileSync(resolve(fixture, "vite.config.ts"), "utf8");
  assert.match(fixtureVite, /tsconfigPaths: true/);
  assert.match(fixtureVite, /sourcemap: false/);

  check("compliant", () => {}, 0, /"status": "pass"/);

  check(
    "invalid-waiver",
    (project) => {
      const path = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(path, "utf8"));
      config.waivers = [{ id: "core.react", expires: "9999-99-99" }];
      writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`);
    },
    2,
    /Invalid consumer config/,
  );

  check(
    "duplicate-lockfiles",
    (project) =>
      writeFileSync(
        resolve(project, "package-lock.json"),
        '{"lockfileVersion": 3}\n',
      ),
    1,
    /frontend\.lockfile/,
  );

  check(
    "duplicate-yarn-lock",
    (project) =>
      writeFileSync(resolve(project, "yarn.lock"), "# yarn lockfile v1\n"),
    1,
    /frontend\.lockfile/,
  );

  check(
    "glob-e2e-pass",
    (project) =>
      renameSync(
        resolve(project, "e2e/smoke.spec.ts"),
        resolve(project, "e2e/primary-journey.spec.ts"),
      ),
    0,
    /"status": "pass"/,
  );

  check(
    "placeholder-e2e",
    (project) =>
      writeFileSync(resolve(project, "e2e/smoke.spec.ts"), "export {};\n"),
    1,
    /browser\.e2e-suite/,
  );

  check(
    "placeholder-playwright",
    (project) =>
      writeFileSync(
        resolve(project, "playwright.config.ts"),
        "export default {};\n",
      ),
    1,
    /browser\.playwright-config/,
  );

  check(
    "empty-evidence",
    (project) =>
      writeFileSync(resolve(project, "docs/browser-support.md"), "\n"),
    1,
    /browser\.support-policy/,
  );

  check(
    "banned-package-fail",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.dependencies.redux = "5.0.1";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    },
    1,
    /core\.no-banned-packages/,
  );

  check(
    "banned-bundler-fail",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.devDependencies.webpack = "5.101.0";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    },
    1,
    /core\.no-banned-packages/,
  );

  check(
    "banned-next-fail",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.dependencies.next = "16.0.0";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    },
    1,
    /core\.no-banned-packages/,
  );

  check(
    "banned-package-waived",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.dependencies.redux = "5.0.1";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

      const configPath = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.waivers = [
        {
          id: "core.no-banned-packages",
          reason: "Incremental migration off Redux",
          owner: "frontend-platform",
          expires: "2099-12-31",
        },
      ];
      writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
    },
    0,
    /"status": "pass"/,
  );

  check(
    "outdated-major-fail",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.devDependencies.vitest = "4.1.10";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    },
    1,
    /vitest@4\.1\.10 \(expected >=5\.0\.5 <6\.0\.0\)/,
  );

  for (const [name, specifier] of [
    ["latest", "latest"],
    ["dist-tag", "next"],
    ["wildcard", "*"],
    ["empty", ""],
  ]) {
    check(
      `unbounded-${name}-fail`,
      (project) => {
        const pkgPath = resolve(project, "package.json");
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
        pkg.dependencies.react = specifier;
        writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
      },
      1,
      /react@(?:latest|next|\*)? \(expected >=19\.2\.9 <20\.0\.0\)/,
    );
  }

  for (const [name, mutatePackage, status, expected] of [
    [
      "typescript-side-by-side-pass",
      (pkg) => {
        pkg.devDependencies["@typescript/native"] = "npm:typescript@^7.0.2";
        pkg.devDependencies.typescript = "npm:@typescript/typescript6@^6.0.2";
      },
      0,
      /"status": "pass"/,
    ],
    [
      "typescript-6-only-fail",
      (pkg) => {
        pkg.devDependencies.typescript = "npm:@typescript/typescript6@^6.0.2";
      },
      1,
      /frontend\.typescript/,
    ],
    [
      "aliased-latest-fail",
      (pkg) => {
        pkg.dependencies.react = "npm:react@latest";
      },
      1,
      /react@latest \(expected/,
    ],
    [
      "aliased-banned-package-fail",
      (pkg) => {
        pkg.dependencies.store = "npm:redux@5.0.1";
      },
      1,
      /redux@5\.0\.1/,
    ],
  ]) {
    check(
      name,
      (project) => {
        const pkgPath = resolve(project, "package.json");
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
        mutatePackage(pkg);
        writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
      },
      status,
      expected,
    );
  }

  for (const [name, specifier] of [
    ["catalog", "catalog:"],
    ["workspace", "workspace:*"],
    ["git", "github:facebook/react"],
  ]) {
    check(
      `indirect-${name}-pass`,
      (project) => {
        const pkgPath = resolve(project, "package.json");
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
        pkg.dependencies.react = specifier;
        writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
      },
      0,
      /"status": "pass"/,
    );
  }

  check(
    "major-mismatch",
    (project) => {
      const configPath = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.blueprint_version = "3.4.0";
      writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
    },
    2,
    new RegExp(
      `Consumer config targets blueprint 3\\.4\\.0; this checker supports ${version.replaceAll(".", "\\.")} .*migration-paths\\.md`,
    ),
  );

  check(
    "patch-drift-notice",
    (project) => {
      const configPath = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.blueprint_version = "4.0.1";
      writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
    },
    0,
    /"version_notice"[\s\S]*"status": "pass"/,
  );

  function withConfig(changes, mutatePackage = () => {}) {
    return (project) => {
      const configPath = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      writeFileSync(
        configPath,
        `${JSON.stringify({ ...config, ...changes }, null, 2)}\n`,
      );
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      mutatePackage(pkg);
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    };
  }

  function waiver(id) {
    return { id, reason: "Test", owner: "test", expires: "2099-12-31" };
  }

  const withoutReact = (pkg) => delete pkg.dependencies.react;

  check(
    "react-missing-fail",
    withConfig({}, withoutReact),
    1,
    /"id": "frontend\.react",\s*"severity": "error",\s*"status": "fail"/,
  );

  for (const id of ["core.react", "frontend.react"]) {
    check(
      `waiver-${id}`,
      withConfig({ waivers: [waiver(id)] }, withoutReact),
      0,
      /"id": "frontend\.react",\s*"severity": "error",\s*"status": "waived"/,
    );
  }

  check(
    "waiver-former-and-current-id",
    withConfig({ waivers: [waiver("core.react"), waiver("frontend.react")] }),
    2,
    /waiver IDs must be unique/,
  );

  check(
    "frontend-only-pass",
    withConfig({ profiles: ["frontend"] }),
    0,
    /"resolved_profiles": \[\s*"core",\s*"frontend"\s*\]/,
  );

  for (const id of ["core", "production-service"]) {
    check(
      `no-stack-${id}`,
      withConfig({ profiles: [id] }),
      2,
      /No stack profile selected; add one of: frontend/,
    );
  }

  check(
    "networked-shared-api",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.dependencies.zod = "4.6.7";
      pkg.dependencies["@tanstack/react-query"] = "5.108.6";
      pkg.devDependencies.msw = "3.0.9";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

      const configPath = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.profiles = ["browser-app", "networked-app"];
      writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

      mkdirSync(resolve(project, "src/shared/api"), { recursive: true });
      mkdirSync(resolve(project, "src/config"), { recursive: true });
      mkdirSync(resolve(project, "src/test/mocks"), { recursive: true });
      writeFileSync(
        resolve(project, "src/shared/api/request.ts"),
        "export async function request() { return null; }\n",
      );
      writeFileSync(
        resolve(project, "src/config/env.ts"),
        "export const env = {};\n",
      );
      writeFileSync(
        resolve(project, "src/test/mocks/handlers.ts"),
        "export const handlers = [];\n",
      );
    },
    0,
    /"status": "pass"/,
  );

  check(
    "cloudflare-worker-pass",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.devDependencies.wrangler = "4.171.0";
      pkg.devDependencies["@cloudflare/vite-plugin"] = "1.72.0";
      pkg.scripts.deploy = "wrangler deploy";
      pkg.scripts.preview = "wrangler preview";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

      const configPath = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.profiles = ["browser-app", "cloudflare-worker-app"];
      writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

      writeFileSync(
        resolve(project, "wrangler.jsonc"),
        '{\n  "name": "sample",\n  "compatibility_date": "2026-12-06",\n  "assets": { "directory": "./dist" }\n}\n',
      );
    },
    0,
    /"status": "pass"/,
  );

  check(
    "cloudflare-worker-missing-config",
    (project) => {
      const pkgPath = resolve(project, "package.json");
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      pkg.devDependencies.wrangler = "4.171.0";
      pkg.scripts.deploy = "wrangler deploy";
      writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

      const configPath = resolve(project, "blueprint.config.json");
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.profiles = ["browser-app", "cloudflare-worker-app"];
      writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
    },
    1,
    /cf\.wrangler-config/,
  );

  function decision(id) {
    return { id, reason: "Test", owner: "test", decided: "2026-12-24" };
  }

  check(
    "decision-does-not-expire",
    withConfig({ decisions: [decision("core.react")] }, withoutReact),
    0,
    /"decided": 1[\s\S]*"id": "frontend\.react",\s*"severity": "error",\s*"status": "decided"/,
  );

  check(
    "decision-and-waiver-conflict",
    withConfig({
      decisions: [decision("frontend.react")],
      waivers: [waiver("core.react")],
    }),
    2,
    /cannot have both a waiver and a decision/,
  );

  check(
    "banned-package-needs-waiver",
    withConfig({ decisions: [decision("core.no-banned-packages")] }),
    2,
    /accepts only an expiring waiver/,
  );

  for (const command of ["echo ok", "true", "exit 0", "echo 'no tests yet'"]) {
    check(
      `placeholder-script-${command.replaceAll(/\W+/g, "-")}`,
      withConfig({}, (pkg) => (pkg.scripts["test:unit"] = command)),
      1,
      /"id": "frontend\.script-unit",\s*"severity": "error",\s*"status": "fail"/,
    );
  }

  check(
    "script-with-echo-prefix-pass",
    withConfig({}, (pkg) => (pkg.scripts.lint = "echo linting && eslint .")),
    0,
    /"verification": "evidence-only"/,
  );

  // The app sits in <name>/apps/web and the only lockfile is in the root.
  const inMonorepo = (declaresWorkspace) => (project) => {
    const root = resolve(project, "../..");
    mkdirSync(resolve(root, ".git"));
    renameSync(
      resolve(project, "pnpm-lock.yaml"),
      resolve(root, "pnpm-lock.yaml"),
    );
    rmSync(resolve(project, "pnpm-workspace.yaml"));
    if (declaresWorkspace) {
      writeFileSync(
        resolve(root, "pnpm-workspace.yaml"),
        "packages:\n  - apps/*\n",
      );
    }
  };

  check("workspace-lockfile/apps/web", inMonorepo(true), 0, /"status": "pass"/);

  check(
    "unrelated-parent-lockfile/apps/web",
    inMonorepo(false),
    1,
    /"id": "frontend\.lockfile",\s*"severity": "error",\s*"status": "fail"/,
  );

  // npm is always available with Node.js, so these cases run real scripts.
  const useNpm = (scripts) => (project) => {
    rmSync(resolve(project, "pnpm-lock.yaml"));
    writeFileSync(resolve(project, "package-lock.json"), "{}\n");
    withConfig({}, (pkg) => Object.assign(pkg.scripts, scripts))(project);
  };
  const succeeds = 'node -e "process.exit(0)"';
  const passingScripts = {
    typecheck: succeeds,
    lint: succeeds,
    "test:unit": succeeds,
    build: succeeds,
    "test:e2e": 'node -e "process.exit(9)"',
  };

  check(
    "run-pass",
    useNpm(passingScripts),
    0,
    /"verification": "executed"[\s\S]*"checks_passed": 4,\s*"checks_failed": 0/,
    ["--run"],
  );

  check(
    "run-fail",
    useNpm({ ...passingScripts, build: 'node -e "process.exit(3)"' }),
    1,
    /"script": "build",[\s\S]*?"status": "fail",\s*"exit_code": 3/,
    ["--run"],
  );

  await runCases();
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

console.log(
  `Conformance checker tests OK: ${cases.length} positive and negative cases.`,
);
