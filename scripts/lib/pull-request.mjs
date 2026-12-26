// What CONTRIBUTING.md asks from the text of a pull request.
import { nodes, parse, plainText } from "./markdown.mjs";

const GENERATED =
  /^(?:agents\/|llms(?:-full)?\.txt$|skills\/[^/]+\/references\/|pnpm-lock\.yaml$)/;
const MACHINE =
  /^(?:scripts|schemas|eslint|oxlint|\.githooks|\.github\/workflows)\/|^(?:commitlint\.config\.js|\.github\/CODEOWNERS)$/;
// Only a person can tell the level of these changes, so they give a warning.
const DOUBTS = [
  [/^(?:templates|profiles)\//, 3, "changes more than text or a minimum"],
  [/^package\.json$/, 3, "changes a command"],
  [/^stack\.yaml$/, 4, "adds a technology or changes a default"],
  [
    /^(?:MANIFESTO\.md|agent-contract\.json|\.github\/CONTRIBUTING\.md)$/,
    4,
    "changes a rule",
  ],
];

// The name of a file comes from a stranger too, and the log of a workflow reads commands.
const shown = (path) => path.replace(/[^\p{L}\p{N} ./_@-]/gu, "?");

/**
 * The lowest level that the changed files allow, and the doubts that only a person can settle.
 * @param {{ status: string, path: string }[]} files
 */
export function levelOf(files) {
  const doubts = files
    .filter(({ path }) => !GENERATED.test(path))
    .flatMap(({ status, path }) => {
      const found = DOUBTS.filter(([pattern]) => pattern.test(path));
      if (status === "D") {
        found.push([null, 4, "removes a technology or a decision"]);
      }
      return found.map(([, level, when]) => ({
        level,
        text: `${shown(path)}: this is level ${level} if it ${when}`,
      }));
    });
  const adr = files.find(
    ({ status, path }) => status !== "M" && path.startsWith("docs/adr/"),
  );
  if (adr) return { level: 4, reason: "it adds or removes an ADR", doubts };
  const machine = files.find(({ path }) => MACHINE.test(path));
  return machine
    ? { level: 3, reason: `it changes ${shown(machine.path)}`, doubts }
    : { level: 1, doubts };
}

/** @param {{ added: number, removed: number, path: string }[]} files */
export function changedLines(files) {
  return files
    .filter(({ path }) => !GENERATED.test(path))
    .reduce((sum, { added, removed }) => sum + added + removed, 0);
}

const tidy = (text) =>
  text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

const isEmpty = (text) => /^\W*(?:(?:todo|tbd|wip|pending)\b.*)?$/i.test(text);

function read(markdown) {
  const sections = new Map();
  let level;
  let section;
  for (const node of parse(markdown).children) {
    if (node.type === "heading" && node.depth === 2) {
      section = { text: "", items: [] };
      sections.set(tidy(plainText(node)).toLowerCase(), section);
      continue;
    }
    const text = plainText(node);
    // The form says "1, 2, 3, or 4", which is not an answer.
    level ??= text.match(
      /^\W*level\s*:\s*([1-4])\b(?!\s*(?:,|\/|or|and)\s*\d)/im,
    )?.[1];
    if (!section) continue;
    section.text = tidy(`${section.text} ${text}`);
    for (const item of nodes(node)) {
      if (typeof item.checked !== "boolean") continue;
      section.items.push({ done: item.checked, text: tidy(plainText(item)) });
    }
  }
  return { level: Number(level), sections };
}

const CHECKLIST = "failure checklist";

export const checklist = (contributing) =>
  (read(contributing).sections.get(CHECKLIST)?.items ?? []).map(
    ({ text }) => text,
  );

/**
 * Returns what is missing in the text, and what a person should look at. The text
 * comes from a stranger, so no message repeats it.
 */
export function review({ body, files, questions }) {
  const { level: declared, sections } = read(body);
  const { level, reason, doubts } = levelOf(files);
  if (!declared) {
    return {
      failures: ["Write one level in the first line: **Level:** 1"],
      warnings: [],
    };
  }
  const warnings = doubts
    .filter((doubt) => doubt.level > declared)
    .map(({ text }) => text);
  const failures = [];
  if (declared < level) {
    failures.push(`This is level ${level} or higher, because ${reason}.`);
  }
  const effective = Math.max(declared, level);
  if (effective < 3) return { failures, warnings };

  const required = ["Not verified", "Independent review"];
  if (effective === 4) required.push("Decision of the owner and total cost");
  for (const name of required) {
    if (isEmpty(sections.get(name.toLowerCase())?.text ?? "")) {
      failures.push(`Fill in the section "${name}".`);
    }
  }
  const answers = sections.get(CHECKLIST)?.items ?? [];
  for (const question of questions) {
    const answer = answers.find(({ text }) => text.startsWith(question));
    if (!answer) {
      failures.push(`Failure checklist: copy the line "${question}"`);
    } else if (!answer.done && isEmpty(answer.text.slice(question.length))) {
      failures.push(`Failure checklist: test it or say why not: "${question}"`);
    }
  }
  return { failures, warnings };
}
