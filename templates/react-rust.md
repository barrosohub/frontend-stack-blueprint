---
title: "Template: React and Rust in One Repository"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# React and Rust in One Repository

A React app and a Rust API that share one contract. When a type changes in Rust, TypeScript
points to every screen that must change with it. CI builds a project from this page and reads the
API through the web app.

```text
.
├── apps/
│   ├── web/                      React app, with its own blueprint.config.json
│   │   └── src/shared/api/generated/   Zod schemas. Generated and committed
│   │   └── wrangler.jsonc        Deploys the web app, and sends /api/* to the API
│   └── api/                      Rust API, with its own blueprint.config.json
│       ├── openapi.json          The contract. Generated and committed
│       └── compose.yaml          Runs the API on your own server
├── .github/workflows/ci.yml
├── package.json
├── pnpm-lock.yaml
└── pnpm-workspace.yaml
```

## Start

1. Create the API in `apps/api` from the [Rust API template](rust-api.md), without its
   `.github/` folder.
2. Create the web app in `apps/web` from the [new project setup](../guides/new-project-setup.md), with
   the [typed fetch boundary](api-client.md) and the [loading skeleton](loading-skeleton.md).
3. Create the files below.
4. In `apps/web/package.json`, set `"name": "web"`, add the script `"contract": "orval"`, and install
   the generator:

   ```bash
   pnpm --filter web add -D orval@^8.55.0
   ```

5. Run `pnpm contract` in the root, and commit what it writes.

For development, run `cargo run` in `apps/api` and `pnpm --filter web dev` in the root.

## How the contract works

```text
Rust types ──▶ apps/api/openapi.json ──▶ Zod schemas ──▶ request(url, schema) ──▶ screen
           utoipa                     Orval
```

`pnpm contract` runs both steps. CI fails in three places, in this order:

1. A Rust type changed and `openapi.json` did not: the API test fails.
2. `openapi.json` changed and the schemas did not: the contract check of the web app fails.
3. The schemas changed and a screen still uses the old shape: the type check fails.

Orval writes only schemas here. The project keeps its own `request` function, so timeouts,
cancellation, and errors work the same for every call, and each response is validated at runtime.

## Repository

### `package.json`

```json
{
  "private": true,
  "packageManager": "pnpm@12.29.0",
  "scripts": {
    "contract": "cd apps/api && UPDATE_OPENAPI=1 cargo test --test openapi && cd ../.. && pnpm --filter web contract"
  }
}
```

### `pnpm-workspace.yaml`

```yaml
packages:
  - apps/web
# Orval brings esbuild, which works without its install script.
allowBuilds:
  esbuild: false
```

### `.github/workflows/ci.yml`

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  api:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    defaults:
      run:
        working-directory: apps/api
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - name: Install the pinned Rust version
        run: rustup toolchain install
      - uses: Swatinem/rust-cache@d1527c8f67ef9af357290475d4af4b0fab8f12e0 # v2.9.3
        with:
          workspaces: apps/api
      - uses: taiki-e/install-action@f3a5dec8ce3745cc672898b7480dc5425573cb87 # v2.91.8
        with:
          tool: cargo-nextest@0.9.154,cargo-deny@0.22.3
      - run: cargo fmt --all --check
      - run: cargo clippy --workspace --all-targets --locked -- -D warnings
      # Also fails when openapi.json is stale.
      - run: cargo nextest run --workspace --locked
      - run: cargo test --workspace --doc --locked
      - run: cargo deny check

  web:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 26
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - name: Check that the schemas match openapi.json
        run: |
          pnpm --filter web contract
          git add --intent-to-add apps/web/src/shared/api/generated
          git diff --exit-code apps/web/src/shared/api/generated
      - run: pnpm --filter web typecheck
      - run: pnpm --filter web lint
      - run: pnpm --filter web test:unit
      - run: pnpm --filter web build

  image:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - run: docker build --platform linux/amd64 --tag api apps/api

  secret-scan:
    name: Secret scan
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Checkout with the whole history
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: Reject secrets in the code and its history
        run: >-
          docker run --rm --network none --volume "$PWD:/repo:ro"
          ghcr.io/betterleaks/betterleaks:v2.0.3@sha256:71cbc4c4a4e5778ee99f178c0ddd1cfd5c7df2619c95b159fe3514e0dab27cf3
          git /repo --redact
```

## Web app

### `apps/web/orval.config.ts`

```ts
import { defineConfig } from "orval";

export default defineConfig({
  api: {
    input: "../api/openapi.json",
    output: {
      client: "zod",
      target: "src/shared/api/generated/schemas.ts",
      override: {
        zod: {
          // The Rust API validates parameters and headers.
          generate: {
            body: true,
            response: true,
            param: false,
            query: false,
            header: false,
          },
        },
      },
    },
  },
});
```

### `apps/web/vite.config.ts`

```ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    port: 3000,
    // The browser sees one origin, as in production.
    proxy: { "/api": "http://localhost:8080" },
  },
  build: {
    target: "baseline-widely-available",
    sourcemap: false,
  },
});
```

### `apps/web/src/features/clock/api.ts`

```ts
import type { z } from "zod";

import { CurrentTimeResponse } from "@/shared/api/generated/schemas";
import { request } from "@/shared/api/request";

export type CurrentTime = z.infer<typeof CurrentTimeResponse>;

export function getCurrentTime(
  area: string,
  city: string,
  signal: AbortSignal,
): Promise<CurrentTime> {
  const path = `/api/clock/${encodeURIComponent(area)}/${encodeURIComponent(city)}`;
  return request(new URL(path, window.location.origin), CurrentTimeResponse, {
    signal,
  });
}
```

### `apps/web/src/features/clock/components/Clock.tsx`

```tsx
import { useQuery } from "@tanstack/react-query";

