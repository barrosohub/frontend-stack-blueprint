// Checks every preset rule against code it must reject and code it must accept.
import assert from "node:assert/strict";
import { Linter } from "eslint";
import preset from "../eslint/index.js";

const linter = new Linter();

function violations(code, filename = "src/features/a/b/file.js") {
  return linter
    .verify(code, preset, { filename })
    .map(({ ruleId, message }) => ruleId ?? message);
}

const boundary = (method) =>
  `class B extends Component { ${method}() {} render() { return null; } }`;

const rejected = {
  "no-deep-relative-imports": [
    'import "../../../shared/x";',
    'export * from "../../../shared/x";',
    'export { x } from "../../../features/c/x";',
    'import("../../../shared/x");',
  ],
  "no-banned-packages": [
    'import moment from "moment";',
    'import Link from "next/link";',
    'import { css } from "@emotion/react/macro";',
    'export { create } from "yup";',
    'import("dayjs");',
  ],
  "no-class-components": [
    "class A extends React.Component {}",
    "class A extends PureComponent {}",
    "export const A = class extends Component {};",
  ],
  "no-raw-client-env": [
    "fetch(import.meta.env.VITE_API_URL);",
    'fetch(import.meta.env["VITE_API_URL"]);',
    "const { VITE_API_URL } = import.meta.env;",
  ],
};

for (const [rule, samples] of Object.entries(rejected)) {
  for (const code of samples) {
    assert.deepEqual(violations(code), [`stack-blueprint/${rule}`], code);
  }
}

const accepted = [
  'import { x } from "@/shared/x";',
  'import { x } from "../../x";',
  // Outside src/, where the alias does not reach.
  'import { x } from "../../../../worker/x";',
  'import { x } from "next-themes";',
  'import { x } from "@emotion/is-prop-valid";',
  "import(name);",
  "export const x = 1;",
  boundary("componentDidCatch"),
  boundary("static getDerivedStateFromError"),
  "class ApiError extends Error {}",
  "if (import.meta.env.DEV) start();",
  "const { DEV } = import.meta.env;",
  "const { VITE_API_URL } = env;",
];

for (const code of accepted) assert.deepEqual(violations(code), [], code);

assert.deepEqual(
  violations("read(import.meta.env.VITE_API_URL);", "src/config/env.js"),
  [],
);

// A file outside src/ has no alias. In a monorepo, each package has its own src/.
const deep = 'import "../../../server/x";';
assert.deepEqual(violations(deep, "functions/api/admin/file.js"), []);
assert.deepEqual(violations(deep, "apps/web/src/a/b/c/file.js"), [
  "stack-blueprint/no-deep-relative-imports",
]);

// The preset must not touch rules that the project configures itself.
const own = {
  rules: { "no-restricted-imports": ["error", "left-pad"] },
};
assert.deepEqual(
  linter
    .verify('import "left-pad"; import "moment";', [own, ...preset])
    .map(({ ruleId }) => ruleId),
  ["no-restricted-imports", "stack-blueprint/no-banned-packages"],
);

console.log(
  `ESLint preset tests OK: ${Object.values(rejected).flat().length} rejected and ${accepted.length} accepted samples.`,
);
