// Renders every agent-facing file from stack.yaml, agent-contract.json, and
// profiles/. Nothing in the generated files is written by hand.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv[2];

if (!new Set(["--write", "--check"]).has(mode)) {
  console.error(
    "Usage: node scripts/generate-agent-entrypoints.mjs --write|--check",
  );
  process.exit(2);
}

const read = (path) => readFileSync(resolve(root, path), "utf8");
const stack = YAML.parse(read("stack.yaml"));
const contract = JSON.parse(read("agent-contract.json"));

if (stack.blueprint_version !== contract.blueprint_version) {
  throw new Error("stack.yaml and agent-contract.json versions differ");
}

const repository = "https://github.com/barrosohub/stack-blueprint";
const notice =
  "Generated from stack.yaml, agent-contract.json, and profiles/. Do not edit; run pnpm generate:agents.";
const bullets = (items) => items.map(({ rule }) => `- ${rule}`).join("\n");

function at(path) {
  const value = path.split(".").reduce((node, key) => node?.[key], stack);
  if (value === undefined) throw new Error(`stack.yaml: ${path} is missing`);
  return value;
}

// Technology, stack.yaml path, and when it applies. Versions come from the path.
const frontendTechnologies = [
  ["TypeScript", "core.typescript", "Always"],
  ["React", "core.react", "Always"],
  ["Vite", "build.vite", "Always"],
  ["Vitest", "test.vitest", "Always"],
  ["pnpm", "tooling.pnpm", "Always"],
  ["Oxlint", "quality.oxlint", "Always"],
  ["Prettier", "quality.prettier", "Always"],
  ["TanStack Router", "core.routing.tanstack_router", "Routing, default"],
  ["React Router", "core.routing.react_router", "Routing, or SSR"],
  ["Playwright", "test.playwright", "Deployed UI"],
  ["axe for Playwright", "test.accessibility.axe_playwright", "Deployed UI"],
  ["TanStack Query", "state.tanstack_query", "Server state"],
  ["Zod", "forms.zod", "Forms and external data"],
  ["MSW", "test.network_mocking.msw", "Tests against APIs"],
  ["Zustand", "state.zustand", "Shared client state"],
  ["React Hook Form", "forms.react_hook_form", "Forms"],
  ["Base UI", "ui.base_ui", "UI primitives, default"],
  ["Tailwind CSS", "styling.tailwind", "Styling"],
  ["Motion", "styling.motion", "Animation"],
  ["date-fns", "dates.date_fns", "Dates"],
  ["Lucide", "icons.lucide", "Icons, default"],
  ["react-intl", "i18n.formatjs", "Translation"],
  ["Lexical", "content.lexical", "Rich text"],
  ["Prisma", "data_access.prisma", "Relational data on a server or edge"],
  ["Better Auth", "auth.better_auth", "Login"],
  ["Sentry", "observability.sentry", "Production errors"],
  ["Storybook", "test.component_platform.storybook", "Shared components"],
  ["Electron", "targets.electron", "Desktop app"],
  ["vite-plugin-pwa", "targets.pwa", "Installable or offline app"],
];

// The toolchain, and then every library and tool of a backend language.
const backendTechnologies = (title, language, groups) => [
  [title, `${language}.toolchain`, "Always"],
  ...groups.flatMap((group) =>
    Object.entries(stack[language][group]).map(([name, { role, status }]) => [
      name,
      `${language}.${group}.${name}`,
      status === "default" ? role : `${role} (${status})`,
    ]),
  ),
];

