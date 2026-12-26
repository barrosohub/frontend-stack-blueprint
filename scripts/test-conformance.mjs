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
const rustFixture = resolve(
  root,
  "tests/fixtures/conformance/compliant-rust-api",
);
const goFixture = resolve(root, "tests/fixtures/conformance/compliant-go-api");
const { version } = JSON.parse(
  readFileSync(resolve(root, "package.json"), "utf8"),
);
const checker = resolve(root, "scripts/check-project-conformance.mjs");
const temporaryRoot = mkdtempSync(resolve(tmpdir(), "blueprint-conformance-"));
const cases = [];

function run(project, flags, env) {
  return new Promise((done, fail) => {
    const child = spawn(
      process.execPath,
      [checker, "check", "--project", project, "--format", "json", ...flags],
      { env: { ...process.env, ...env } },
    );
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", fail);
    child.on("close", (status) => done({ status, output }));
  });
}

function checkFixture(
  source,
  name,
  mutate,
  expectedStatus,
  expectedText,
  { flags = [], env = {}, project: directory = "." } = {},
) {
  cases.push(async () => {
    const project = resolve(temporaryRoot, name);
    cpSync(source, project, { recursive: true });
    mutate(project);
    const { status, output } = await run(
      resolve(project, directory),
      flags,
      env,
    );
    assert.equal(
      status,
      expectedStatus,
      `${name}: expected exit ${expectedStatus}\n${output}`,
    );
    assert.match(output, expectedText, name);
  });
}

function check(name, mutate, expectedStatus, expectedText, flags = []) {
  checkFixture(fixture, name, mutate, expectedStatus, expectedText, { flags });
}

function checkRust(name, mutate, expectedStatus, expectedText, options) {
  checkFixture(
    rustFixture,
    `rust-${name}`,
    mutate,
    expectedStatus,
    expectedText,
    options,
  );
}

