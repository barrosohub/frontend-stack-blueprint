// Turns the documented templates into the files of a throwaway project.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const stack = YAML.parse(
  readFileSync(resolve(root, "stack.yaml"), "utf8"),
);

export function template(name) {
  return readFileSync(resolve(root, "templates", `${name}.md`), "utf8");
}

export function block(name, startsWith) {
  for (const [, code] of template(name).matchAll(/```\w+\n([\s\S]*?)```/g)) {
    if (code.trimStart().startsWith(startsWith)) return code;
  }
  throw new Error(
    `templates/${name}.md: no code block starts with ${startsWith}`,
  );
}

function section(name, heading) {
  const code = template(name)
    .split(`## \`${heading}\``)[1]
    ?.match(/```\w+\n([\s\S]*?)```/)?.[1];
  if (!code) throw new Error(`templates/${name}.md: no block for ${heading}`);
  return code;
}

export function writeFile(directory, path, content) {
  const target = resolve(directory, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

// The lowest documented version of each package, for reproducible runs.
export function documentedPackages(names) {
  const packages = {};
  for (const name of names) {
    for (const [, line] of template(name).matchAll(/^pnpm add (.+)$/gm)) {
      for (const raw of line.split(/\s+/)) {
        const spec = raw.replaceAll('"', "");
        if (spec.startsWith("-")) continue;
        const at = spec.indexOf("@", 1);
        if (at === -1) {
          throw new Error(`templates/${name}.md: ${spec} has no version`);
        }
        packages[spec.slice(0, at)] = spec.slice(at + 1).replace(/[\^~]/, "");
      }
    }
  }
  return packages;
}

// For a template where every "### `path`" heading is followed by the whole file.
export function writeDocumentedFiles(name, directory, { skip = [] } = {}) {
  let count = 0;
  for (const part of template(name)
    .split(/^### `/m)
    .slice(1)) {
    const path = part.slice(0, part.indexOf("`"));
    if (skip.some((prefix) => path.startsWith(prefix))) continue;
    // A block that contains ``` has a longer fence.
    const code = part.match(/^(`{3,})\w+\n([\s\S]*?)^\1$/m)?.[2];
    if (!code) throw new Error(`templates/${name}.md: no block for ${path}`);
    writeFile(directory, path, code);
    count += 1;
  }
  if (count === 0) throw new Error(`templates/${name}.md: no files`);
}

// For a template that changes files of another one. Every "### Change `path`" heading
// is followed by a diff block, whose parts are separated by "@@" lines.
export function applyDocumentedChanges(name, directory) {
  const changes = template(name)
    .split(/^### Change `/m)
    .slice(1);
  if (changes.length === 0) throw new Error(`templates/${name}.md: no changes`);
  for (const change of changes) {
    const path = change.slice(0, change.indexOf("`"));
    const diff = change.match(/^```diff\n([\s\S]*?)^```$/m)?.[1];
    if (!diff) throw new Error(`templates/${name}.md: no diff for ${path}`);
    let content = readFileSync(resolve(directory, path), "utf8");
    for (const part of diff.split(/^@@\n/m)) {
      const lines = part.trimEnd().split("\n");
      const side = (sign) =>
        lines
          .filter((line) => line === "" || line[0] === " " || line[0] === sign)
          .map((line) => `${line.slice(1)}\n`)
          .join("");
      const before = side("-");
      if (content.split(before).length !== 2) {
        throw new Error(
          `templates/${name}.md: ${path} must contain this once:\n${before}`,
        );
      }
      content = content.replace(before, () => side("+"));
    }
    writeFile(directory, path, content);
  }
}

// The frontend templates, with a small page that uses them. `manifest` replaces
// fields of package.json.
export function writeFrontend(project, manifest = {}) {
  const write = (path, content) => writeFile(project, path, content);
  const { scripts } = JSON.parse(block("github-actions-ci", "{"));
  write(
    "package.json",
    JSON.stringify({
      private: true,
      type: "module",
      packageManager: `pnpm@${stack.tooling.pnpm.current}`,
      ...manifest,
      scripts: { ...scripts, ...manifest.scripts },
      dependencies: {
        react: stack.core.react.current,
        "react-dom": stack.core.react.current,
      },
      devDependencies: {
        "@types/react": "19.3.4",
        "@types/react-dom": "19.3.0",
        "@vitejs/plugin-react": stack.build.vite.plugin_react_current,
        vite: stack.build.vite.current,
        ...documentedPackages([
          "tsconfig.json",
          "oxlint.config",
          "vitest.config",
          "tailwind.config",
          "playwright.config",
          "cn-utility",
          "zod-form-example",
          "loading-skeleton",
        ]),
        // This checkout, packed like the release that the template pins.
        "stack-blueprint": `file:${root}`,
        ...manifest.devDependencies,
      },
    }),
  );

  for (const name of [
    "tsconfig.json",
    "tsconfig.app.json",
    "tsconfig.node.json",
  ]) {
    write(name, section("tsconfig.json", name));
  }
  write("oxlint.config.ts", block("oxlint.config", "import {"));
  write("vite.config.ts", block("vite.config", "import"));
  write("vitest.config.ts", block("vitest.config", "import react"));
  write("src/test/setup.ts", block("vitest.config", "// src/test/setup.ts"));
  write(
    "playwright.config.ts",
    block("playwright.config", "// playwright.config.ts"),
  );
  write("e2e/accessibility.spec.ts", block("playwright.config", "// e2e/"));
  write("src/app/app.css", block("tailwind.config", "/* src/app/app.css */"));
  write("src/shared/utils/cn.ts", block("cn-utility", "import { clsx"));
  write("src/shared/api/request.ts", block("api-client", "// src/shared/api/"));
  write("src/config/env.ts", block("env-contract", "// src/config/env.ts"));
  write(
    "src/features/contact/ContactForm.tsx",
    block("zod-form-example", "import { useForm }"),
  );

  for (const path of [
    "src/shared/components/ui/skeleton.tsx",
    "src/features/users/components/UserList.tsx",
    "src/features/users/components/UserList.test.tsx",
  ]) {
    write(path, block("loading-skeleton", `// ${path}`));
  }

  write(
    "index.html",
    '<!doctype html><html lang="en"><head><title>Fixture</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n',
  );
  write(
    "src/App.tsx",
    `import { ContactForm } from "@/features/contact/ContactForm";

export function App(): React.JSX.Element {
  return (
    <main>
      <ContactForm onSubmitForm={() => Promise.resolve()} />
    </main>
  );
}
`,
  );
  write(
    "src/main.tsx",
    `import "@/app/app.css";

import { createRoot } from "react-dom/client";

import { App } from "@/App";

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root");
createRoot(container).render(<App />);
`,
  );
  write(
    "src/App.test.tsx",
    `import { render, screen } from "@testing-library/react";

import { App } from "@/App";

describe("App", () => {
  it("renders the contact form", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: "Send Message" })).toBeVisible();
  });
});
`,
  );
}
