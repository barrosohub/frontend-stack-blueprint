---
title: "Template: React Hook Form + Zod Example"
version: "3.0.0"
updated: "2026-12-24"
tier: 2
---

# React Hook Form + Zod Integration Example

## Install

```bash
pnpm add react-hook-form@^7.93.0 zod@^4.6.7 @hookform/resolvers@^7.0.13
```

## Complete Example: Contact Form

```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { cn } from "@/shared/utils/cn";

// 1. Define schema with Zod 4
const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.email("Invalid email address"),
  subject: z.enum(["general", "support", "feedback"], {
    error: "Please select a subject",
  }),
  message: z
    .string()
    .min(10, "Message must be at least 10 characters")
    .max(1000, "Message must be under 1000 characters"),
  agreeToTerms: z.literal(true, {
    error: "You must agree to the terms",
  }),
});

// 2. Infer TypeScript type from schema
type ContactFormData = z.infer<typeof contactSchema>;

interface ContactFormProps {
  onSubmitForm: (data: ContactFormData) => Promise<void>;
}

// 3. Component
export function ContactForm({
  onSubmitForm,
}: ContactFormProps): React.JSX.Element {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      subject: "general",
    },
  });

  const onSubmit = async (data: ContactFormData): Promise<void> => {
    try {
      await onSubmitForm(data);
      reset();
    } catch (error: unknown) {
      setError("root", {
        message:
          error instanceof Error
            ? error.message
            : "Form submission failed. Please try again.",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {errors.root && (
        <p role="alert" className="text-sm text-red-600">
          {errors.root.message}
        </p>
      )}

      <div>
        <label htmlFor="name" className="block text-sm font-medium">
          Name
        </label>
        <input
          id="name"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
          {...register("name")}
          className={cn(
            "w-full rounded-md border px-3 py-2",
            errors.name && "border-red-500",
          )}
        />
        {errors.name && (
          <p id="name-error" className="mt-1 text-sm text-red-600">
            {errors.name.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
          className={cn(
            "w-full rounded-md border px-3 py-2",
            errors.email && "border-red-500",
          )}
        />
        {errors.email && (
          <p id="email-error" className="mt-1 text-sm text-red-600">
            {errors.email.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="subject" className="block text-sm font-medium">
          Subject
        </label>
        <select
          id="subject"
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={errors.subject ? "subject-error" : undefined}
          {...register("subject")}
          className="w-full rounded-md border px-3 py-2"
        >
          <option value="general">General</option>
          <option value="support">Support</option>
          <option value="feedback">Feedback</option>
        </select>
        {errors.subject && (
          <p id="subject-error" className="mt-1 text-sm text-red-600">
            {errors.subject.message}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="message" className="block text-sm font-medium">
          Message
        </label>
        <textarea
          id="message"
          rows={4}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "message-error" : undefined}
          {...register("message")}
          className={cn(
            "w-full rounded-md border px-3 py-2",
            errors.message && "border-red-500",
          )}
        />
        {errors.message && (
          <p id="message-error" className="mt-1 text-sm text-red-600">
            {errors.message.message}
          </p>
        )}
      </div>

      <div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            aria-invalid={Boolean(errors.agreeToTerms)}
            aria-describedby={
              errors.agreeToTerms ? "agreeToTerms-error" : undefined
            }
            {...register("agreeToTerms")}
          />
          <span>I agree to the terms</span>
        </label>
        {errors.agreeToTerms && (
          <p id="agreeToTerms-error" className="mt-1 text-sm text-red-600">
            {errors.agreeToTerms.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className={cn(
          "w-full rounded-md bg-blue-600 px-4 py-2 font-medium text-white",
          isSubmitting && "cursor-not-allowed opacity-50",
        )}
      >
        {isSubmitting ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}
```

## Key Patterns

- **Zod 4 schema first** — Use `z.email()` and `error:` options (Zod 4 replaced `errorMap`)
- **`zodResolver`** — Bridges Zod validation into React Hook Form
- **Accessible error wiring** — Pair `aria-invalid` and `aria-describedby` with visible messages
- **`cn()` for styling** — Conditional error styling with `cn()`
- **Recoverable submission errors** — Surface `errors.root` instead of failing silently