function checkGo(name, mutate, expectedStatus, expectedText, options) {
  checkFixture(
    goFixture,
    `go-${name}`,
    mutate,
    expectedStatus,
    expectedText,
    options,
  );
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
      /No stack profile selected; add one of: frontend[^\n]*do not add a profile/,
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

  const edit = (path, from, to) => (project) => {
    const file = resolve(project, path);
    const content = readFileSync(file, "utf8");
    assert.ok(content.includes(from), `${path} has no ${from}`);
    writeFileSync(file, content.replace(from, to));
  };
  const all =
    (...mutations) =>
    (project) =>
      mutations.forEach((mutate) => mutate(project));
  const remove = (path) => (project) =>
    rmSync(resolve(project, path), { recursive: true });
  const write = (path, content) => (project) => {
    mkdirSync(dirname(resolve(project, path)), { recursive: true });
    writeFileSync(resolve(project, path), content);
  };
  const finding = (id, status) =>
    new RegExp(
      `"id": "${id.replaceAll(".", "\\.")}",\\s*"severity": "error",\\s*"status": "${status}"`,
    );

  checkRust("compliant", () => {}, 0, /"status": "pass"/);

  check(
    "config-without-waivers",
    withConfig({ waivers: undefined }),
    0,
    /"status": "pass"/,
  );

  check(
    "frontend-ignores-cargo",
    write(
      "Cargo.toml",
      '[package]\nname = "tool"\n[dependencies]\nchrono = "0.4"\n',
    ),
    0,
    /"status": "pass"/,
  );

  // `--run` starts the scripts with pnpm, so a Makefile does not replace them.
  check(
    "script-only-in-makefile",
    all(
      withConfig({}, (pkg) => delete pkg.scripts.lint),
      write("Makefile", "lint:\n\toxlint\n"),
    ),
    1,
    finding("frontend.script-lint", "fail"),
  );

  checkRust(
    "toolchain-without-channel",
    write("rust-toolchain.toml", '[toolchain]\nprofile = "minimal"\n'),
    1,
    /toolchain\.channel = not set/,
  );

  for (const [name, path, from, to, id] of [
    ["channel-stable", "rust-toolchain.toml", "1.101.0", "stable", "toolchain"],
    [
      "channel-nightly",
      "rust-toolchain.toml",
      "1.101.0",
      "nightly-2026-12-01",
      "toolchain",
    ],
    ["channel-old", "rust-toolchain.toml", "1.101.0", "1.85.0", "toolchain"],
    ["old-edition", "Cargo.toml", '"2024"', '"2021"', "edition"],
    ["unsafe-denied", "Cargo.toml", '"forbid"', '"deny"', "unsafe-code"],
    ["clippy-comment", "justfile", "cargo clippy", "# cargo clippy", "clippy"],
    ["deny-printed", "justfile", "cargo deny", "echo cargo deny", "deny"],
    [
      "format-writes",
      "justfile",
      "cargo fmt --all --check",
      "cargo fmt --all",
      "format",
    ],
    ["no-doctest", "justfile", "--doc", "--lib", "doctest"],
    ["cargo-test", "justfile", "cargo nextest run", "cargo test", "test"],
  ]) {
    checkRust(name, edit(path, from, to), 1, finding(`rust.${id}`, "fail"));
  }

  checkRust(
    "lint-table",
    edit("Cargo.toml", '"forbid"', '{ level = "forbid", priority = 1 }'),
    0,
    finding("rust.unsafe-code", "pass"),
  );

  checkRust(
    "no-lockfile",
    remove("Cargo.lock"),
    1,
    finding("rust.lockfile", "fail"),
  );

  checkRust(
    "invalid-toml",
    write("Cargo.toml", "[package\n"),
    2,
    /Invalid TOML in .*Cargo\.toml/,
  );

  // The lockfile decides the version, not the shorter range in the manifest.
  checkRust(
    "manifest-range",
    edit("Cargo.toml", 'axum = "0.8.9"', 'axum = "0.8"'),
    0,
    finding("rust-api.framework", "pass"),
  );

  checkRust(
    "locked-old-axum",
    edit(
      "Cargo.lock",
      'name = "axum"\nversion = "0.8.9"',
      'name = "axum"\nversion = "0.7.9"',
    ),
    1,
    /axum@0\.7\.9 \(expected >=0\.8\.0 <0\.9\.0\)/,
  );

  checkRust(
    "renamed-crate",
    edit(
      "Cargo.toml",
      'axum = "0.8.9"',
      'web = { package = "axum", version = "0.8" }',
    ),
    0,
    finding("rust-api.framework", "pass"),
  );

  checkRust(
    "alternative-framework",
    all(
      edit("Cargo.toml", 'axum = "0.8.9"', 'actix-web = "4.25.0"'),
      remove("Cargo.lock"),
    ),
    1,
    finding("rust-api.framework", "pass"),
  );

  checkRust(
    "banned-crate",
    edit(
      "Cargo.toml",
      "[dev-dependencies]",
      '[dev-dependencies]\nchrono = "0.4"',
    ),
    1,
    /"id": "core\.no-banned-packages",[\s\S]*?"observed": "chrono@0\.4"/,
  );

  checkRust(
    "binary-only",
    all(remove("src/lib.rs"), edit("justfile", "--doc", "--lib")),
    0,
    /^(?![\s\S]*rust\.doctest)[\s\S]*"status": "pass"/,
  );

  checkRust(
    "checks-in-ci",
    all(
      remove("justfile"),
      write(
        ".github/workflows/rust.yml",
        [
          "- run: cargo fmt --all --check",
          "- run: cargo clippy -- -D warnings",
          "- run: |",
          "    cargo nextest run \\",
          "      --locked",
          "    cargo test \\",
          "      --doc",
          "- uses: EmbarkStudios/cargo-deny-action@v2",
        ].join("\n"),
      ),
    ),
    0,
    /"status": "pass"/,
  );

  // Cargo copies sources under target/ when it packages a crate.
  checkRust(
    "ignores-target",
    all(
      remove("tests"),
      write(
        "target/CACHEDIR.TAG",
        "Signature: 8a477f597d28d172789f06886806bc55\n",
      ),
      write("target/package/api/tests/health.rs", "#[test]\nfn ok() {}\n"),
    ),
    1,
    finding("rust-api.integration-tests", "fail"),
  );

  const production = edit(
    "blueprint.config.json",
    '"rust-api"',
    '"rust-api", "production-service"',
  );
  checkRust(
    "ci-recipe",
    production,
    1,
    finding("production.script-ci", "pass"),
  );
  // A missing threat model is a warning, and an empty file is not a threat model.
  checkRust(
    "threat-model",
    all(
      production,
      write("THREAT-MODEL.md", "## Principals\n\n- P1 Visitor\n"),
    ),
    1,
    /"id": "production\.threat-model",\s*"severity": "warning",\s*"status": "pass"/,
  );
  checkRust(
    "threat-model-empty",
    all(production, write("THREAT-MODEL.md", "# Threat model\n")),
    1,
    /"id": "production\.threat-model",\s*"severity": "warning",\s*"status": "fail"/,
  );
  checkRust(
    "ci-recipe-placeholder",
    all(
      production,
      edit("justfile", "ci: format clippy test deny", "ci:\n    @echo ok"),
    ),
    1,
    finding("production.script-ci", "fail"),
  );

  // A package.json that only pins Wrangler does not hide the recipes.
  checkRust(
    "ci-recipe-with-package-json",
    all(
      production,
      write("package.json", '{ "devDependencies": { "wrangler": "4.173.1" } }'),
    ),
    1,
    finding("production.script-ci", "pass"),
  );
  const miseTasks = (ci) =>
    write(
      "mise.toml",
      [
        "[tasks]",
        'format = "cargo fmt --all --check"',
        'test = ["cargo nextest run", "cargo test --doc"]',
        "[tasks.clippy]",
        'run = "cargo clippy -- -D warnings"',
        "[tasks.deny]",
        'run = "cargo deny check"',
        "[tasks.ci]",
        ci,
      ].join("\n"),
    );
  checkRust(
    "mise-tasks",
    all(remove("justfile"), miseTasks('depends = ["format", "test"]')),
    0,
    /"status": "pass"/,
  );
  for (const [name, ci, status] of [
    ["depends", 'depends = ["format", "clippy", "test", "deny"]', "pass"],
    ["steps", 'run = [{ tasks = ["format", "test"] }]', "pass"],
    ["placeholder", 'run = "echo ok"', "fail"],
  ]) {
    checkRust(
      `mise-ci-${name}`,
      all(production, remove("justfile"), miseTasks(ci)),
      1,
      finding("production.script-ci", status),
    );
  }

  // The crate sits in <name>/apps/api, and nothing declares a workspace.
  const rootWorkflow = (project) => {
    const repository = resolve(project, "../..");
    mkdirSync(resolve(repository, ".git"));
    renameSync(resolve(project, "justfile"), resolve(repository, "justfile"));
    write(
      ".github/workflows/ci.yml",
      "- run: just format clippy test deny\n",
    )(repository);
    write("RELEASE.md", "# Release\n")(repository);
  };
  checkRust("root-ci/apps/api", rootWorkflow, 0, /"status": "pass"/);
  for (const id of ["ci", "release-runbook"]) {
    checkRust(
      `root-${id}-production/apps/api`,
      all(production, rootWorkflow),
      1,
      finding(`production.${id}`, "pass"),
    );
  }

  // A Cargo workspace keeps shared settings, and the lockfile, in its root.
  const toWorkspace = (project) => {
    const member = resolve(project, "crates/api");
    mkdirSync(member, { recursive: true });
    for (const name of ["src", "tests", "Cargo.toml"]) {
      renameSync(resolve(project, name), resolve(member, name));
    }
    all(
      edit(
        "crates/api/Cargo.toml",
        'edition = "2024"',
        "edition.workspace = true",
      ),
      edit(
        "crates/api/Cargo.toml",
        'axum = "0.8.9"',
        "axum = { workspace = true }",
      ),
      edit(
        "crates/api/Cargo.toml",
        '[lints.rust]\nunsafe_code = "forbid"',
        "[lints]\nworkspace = true",
      ),
      write(
        "Cargo.toml",
        [
          "[workspace]",
          'resolver = "3"',
          'members = ["crates/*"]',
          "[workspace.package]",
          'edition = "2024"',
          "[workspace.dependencies]",
          'axum = "0.8.9"',
          "[workspace.lints.rust]",
          'unsafe_code = "forbid"',
        ].join("\n"),
      ),
    )(project);
  };
  checkRust("workspace-root", toWorkspace, 0, /"status": "pass"/);

  checkRust(
    "workspace-member",
    all(toWorkspace, (project) => {
      mkdirSync(resolve(project, ".git"));
      renameSync(
        resolve(project, "blueprint.config.json"),
        resolve(project, "crates/api/blueprint.config.json"),
      );
    }),
    0,
    /"status": "pass"/,
    { project: "crates/api" },
  );

  checkRust(
    "workspace-crate-without-lints",
    all(
      toWorkspace,
      write(
        "crates/worker/Cargo.toml",
        '[package]\nname = "worker"\nedition.workspace = true\n',
      ),
    ),
    1,
    /unsafe_code = not set \(worker\)/,
  );

  checkGo("compliant", () => {}, 0, /"status": "pass"/);
  for (const [name, path, from, to, id] of [
    ["old-version", "go.mod", "go 1.27.5", "go 1.24.0", "go.toolchain"],
    ["old-patch", "go.mod", "go 1.27.5", "go 1.26.1", "go.toolchain"],
    ["no-race", "justfile", " -race", "", "go.test"],
    [
      "lint-comment",
      "justfile",
      "    golangci-lint run",
      "    # golangci-lint run",
      "go.lint",
    ],
    [
      "no-scan",
      "justfile",
      "go tool govulncheck",
      "go vet",
      "go.vulnerabilities",
    ],
    [
      "no-time-limit",
      "cmd/api/main.go",
      "ReadHeaderTimeout: 5 * time.Second,",
      "",
      "go-api.server-limits",
    ],
    ["other-logs", "cmd/api/main.go", '"log/slog"', '"log"', "go-api.logs"],
  ]) {
    checkGo(name, edit(path, from, to), 1, finding(id, "fail"));
  }
  checkGo("no-module", remove("go.mod"), 1, finding("go.module", "fail"));
  // An old `go` line with a newer toolchain builds with the newer one.
  checkGo(
    "toolchain-line",
    edit("go.mod", "go 1.27.5", "go 1.24.0\n\ntoolchain go1.27.5"),
    0,
    finding("go.toolchain", "pass"),
  );
  // The fixture has golang/protobuf as an indirect module, which it did not choose.
  checkGo(
    "banned-module",
    edit("go.mod", " v1.5.4 // indirect", " v1.5.4"),
    1,
    /"observed": "github\.com\/golang\/protobuf@1\.5\.4"/,
  );
  checkGo(
    "checks-in-ci",
    all(
      remove("justfile"),
      write(
        ".github/workflows/ci.yml",
        [
          "- uses: golangci/golangci-lint-action@v10",
          "- run: go test -race ./...",
          "- uses: golang/govulncheck-action@v1",
        ].join("\n"),
      ),
    ),
    0,
    /"status": "pass"/,
  );
  checkGo(
    "workspace",
    all(
      write("go.work", "go 1.27.5\n\nuse (\n\t.\n\t./tools // generators\n)\n"),
      write("tools/go.mod", "module example.com/tools\n\ngo 1.23.0\n"),
    ),
    1,
    /go = 1\.23\.0 \(example\.com\/tools\)/,
  );
  check(
    "frontend-ignores-go",
    write(
      "go.mod",
      "module example.com/tool\n\ngo 1.20\n\nrequire github.com/golang/mock v1.6.0\n",
    ),
    0,
    /"status": "pass"/,
  );

  // A stand-in for cargo, because these cases test the checker, not the crates.
  const fakeCargo = (failing) => (project) => {
    mkdirSync(resolve(project, "bin"));
    writeFileSync(
      resolve(project, "bin/cargo"),
      `#!/bin/sh\n[ "$1" = "${failing}" ] && exit 3\nexit 0\n`,
      { mode: 0o755 },
    );
  };
  const withFakeCargo = (name) => ({
    flags: ["--run"],
    env: {
      PATH: `${resolve(temporaryRoot, `rust-${name}`, "bin")}:${process.env.PATH}`,
    },
  });
  checkRust(
    "run-pass",
    fakeCargo(),
    0,
    /"checks_passed": 5,\s*"checks_failed": 0/,
    withFakeCargo("run-pass"),
  );
  checkRust(
    "run-fail",
    fakeCargo("deny"),
    1,
    /"script": "rust:deny",\s*"command": "cargo deny check",\s*"status": "fail",\s*"exit_code": 3/,
    withFakeCargo("run-fail"),
  );
  checkRust("run-without-cargo", () => {}, 1, /Could not start cargo/, {
    flags: ["--run"],
    env: { PATH: temporaryRoot },
  });

  await runCases();
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}

console.log(
  `Conformance checker tests OK: ${cases.length} positive and negative cases.`,
);
