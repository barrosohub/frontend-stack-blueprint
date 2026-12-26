---
title: "Template: Typed Environment Contract"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Typed Environment Contract

In Vite, `VITE_*` values are client-visible configuration, never secrets.
Validate them once and import the typed result instead of reading
`import.meta.env` throughout features. A Rust API does the same in `src/config.rs`, in the
[Rust API template](rust-api.md).

```typescript
// src/config/env.ts
import { z } from "zod";

const publicEnvSchema = z.object({
  VITE_APP_ENV: z.enum(["development", "preview", "production"]),
  VITE_APP_RELEASE: z.string().min(1),
  VITE_API_BASE_URL: z.url(),
  VITE_SENTRY_DSN: z.url().optional(),
});

const result = publicEnvSchema.safeParse(import.meta.env);

if (!result.success) {
  console.error(
    "Invalid public environment configuration",
    z.flattenError(result.error).fieldErrors,
  );
  throw new Error("Invalid public environment configuration");
}

export const env = Object.freeze(result.data);
```

```dotenv
# .env.example — safe examples only
VITE_APP_ENV=development
VITE_APP_RELEASE=local
VITE_API_BASE_URL=http://localhost:8080
```

Rules:

- When the API has the same origin as the web app, as in [React and Rust](react-rust.md), remove
  `VITE_API_BASE_URL` and use `window.location.origin`.
- Keep privileged server/edge variables in a separate server-only schema.
- Do not use a `VITE_` prefix for secrets, service-role tokens, private keys, or
  unrestricted provider credentials.
- Fail when the application starts in the browser, before it renders. The build does not run this file, so CI
  proves it with the browser tests.
- Avoid logging environment values; validation output should identify fields,
  not disclose credentials.
- CI, preview, and production each provide an explicit configuration set.