import { getCurrentTime } from "@/features/clock/api";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface ClockProps {
  area: string;
  city: string;
}

export function Clock({ area, city }: ClockProps): React.JSX.Element {
  const { data, isError, isPending, refetch } = useQuery({
    queryKey: ["clock", area, city],
    queryFn: ({ signal }) => getCurrentTime(area, city, signal),
  });

  if (isPending) {
    return (
      <div role="status" aria-label="Loading the time">
        <Skeleton className="h-6 w-48" />
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div role="alert">
        <p>Could not load the time.</p>
        <button type="button" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <time dateTime={data.now} className="h-6">
      {new Intl.DateTimeFormat("en", {
        timeStyle: "short",
        timeZone: data.time_zone,
      }).format(new Date(data.now))}
    </time>
  );
}
```

### `apps/web/src/features/clock/components/Clock.test.tsx`

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";

import type { CurrentTime } from "@/features/clock/api";
import { Clock } from "@/features/clock/components/Clock";

function renderClock(body: unknown): void {
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json(body)));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Clock area="America" city="Sao_Paulo" />
    </QueryClientProvider>,
  );
}

describe("Clock", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the time in the zone of the response", async () => {
    renderClock({
      now: "2026-12-25T15:30:00Z",
      offset_seconds: -10_800,
      time_zone: "America/Sao_Paulo",
    } satisfies CurrentTime);
    expect(await screen.findByText(/12:30/)).toBeVisible();
  });

  it("rejects a response that breaks the contract", async () => {
    renderClock({ now: "yesterday" });
    expect(await screen.findByRole("alert")).toBeVisible();
  });
});
```

## Deploy

A Worker serves the web app and sends `/api/*` to the API. The browser sees a single origin, so the login
cookie of the API works without CORS. Choose where the API runs, and keep only the files of that choice.

### The API on your own server

The default. Publish the API with a tunnel first: [Your own server](../targets/own-server.md) has the steps.
Write its address in `API_ORIGIN`, build the web app, and deploy the two files below:

```sh
pnpm --filter web build
cd apps/web && npx wrangler@4.173.1 deploy
```

- Files are free and unlimited. Each request to `/api/*` counts as a request of the Worker.
- The API also answers at its own address, so it must check the login and the permissions itself.
- Keep both hostnames in the same Cloudflare zone. Then `CF-Connecting-IP` has the
  [address of the visitor](https://developers.cloudflare.com/fundamentals/reference/http-headers/), and from another
  zone, or `workers.dev`, it has the same address for everybody. Do not trust `X-Forwarded-For`: a visitor can
  write it.

### `apps/web/wrangler.jsonc`

```jsonc
{
  "name": "app",
  "main": "worker/index.ts",
  "compatibility_date": "2026-12-06",
  "observability": { "enabled": true },
  "routes": [{ "pattern": "app.example.com", "custom_domain": true }],
  "vars": { "API_ORIGIN": "https://api.example.com" },
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application",
    // Every other path is a file or the React app.
    "run_worker_first": ["/api/*"],
  },
}
```

### `apps/web/worker/index.ts`

```ts
// Sends requests to the API behind the tunnel. Only /api/* comes here: see `run_worker_first`.
interface Env {
  API_ORIGIN: string;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    const target = env.API_ORIGIN + pathname + search;
    // The browser follows a redirect, not the Worker.
    return fetch(new Request(target, request), { redirect: "manual" });
  },
};
```

### The API on Cloudflare Containers

One Worker serves the web app and runs the API. Read
[Cloudflare Containers](../targets/cloudflare-containers.md) for limits and cost. The file below replaces the
one of the Rust template and adds `assets`; its `worker/index.ts` stays as it is. Build the web app before you
deploy:

```sh
pnpm --filter web build
cd apps/api && npx wrangler@4.173.1 deploy
```

### `apps/api/wrangler.jsonc`

```jsonc
{
  "name": "app",
  "main": "worker/index.ts",
  "compatibility_date": "2026-12-06",
  "observability": { "enabled": true },
  "assets": {
    "directory": "../web/dist",
    "not_found_handling": "single-page-application",
    // Every other path is a file or the React app.
    "run_worker_first": ["/api/*"],
  },
  "containers": [
    {
      "class_name": "Api",
      "scheduling_policy": "durable_object",
      "images": { "base": { "dockerfile": "./Dockerfile" } },
    },
  ],
  "durable_objects": {
    "bindings": [{ "name": "API", "class_name": "Api" }],
  },
  "exports": {
    "Api": { "type": "durable-object", "storage": "sqlite" },
  },
}
```

## Check the project

Each app has its own `blueprint.config.json`, because each has its own stack:

| App        | Usual profiles                                           |
| ---------- | -------------------------------------------------------- |
| `apps/web` | `browser-app`, `networked-app`, and `production-service` |
| `apps/api` | `rust-api` and `production-service`                      |

```sh
npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.5.1 check --project apps/web
npx --yes --allow-git=root github:barrosohub/stack-blueprint#v4.5.1 check --project apps/api
```

The checker finds the lockfile and the workflow in the root. Select `cloudflare-worker-app` for `apps/web`
only when it has the Wrangler configuration, and add the scripts of the
[Wrangler template](wrangler.jsonc.md). On Containers, the configuration is in `apps/api`.

## Rules

- Never edit `openapi.json` or the generated schemas by hand.
- Never write the type of a response by hand. Infer it from the schema.
- Change the contract, the API, and the screen in the same pull request.
- Deploy both together, but keep the API compatible with the previous version of the web app. A
  browser tab that was already open still runs it. Add a field before you use it, and remove it in a
  later release.
- Keep `/api` for the API. The React router must not define a route there.
