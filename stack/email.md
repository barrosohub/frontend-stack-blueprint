---
title: "Email (optional)"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Email (optional)

Add a provider only when the project sends email. Choose it by what the project sends, and use
one provider for each kind of email.

- **Transactional:** one message that a person's action causes, such as a password reset or a receipt.
- **Marketing:** a campaign or newsletter for a list of people who agreed to receive it.

## Choose a provider

| Need                                               | Choice                       | Status                  |
| -------------------------------------------------- | ---------------------------- | ----------------------- |
| Transactional, or simple campaigns, through an API | **Resend**                   | Recommended             |
| Campaigns with automation, or data kept in the EU  | **Brevo**                    | Supported option        |
| An app that already sends through SMTP             | **SMTP2GO**                  | Supported option        |
| Transactional email in a project on Cloudflare     | **Cloudflare Email Sending** | Supported option (beta) |

## Compare

Checked on the official sites on 2026-12-25. Check prices and limits again before you choose.

|                      | Resend                                | Brevo                     | SMTP2GO                         | Cloudflare Email Sending                           |
| -------------------- | ------------------------------------- | ------------------------- | ------------------------------- | -------------------------------------------------- |
| Transactional        | Yes                                   | Yes                       | Yes                             | Yes                                                |
| Marketing            | Broadcasts, segments, automations     | Campaigns and automations | No campaign tool found          | No: transactional only                             |
| API                  | Yes                                   | Yes                       | Yes                             | REST, or a binding in Workers                      |
| SMTP                 | Yes                                   | Yes                       | Yes                             | Port 465 only                                      |
| Free use             | 3,000 a month, 100 a day              | 300 a day                 | 1,000 a month, 200 a day        | Only to addresses verified in the account          |
| First paid plan      | $20 a month for 50,000                | $9 a month for 5,000      | $10 a month for 10,000          | Workers Paid: 3,000 included, then $0.35 per 1,000 |
| Repeated-send key    | Yes, kept for 24 hours                | Documented for batches    | Not found                       | Not found                                          |
| Bounces and spam     | Webhooks                              | Webhooks                  | Webhooks                        | Automatic suppression list                         |
| Where the data stays | United States, even with an EU region | EU                        | United States, EU, or Australia | Not checked                                        |
| Official SDKs        | Node.js and Rust                      | Node.js and Rust          | Node.js and Rust                | None needed in Workers                             |

Cloudflare Email Sending needs a domain that uses Cloudflare DNS. A new account starts with a low
daily limit, which grows with its reputation. The service is in beta, so do not make it the only way
to send an email that the product cannot work without.

### SMTP or API

Prefer the API: it returns clear errors, and it works in every runtime. Use SMTP when the
application, or a tool that you do not control, already speaks it.

| Provider   | Server                                                                   |
| ---------- | ------------------------------------------------------------------------ |
| Resend     | `smtp.resend.com`                                                        |
| SMTP2GO    | `mail.smtp2go.com`, or `mail-eu2.smtp2go.com` for servers only in the EU |
| Cloudflare | `smtp.mx.cloudflare.net`, port 465, user name `api_token`                |
| Brevo      | Shown in the account settings; it needs an SMTP key                      |

Always use TLS. In Rust, use the `lettre` crate for SMTP, with the TLS provider of the other templates:

```bash
cargo add lettre@0.11.26 --no-default-features \
  --features aws-lc-rs,builder,hostname,pool,smtp-transport,tokio1-rustls,webpki-roots
```

It needs the `0BSD` license in the `allow` list of `deny.toml`.

## Rules

- Send from trusted server code. Never put a provider key in the browser or in a `VITE_*` variable.
- Send outside the request, in a background job, so a slow provider does not block the user.
- A retry must not send the same email twice. Pass a key that identifies the email, such as
  `receipt/<order id>`, when the provider supports it. Otherwise, record that the email was sent.
- Keep the provider behind one function, such as `sendReceipt(orderId)`, so you can replace it.
- Use separate subdomains for transactional and marketing email, so complaints about a campaign do
  not block password resets.
- Set up SPF, DKIM, and DMARC before the first real email.
- Send marketing only to people who agreed, with a link to unsubscribe that works in one click.
- Stop sending to an address that bounced or complained.
- Do not write addresses, message bodies, or links with tokens to the logs.
- In tests and previews, use a fake sender or an address that you own.

## Sources

- Resend: [pricing](https://resend.com/pricing), [SMTP](https://resend.com/docs/send-with-smtp), [idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys), [regions](https://resend.com/docs/dashboard/domains/regions)
- Brevo: [pricing](https://www.brevo.com/pricing/), [transactional email](https://developers.brevo.com/docs/send-a-transactional-email), [SMTP](https://developers.brevo.com/docs/smtp-integration), [security](https://www.brevo.com/security/)
- SMTP2GO: [pricing](https://www.smtp2go.com/pricing/), [SMTP relay](https://developers.smtp2go.com/docs/smtp-relay), [rules for lists](https://www.smtp2go.com/faq/)
- Cloudflare: [Email Service](https://developers.cloudflare.com/email-service/), [SMTP](https://developers.cloudflare.com/email-service/api/send-emails/smtp/), [limits](https://developers.cloudflare.com/email-service/platform/limits/), [pricing](https://developers.cloudflare.com/email-service/platform/pricing/)

The decision is in [ADR-040](../docs/adr/0014-email-providers.md).
