---
title: "Observability"
version: "4.6.0"
updated: "2026-12-26"
tier: 1
---

# Observability

> The packages on this page are for the web interface. A backend writes its own logs, with `tracing` in Rust and `log/slog` in Go, as JSON
> on standard output: see [Backend](#backend).

## Sentry

| Attribute   | Value                                                               |
| ----------- | ------------------------------------------------------------------- |
| Role        | Error tracking and crash reporting                                  |
| Min Version | ≥11.0 (`11.27.0`)                                                   |
| Status      | ⭐ Recommended when a production application needs error operations |
| Install     | `pnpm add @sentry/react@^11.27.0`                                   |

### When to Use

- Runtime error capture and alerting
- Performance monitoring (Core Web Vitals)
- Session replay for debugging
- Release tracking

### Setup

```typescript
import * as Sentry from "@sentry/react";

import { env } from "@/config/env";

Sentry.init({
  dsn: env.VITE_SENTRY_DSN,
  integrations: [Sentry.browserTracingIntegration()],
  tracesSampleRate: 0.1,
  release: env.VITE_APP_RELEASE,
});
```

---

## OpenTelemetry

| Attribute | Value                                                                 |
| --------- | --------------------------------------------------------------------- |
| Role      | Distributed tracing and metrics                                       |
| Current   | `api 1.10.0` / `sdk-trace 3.2.0`                                      |
| Status    | ⭐ Capability-gated                                                   |
| Install   | `pnpm add @opentelemetry/api@~1.10.0 @opentelemetry/sdk-trace@^3.2.0` |

> **Peer constraint:** Pin `@opentelemetry/api@~1.10.0` because
> `@opentelemetry/sdk-trace@3.2.0` declares peer dependency
> `@opentelemetry/api: >=1.10.0 <1.11.0`.
>
> **Migration:** `@opentelemetry/sdk-trace-web` is deprecated and has no 3.x
> release. `WebTracerProvider` becomes `TracerProvider`, and its `.register()` is
> replaced by registering the provider, context manager, and propagators through
> `@opentelemetry/api`
> ([official guide](https://github.com/open-telemetry/opentelemetry-js/blob/main/doc/3.x/migration-guide.md)).

### When to Use

- End-to-end request tracing (frontend → backend)
- Performance metrics collection
- Custom instrumentation
- Vendor-neutral observability
- A backend or collector can preserve cross-service trace context

### Rules

- Use OpenTelemetry for vendor-neutral tracing when distributed correlation is required
- Do not add it only to duplicate telemetry already owned by another approved provider
- Custom spans for critical user flows
- Apply sampling and attribute allowlists before export

---

## Statsig

| Attribute | Value                              |
| --------- | ---------------------------------- |
| Role      | Feature flags and experimentation  |
| Status    | ⭐ Capability-gated                |
| Install   | `pnpm add @statsig/react-bindings` |

### When to Use

- Feature flags (gradual rollouts)
- A/B testing and experimentation
- Dynamic configuration
- User segmentation

### Pattern

```typescript
import { useGateValue, useExperiment } from "@statsig/react-bindings";

function FeatureComponent(): React.JSX.Element | null {
  const showNewUI = useGateValue("new_dashboard_ui");
  const experiment = useExperiment("onboarding_flow");
  const variant = experiment.get("variant", "control");

  if (!showNewUI) return null;

  return <NewDashboard variant={variant} />;
}
```

## Cloudflare Web Analytics (Optional Field RUM)

| Attribute | Value                                                                      |
| --------- | -------------------------------------------------------------------------- |
| Role      | Privacy-first, cookie-less Core Web Vitals (LCP, INP, CLS) field telemetry |
| Status    | ⭐ Capability-gated                                                        |

Use **Cloudflare Web Analytics** when a site needs lightweight field Core Web
Vitals without full Sentry/OpenTelemetry browser SDK overhead. When deployed to
Cloudflare Workers, combine with **Workers Observability / Traces** native OTel
export (including local traces in `wrangler dev` / `vite dev`).

---

## Observability Strategy

| Capability             | Default                  | Activate When                                                                |
| ---------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| Errors & crashes       | Sentry                   | A deployed application needs alerting, diagnosis, and release correlation    |
| Distributed tracing    | OpenTelemetry            | Browser spans must correlate with backend/edge services                      |
| Feature flags          | Statsig                  | The product needs staged rollout, experiments, or dynamic configuration      |
| Lightweight Web Vitals | Cloudflare Web Analytics | Field Core Web Vitals RUM is needed without full browser SDK instrumentation |

These tools may complement one another, but **none is installed merely because a
project was initialized**. Apply YAGNI and activate only the capability the product
will operate.

## Backend

- **Logs:** the [Rust API template](../templates/rust-api.md) writes JSON to standard output with
  `tracing`. On Cloudflare Containers, the dashboard keeps them for
  [seven days](https://developers.cloudflare.com/containers/faq/). On your own server, the log driver
  of the container runtime keeps them, so set a maximum size.
- **Errors and traces:** the blueprint has no default crate for them yet. Sentry
  [supports axum](https://docs.sentry.io/platforms/rust/guides/axum/). Ask before you add a crate.
- **Alerts:** alert on what a person must act on, such as failed requests, a full disk, or the
  [age of the oldest job](../templates/rust-jobs.md#what-happens-to-a-job).

## Operational Contract

Every activated telemetry tool MUST define:

- immutable release identifier and deployment environment
- owner, alert thresholds, escalation path, and dashboard/runbook link
- sampling strategy and cost ceiling
- allowed attributes and explicit PII/secrets denylist
- retention, region, access, and deletion policy
- behavior when consent is absent or the provider is unavailable

Session replay is separately opt-in. It requires masking, low sampling, product/legal
approval, and verification that user text, credentials, and sensitive screens cannot
be captured.

Core Web Vitals field collection follows [Production Reliability](reliability.md).
Security and privacy requirements live in [Frontend Security](security.md).
