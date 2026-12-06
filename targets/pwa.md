---
title: "PWA Target"
version: "3.0.0"
updated: "2026-12-06"
tier: 2
target: "pwa"
---

# PWA Target

> Progressive Web Apps — web applications with offline support and installable delivery.

## When to Use

- Web app needs offline capability
- App install experience on mobile/desktop without app stores
- Push notifications required
- Background sync needed

## Stack Addition

| Technology      | Version        | Install                              |
| --------------- | -------------- | ------------------------------------ |
| vite-plugin-pwa | ≥2.0 (`2.0.0`) | `pnpm add -D vite-plugin-pwa@^2.0.0` |

## Configuration

```typescript
// vite.config.ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["favicon.ico", "robots.txt", "apple-touch-icon.png"],
      manifest: {
        name: "My App",
        short_name: "App",
        description: "App description",
        theme_color: "#ffffff",
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
});
```

## Key Considerations

- **Service Worker:** `vite-plugin-pwa` generates the service worker using Workbox.
- **Caching strategies:** Document caching, invalidation, and storage limits in `docs/pwa-cache-policy.md`. Never cache authenticated private responses into public runtime caches.
- **Update recovery:** Prefer `registerType: "prompt"` with `useRegisterSW` from `virtual:pwa-register/react` so users can explicitly reload into new releases without breaking open stateful sessions; use `autoUpdate` only when silent reloads are safe.
- **Offline E2E:** Verify installability, offline behavior, and update recovery in `e2e/pwa.spec.ts` against the production build (`vite preview`).
- **Assets:** Provide icons in 192x192 and 512x512 at minimum.

## PWA Checklist

- [ ] Web manifest with name, short_name, icons, and theme color
- [ ] Service worker with explicit Workbox cache policy (`docs/pwa-cache-policy.md`)
- [ ] Update-recovery flow verified (`registerType: "prompt"` or documented safe `autoUpdate`)
- [ ] Offline and update recovery Playwright tests (`e2e/pwa.spec.ts`)
- [ ] HTTPS (required for service workers in production)
- [ ] App icons and mobile metadata configured
