#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import YAML from "yaml";
import { readCargoProject, readToml } from "./lib/cargo.mjs";
import { globToRegExp } from "./lib/glob.mjs";
import { readGoProject } from "./lib/go.mjs";

const blueprintRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const validateConsumerConfig = ajv.compile(
  JSON.parse(
    readFileSync(
      resolve(blueprintRoot, "schemas/consumer-config.schema.json"),
      "utf8",
    ),
  ),
);

function argumentsFrom(argv) {
  const options = { project: ".", format: "markdown" };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--project" || value === "--config" || value === "--format") {
      options[value.slice(2)] = argv[index + 1];
      index += 1;
    } else if (value === "--run") {
      options.run = true;
    } else if (value === "check" && index === 0) {
      continue;
    } else if (value === "--help") {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${value}`);
    }
  }
  if (!new Set(["json", "markdown"]).has(options.format)) {
    throw new Error("--format must be json or markdown");
  }
  return options;
}

function loadProfiles() {
  const profiles = new Map();
  for (const name of readdirSync(resolve(blueprintRoot, "profiles")).sort()) {
    if (!name.endsWith(".json")) continue;
    const profile = JSON.parse(
      readFileSync(resolve(blueprintRoot, "profiles", name), "utf8"),
    );
    profiles.set(profile.id, profile);
  }
  return profiles;
}

const stack = YAML.parse(
  readFileSync(resolve(blueprintRoot, "stack.yaml"), "utf8"),
);

function bannedNames(field) {
  return [...new Set(stack.banned.flatMap((entry) => entry[field] ?? []))];
}

function resolveProfiles(selected, available) {
  const ordered = [];
  const visiting = new Set();
  const visited = new Set();

  function visit(id) {
    if (visited.has(id)) return;
    if (visiting.has(id)) throw new Error(`Profile cycle detected at ${id}`);
    const profile = available.get(id);
    if (!profile) throw new Error(`Unknown profile: ${id}`);
    visiting.add(id);
    for (const parent of profile.extends) visit(parent);
    visiting.delete(id);
    visited.add(id);
    ordered.push(profile);
  }

  for (const id of selected) visit(id);
  return ordered;
}

// Waivers may still name a requirement by an ID it had in an earlier release.
function withCurrentIds(waivers, catalog) {
  const currentIds = new Map();
  for (const profile of catalog.values()) {
    for (const requirement of Object.values(profile.requirements).flat()) {
      for (const formerId of requirement.former_ids ?? []) {
        currentIds.set(formerId, requirement.id);
      }
    }
  }
  return waivers.map((waiver) => ({
    ...waiver,
    id: currentIds.get(waiver.id) ?? waiver.id,
  }));
}

// In a monorepo, some evidence (lockfile, CI, runbooks) lives in the workspace
// root. Only the nearest ancestor that declares a workspace counts.
function workspaceRootOf(projectRoot, declaresWorkspace) {
  let directory = projectRoot;
  while (!existsSync(resolve(directory, ".git"))) {
    const parent = dirname(directory);
    if (parent === directory) return null;
    directory = parent;
    if (declaresWorkspace(directory)) return directory;
  }
  return null;
}

// GitHub runs only the workflows in the root of the repository, whatever the
// project declares.
function repositoryRootOf(projectRoot) {
  let directory = projectRoot;
  while (!existsSync(resolve(directory, ".git"))) {
    const parent = dirname(directory);
    if (parent === directory) return null;
    directory = parent;
  }
  return directory;
}

function declaresPackageWorkspace(directory) {
  if (existsSync(resolve(directory, "pnpm-workspace.yaml"))) return true;
  const manifest = resolve(directory, "package.json");
  return (
    existsSync(manifest) &&
    Boolean(JSON.parse(readFileSync(manifest, "utf8")).workspaces)
  );
}

function declaresCargoWorkspace(directory) {
  return Boolean(readToml(resolve(directory, "Cargo.toml"))?.workspace);
}

// A script that only prints or succeeds proves nothing.
function isPlaceholderScript(command) {
  return /^\s*(?:(?:echo|printf)\b[^&|;]*|true|:|exit(?:\s+0)?)?\s*$/.test(
    command,
  );
}

const packageManagerByLockfile = {
  "pnpm-lock.yaml": "pnpm",
  "package-lock.json": "npm",
  "yarn.lock": "yarn",
  "bun.lock": "bun",
  "bun.lockb": "bun",
};

// Files where a project keeps the commands that its checks run.
const automationFiles = [
  "justfile",
  "Justfile",
  ".justfile",
  "Makefile",
  "mise.toml",
  "package.json",
];
const automationDirectories = [
  [".github/workflows", /\.ya?ml$/],
  ["scripts", /\.sh$/],
];

// Comments and printed text do not run anything.
function executableText(content) {
  return content
    .replace(/\\\r?\n\s*/g, " ")
    .split("\n")
    .filter(
      (line) =>
        !/^\s*#/.test(line) &&
        !/^\s*(?:-\s+)?(?:run:\s*)?[@-]?(?:echo|printf)\b[^&|;]*$/.test(line),
    )
    .join("\n");
}

function readAutomation(roots) {
  return roots.flatMap((root) => {
    const paths = [
      ...automationFiles,
      ...automationDirectories.flatMap(([directory, pattern]) =>
        existsSync(resolve(root, directory))
          ? readdirSync(resolve(root, directory))
              .filter((name) => pattern.test(name))
              .map((name) => `${directory}/${name}`)
          : [],
      ),
    ];
    return paths
      .filter((path) => existsSync(resolve(root, path)))
      .map((path) => ({
        path,
        text: executableText(readFileSync(resolve(root, path), "utf8")),
      }));
  });
}

// A project without package.json keeps its commands in a task runner file.
function readRecipes(projectRoot) {
  const tasks = readToml(resolve(projectRoot, "mise.toml"))?.tasks ?? {};
  return {
    ...Object.fromEntries(
      Object.entries(tasks).map(([name, task]) => [
        name,
        [task.run ?? task, task.depends ?? []]
          .flat(2)
          .flatMap((step) => step.tasks ?? step.task ?? step)
          .filter((command) => typeof command === "string")
          .filter((command) => !isPlaceholderScript(command))
          .join("; "),
      ]),
    ),
    ...readRecipeFile(projectRoot),
  };
}

function readRecipeFile(projectRoot) {
  const path = ["justfile", "Justfile", ".justfile", "Makefile"]
    .map((name) => resolve(projectRoot, name))
    .find((candidate) => existsSync(candidate));
  const recipes = {};
  let current = null;
  for (const line of path ? readFileSync(path, "utf8").split("\n") : []) {
    const header = line.match(/^@?([A-Za-z_][\w-]*)[^:=]*:(?!=)\s*([^#]*)/);
    if (header) {
      current = header[1];
      recipes[current] = header[2].trim();
    } else if (/^\s+\S/.test(line) && current) {
      const command = line.trim().replace(/^[@-]+/, "");
      if (command.startsWith("#") || isPlaceholderScript(command)) continue;
      recipes[current] = [recipes[current], command].filter(Boolean).join("; ");
    } else if (/^\S/.test(line)) {
      current = null;
    }
  }
  return recipes;
}

function appliesTo(command, cargoProject) {
  return (
    command.when !== "library" ||
    Boolean(cargoProject?.crates.some(({ library }) => library))
  );
}

function execute(name, program, args, command, cwd) {
  console.error(`Running ${program} ${args.join(" ")}...`);
  const started = Date.now();
  const { status, error } = spawnSync(program, args, {
    cwd,
    // Script output goes to stderr so stdout stays a valid report.
    stdio: ["ignore", 2, 2],
    shell: process.platform === "win32",
  });
  if (error) console.error(`Could not start ${program}: ${error.message}`);
  return {
    script: name,
    command,
    status: status === 0 ? "pass" : "fail",
    exit_code: status,
    duration_ms: Date.now() - started,
  };
}

function runChecks(roots, profiles, scripts, { cargoProject, goProject }) {
  const [projectRoot] = roots;
  const lockfile = Object.keys(packageManagerByLockfile).find((name) =>
    roots.some((root) => existsSync(resolve(root, name))),
  );
  const manager = packageManagerByLockfile[lockfile] ?? "pnpm";
  const names = profiles.flatMap(({ requirements }) =>
    requirements.scripts.filter(({ run }) => run).map(({ name }) => name),
  );
  const commands =
    cargoProject || goProject
      ? profiles.flatMap(({ requirements }) => requirements.commands ?? [])
      : [];
  return [
    ...[...new Set(names)]
      .filter((name) => scripts[name])
      .map((name) =>
        execute(name, manager, ["run", name], scripts[name], projectRoot),
      ),
    ...commands
      .filter((command) => appliesTo(command, cargoProject))
      .map(({ name, command }) => {
        const [program, ...args] = command.split(" ");
        return execute(name, program, args, command, projectRoot);
      }),
  ];
}

function walkProjectFiles(projectRoot) {
  const files = [];

  function walk(directory) {
    const entries = readdirSync(directory, { withFileTypes: true });
    // Build caches, such as Cargo's target directory, mark themselves.
    if (entries.some(({ name }) => name === "CACHEDIR.TAG")) return;
    for (const entry of entries) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const absolutePath = resolve(directory, entry.name);
      if (entry.isDirectory()) {
        walk(absolutePath);
      } else if (entry.isFile()) {
        files.push(relative(projectRoot, absolutePath).replace(/\\/g, "/"));
      }
    }
  }

  if (existsSync(projectRoot) && lstatSync(projectRoot).isDirectory()) {
    walk(projectRoot);
  }
  return files.sort();
}

function fileMatchesRequirement(absolutePath, contentAnyOf) {
  if (!existsSync(absolutePath) || !lstatSync(absolutePath).isFile()) {
    return false;
  }

  const content = readFileSync(absolutePath, "utf8");
  if (content.trim().length === 0) return false;
  if (!contentAnyOf) return true;

  const normalized = content.toLowerCase();
  return contentAnyOf.some((expected) =>
    normalized.includes(expected.toLowerCase()),
  );
}

function matchingPaths(projectRoot, projectFiles, requirement) {
  const matched = [];
  const seen = new Set();

  for (const pattern of requirement.any_of) {
    if (!pattern.includes("*")) {
      if (seen.has(pattern)) continue;
      if (
        fileMatchesRequirement(
          resolve(projectRoot, pattern),
          requirement.content_any_of,
        )
      ) {
        seen.add(pattern);
        matched.push(pattern);
      }
      continue;
    }

    const matcher = globToRegExp(pattern);
    for (const filePath of projectFiles) {
      if (seen.has(filePath) || !matcher.test(filePath)) continue;
      if (
        fileMatchesRequirement(
          resolve(projectRoot, filePath),
          requirement.content_any_of,
        )
      ) {
        seen.add(filePath);
        matched.push(filePath);
      }
    }
  }

  return matched;
}

function parseSemver(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed === "*" ||
    trimmed === "latest" ||
    /^(?:workspace:|catalog:|file:|link:|git\+|https?:|npm:)/i.test(trimmed)
  ) {
    return null;
  }
  const match = trimmed.match(
    /(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?/,
  );
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2] ?? 0),
    patch: Number(match[3] ?? 0),
    prerelease: match[4] ?? null,
  };
}

function compareSemver(a, b) {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  if (a.patch !== b.patch) return a.patch - b.patch;
  if (a.prerelease === b.prerelease) return 0;
  if (a.prerelease === null) return 1;
  if (b.prerelease === null) return -1;
  return a.prerelease < b.prerelease ? -1 : 1;
}

// Specifiers such as `catalog:` or `workspace:*` point to a version declared
// elsewhere, so package.json alone cannot prove or disprove them.
function isIndirectSpecifier(specifier) {
  return /^[a-z][a-z0-9+.-]*:|\//i.test(specifier.trim());
}

function specifierSatisfiesRange(specifier, range) {
  const parsed = parseSemver(specifier);
  // Dist-tags and wildcards (`latest`, `next`, `*`) are unbounded: never compatible.
  return parsed
    ? satisfiesRange(parsed, range)
    : isIndirectSpecifier(specifier);
}

function satisfiesRange(parsedVersion, range) {
  const clauses = range.trim().split(/\s+/).filter(Boolean);
  for (const clause of clauses) {
    const match = clause.match(/^(>=|<=|>|<|=)?(.+)$/);
    if (!match) return false;
    const operator = match[1] ?? "=";
    const target = parseSemver(match[2]);
    if (!target) return false;
    const cmp = compareSemver(parsedVersion, target);
    if (operator === ">=" && cmp < 0) return false;
    if (operator === "<=" && cmp > 0) return false;
    if (operator === ">" && cmp <= 0) return false;
    if (operator === "<" && cmp >= 0) return false;
    if (operator === "=" && cmp !== 0) return false;
  }
  return true;
}

function requirementSatisfied(requirement, matches) {
  return requirement.match_count === undefined
    ? matches.length > 0
    : matches.length === requirement.match_count;
}

function observedMatches(matches) {
  if (matches.length === 0) return null;
  return matches.length === 1 ? matches[0] : matches;
}

function valueAt(table, key) {
  const value = key.split(".").reduce((node, part) => node?.[part], table);
  // A Cargo lint is either "forbid" or { level = "forbid", priority = 1 }.
  return value?.level ?? value;
}

function settingValues(requirement, roots, { cargoProject, goProject }) {
  if (requirement.file === "go.mod") {
    return (goProject?.modules ?? []).map(({ name, goVersion }) => ({
      owner: name,
      value: goVersion,
    }));
  }
  if (requirement.file === "Cargo.toml") {
    return (cargoProject?.crates ?? []).map(({ name, manifest }) => ({
      owner: name,
      value: valueAt(manifest, requirement.key),
    }));
  }
  const root = roots.find((directory) =>
    existsSync(resolve(directory, requirement.file)),
  );
  return root
    ? [
        {
          owner: requirement.file,
          value: valueAt(
            readToml(resolve(root, requirement.file)),
            requirement.key,
          ),
        },
      ]
    : [];
}

// "lints.rust.unsafe_code = not set (api, worker)"
function describeSettings(key, entries) {
  const owners = new Map();
  for (const { owner, value } of entries) {
    const label = `${key} = ${value ?? "not set"}`;
    owners.set(label, [...(owners.get(label) ?? []), owner]);
  }
  return [...owners].map(([label, names]) => `${label} (${names.join(", ")})`);
}

// "axum" => ["0.8.9"], from every crate or module of the project.
function versionsByName(owners = []) {
  const found = new Map();
  for (const { dependencies } of owners) {
    for (const { name, version } of dependencies) {
      const versions = found.get(name) ?? [];
      const value = version ?? "unknown version";
      if (!versions.includes(value)) versions.push(value);
      found.set(name, versions);
    }
  }
  return found;
}

function inspectProject({
  roots,
  repositoryRoot,
  projectFiles,
  packageJson,
  cargoProject,
  goProject,
  profiles,
  waivers,
  decisions,
}) {
  const [projectRoot, ...workspaceRoots] = roots;
  // Keyed by the package that is really installed, so `npm:` aliases count as
  // their target instead of the local name.
  const installedVersions = new Map();
  for (const section of [
    packageJson?.peerDependencies,
    packageJson?.devDependencies,
    packageJson?.dependencies,
  ]) {
    if (!section || typeof section !== "object") continue;
    for (const [name, version] of Object.entries(section)) {
      if (typeof version === "string") {
        const alias = version.match(/^npm:(@?[^@]+)(?:@(.*))?$/);
        if (alias) installedVersions.set(alias[1], alias[2] ?? "");
        else installedVersions.set(name, version);
      }
    }
  }
  const crateVersions = versionsByName(cargoProject?.crates);
  const moduleVersions = versionsByName(goProject?.modules);
  const packageScripts = packageJson?.scripts ?? {};
  const scripts = { ...readRecipes(projectRoot), ...packageScripts };
  const evidenceRoots = [...new Set([...roots, repositoryRoot])].filter(
    Boolean,
  );
  const automation = readAutomation(evidenceRoots);
  const decisionById = new Map(
    decisions.map((decision) => [decision.id, decision]),
  );
  const waiverById = new Map(waivers.map((waiver) => [waiver.id, waiver]));
  const today = new Date().toISOString().slice(0, 10);
  const findings = [];

  function add(profileId, category, requirement, satisfied, observed) {
    const waiver = waiverById.get(requirement.id);
    const activeWaiver = waiver && waiver.expires >= today;
    const decision = decisionById.get(requirement.id);
    const status = satisfied
      ? "pass"
      : decision
        ? "decided"
        : activeWaiver
          ? "waived"
          : "fail";
    findings.push({
      profile: profileId,
      category,
      id: requirement.id,
      severity: requirement.severity,
      status,
      description: requirement.description,
      expected: requirement.expected ??
        requirement.any_of ?? [requirement.name],
      observed,
      waiver: activeWaiver ? waiver : undefined,
      decision,
      expired_waiver: Boolean(waiver && !activeWaiver),
    });
  }

  for (const profile of profiles) {
    for (const category of ["files", "evidence"]) {
      for (const requirement of profile.requirements[category]) {
        let matches = matchingPaths(projectRoot, projectFiles, requirement);
        if (requirement.scope) {
          const parents =
            requirement.scope === "repository"
              ? evidenceRoots.slice(1)
              : workspaceRoots;
          for (const root of parents) {
            if (matches.length > 0) break;
            matches = matchingPaths(root, [], requirement);
          }
        }
        add(
          profile.id,
          category,
          requirement,
          requirementSatisfied(requirement, matches),
          observedMatches(matches),
        );
      }
    }
    for (const requirement of profile.requirements.settings ?? []) {
      const values = settingValues(requirement, roots, {
        cargoProject,
        goProject,
      });
      const accepted = ({ value }) =>
        requirement.any_of
          ? requirement.any_of.includes(value)
          : typeof value === "string" &&
            specifierSatisfiesRange(value, requirement.min_version);
      const rejected = values.filter((entry) => !accepted(entry));
      add(
        profile.id,
        "settings",
        {
          ...requirement,
          expected: [
            `${requirement.file}: ${requirement.key} = ${(requirement.any_of ?? [requirement.min_version]).join(" or ")}`,
          ],
        },
        values.length > 0 && rejected.length === 0,
        observedMatches(
          describeSettings(
            requirement.key,
            rejected.length > 0 ? rejected : values,
          ),
        ),
      );
    }
    for (const requirement of profile.requirements.packages) {
      const isCrate = requirement.ecosystem === "cargo";
      const versionsOf = (name) =>
        isCrate
          ? (crateVersions.get(name) ?? [])
          : installedVersions.has(name)
            ? [installedVersions.get(name)]
            : [];
      // The range of a crate comes from stack.yaml; an npm range from the profile.
      const rangeOf = (name) =>
        isCrate ? stack.rust.crates[name].min : requirement.min_version;
      const present = requirement.any_of.filter(
        (name) => versionsOf(name).length > 0,
      );
      if (!isCrate && !requirement.min_version) {
        add(
          profile.id,
          "packages",
          requirement,
          requirementSatisfied(requirement, present),
          observedMatches(present),
        );
        continue;
      }

      const valid = [];
      const outdated = [];
      for (const name of present) {
        const range = rangeOf(name);
        const rejected = versionsOf(name).filter(
          (version) => !specifierSatisfiesRange(version, range),
        );
        if (rejected.length === 0) valid.push(name);
        for (const version of rejected) {
          outdated.push(`${name}@${version} (expected ${range})`);
        }
      }

      const satisfied = requirementSatisfied(requirement, valid);
      const observed = satisfied
        ? observedMatches(valid)
        : observedMatches(outdated);
      add(
        profile.id,
        "packages",
        {
          ...requirement,
          expected: requirement.any_of.map(
            (name) => `${name} (${rangeOf(name)})`,
          ),
        },
        satisfied,
        observed,
      );
    }
    for (const requirement of profile.requirements.scripts) {
      // `--run` starts these with the package manager, so a recipe is not enough.
      const source = requirement.run && packageJson ? packageScripts : scripts;
      const command = source[requirement.name];
      add(
        profile.id,
        "scripts",
        requirement,
        Boolean(command) && !isPlaceholderScript(command),
        command ? `${requirement.name}: ${command}` : null,
      );
    }
    for (const requirement of profile.requirements.commands ?? []) {
      if (!appliesTo(requirement, cargoProject)) continue;
      const pattern = new RegExp(requirement.pattern);
      const matches = automation.filter(({ text }) => pattern.test(text));
      add(
        profile.id,
        "commands",
        { ...requirement, expected: [requirement.command] },
        matches.length > 0,
        observedMatches([...new Set(matches.map(({ path }) => path))]),
      );
    }
  }

  const installedBanned = [
    ...bannedNames("packages")
      .filter((name) => installedVersions.has(name))
      .map((name) => `${name}@${installedVersions.get(name)}`),
    ...bannedNames("crates").flatMap((name) =>
      (crateVersions.get(name) ?? []).map((version) => `${name}@${version}`),
    ),
    ...bannedNames("modules").flatMap((name) =>
      (moduleVersions.get(name) ?? []).map((version) => `${name}@${version}`),
    ),
  ];
  add(
    "core",
    "packages",
    {
      id: "core.no-banned-packages",
      description: "No banned technologies are installed.",
      severity: "error",
      expected: ["no banned packages"],
    },
    installedBanned.length === 0,
    observedMatches(installedBanned),
  );

  return findings;
}

function reportFor(
  projectRoot,
  configPath,
  config,
  profiles,
  findings,
  checks,
  versionNotice,
) {
  const count = (...statuses) =>
    findings.filter(
      ({ severity, status }) =>
        severity === "error" && statuses.includes(status),
    ).length;
  const enforced = findings.filter(({ severity }) => severity === "error");
  const passed = count("pass", "waived", "decided");
  const failed = count("fail");
  const executed = checks !== null;
  const failedChecks = (checks ?? []).filter(({ status }) => status === "fail");
  return {
    schema_version: "1.1",
    generated_at: new Date().toISOString(),
    project: projectRoot,
    config: configPath,
    blueprint_version: config.blueprint_version,
    ...(versionNotice ? { version_notice: versionNotice } : {}),
    selected_profiles: config.profiles,
    resolved_profiles: profiles.map(({ id }) => id),
    status: failed + failedChecks.length === 0 ? "pass" : "fail",
    verification: executed ? "executed" : "evidence-only",
    score:
      enforced.length === 0
        ? 100
        : Math.round((passed / enforced.length) * 100),
    summary: {
      passed,
      failed,
      warnings: findings.filter(
        ({ severity, status }) => severity === "warning" && status === "fail",
      ).length,
      waived: findings.filter(({ status }) => status === "waived").length,
      decided: findings.filter(({ status }) => status === "decided").length,
      ...(executed
        ? {
            checks_passed: checks.length - failedChecks.length,
            checks_failed: failedChecks.length,
          }
        : {}),
    },
    ...(executed ? { checks } : {}),
    findings,
  };
}

function markdown(report) {
  const lines = [
    "# Stack Blueprint Conformance",
    "",
    `- Status: **${report.status.toUpperCase()}**`,
    `- Evidence score: **${report.score}%** (files, versions, and scripts that exist)`,
    report.checks
      ? `- Executed checks: **${report.summary.checks_passed} of ${report.checks.length} passed**`
      : "- Executed checks: **none**; add `--run` to run the project's own checks",
    `- Profiles: ${report.resolved_profiles.map((id) => `\`${id}\``).join(", ")}`,
    `- Findings: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.waived} waived, ${report.summary.decided} decided, ${report.summary.warnings} warnings`,
  ];
  if (report.version_notice) {
    lines.push(`- Note: ${report.version_notice}`);
  }
  lines.push(
    "",
    "| Status | Severity | Requirement | Profile | Evidence |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const finding of report.findings) {
    const evidence = Array.isArray(finding.observed)
      ? finding.observed.join(", ")
      : (finding.observed ?? finding.expected.join(" or "));
    lines.push(
      `| ${finding.status} | ${finding.severity} | \`${finding.id}\` | \`${finding.profile}\` | ${evidence} |`,
    );
  }
  if (report.checks) {
    lines.push("", "| Check | Result | Command |", "| --- | --- | --- |");
    for (const check of report.checks) {
      lines.push(
        `| \`${check.script}\` | ${check.status} | \`${check.command.replaceAll("|", "\\|")}\` |`,
      );
    }
  }
  return `${lines.join("\n")}\n`;
}

