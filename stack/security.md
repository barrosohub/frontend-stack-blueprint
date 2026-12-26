---
title: "Security & Supply Chain"
version: "4.5.1"
updated: "2026-12-26"
tier: 1
scope: "mandatory"
---

# Security & Supply Chain

> For the web interface and for the backend. Browser code is public code. Treat every client-delivered value as observable
> and every external response as untrusted.

## Environment Contract

- In the web interface, validate public configuration once in `src/config/env.ts` and export a typed object.
- Fail at startup/build when required configuration is absent or malformed.
- In Vite, every `VITE_*` value can be exposed in the client bundle. It MUST NOT
  contain secrets, private keys, service-role tokens, or privileged credentials.
- Keep server/edge configuration in a separate server-only module and validate it there. In Rust, that is
  `src/config.rs` in the [API template](../templates/rust-api.md).
- Keep server secrets in the secret store of the host: `wrangler secret put` on Cloudflare, or the
  environment of the service on your own server. Never put them in the image or in the repository.
- Never read ad hoc environment variables throughout features.
- Maintain `.env.example` with names and safe example values only.

Use [templates/env-contract.md](../templates/env-contract.md) as the baseline for `VITE_*` values.

## Dependency and Build Integrity

Every maintained production repository MUST:

1. Commit exactly one package-manager lockfile.
2. Install from the lockfile in CI: `pnpm install --frozen-lockfile`, or `--locked` in each cargo command.
3. Enable the dependency graph, Dependabot alerts and scheduled version updates.
4. Check the dependencies in pull requests. In Rust, run `cargo deny check`. In npm, run Dependency Review,
   which needs a public repository or
   [GitHub Code Security](https://docs.github.com/en/code-security/concepts/supply-chain-security/about-dependency-review),
   or `pnpm audit` when you have neither.
5. Enable CodeQL, which also covers Rust. On a private repository without GitHub Code Security, run
   [Semgrep](#code-scanning-without-codeql) instead.
6. Run [Betterleaks](https://github.com/betterleaks/betterleaks) in CI on the code and the whole history, and
   enable GitHub secret scanning and push protection where the plan supports them.
7. Pin GitHub Actions to verified full commit SHAs and grant minimum job permissions.
8. Review install scripts, newly added maintainers, transitive growth, licenses, and
   native binaries for high-impact dependencies.
9. Generate provenance/SBOM artifacts when publishing reusable packages or desktop binaries.

Start scheduled updates from
[templates/dependabot.yml.md](../templates/dependabot.yml.md).

Automated update pull requests MUST pass the same tests as human-authored changes.
Do not auto-merge major upgrades or security-sensitive runtime packages without review.

### Secrets in the Repository

The CI templates for [frontend](../templates/github-actions-ci.md), [Rust](../templates/rust-api.md#ci), and
[both](../templates/react-rust.md) have the Betterleaks job. Betterleaks is the
successor of Gitleaks, by the same author. A project that already runs Gitleaks can keep it.

To check before a push, run the same image in the project:

```sh
docker run --rm --network none --volume "$PWD:/repo:ro" ghcr.io/betterleaks/betterleaks:v2.0.3 git /repo --redact
```

When it finds a secret:

1. **Replace the secret at its provider first.** Anyone with a copy of the repository may have it, and
   deleting it from the code does not remove it from the history.
2. Move the new value to the secret store of the host.
3. Only then, ignore the old value. Create `.betterleaksignore` with the SHA-256 of the value, and a
   comment that says why. Add `--ignore-file /repo/.betterleaksignore` to the job, because the file is
   not read by default.

A public test value, such as the password of the CI database, goes to the same file. To get the line
without leaving the value in the shell history, run
`docker run --rm -it ghcr.io/betterleaks/betterleaks:v2.0.3 fingerprint`.

- Keep `--redact`, so the report does not write the secret to the CI log.
- Keep `--network none`, and do not use `-v` or `-a`: they send the secret to its provider to test it.
- Do not raise `--confidence`. It hides real API keys and passwords.

### Code Scanning Without CodeQL

CodeQL is free on public repositories. A private one needs a GitHub Code Security license. Without it, run
[Semgrep Community Edition](https://github.com/semgrep/semgrep) in CI:

```sh
docker run --rm --volume "$PWD:/src:ro" semgrep/semgrep:1.190.0@sha256:7addb2e70ff1a67e571b3b5ace219c6148b3cb0ba533008a6e1cf5d6ef164402 semgrep scan --config p/default --metrics=off --error
```

- It downloads the rules from semgrep.dev and scans on your machine. `--metrics=off` sends no usage data.
- It looks at one file at a time. In [our test](../docs/adr/0019-scan-agent-skills-and-code.md#what-we-saw)
  it missed an SQL injection and a command injection, so it does not replace a
  [security review](../guides/security-review.md).

### Third-Party Agent Skills

A skill is text and scripts that run with the permissions of your agent. Before you install one that you
did not write:

1. Download it into an empty folder, and scan it with
   [SkillSpector](https://github.com/NVIDIA/SkillSpector). It needs [uv](https://docs.astral.sh/uv/):

   ```sh
   uvx skillspector@2.14.0 scan ./the-skill --no-llm --fail-on-findings
   ```

2. Read `SKILL.md` and every script. A clean scan does not prove that a skill is safe.
3. Install one commit or tag that you read, not the newest version.

- Keep `--fail-on-findings`. Without it, a skill with a prompt injection and a script from the internet
  passed with exit code 0 in our test.
- `--no-llm` keeps the text of the skill away from a model provider.
- An alert can be wrong. Read it, and record the ones you accept with `--baseline`.

## Browser Security Baseline

- Escape by default and avoid DOM injection sinks such as `innerHTML`.
- Sanitize untrusted rich content with an allowlist; never rely on regex sanitization.
- Start Content Security Policy in report-only mode, remove violations, then enforce it.
- Avoid `unsafe-inline` and `unsafe-eval`; use nonces or hashes when inline code is unavoidable.
- Adopt Trusted Types for DOM XSS-sensitive applications when the declared browser
  matrix supports it, with progressive enhancement for older clients.
- Restrict frames, connections, workers, media, forms, and navigation to required origins.
- Validate `postMessage` origin and payload. Never use `*` for privileged messages.
- Set security headers at the hosting/runtime layer, not in React components.

Desktop targets add their own process, IPC, navigation, permission, and update rules.

## Credentials, Sessions, and Storage

- Prefer server-managed `HttpOnly`, `Secure`, appropriately `SameSite` cookies for web sessions.
- Never persist service credentials or privileged tokens in localStorage, IndexedDB,
  Zustand persistence, source code, build arguments, or telemetry.
- Treat browser storage as user-controlled and readable after XSS.
- Require CSRF protection where cookie-based authenticated mutations cross trust boundaries.
- For public forms and auth abuse protection, prefer **Cloudflare Turnstile** with mandatory server-side `siteverify` checks; never trust widget tokens client-side only.
- Gate private staging and preview environments (such as Worker Previews) with **Cloudflare Access** or equivalent perimeter authentication.
- Keep authorization on the trusted server; hiding UI is not authorization.

## Connections to the Database

Outside the same machine, connect to Postgres with `sslmode=verify-full`, and make the program stop at startup without
it. The defaults do not protect you:

| `sslmode`     | sqlx (Rust)                                        | `pg` 8 (Node.js)                                 |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| Not set       | Plain text, when the server offers no TLS          | Plain text, even when the server offers TLS      |
| `require`     | Encrypted, and accepts the certificate of anybody  | Checks the certificate, but version 9 changes it |
| `verify-full` | Encrypted, and checks the certificate and the host | The same                                         |

The templates for [Rust](../templates/rust-postgres.md#the-address-of-the-database) and
[TypeScript](../templates/postgres-jobs.md#srcdatabasets) do this. A private network without TLS is an exception to
record: name the host, who can reach that network, and when to review it.

## Post-Quantum Key Exchange

Someone can record encrypted traffic today and open it when quantum computers are able to. The hybrid key
exchange `X25519MLKEM768` protects against that. It costs nothing, and most platforms already use it. It protects only a
connection that requires TLS and [checks the certificate](#connections-to-the-database): otherwise, someone in the
middle can answer in place of the server.

- Accept TLS 1.3 on every new public endpoint. The hybrid exchange does not exist in TLS 1.2. Cloudflare
  offers it to visitors [by default](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-cloudflare-products/).
- Offer it on outgoing connections too: database, login provider, queue, and storage.

  | Client  | What it needs                                                                |
  | ------- | ---------------------------------------------------------------------------- |
  | Rust    | rustls with `aws-lc-rs`, as in the [template](../templates/rust-postgres.md) |
  | Node.js | OpenSSL 3.5 or later: check with `node -p process.versions.openssl`          |

- Neon [already accepts it](https://neon.com/blog/post-quantum-tls-for-postgres). For your own Postgres, use
  version 18 or later, with OpenSSL 3.5 or later:

  ```ini
  ssl_groups = 'X25519MLKEM768:secp384r1:X25519:secp256r1'
  ssl_min_protocol_version = 'TLSv1.3'
  ```

- For your own web server, [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/) uses it without a
  change in the server, on every plan.
- Cloudflare does not say whether Hyperdrive and `connect()` use it towards an external database, so do not
  promise it for those connections.
- Keep the classical exchange as a second option. Cloudflare's **Post-quantum hybrid** setting removes it,
  and then an origin without support answers with
  [error 525](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-to-origin/).
- Never write or combine cryptographic algorithms yourself.

Write "post-quantum key exchange", not "quantum-safe". Certificates and signed tokens are still classical, so
keep tokens short-lived and choose their key by identifier (`kid`), so that the algorithm can change.

## Telemetry and Privacy

- Define allowed event fields and prohibited PII before enabling telemetry.
- Scrub URLs, headers, request bodies, user text, and identifiers before export.
- Session replay is opt-in, sampled, masked, and subject to product/legal approval.
- Honor consent and regional requirements before analytics or experimentation initialization.
- Document retention, access, sampling, data region, and deletion ownership.
- Never upload source maps publicly; send them to the provider during release and remove them
  from public artifacts when the deployment model requires it.

## Security Review Triggers

Require an explicit threat review when a change introduces authentication, payments,
untrusted HTML/Markdown, file upload/download, cross-origin messaging, browser extensions,
desktop IPC, native modules, cryptography, new third-party scripts, or privileged APIs.

Follow the [security review guide](../guides/security-review.md) for the review, the
[threat model](../templates/threat-model.md), and the optional
[review of each pull request](../templates/security-review-ci.md).

## Official References

- [Vite environment variables](https://vite.dev/guide/env-and-mode)
- [GitHub supply-chain security](https://docs.github.com/code-security/supply-chain-security/understanding-your-software-supply-chain/about-supply-chain-security)
- [Secure use of GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use)
- [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [Trusted Types](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API)
- [Cloudflare Turnstile verification](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