// What differs between the guides besides rules, versions, and profiles.
const guides = {
  frontend: {
    title: "Stack Blueprint: Frontend Guide",
    technologies: frontendTechnologies,
    bans: stack.banned.filter(({ crates, modules }) => !crates && !modules),
    details: `Details and examples for each layer: ${repository}/tree/main/stack`,
    run: `Add \`--run\` to also execute the project's typecheck, lint, unit test, and build
scripts. Without it, the score only shows that files, versions, and scripts exist.`,
  },
  rust: {
    title: "Stack Blueprint: Rust Guide",
    technologies: backendTechnologies("Rust", "rust", ["crates", "tools"]),
    bans: stack.banned.filter(({ crates }) => crates),
    details: `Add a crate with \`cargo add\` and a tool with \`cargo install\`. Crates marked
"alternative" or "optional" replace a default; do not add them next to it.

- Reasons and examples: ${repository}/blob/main/stack/rust.md
- A complete API to start from: ${repository}/blob/main/templates/rust-api.md
- Hosting and its limits: ${repository}/blob/main/targets/cloudflare-containers.md`,
    run: `The checker needs Node.js, but not Rust. Add \`--run\` to also execute formatting,
clippy, the tests, and cargo-deny. Without it, the score only shows that files, versions,
and commands exist.`,
  },
  go: {
    title: "Stack Blueprint: Go Guide",
    technologies: backendTechnologies("Go", "go", ["modules", "tools"]),
    bans: stack.banned.filter(({ modules }) => modules),
    details: `Add a module with \`go get\`, and govulncheck with \`go get -tool\`. golangci-lint and
sqlc are release binaries.

- Reasons and examples: ${repository}/blob/main/stack/go.md
- A complete API to start from: ${repository}/blob/main/templates/go-api.md
- When to choose Go: ${repository}/blob/main/rationale/why-go-second.md`,
    run: `The checker needs Node.js, but not Go. Add \`--run\` to also execute golangci-lint, the
tests, and govulncheck. Without it, the score only shows that files, versions, and
commands exist.`,
  },
};

function table(headers, rows) {
  const line = (cells) => `| ${cells.join(" | ")} |`;
  const widths = headers.map((header, column) =>
    Math.max(3, header.length, ...rows.map((row) => row[column].length)),
  );
  const pad = (cells) => cells.map((cell, i) => cell.padEnd(widths[i]));
  return [
    line(pad(headers)),
    line(widths.map((width) => "-".repeat(width))),
    ...rows.map((row) => line(pad(row))),
  ].join("\n");
}

const profiles = readdirSync(resolve(root, "profiles"))
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => JSON.parse(read(`profiles/${name}`)));

const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

function stacksOf(id) {
  const { activation, extends: parents } = profileById.get(id);
  return activation.mode === "stack" ? [id] : parents.flatMap(stacksOf);
}

// A guide lists its own profiles and the ones that belong to no stack.
function profilesFor(stackId) {
  return profiles.filter(({ id }) => {
    const stacks = stacksOf(id);
    return stacks.length === 0 || stacks.includes(stackId);
  });
}

function rulesFor(stackId, level) {
  return contract.rules.filter(
    (rule) => rule.stack === stackId && rule.level === level,
  );
}

function guide(stackId) {
  const { title, technologies, bans, details, run } = guides[stackId];
  return `# ${title}

> Rules for projects that use the Stack Blueprint \`${stack.blueprint_version}\` (${stack.updated}).
> The project's own instructions and the user's requests come first. When they
> conflict with this guide, follow them and say so.

## Before you change anything

${bullets(contract.foundations)}

## Required

${bullets(rulesFor(stackId, "required"))}

## Defaults

Use these in a new project. In an existing project, keep a different choice that
works and suggest recording it as a decision, instead of migrating without being asked.

${bullets(rulesFor(stackId, "default"))}

## Never

${bullets(contract.prohibited)}
- Do not add a banned technology: ${bans.map(({ name }) => name).join(", ")}.

## Technologies

Install a row only when the project needs it. "Tested" is the version the blueprint
was verified with, not necessarily the newest one.

${table(
  ["Technology", "Range", "Tested", "When", "Install"],
  technologies.map(([name, path, when]) => {
    const { min, current, install } = at(path);
    return [
      name,
      min ? `\`${min}\`` : "any",
      String(current),
      when,
      install ? `\`${install}\`` : "",
    ];
  }),
)}

${details}

## Profiles

${bullets(contract.activation_rules)}

${table(
  ["Profile", "Use it when"],
  profilesFor(stackId).map(({ id, activation }) => [
    `\`${id}\``,
    activation.when,
  ]),
)}

## Check the project

\`\`\`sh
npx --yes --allow-git=root github:barrosohub/stack-blueprint#v${stack.blueprint_version} check --project <path>
\`\`\`

${run}
`;
}

