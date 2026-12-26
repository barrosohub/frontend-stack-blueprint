// ESLint rules for the parts of the frontend guide that a linter can prove.
// Own rule names, instead of configuring core rules such as no-restricted-imports,
// so this preset and the project's own rules never overwrite each other.
import { readFileSync } from "node:fs";
import { basename, dirname, relative, resolve, sep } from "node:path";
import YAML from "yaml";

const { banned } = YAML.parse(
  readFileSync(new URL("../stack.yaml", import.meta.url), "utf8"),
);
const bannedPackages = new Map(
  banned.flatMap(({ packages = [], reason }) =>
    packages.map((name) => [name, reason]),
  ),
);

function rule(description, messages, create) {
  return {
    meta: { type: "problem", docs: { description }, messages, schema: [] },
    create,
  };
}

// Calls check(node, specifier) for static, dynamic, and re-exported imports.
function onImport(check) {
  const visit = ({ source }) => {
    if (typeof source?.value === "string") check(source, source.value);
  };
  return {
    ImportDeclaration: visit,
    ImportExpression: visit,
    ExportAllDeclaration: visit,
    ExportNamedDeclaration: visit,
  };
}

function packageName(specifier) {
  return specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");
}

// The @/* alias points to src/, so it cannot replace an import that starts or ends
// outside that folder, such as one from a Worker or a shared server folder.
function sourceFolder({ cwd, filename }) {
  const parts = relative(cwd, resolve(cwd, filename)).split(sep);
  const index = parts.lastIndexOf("src", parts.length - 2);
  return index === -1 ? null : resolve(cwd, ...parts.slice(0, index + 1));
}

function isReactComponent(superClass) {
  const name =
    superClass?.type === "MemberExpression" &&
    superClass.object.name === "React"
      ? superClass.property.name
      : superClass?.name;
  return name === "Component" || name === "PureComponent";
}

const errorBoundaryMethods = new Set([
  "componentDidCatch",
  "getDerivedStateFromError",
]);

const isImportMetaEnv = (node) =>
  node?.type === "MemberExpression" &&
  node.object.type === "MetaProperty" &&
  (node.property.name ?? node.property.value) === "env";

const isClientVariable = (key) =>
  /^VITE_/.test(String(key?.name ?? key?.value));

const rules = {
  "no-deep-relative-imports": rule(
    "Import across folders with the @/* alias.",
    { deep: "Use the @/* alias instead of '{{specifier}}'." },
    (context) => {
      const source = sourceFolder(context);
      if (!source) return {};
      const from = dirname(resolve(context.cwd, context.filename));
      return onImport((node, specifier) => {
        if (
          /^(?:\.\.\/){3}/.test(specifier) &&
          resolve(from, specifier).startsWith(source + sep)
        )
          context.report({ node, messageId: "deep", data: { specifier } });
      });
    },
  ),

  "no-banned-packages": rule(
    "Do not import a package that stack.yaml bans.",
    { banned: "'{{name}}' is banned by the Stack Blueprint. {{reason}}." },
    (context) =>
      onImport((node, specifier) => {
        const name = packageName(specifier);
        const reason = bannedPackages.get(name);
        if (reason)
          context.report({ node, messageId: "banned", data: { name, reason } });
      }),
  ),

  "no-class-components": rule(
    "Write function components. Error Boundaries may be classes.",
    {
      class: "Use a function component. Only Error Boundaries may be classes.",
    },
    (context) => {
      const visit = (node) => {
        if (
          isReactComponent(node.superClass) &&
          !node.body.body.some(({ key }) => errorBoundaryMethods.has(key?.name))
        )
          context.report({
            node: node.superClass,
            messageId: "class",
          });
      };
      return { ClassDeclaration: visit, ClassExpression: visit };
    },
  ),

  "no-raw-client-env": rule(
    "Read VITE_* variables only in the env module that validates them.",
    { raw: "Import the validated value from the env module (env.ts)." },
    (context) => {
      if (/^env\.[cm]?[jt]s$/.test(basename(context.filename))) return {};
      return {
        MemberExpression(node) {
          if (isImportMetaEnv(node.object) && isClientVariable(node.property))
            context.report({ node, messageId: "raw" });
        },
        VariableDeclarator({ id, init }) {
          if (id.type !== "ObjectPattern" || !isImportMetaEnv(init)) return;
          for (const property of id.properties) {
            if (isClientVariable(property.key))
              context.report({ node: property, messageId: "raw" });
          }
        },
      };
    },
  ),
};

export const plugin = { meta: { name: "stack-blueprint" }, rules };

export default [
  {
    name: "stack-blueprint/frontend",
    plugins: { "stack-blueprint": plugin },
    rules: Object.fromEntries(
      Object.keys(rules).map((name) => [`stack-blueprint/${name}`, "error"]),
    ),
  },
];
