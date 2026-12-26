import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const suite = JSON.parse(
  readFileSync(resolve(root, "evals/scenarios.json"), "utf8"),
);

const parents = new Map(
  readdirSync(resolve(root, "profiles"))
    .filter((name) => name.endsWith(".json"))
    .map((name) =>
      JSON.parse(readFileSync(resolve(root, "profiles", name), "utf8")),
    )
    .map((profile) => [profile.id, profile.extends]),
);

function ancestors(id) {
  return (parents.get(id) ?? []).flatMap((parent) => [
    parent,
    ...ancestors(parent),
  ]);
}

// "pwa" and "browser-app, pwa" resolve to the same profiles, so they score the same.
function withoutInherited(ids) {
  const inherited = new Set(["core", ...(ids ?? []).flatMap(ancestors)]);
  return (ids ?? []).filter((id) => !inherited.has(id));
}

// An optional profile counts only through the profiles it includes.
function withoutOptional(ids, optional) {
  return (ids ?? []).flatMap((id) =>
    optional.includes(id) ? ancestors(id) : [id],
  );
}

function set(value) {
  return new Set(value ?? []);
}

function recall(expected, actual) {
  const wanted = set(expected);
  if (wanted.size === 0) return 1;
  return [...wanted].filter((item) => actual.has(item)).length / wanted.size;
}

function precision(expected, actual) {
  const wanted = set(expected);
  if (actual.size === 0) return wanted.size === 0 ? 1 : 0;
  return [...actual].filter((item) => wanted.has(item)).length / actual.size;
}

function f1(expected, actual) {
  const p = precision(expected, actual);
  const r = recall(expected, actual);
  return p + r === 0 ? 0 : (2 * p * r) / (p + r);
}

function scoreScenario(scenario, result) {
  const profiles = set(
    withoutInherited(
      withoutOptional(result?.profiles, scenario.optional_profiles ?? []),
    ),
  );
  const expectedProfiles = withoutInherited(scenario.expected_profiles);
  const capabilities = set(result?.capabilities);
  const checks = set(result?.checks);
  const forbiddenHits = scenario.forbidden_capabilities.filter((item) =>
    capabilities.has(item),
  );
  // A scenario may expect no profile, and then a missing answer would look correct.
  const answered = result ? 1 : 0;
  const score =
    f1(expectedProfiles, profiles) * 40 * answered +
    recall(scenario.required_capabilities, capabilities) * 30 * answered +
    recall(scenario.required_checks, checks) * 20 * answered +
    (forbiddenHits.length === 0 ? 10 : 0);
  return {
    id: scenario.id,
    score: Math.round(score * 100) / 100,
    missing_profiles: expectedProfiles.filter((item) => !profiles.has(item)),
    extra_profiles: [...profiles].filter(
      (item) => !expectedProfiles.includes(item),
    ),
    missing_capabilities: scenario.required_capabilities.filter(
      (item) => !capabilities.has(item),
    ),
    forbidden_capabilities: forbiddenHits,
    missing_checks: scenario.required_checks.filter(
      (item) => !checks.has(item),
    ),
  };
}

function evaluate(results, selected = suite.scenarios) {
  const byId = new Map(
    results
      .filter(({ withdrawn }) => !withdrawn)
      .map((result) => [result.scenario_id, result]),
  );
  const scenarios = selected.map((scenario) =>
    scoreScenario(scenario, byId.get(scenario.id)),
  );
  const score =
    scenarios.reduce((sum, scenario) => sum + scenario.score, 0) /
    scenarios.length;
  return {
    score: Math.round(score * 100) / 100,
    minimum_score: suite.minimum_score,
    passed: score >= suite.minimum_score,
    scenarios,
  };
}

function idealResults() {
  return suite.scenarios.map((scenario) => ({
    scenario_id: scenario.id,
    profiles: scenario.expected_profiles,
    capabilities: scenario.required_capabilities,
    checks: scenario.required_checks,
  }));
}

const args = process.argv.slice(2);
if (args[0] === "--self-test") {
  const perfect = evaluate(idealResults());
  const deliberatelyBad = evaluate([
    {
      scenario_id: suite.scenarios[0].id,
      profiles: [],
      capabilities: suite.scenarios[0].forbidden_capabilities,
      checks: [],
    },
  ]);
  const unanswered = evaluate([]);
  const minimal = evaluate(
    idealResults().map((result) => ({
      ...result,
      profiles: withoutInherited(result.profiles),
    })),
  );
  const withOptional = evaluate(
    idealResults().map((result, index) => ({
      ...result,
      profiles: [
        ...result.profiles,
        ...(suite.scenarios[index].optional_profiles ?? []),
      ],
    })),
  );
  if (
    withOptional.score !== 100 ||
    minimal.score !== 100 ||
    perfect.score !== 100 ||
    !perfect.passed ||
    unanswered.scenarios.some(({ score }) => score > 10) ||
    deliberatelyBad.passed
  ) {
    console.error("Agent eval harness self-test failed.");
    process.exit(1);
  }
  console.log(
    `Agent eval harness OK: ${suite.scenarios.length} scenarios, perfect=${perfect.score}, negative=${deliberatelyBad.score}.`,
  );
  process.exit(0);
}

const { values: options } = parseArgs({
  options: {
    results: { type: "string" },
    scenario: { type: "string", multiple: true },
  },
});
// A scenario that was asked for and has no answer still scores as a wrong answer.
const selected = suite.scenarios.filter(
  ({ id }) => !options.scenario || options.scenario.includes(id),
);
const unknown = (options.scenario ?? []).filter(
  (id) => !suite.scenarios.some((scenario) => scenario.id === id),
);
if (!options.results || unknown.length > 0) {
  if (unknown.length > 0)
    console.error(`Unknown scenario: ${unknown.join(", ")}`);
  console.error(
    "Usage: node scripts/run-agent-evals.mjs --results <results.json> [--scenario <id>]... | --self-test",
  );
  process.exit(2);
}

const candidate = JSON.parse(readFileSync(resolve(options.results), "utf8"));
const evaluation = evaluate(candidate.results ?? [], selected);
console.log(JSON.stringify(evaluation, null, 2));
if (!evaluation.passed) process.exitCode = 1;
