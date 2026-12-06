---
title: "Why Cloudflare Turnstile"
version: "3.1.0"
updated: "2026-12-06"
tier: 3
---

# Why Cloudflare Turnstile

## Decision

Recommend **Cloudflare Turnstile** as the optional, privacy-first CAPTCHA
replacement when public forms or authentication flows need automated bot
protection.

## Reasons

1. **Zero-puzzle UX & accessibility:** Avoids visual distortion puzzles that hurt
   conversion, mobile usability, and accessibility compared to legacy CAPTCHAs.
2. **Backend portability:** Works cleanly with Cloudflare Workers or any third-party
   backend via standard REST validation (`siteverify`).
3. **Privacy-focused:** Does not track users across properties for ad retargeting.
4. **Drop-in frontend boundary:** Keeps bot-challenge state explicit in React Hook
   Form + Zod flows without altering core state libraries.

## Boundaries

- **Never client-only:** Embedding the widget without calling `siteverify` on a
  trusted server or Worker provides zero security guarantee.
- **Activate only when abuse threatens:** Do not inject Turnstile on authenticated
  internal routes or forms that do not face automated abuse.

## Status

⭐ Recommended optional (GA) — Activate strictly by security requirement in
public forms or auth endpoints.
