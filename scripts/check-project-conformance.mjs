import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import YAML from "yaml";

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

function loadBannedPackages() {
  const stack = YAML.parse(
    readFileSync(resolve(blueprintRoot, "stack.yaml"), "utf8"),
  );
  const packages = [];
  for (const entry of stack.banned ?? []) {
    for (const pkg of entry.packages ?? []) {
      packages.push(pkg);
    }
  }
  return [...new Set(packages)];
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

function walkProjectFiles(projectRoot) {
  const files = [];

  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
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

function globToRegExp(pattern) {
  let regex = "^";
  let index = 0;
  while (index < pattern.length) {
    if (pattern.slice(index, index + 3) === "**/") {
      regex += "(?:.*/)?";
      index += 3;
    } else if (pattern.slice(index, index + 2) === "**") {
      regex += ".*";
      index += 2;
    } else if (pattern[index] === "*") {
      regex += "[^/]*";
      index += 1;
    } else {
      regex += pattern[index].replace(/[.+?^${}()|[\]\\]/g, "\\$&");
      index += 1;
    }
  }
  regex += "$";
  return new RegExp(regex);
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

function inspectProject(projectRoot, profiles, waivers, bannedPackages) {
  const packagePath = resolve(projectRoot, "package.json");
  const packageJson = existsSync(packagePath)
    ? JSON.parse(readFileSync(packagePath, "utf8"))
    : {};
  // Keyed by the package that is really installed, so `npm:` aliases count as
  // their target instead of the local name.
  const installedVersions = new Map();
  for (const section of [
    packageJson.peerDependencies,
    packageJson.devDependencies,
    packageJson.dependencies,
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
  const scripts = packageJson.scripts ?? {};
  const projectFiles = walkProjectFiles(projectRoot);
  const waiverById = new Map(waivers.map((waiver) => [waiver.id, waiver]));
  const today = new Date().toISOString().slice(0, 10);
  const findings = [];

  function add(profileId, category, requirement, satisfied, observed) {
    const waiver = waiverById.get(requirement.id);
    const activeWaiver = waiver && waiver.expires >= today;
    const status = satisfied ? "pass" : activeWaiver ? "waived" : "fail";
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
      expired_waiver: Boolean(waiver && !activeWaiver),
    });
  }

  for (const profile of profiles) {
    for (const category of ["files", "evidence"]) {
      for (const requirement of profile.requirements[category]) {
        const matches = matchingPaths(projectRoot, projectFiles, requirement);
        add(
          profile.id,
          category,
          requirement,
          requirementSatisfied(requirement, matches),
          observedMatches(matches),
        );
      }
    }
    for (const requirement of profile.requirements.packages) {
      const present = requirement.any_of.filter((name) =>
        installedVersions.has(name),
      );
      if (!requirement.min_version) {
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
        const specifier = installedVersions.get(name);
        if (specifierSatisfiesRange(specifier, requirement.min_version)) {
          valid.push(name);
        } else {
          outdated.push(
            `${name}@${specifier} (expected ${requirement.min_version})`,
          );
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
            (name) => `${name} (${requirement.min_version})`,
          ),
        },
        satisfied,
        observed,
      );
    }
    for (const requirement of profile.requirements.scripts) {
      add(
        profile.id,
        "scripts",
        requirement,
        Boolean(scripts[requirement.name]),
        scripts[requirement.name] ?? null,
      );
    }
  }

  const installedBanned = bannedPackages.filter((name) =>
    installedVersions.has(name),
  );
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
    observedMatches(
      installedBanned.map((name) => `${name}@${installedVersions.get(name)}`),
    ),
  );

  return findings;
}

function reportFor(
  projectRoot,
  configPath,
  config,
  profiles,
  findings,
  versionNotice,
) {
  const enforced = findings.filter((finding) => finding.severity === "error");
  const passed = enforced.filter(
    (finding) => finding.status === "pass" || finding.status === "waived",
  ).length;
  const failures = enforced.filter((finding) => finding.status === "fail");
  const warnings = findings.filter(
    (finding) => finding.severity === "warning" && finding.status === "fail",
  );
  return {
    schema_version: "1.0",
    generated_at: new Date().toISOString(),
    project: projectRoot,
    config: configPath,
    blueprint_version: config.blueprint_version,
    ...(versionNotice ? { version_notice: versionNotice } : {}),
    selected_profiles: config.profiles,
    resolved_profiles: profiles.map(({ id }) => id),
    status: failures.length === 0 ? "pass" : "fail",
    score:
      enforced.length === 0
        ? 100
        : Math.round((passed / enforced.length) * 100),
    summary: {
      passed,
      failed: failures.length,
      warnings: warnings.length,
      waived: findings.filter(({ status }) => status === "waived").length,
    },
    findings,
  };
}

function markdown(report) {
  const lines = [
    "# Stack Blueprint Conformance",
    "",
    `- Status: **${report.status.toUpperCase()}**`,
    `- Score: **${report.score}%**`,
    `- Profiles: ${report.resolved_profiles.map((id) => `\`${id}\``).join(", ")}`,
    `- Findings: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.waived} waived, ${report.summary.warnings} warnings`,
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
  return `${lines.join("\n")}\n`;
}

try {
  const options = argumentsFrom(process.argv.slice(2));
  if (options.help) {
    console.log(
      "Usage: node scripts/check-project-conformance.mjs [--project <path>] [--config <path>] [--format json|markdown]",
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
      `No stack profile selected; add one of: ${stackIds.join(", ")}`,
    );
  }
  const waivers = withCurrentIds(config.waivers, profileCatalog);
  if (new Set(waivers.map(({ id }) => id)).size !== waivers.length) {
    throw new Error("Invalid consumer config: waiver IDs must be unique");
  }
  const bannedPackages = loadBannedPackages();
  const findings = inspectProject(
    projectRoot,
    profiles,
    waivers,
    bannedPackages,
  );
  const report = reportFor(
    projectRoot,
    configPath,
    config,
    profiles,
    findings,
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
