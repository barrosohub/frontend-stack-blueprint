// Checks the text of a pull request against CONTRIBUTING.md. It reads the event file of
// GitHub Actions, because the text comes from a stranger and must not enter a command.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { changedLines, checklist, review } from "./lib/pull-request.mjs";

const MAX_LINES = 400;
const { pull_request: pull } = JSON.parse(
  readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
);

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
// With "-z", Git does not change the names that have an accent or a quote.
const diff = (option) =>
  git(
    ...["diff", "-z", "--no-renames", option],
    `${pull.base.sha}...${pull.head.sha}`,
  )
    .split("\0")
    .slice(0, -1);

const names = diff("--name-status");
const files = [];
for (let i = 0; i < names.length; i += 2) {
  files.push({ status: names[i], path: names[i + 1] });
}
const lines = changedLines(
  diff("--numstat").map((line) => {
    const [added, removed, path] = line.split("\t");
    // Git writes "-" for a binary file.
    return { added: Number(added) || 0, removed: Number(removed) || 0, path };
  }),
);
if (lines > MAX_LINES) {
  console.log(
    `::warning::${lines} changed lines without the generated files. Split it, or say why you cannot.`,
  );
}

if (pull.user.login === "dependabot[bot]") {
  console.log("Dependabot writes its own text, so there is no form to check.");
  process.exit(0);
}

// From the base, so that a pull request cannot remove the questions that it must answer.
const questions = checklist(
  git("show", `${pull.base.sha}:.github/CONTRIBUTING.md`),
);
if (questions.length === 0) throw new Error("the base has no checklist");

const { failures, warnings } = review({
  body: pull.body ?? "",
  files,
  questions,
});
for (const warning of warnings) console.log(`::warning::${warning}.`);
if (failures.length > 0) {
  console.error("The text of the pull request is not complete:\n");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log("Pull request text OK.");