try {
  const options = argumentsFrom(process.argv.slice(2));
  if (options.help) {
    console.log(
      "Usage: stack-blueprint check [--project <path>] [--config <path>] [--format json|markdown] [--run]\n\n--run also executes the project's own checks: the typecheck, lint, unit test, and build scripts, and the checks of a Rust or Go project.",
    );
    process.exit(0);
  }
  const projectRoot = resolve(options.project);
  const configPath = options.config
    ? resolve(
        isAbsolute(options.config)
          ? options.config
          : resolve(projectRoot, options.config),
      )
    : resolve(projectRoot, "blueprint.config.json");
  if (!existsSync(configPath))
    throw new Error(`Missing consumer config: ${configPath}`);
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  if (!validateConsumerConfig(config)) {
    const details = (validateConsumerConfig.errors ?? [])
      .map(
        (error) =>
          `${error.instancePath || "/"}: ${error.message ?? "invalid value"}`,
      )
      .join("; ");
    throw new Error(`Invalid consumer config: ${details}`);
  }
  const supportedVersion = JSON.parse(
    readFileSync(resolve(blueprintRoot, "agent-contract.json"), "utf8"),
  ).blueprint_version;
  const parsedConsumer = parseSemver(config.blueprint_version);
  const parsedSupported = parseSemver(supportedVersion);
  if (
    !parsedConsumer ||
    !parsedSupported ||
    parsedConsumer.major !== parsedSupported.major ||
    parsedConsumer.minor > parsedSupported.minor
  ) {
    throw new Error(
      `Consumer config targets blueprint ${config.blueprint_version ?? "<missing>"}; this checker supports ${supportedVersion} (major ${parsedSupported?.major ?? "?"}.x). See guides/migration-paths.md`,
    );
  }
  const versionNotice =
    config.blueprint_version !== supportedVersion
      ? `Consumer config targets ${config.blueprint_version}; checked against ${supportedVersion}.`
      : null;

  const profileCatalog = loadProfiles();
  const profiles = resolveProfiles(config.profiles, profileCatalog);
  if (!profiles.some(({ activation }) => activation.mode === "stack")) {
    const stackIds = [...profileCatalog.values()]
      .filter(({ activation }) => activation.mode === "stack")
      .map(({ id }) => id);
    throw new Error(
      `No stack profile selected; add one of: ${stackIds.join(", ")}. If the project uses none of these stacks, do not add a profile: follow the project's own instructions.`,
    );
  }
  const waivers = withCurrentIds(config.waivers ?? [], profileCatalog);
  const decisions = withCurrentIds(config.decisions ?? [], profileCatalog);
  const exceptionIds = [...waivers, ...decisions].map(({ id }) => id);
  if (new Set(exceptionIds).size !== exceptionIds.length) {
    throw new Error(
      "Invalid consumer config: waiver IDs must be unique, and a requirement cannot have both a waiver and a decision",
    );
  }
  if (decisions.some(({ id }) => id === "core.no-banned-packages")) {
    throw new Error(
      "Invalid consumer config: core.no-banned-packages accepts only an expiring waiver",
    );
  }
  const packagePath = resolve(projectRoot, "package.json");
  const packageJson = existsSync(packagePath)
    ? JSON.parse(readFileSync(packagePath, "utf8"))
    : null;
  const projectFiles = walkProjectFiles(projectRoot);
  // A Cargo.toml says nothing about a project that did not select a Rust profile.
  const usesRust = profiles.some(({ id }) => id === "rust");
  const cargoRoot = usesRust
    ? workspaceRootOf(projectRoot, declaresCargoWorkspace)
    : null;
  const cargoProject = usesRust
    ? readCargoProject(projectRoot, cargoRoot, projectFiles)
    : null;
  const goProject = profiles.some(({ id }) => id === "go")
    ? readGoProject(projectRoot)
    : null;
  const roots = [
    ...new Set([
      projectRoot,
      workspaceRootOf(projectRoot, declaresPackageWorkspace),
      cargoRoot,
    ]),
  ].filter(Boolean);
  const findings = inspectProject({
    roots,
    repositoryRoot: repositoryRootOf(projectRoot),
    projectFiles,
    packageJson,
    cargoProject,
    goProject,
    profiles,
    waivers,
    decisions,
  });
  const checks = options.run
    ? runChecks(roots, profiles, packageJson?.scripts ?? {}, {
        cargoProject,
        goProject,
      })
    : null;
  const report = reportFor(
    projectRoot,
    configPath,
    config,
    profiles,
    findings,
    checks,
    versionNotice,
  );
  console.log(
    options.format === "json"
      ? JSON.stringify(report, null, 2)
      : markdown(report),
  );
  if (report.status === "fail") process.exitCode = 1;
} catch (error) {
  console.error(`Conformance check could not run: ${error.message}`);
  process.exitCode = 2;
}
