import assert from "node:assert/strict";
import {
  profileGraphFailures,
  requirementIdFailures,
} from "./lib/profile-graph.mjs";
import {
  goContractFailures,
  rustContractFailures,
} from "./lib/backend-contract.mjs";
import { versionDrift } from "./lib/version-drift.mjs";

function profile(id, parents = []) {
  return [`profiles/${id}.json`, { id, extends: parents }];
}

assert.deepEqual(
  profileGraphFailures([
    profile("core"),
    profile("browser-app", ["core"]),
    profile("pwa", ["browser-app"]),
  ]),
  [],
);

assert.match(
  profileGraphFailures([
    profile("core"),
    profile("electron-app", ["production-service"]),
    profile("production-service", ["electron-app"]),
  ]).join("\n"),
  /inheritance cycle electron-app -> production-service -> electron-app/,
);

assert.match(
  profileGraphFailures([profile("browser-app", ["core"])]).join("\n"),
  /unknown parent profile core/,
);

assert.match(
  profileGraphFailures([profile("core"), profile("core")]).join("\n"),
  /duplicate profile id core/,
);

function requirements(id, ...files) {
  return [`profiles/${id}.json`, { id, requirements: { files } }];
}

assert.deepEqual(
  requirementIdFailures([
    requirements("core"),
    requirements("frontend", { id: "frontend.x", former_ids: ["core.x"] }),
  ]),
  [],
);

assert.match(
  requirementIdFailures([
    requirements("core", { id: "core.x" }),
    requirements("frontend", { id: "frontend.x", former_ids: ["core.x"] }),
  ]).join("\n"),
  /requirement id core\.x is already used in profiles\/core\.json/,
);

const axum = {
  min: ">=0.8.0 <0.9.0",
  current: "0.8.9",
  pre_1_0: "Maintained by the tokio team.",
};
const usesAxum = {
  id: "rust-api.framework",
  ecosystem: "cargo",
  any_of: ["axum"],
};
const edition = {
  id: "rust.edition",
  file: "Cargo.toml",
  key: "package.edition",
  any_of: ["2024"],
};

function rustFailures({
  crate = axum,
  requirement = usesAxum,
  setting = edition,
} = {}) {
  return rustContractFailures(
    {
      rust: {
        toolchain: { min: ">=1.94.0 <2.0.0", edition: "2024" },
        crates: { axum: crate },
        tools: {},
      },
    },
    [
      [
        "profiles/rust.json",
        { requirements: { packages: [requirement], settings: [setting] } },
      ],
    ],
  ).join("\n");
}

assert.equal(rustFailures(), "");
assert.match(
  rustFailures({ crate: { ...axum, pre_1_0: undefined } }),
  /below 1\.0 and needs a reason/,
);
assert.match(
  rustFailures({ crate: { ...axum, min: ">=0.8.0 <1.0.0" } }),
  /must stay inside the 0\.8 minor/,
);
assert.match(
  rustFailures({ crate: { ...axum, current: "1.0.0" } }),
  /so pre_1_0 must go/,
);
assert.match(
  rustFailures({ requirement: { ...usesAxum, any_of: ["rocket"] } }),
  /names rocket, which stack\.yaml lacks/,
);
assert.match(
  rustFailures({ setting: { ...edition, any_of: ["2021"] } }),
  /expects 2021, but stack\.yaml says 2024/,
);

const huma = { min: ">=2.41.0 <3.0.0", current: "2.41.0" };
const goFailures = ({ module = huma, minimum = ">=1.26.12 <2.0.0" } = {}) =>
  goContractFailures(
    {
      go: {
        toolchain: { min: ">=1.26.12 <2.0.0" },
        modules: { huma: module },
        tools: {},
      },
    },
    [
      [
        "profiles/go.json",
        {
          requirements: {
            packages: [],
            settings: [
              {
                id: "go.toolchain",
                file: "go.mod",
                key: "go",
                min_version: minimum,
              },
            ],
          },
        },
      ],
    ],
  ).join("\n");

assert.equal(goFailures(), "");
assert.match(
  goFailures({ module: { min: ">=0.51.0 <0.52.0", current: "0.51.3" } }),
  /go\.modules\.huma is below 1\.0 and needs a reason/,
);
assert.match(
  goFailures({ minimum: ">=1.20.0 <2.0.0" }),
  /but stack\.yaml says >=1\.26\.12 <2\.0\.0/,
);

const versions = {
  packages: new Map([
    ["vite", new Set(["8.4.2"])],
    ["pnpm", new Set(["12.29.0"])],
    ["axum", new Set(["0.8.9"])],
    ["go", new Set(["1.27.5"])],
    ["golang", new Set(["1.27.5"])],
    ["example.com/web/v2", new Set(["2.4.0"])],
    ["rust", new Set(["1.101.0"])],
  ]),
  minimums: new Map([
    ["React", "19.2.9"],
    ["React Router", "8.0.0"],
    ["Rust", "1.94.0"],
  ]),
};

for (const text of [
  "pnpm add -D vite@8.4.2",
  "pnpm create vite@9.4.0 app",
  "React ≥19.2.9 and React Router ≥8",
  "React ≥19 or React >= 19.2",
  "Rust ≥1.94",
  "| Vite | ≥8.0 | 8.4.2 | `vite` |",
  "| Other | 2.0.0 | `pnpm add other` |",
  'axum = "0.8.9"\nchannel = "1.101.0"\nother = "1.2.3"',
  "go get example.com/web/v2@v2.4.0\ngo mod edit -go=1.27.5",
  "FROM golang:1.27.5-trixie AS build",
  "go 1.27.5\nrequire example.com/web/v2 v2.4.0",
]) {
  assert.deepEqual(versionDrift(text, versions), [], text);
}

for (const text of [
  "pnpm add -D vite@8.4.1",
  "React ≥19.2.8",
  "React Router ≥7",
  "Rust ≥1.85",
  "| Vite | ≥8.0 | 8.3.0 | `vite` |",
  'axum = "0.8.8"',
  'axum = { version = "0.8.8", features = ["ws"] }',
  'channel = "1.100.0"',
  "go get example.com/web/v2@v2.3.9",
  "go mod edit -go=1.26.0",
  "FROM golang:1.26.0-trixie AS build",
  "\texample.com/web/v2 v2.3.9",
]) {
  assert.equal(versionDrift(text, versions).length, 1, text);
}

console.log(
  "Machine-contract graph tests OK: valid, cycle, parent, duplicate, requirement ids, Rust and Go versions, version drift.",
);
