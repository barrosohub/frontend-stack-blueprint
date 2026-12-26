// Starts a Worker locally with every compatibility date that the documents use. The
// runtime inside the pinned Wrangler rejects a date that is newer than itself.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { root, template, writeFile } from "./template-project.mjs";

const TIMEOUT_MS = 60_000;
const wrangler = `wrangler@${template("wrangler.jsonc").match(/wrangler@\^(\d+\.\d+\.\d+)/)[1]}`;

const dates = new Map();
for (const folder of ["templates", "targets"]) {
  for (const file of readdirSync(resolve(root, folder))) {
    const text = readFileSync(resolve(root, folder, file), "utf8");
    for (const [, date] of text.matchAll(/"compatibility_date": "([\d-]+)"/g))
      dates.set(date, [...(dates.get(date) ?? []), `${folder}/${file}`]);
  }
}
if (dates.size === 0) throw new Error("No document has a compatibility date");

const project = mkdtempSync(resolve(tmpdir(), "blueprint-dates-"));

function start(date) {
  const config = `${date}.json`;
  writeFile(
    project,
    config,
    JSON.stringify({
      name: "sample",
      main: "index.js",
      compatibility_date: date,
    }),
  );
  return new Promise((done) => {
    // Its own process group, so that stopping it also stops the runtime.
    const child = spawn(
      "npx",
      ["--yes", wrangler, "dev", "--config", config].concat([
        "--port",
        "0",
        "--inspector-port",
        "0",
      ]),
      { cwd: project, detached: true, env: { ...process.env, CI: "true" } },
    );
    let output = "";
    const finish = (ok) => {
      clearTimeout(timer);
      child.removeAllListeners("close");
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        // It already stopped.
      }
      done({ ok, output });
    };
    const timer = setTimeout(finish, TIMEOUT_MS, false);
    const read = (data) => {
      output += data;
      if (/Ready on/.test(output)) finish(true);
      else if (/requires compatibility date/.test(output)) finish(false);
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("error", (error) => {
      output += error.message;
      finish(false);
    });
    child.on("close", () => finish(false));
  });
}

try {
  writeFile(
    project,
    "index.js",
    "export default { fetch: () => new Response() };\n",
  );
  // One at a time: the first run downloads Wrangler, and each one starts a runtime.
  for (const [date, files] of dates) {
    const { ok, output } = await start(date);
    if (ok) continue;
    console.error(
      `${wrangler} does not start with ${date} (${files.join(", ")})\n${output}`,
    );
    process.exitCode = 1;
  }
  if (!process.exitCode)
    console.log(`Compatibility dates OK: ${[...dates.keys()].join(", ")}.`);
} finally {
  rmSync(project, { recursive: true, force: true });
}
