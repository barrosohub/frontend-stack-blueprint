// Runs every week, not in a pull request, because another site can be down.
// Fails for a page that does not exist, and lists the dates of old prices.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import {
  externalLinks,
  isOffline,
  oldDates,
  verdict,
} from "./lib/external-links.mjs";

const MAX_DAYS = 90;
const CONNECTIONS = 24;
const TIMEOUT_MS = 10_000;

// Past records keep the links of their date, and generated files repeat their sources.
const files = execFileSync(
  "git",
  [
    ...["ls-files", "*.md", "stack.yaml", "agent-contract.json"],
    ...[
      ":!CHANGELOG.md",
      ":!docs/adr",
      ":!docs/research",
      ":!docs/specs",
      ":!evals/results",
    ],
    ...[":!agents", ":!llms*.txt", ":!skills/*/references/*"],
  ],
  { encoding: "utf8" },
)
  .trim()
  .split("\n");

const places = new Map();
const old = [];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const url of externalLinks(text)) {
    places.set(url, [...(places.get(url) ?? []), file]);
  }
  for (const date of oldDates(text, MAX_DAYS)) {
    old.push(`${file}: prices and limits of ${date}`);
  }
}

async function check(url) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "Mozilla/5.0 (link check)" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      await response.body?.cancel();
      return verdict(response);
    } catch (error) {
      if (attempt > 0) return verdict({ code: error.cause?.code });
    }
  }
}

const queue = [...places.keys()];
const results = { ok: [], gone: [], unknown: [] };
await Promise.all(
  Array.from({ length: CONNECTIONS }, async () => {
    for (let url = queue.pop(); url; url = queue.pop()) {
      results[await check(url)].push(url);
    }
  }),
);

const offline = isOffline(results);
const gone = (offline ? [] : results.gone)
  .sort()
  .map((url) => `${[...new Set(places.get(url))].join(", ")}: ${url}`);
for (const url of results.unknown.sort())
  console.log(`No clear answer: ${url}`);
console.log(
  `${results.ok.length} links work, ${results.unknown.length} gave no clear answer, and ${results.gone.length} are gone.`,
);

const report = [
  ...(offline
    ? ["- Most links gave no answer. Look at the network of the run."]
    : []),
  ...gone.map((line) => `- Broken link in ${line}`),
  ...old.map((line) => `- Older than ${MAX_DAYS} days in ${line}`),
].join("\n");
if (report) console.log(report);
if (process.env.GITHUB_OUTPUT) {
  const end = `end-${crypto.randomUUID()}`;
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `report<<${end}\n${report}\n${end}\n`,
  );
}
if (offline || gone.length > 0) process.exitCode = 1;