function titles(directory, skip = []) {
  return readdirSync(resolve(root, directory))
    .filter((name) => name.endsWith(".md") && !skip.includes(name))
    .sort()
    .map((name) => {
      const path = `${directory}/${name}`;
      const title =
        read(path).match(/^title: "?(.+?)"?$/m)?.[1] ??
        read(path).match(/^# (.+)$/m)?.[1];
      return `- [${title}](${path})`;
    })
    .join("\n");
}

// Pages that are not only for a React project. A page that is in neither list is.
const audiences = {
  Rust: [
    "stack/rust.md",
    "templates/rust-api.md",
    "templates/rust-jobs.md",
    "templates/rust-mcp.md",
    "templates/rust-postgres.md",
    "templates/rust-qdrant.md",
    "templates/rust-sqlite.md",
    "templates/rust-sqlite-jobs.md",
    "templates/rust-vector-search.md",
  ],
  Go: ["stack/go.md", "templates/go-api.md", "templates/go-postgres.md"],
  "Every stack": [
    "stack/databases.md",
    "stack/email.md",
    "stack/managed-services.md",
    "stack/messaging.md",
    "stack/observability.md",
    "stack/reliability.md",
    "stack/security.md",
    "stack/vector-search.md",
    "templates/dependabot.yml.md",
    "templates/performance-budgets.md",
    "templates/react-rust.md",
    "templates/security-review-ci.md",
    "templates/threat-model.md",
  ],
};

function titlesByStack(directory) {
  const links = titles(directory).split("\n");
  const listed = Object.entries(audiences).map(([name, paths]) => [
    name,
    paths
      .filter((path) => path.startsWith(`${directory}/`))
      .map((path) => {
        const link = links.find((candidate) => candidate.endsWith(`(${path})`));
        if (!link) throw new Error(`llms.txt lists ${path}, which is missing`);
        return link;
      }),
  ]);
  const others = links.filter(
    (link) => !listed.some(([, group]) => group.includes(link)),
  );
  return [["React and TypeScript", others], ...listed]
    .map(([name, group]) => `### ${name}\n\n${group.join("\n")}`)
    .join("\n\n");
}

const generated = Object.keys(guides).map((id) => [id, guide(id)]);

const outputs = new Map([
  // The copy exists because an installed skill has only the files in its own folder.
  ...generated.flatMap(([id, text]) =>
    ["agents", "skills/apply-stack-blueprint/references"].map((directory) => [
      `${directory}/${id}.md`,
      `<!-- ${notice} -->\n\n${text}`,
    ]),
  ),
  [
    "llms-full.txt",
    `STACK BLUEPRINT v${stack.blueprint_version} (${stack.updated})
Repository: ${repository}
${notice}

${generated.map(([, text]) => text).join("\n")}`,
  ],
  [
    "llms.txt",
    `# Stack Blueprint

> Technology decisions, rules, and checks for coding agents. Version ${stack.blueprint_version}
> (${stack.updated}). It covers frontends in React, and backends and tools in Rust or Go. ${notice}

Using the blueprint in a project? Read only the guide for its stack first, then open the
page for the layer you are changing.

## Start here

- [Frontend guide](agents/frontend.md): rules, defaults, versions, and profiles
- [Rust guide](agents/rust.md): the same for Rust APIs, tools, and libraries
- [Go guide](agents/go.md): the same for Go, the second choice for a backend
- [stack.yaml](stack.yaml): versions and install commands, the source of truth
- [Apply the blueprint](skills/apply-stack-blueprint/SKILL.md): agent skill
- [Changing this repository](AGENTS.md): for maintainers only

## Stack

${titlesByStack("stack")}

## Deployment targets

${titles("targets")}

## Guides

${titles("guides")}

## Templates

${titlesByStack("templates")}

## Optional

${titles("rationale")}
${titles("backlog")}
`,
  ],
]);

const drift = [];
for (const [path, expected] of outputs) {
  const target = resolve(root, path);
  if (mode === "--write") {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, expected);
    continue;
  }
  let current = null;
  try {
    current = readFileSync(target, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (current !== expected) drift.push(path);
}

if (drift.length > 0) {
  console.error("Generated files are stale. Run pnpm generate:agents:");
  for (const path of drift) console.error(`- ${path}`);
  process.exit(1);
}

console.log(
  `${mode === "--write" ? "Generated" : "Verified"} ${outputs.size} agent files.`,
);
