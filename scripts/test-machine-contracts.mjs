import assert from "node:assert/strict";
import {
  profileGraphFailures,
  requirementIdFailures,
} from "./lib/profile-graph.mjs";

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

console.log(
  "Machine-contract graph tests OK: valid, cycle, parent, duplicate, requirement ids.",
);
