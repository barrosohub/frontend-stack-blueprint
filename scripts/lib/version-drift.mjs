// Finds versions in the documentation that disagree with stack.yaml.

const isVersion = (value) => /^\d+\.\d+\.\d+$/.test(value);

// Names used in prose, such as "Vite ≥8", and their stack.yaml path.
const proseNames = {
  TypeScript: "core.typescript",
  React: "core.react",
  "React Router": "core.routing.react_router",
  Vite: "build.vite",
  Vitest: "test.vitest",
  pnpm: "tooling.pnpm",
  Playwright: "test.playwright",
  MSW: "test.network_mocking.msw",
  Storybook: "test.component_platform.storybook",
  Prisma: "data_access.prisma",
  "TanStack Query": "state.tanstack_query",
  "Tailwind CSS": "styling.tailwind",
  Motion: "styling.motion",
  Electron: "targets.electron",
  Rust: "rust.toolchain",
  axum: "rust.crates.axum",
  tokio: "rust.crates.tokio",
  sqlx: "rust.crates.sqlx",
  jiff: "rust.crates.jiff",
  Go: "go.toolchain",
};

function packageName(specifier) {
  const at = specifier.indexOf("@", 1);
  return at === -1 ? specifier : specifier.slice(0, at);
}

export function documentedVersions(stack) {
  const packages = new Map();
  const allow = (name, version) => {
    if (!packages.has(name)) packages.set(name, new Set());
    packages.get(name).add(version);
  };

  (function visit(node) {
    if (!node || typeof node !== "object") return;
    // `current` belongs to the first package of `install`.
    if (typeof node.install === "string" && isVersion(node.current)) {
      const name = packageName(node.install.split(" ")[0]);
      allow(name, node.current);
      // Every explicit pin in an install command is allowed as written.
      for (const spec of node.install.split(" ")) {
        const pin = spec.match(/^(@?[^@]+)@[\^~]?(\d+\.\d+\.\d+)$/);
        if (pin) allow(pin[1], pin[2]);
      }
    }
    if (node.tooling && isVersion(node.tooling_current)) {
      allow(node.tooling, node.tooling_current);
    }
    for (const child of Object.values(node)) visit(child);
  })(stack);
  allow("pnpm", stack.tooling.pnpm.current);
  allow("shadcn", stack.ui.shadcn_ui.current);
  allow("rust", stack.rust.toolchain.current);
  allow("go", stack.go.toolchain.current);
  allow("golang", stack.go.toolchain.current);

  const minimums = new Map();
  for (const [name, path] of Object.entries(proseNames)) {
    const spec = path.split(".").reduce((node, key) => node[key], stack);
    minimums.set(name, spec.min.match(/^>=(\d+\.\d+\.\d+)/)[1]);
  }
  return { packages, minimums };
}

export function versionDrift(content, { packages, minimums }) {
  const drift = [];

  for (const [, name, version] of content.matchAll(
    // `pnpm create vite@x` installs create-vite, not vite.
    /(?<![\w/@.-]|\bcreate )(@?[a-z][\w.-]*(?:\/[\w.-]+)*)@v?(\d+\.\d+\.\d+)\b/g,
  )) {
    const allowed = packages.get(name);
    if (allowed && !allowed.has(version)) {
      drift.push(
        `${name}@${version} disagrees with stack.yaml (${[...allowed].join(", ")})`,
      );
    }
  }

  // Cargo.toml lines such as `axum = "0.8.9"` or `jiff = { version = "1.1.1" }`.
  for (const [, name, version] of content.matchAll(
    /^([a-z][\w-]*) = (?:\{ version = )?"(\d+\.\d+\.\d+)"/gm,
  )) {
    const allowed = packages.get(name === "channel" ? "rust" : name);
    if (allowed && !allowed.has(version)) {
      drift.push(
        `${name} = "${version}" disagrees with stack.yaml (${[...allowed].join(", ")})`,
      );
    }
  }

  // "go 1.27.5" and "require example.com/a v1.2.3" in go.mod, "go mod edit -go=1.27.5",
  // and the image "golang:1.27.5-trixie".
  for (const [, name, version] of content.matchAll(
    /(?:^|[\s-])(go|golang|[a-z][\w.-]*\.[a-z]+\/[\w./-]+)(?: v?|=|:)(\d+\.\d+\.\d+)\b/gm,
  )) {
    const allowed = packages.get(name);
    if (allowed && !allowed.has(version)) {
      drift.push(
        `${name} ${version} disagrees with stack.yaml (${[...allowed].join(", ")})`,
      );
    }
  }

  // Table rows such as "| Vite | ≥8.0 | 8.4.2 | `vite` |".
  for (const [row] of content.matchAll(/^\|.*\|$/gm)) {
    const found = row.match(/(?<![\w.@^~-])\d+\.\d+\.\d+(?![\w.-])/g);
    if (!found) continue;
    for (const [, name] of row.matchAll(
      /`(?!pnpm )(@?[a-z][\w./-]*)(?: [^`]*)?`/g,
    )) {
      const allowed = packages.get(name);
      if (allowed && !found.some((version) => allowed.has(version))) {
        drift.push(
          `table row for ${name} shows ${found.join(", ")}, not ${[...allowed].join(", ")} from stack.yaml`,
        );
      }
    }
  }

  const names = [...minimums.keys()].sort((a, b) => b.length - a.length);
  for (const [, name, version] of content.matchAll(
    new RegExp(
      `(?<![\\w-] ?)(${names.join("|")})\\s*(?:≥|>=)\\s*(\\d+(?:\\.\\d+)*)`,
      "g",
    ),
  )) {
    const minimum = minimums.get(name);
    if (minimum !== version && !minimum.startsWith(`${version}.`)) {
      drift.push(`${name} ≥${version} disagrees with stack.yaml (≥${minimum})`);
    }
  }

  return drift;
}
