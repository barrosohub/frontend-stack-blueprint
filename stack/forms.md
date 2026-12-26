---
title: "Forms & Validation"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Forms & Validation

## React Hook Form

| Attribute   | Value                                            |
| ----------- | ------------------------------------------------ |
| Role        | Form state management (performant, uncontrolled) |
| Min Version | ≥7.55 (`7.93.0`)                                 |
| Status      | ✅ Core                                          |
| Install     | `pnpm add react-hook-form`                       |

## Zod

| Attribute   | Value                                            |
| ----------- | ------------------------------------------------ |
| Role        | Schema validation with TypeScript type inference |
| Min Version | ≥4.6.6 (`4.6.7`, `@hookform/resolvers 7.0.13`)   |
| Status      | ✅ Core                                          |
| Install     | `pnpm add zod @hookform/resolvers`               |

## Rules

- **Any form with 2+ fields** MUST use React Hook Form + Zod
- RHF handles state; Zod handles validation with type inference
- Use `@hookform/resolvers/zod` to integrate
- Zod schemas also validate API responses, URL params, env vars
- NEVER use Formik — React Hook Form is the standard

## Integration Pattern

```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

// 1. Define schema with Zod 4
const loginSchema = z.object({
  email: z.email("Invalid email"),
  password: z.string().min(8, "Min 8 characters"),
});

// 2. Infer type from schema
type LoginForm = z.infer<typeof loginSchema>;

interface LoginFormProps {
  onAuthenticate: (data: LoginForm) => Promise<void>;
}

// 3. Use in component
export function LoginForm({
  onAuthenticate,
}: LoginFormProps): React.JSX.Element {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm): Promise<void> => {
    await onAuthenticate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label htmlFor="login-email">Email</label>
      <input
        id="login-email"
        type="email"
        aria-invalid={Boolean(errors.email)}
        {...register("email")}
      />
      {errors.email && <span>{errors.email.message}</span>}

      <label htmlFor="login-password">Password</label>
      <input
        id="login-password"
        type="password"
        aria-invalid={Boolean(errors.password)}
        {...register("password")}
      />
      {errors.password && <span>{errors.password.message}</span>}

      <button type="submit" disabled={isSubmitting}>
        Sign In
      </button>
    </form>
  );
}
```

## Zod Beyond Forms

In TypeScript, Zod is the standard validation library for ALL external data. Rust uses
[types and serde](rust.md). When a Rust API is in the same repository, do not write the schemas of its
responses by hand: Orval [generates them](api-boundaries.md#runtime-contracts).

Give an array from outside a `.max()`. Zod before 4.6.6 could use all the memory with a large one
([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)).

```typescript
// API response validation
const userSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: z.enum(["admin", "user", "viewer"]),
});

type User = z.infer<typeof userSchema>;

// Validate API response
const user: User = userSchema.parse(apiResponse);
```

See [templates/zod-form-example.md](../templates/zod-form-example.md) for complete examples.

## Bot Protection (Public Forms)

When unauthenticated public forms require automated abuse protection, pair React
Hook Form + Zod submission with **Cloudflare Turnstile** and validate the widget
token server-side via `siteverify` ([rationale/why-cloudflare-turnstile.md](../rationale/why-cloudflare-turnstile.md)).
