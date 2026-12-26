// Reads Go modules without running go, so a check needs only Node.js.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// The arguments of each directive, both `require a v1` and the lines of `require ( … )`.
function directives(text) {
  const found = [];
  let block = null;
  for (const raw of text.split(/\r?\n/)) {
    const [code, comment = ""] = raw.split("//");
    const words = code.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    if (block) {
      if (words[0] === ")") block = null;
      else found.push({ name: block, words, comment: comment.trim() });
    } else if (words[1] === "(") {
      block = words[0];
    } else {
      const [name, ...rest] = words;
      found.push({ name, words: rest, comment: comment.trim() });
    }
  }
  return found;
}

const unquoted = (word) => word?.replace(/^["`]|["`]$/g, "");

function readModule(path) {
  const entries = directives(readFileSync(path, "utf8"));
  const value = (name) =>
    unquoted(entries.find((entry) => entry.name === name)?.words[0]);
  if (!value("module")) throw new Error(`${path} names no module`);
  // `toolchain go1.27.5` wins over an older `go 1.26.0`.
  const toolchain = value("toolchain")?.match(/^go(\d.*)$/)?.[1];
  return {
    name: value("module"),
    goVersion: toolchain ?? value("go"),
    dependencies: entries
      .filter(
        ({ name, comment }) =>
          name === "require" && !comment.startsWith("indirect"),
      )
      .map(({ words }) => ({
        name: unquoted(words[0]),
        version: words[1]?.replace(/^v/, ""),
      })),
  };
}

/**
 * Every module that the project owns: its own go.mod, and those that its go.work uses.
 * Returns null when the project has neither file.
 */
export function readGoProject(projectRoot) {
  const workspace = resolve(projectRoot, "go.work");
  const directories = [
    ".",
    ...(existsSync(workspace)
      ? directives(readFileSync(workspace, "utf8"))
          .filter(({ name }) => name === "use")
          .map(({ words }) => unquoted(words[0]))
      : []),
  ];
  const paths = [
    ...new Set(directories.map((name) => resolve(projectRoot, name, "go.mod"))),
  ].filter((path) => existsSync(path));
  return paths.length > 0 ? { modules: paths.map(readModule) } : null;
}
