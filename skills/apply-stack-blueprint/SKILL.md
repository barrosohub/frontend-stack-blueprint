---
name: apply-stack-blueprint
description: Apply or audit the Stack Blueprint in an existing or new repository. Use when an agent must inspect a project, select capability-gated profiles, create a blueprint.config.json contract, plan safe changes, run conformance, or verify that implementation evidence matches the blueprint without blanket-installing its catalog.
---

# Apply Stack Blueprint

Apply the blueprint as an evidence-backed contract. Keep the target repository's
user instructions and explicit product requirements authoritative.

This skill works on its own, without a clone of the blueprint:

- The reference for the project's stack has the rules, defaults, versions, bans, and
  profiles. Read it before step 3:
  [references/frontend.md](references/frontend.md) for a web or desktop UI,
  [references/rust.md](references/rust.md) for a Rust API, tool, or library,
  [references/go.md](references/go.md) for a Go one.
- The checker runs with `npx`. It needs Node.js 22.22 or later and network access.
- Details and templates for one layer are at
  <https://github.com/barrosohub/stack-blueprint>, in `stack/` and `templates/`. Open
  only the page for the layer you are changing.

- A repository with a web app and a Rust or Go API has two projects. Follow the workflow for each
  folder, such as `apps/web` and `apps/api`, with its own reference and configuration.

## Workflow

1. Inspect the target repository without writing. Read its agent instructions,
   manifest (`package.json`, `Cargo.toml`, or `go.mod`), lockfile, build and test configs, CI,
   targets, and product docs.
2. If the project has no supported stack, say so and stop instead of forcing one.
3. Select profiles from the "Profiles" table in the reference. `core` is implicit, and
   every UI profile already includes `frontend`, `rust-api` includes `rust`, and `go-api` includes `go`; list a
   stack profile only when no such profile applies. Activate an optional profile only when product requirements or
   repository evidence support it. Ask first when an ambiguous profile would change
   the architecture or the installed capabilities. A TypeScript Worker with no page uses `frontend`, with a
   recorded decision for each React and Vite requirement.
4. Write the selection to `blueprint.config.json`, in the format below. If creating the
   file is not authorized yet, work on a copy of the project or ask.
5. Run the checker before any other change:

   ```sh
   npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.6.0 check --project <target> --format json
   ```

   Exit code `0` means the project conforms, `1` that it does not, and `2` that the
   checker could not run; the message says why.

6. Present an Impact Preflight: selected profiles, evidence, missing requirements,
   exact files and dependencies affected, commands, risks, and rollback approach.
7. Apply only authorized changes. Prefer official CLIs after the preflight, pin
   reproducible inputs, preserve unrelated work, and never expose secrets.
8. Run the project's own typecheck, lint, unit, build, browser, security,
   accessibility, and release checks that apply.
9. Run the checker again with `--run`, which also executes the project's typecheck,
   lint, unit test, and build scripts, or the checks of a Rust or Go project. Use it only on a project you trust. An evidence
   score without executed checks does not prove that the project works.

## Configuration Format

```json
{
  "blueprint_version": "<version in the first lines of the reference>",
  "profiles": ["browser-app", "networked-app"],
  "decisions": [
    {
      "id": "frontend.vitest",
      "reason": "Unit tests run on node --test; no component needs a DOM.",
      "owner": "web-team",
      "decided": "2026-12-24"
    }
  ],
  "waivers": [
    {
      "id": "networked.msw",
      "reason": "Handlers are added with the first API integration.",
      "owner": "web-team",
      "expires": "2027-06-30"
    }
  ]
}
```

- A **waiver** is debt with an expiry date. An expired waiver fails the check.
- A **decision** is a permanent choice that the project's owner made.
- Both use the requirement ID from the checker's report. Leave the lists out when they
  are empty.

## Selection Rules

- Do not install the full stack. Profiles and capabilities are gates, not a
  starter dependency list.
- Do not activate `networked-app`, production, component-platform, Electron, PWA,
  authentication, data access, observability, or advanced capabilities by taste.
- Do not create a root `DESIGN.md` unless the product has explicit visual intent
  or source tokens. When active, treat it as the visual contract.
- Do not weaken a project-local instruction to satisfy the blueprint silently.
  Surface the conflict and request direction when it changes the outcome.
- Do not write a `decision` on your own. Ask the owner first, and never use one to
  silence a requirement the project should still meet.

## Output Contract

Return these sections in order:

1. `profiles`: selected and resolved profiles, with activation evidence.
2. `findings`: conformance failures and warnings before the changes.
3. `plan`: Impact Preflight and authorized changes, with the files changed.
4. `verification`: project checks and conformance after the changes, with the evidence
   score and the executed checks reported separately.
5. `exceptions`: decisions, plus active, expired, and newly proposed waivers.
