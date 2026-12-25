import assert from "node:assert/strict";
import {
  profileGraphFailures,
  requirementIdFailures,
} from "./lib/profile-graph.mjs";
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

const versions = {
  packages: new Map([
    ["vite", new Set(["8.4.2"])],
    ["pnpm", new Set(["12.29.0"])],
  ]),
  minimums: new Map([
    ["React", "19.2.9"],
    ["React Router", "8.0.0"],
  ]),
};

for (const text of [
  "pnpm add -D vite@8.4.2",
  "pnpm create vite@9.4.0 app",
  "React ≥19.2.9 and React Router ≥8",
  "React ≥19 or React >= 19.2",
  "| Vite | ≥8.0 | 8.4.2 | `vite` |",
  "| Other | 2.0.0 | `pnpm add other` |",
]) {
  assert.deepEqual(versionDrift(text, versions), [], text);
}

for (const text of [
  "pnpm add -D vite@8.4.1",
  "React ≥19.2.8",
  "React Router ≥7",
  "| Vite | ≥8.0 | 8.3.0 | `vite` |",
]) {
  assert.equal(versionDrift(text, versions).length, 1, text);
}

console.log(
  "Machine-contract graph tests OK: valid, cycle, parent, duplicate, requirement ids, version drift.",
);
