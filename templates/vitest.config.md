---
title: "Template: vitest.config.ts"
version: "3.0.0"
updated: "2026-12-24"
tier: 2
---

# vitest.config.ts Template

```typescript
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/test/**", "src/**/*.d.ts", "src/main.tsx"],
    },
  },
});
```

## Test Setup File

Install the Vitest 5 test stack (`@testing-library/jest-dom` 8 requires Vitest 5
and `@testing-library/dom`):

```bash
pnpm add -D vitest@^5.1.2 @testing-library/react@^16.3.3 @testing-library/dom@^10.4.2 @testing-library/jest-dom@^8.0.0 jsdom@^31.3.0
```

```typescript
// src/test/setup.ts
import "@testing-library/jest-dom/vitest";
```

## Key Points

- `resolve.tsconfigPaths: true` aligns `@/*` aliases with `tsconfig.json` without duplicating CommonJS `__dirname`
- `globals: true` enables `describe`, `it`, `expect` without imports; `tsconfig.app.json` types them through `vitest/globals`
- `environment: "jsdom"` provides a DOM environment for React component tests
- Vitest 5 clears mocks between tests (`clearMocks: true`) and fails unhandled/unawaited async assertions by default
- Coverage uses the V8 provider
