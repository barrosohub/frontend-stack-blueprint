---
title: "ADR-040: Email Providers"
version: "4.3.0"
updated: "2026-12-25"
tier: 3
---

# ADR-040: Email Providers

- **Status:** Accepted (`2026-12-25`)
- **Related:** Extends ADR-016, which chose Resend.

## Context

Resend was the only approved provider. It does not fit every project: some already send through
SMTP, some need campaigns with automation or data kept in the EU, and some want everything on
Cloudflare.

## Decision

1. **Resend stays the recommendation**, for transactional email and simple campaigns.
2. **Brevo, SMTP2GO, and Cloudflare Email Sending become supported options.** A project that has the
   matching need can use one without a waiver. [Email](../../stack/email.md) says when.
3. **Cloudflare Email Sending is accepted while in beta**, only for transactional email and only by
   projects on Cloudflare. It is an exception to the rule that betas stay under evaluation: it is
   optional, and a project can replace it by changing one function or the SMTP settings.
4. **The rules are the same for every provider.** They cover repeated sends, consent, and secrets.

## Alternatives

- **Amazon SES:** still outside the blueprint, for the reason in
  [Why Resend](../../rationale/why-resend.md#alternatives-considered).
- **Keep Cloudflare under evaluation until it leaves beta:** safer, but projects that need SMTP or a
  Workers binding would have no guidance on its limits.

## Consequences

- **MINOR.** No default changed, and the checker does not look for an email provider.
- The comparison comes from the official pages. We sent no email through these providers.
- Prices and limits change often, so the page has the date of the check.
