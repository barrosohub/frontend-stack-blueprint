---
title: "Template: Cloudflare Queues and Workflows"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# Cloudflare Queues and Workflows Template

A Worker with a queue for short jobs, and a Workflow for a process with several steps. The
business rules stay in the API: the Worker only delivers the work. Read
[Queues and Background Jobs](../stack/messaging.md) first.

CI runs the tests on this page in the official local emulator. Nothing here was tested on a real
deploy.

```bash
pnpm add zod@^4.6.7
pnpm add -D wrangler@4.173.1 @cloudflare/vitest-plugin@^1.13.2 typescript@^7.0.2 vitest@^5.1.2
```

Create the resources, and run `pnpm wrangler types` after each change of `wrangler.jsonc`:

```bash
pnpm wrangler queues create receipts
pnpm wrangler queues create receipts-failed
pnpm wrangler secret put API_TOKEN
```

## What happens to a message

| Event                             | Result                                                              |
| --------------------------------- | ------------------------------------------------------------------- |
| The same message arrives twice    | The API receives the same `Idempotency-Key`, and has one effect     |
| The API fails or does not answer  | Only that message waits 2, 4, 8, 16, and 32 seconds and tries again |
| It fails after the last retry     | It moves to `receipts-failed`, which logs an error                  |
| The API rejects it, or bad format | It moves to `receipts-failed` at once                               |

Alert on the `message_abandoned` log. It has the whole message, so you can send it again after the
fix. Without a dead-letter queue, Cloudflare deletes a message
after its last retry.

The free plan keeps a message for 24 hours, and allows 10,000 operations a day. One message uses
about three: write, read, and delete.

## Send from an API outside Workers

A Rust API on Containers or on your own server has no `env.RECEIPTS`. It has two ways to send:

- **Call this Worker**, with the same token that protects the API. The Worker validates the message and puts it
  in the queue. Prefer this one: the format of the message stays in one place.
- **Call the [HTTP API of Queues](https://developers.cloudflare.com/queues/examples/publish-to-a-queue-via-http/)**
  with a Cloudflare API token that has only the `Queues Edit` permission. The API does not know your message
  format, so test it on both sides.

The example uses a UUID as the order number. The [Rust templates](rust-jobs.md) use a `bigint`: change the
schema to `z.int().positive()` when your API does the same.

## Which one to use

Use the queue for one short step. Use the Workflow when the process has several steps, or waits for
a person or a date. Each step runs again after a failure, so each step also needs a key.

A Workflow is written in TypeScript or Python, because the `worker` crate has no Workflows. It calls
the Rust API like the queue does.

We did not prove that a Workflow recovers when its machine stops in the middle of a step. Test it on
your own deploy before the process depends on it.

## Code

### `wrangler.jsonc`

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "orders-jobs",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-06",
  "observability": { "enabled": true },
  "vars": { "API_URL": "https://api.example.com" },
  "secrets": { "required": ["API_TOKEN"] },
  "queues": {
    "producers": [
      { "binding": "RECEIPTS", "queue": "receipts" },
      { "binding": "FAILED_RECEIPTS", "queue": "receipts-failed" },
    ],
    "consumers": [
      {
        "queue": "receipts",
        "max_batch_size": 10,
        "max_batch_timeout": 1,
        "max_retries": 5,
        "dead_letter_queue": "receipts-failed",
      },
      { "queue": "receipts-failed", "max_batch_timeout": 1 },
    ],
  },
  "workflows": [
    {
      "name": "refund",
      "binding": "REFUND",
      "class_name": "RefundWorkflow",
    },
  ],
}
```

### `src/api.ts`

```ts
const TIMEOUT_MS = 30_000;

/** The API refused the request, so the same request can never succeed. */
export class RejectedError extends Error {}

/** `key` stays the same in every attempt, so the API can ignore a repetition. */
export async function callApi(
  env: Env,
  path: string,
  key: string,
): Promise<void> {
  const response = await fetch(new URL(path, env.API_URL), {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.API_TOKEN}`,
      "idempotency-key": key,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await response.body?.cancel();
  if (response.ok) return;
  const message = `${path} answered ${response.status}`;
  const temporary =
    response.status >= 500 || [408, 425, 429].includes(response.status);
  throw temporary ? new Error(message) : new RejectedError(message);
}
```

### `src/receipts.ts`

```ts
import { z } from "zod";
import { callApi, RejectedError } from "./api";

const MAX_DELAY_SECONDS = 300;

// Only an identifier: the API reads the current data from the database.
const receiptMessage = z.object({ version: z.literal(1), orderId: z.uuid() });
export type ReceiptMessage = z.infer<typeof receiptMessage>;

export async function handleReceipt(env: Env, message: Message): Promise<void> {
  const body = receiptMessage.safeParse(message.body);
  try {
    if (!body.success) throw new RejectedError("unknown message format");
    const { orderId } = body.data;
    await callApi(env, `/api/orders/${orderId}/receipt`, `receipt-${orderId}`);
    message.ack();
  } catch (error) {
    if (error instanceof RejectedError) {
      // Another attempt is useless, so someone must look at it.
      await env.FAILED_RECEIPTS.send(message.body);
      message.ack();
      return;
    }
    console.warn({
      event: "message_failed",
      id: message.id,
      error: String(error),
    });
    const delaySeconds = Math.min(2 ** message.attempts, MAX_DELAY_SECONDS);
    message.retry({ delaySeconds });
  }
}
```

### `src/refund.ts`

```ts
import {
  WorkflowEntrypoint,
  type WorkflowEvent,
  type WorkflowStep,
} from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";
import { z } from "zod";
import { callApi, RejectedError } from "./api";

const refund = z.object({ orderId: z.uuid() });
const decision = z.object({ approved: z.boolean() });
type Refund = z.infer<typeof refund>;

/** Waits for a person, and then asks the API for the refund. */
export class RefundWorkflow extends WorkflowEntrypoint<Env, Refund> {
  override async run(
    event: Readonly<WorkflowEvent<Refund>>,
    step: WorkflowStep,
  ) {
    const { orderId } = refund.parse(event.payload);

    // Without an answer in one day, the instance ends with an error.
    const answer = await step.waitForEvent("wait for approval", {
      type: "decision",
      timeout: "1 day",
    });
    if (!decision.parse(answer.payload).approved) return { refunded: false };

    await step.do(
      "refund",
      {
        retries: { limit: 5, delay: "10 seconds", backoff: "exponential" },
        timeout: "1 minute",
      },
      async () => {
        try {
          const path = `/api/orders/${orderId}/refund`;
          await callApi(this.env, path, `refund-${orderId}`);
        } catch (error) {
          if (error instanceof RejectedError) {
            throw new NonRetryableError(error.message);
          }
          throw error;
        }
      },
    );
    return { refunded: true };
  }
}
```

The API, or an authenticated route of the Worker, sends the decision with
`instance.sendEvent({ type: "decision", payload: { approved: true } })`. Check who approves before
you send it.

### `src/index.ts`

```ts
import { handleReceipt } from "./receipts";

export { RefundWorkflow } from "./refund";

export default {
  async queue(batch, env) {
    if (batch.queue === "receipts-failed") {
      for (const message of batch.messages) {
        console.error({
          event: "message_abandoned",
          id: message.id,
          body: message.body,
        });
      }
      return;
    }
    await Promise.all(
      batch.messages.map((message) => handleReceipt(env, message)),
    );
  },
} satisfies ExportedHandler<Env>;
```

### `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2024",
    "lib": ["ES2024", "ESNext.Disposable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "types": ["./worker-configuration.d.ts", "@cloudflare/vitest-plugin/types"],
    "strict": true,
    "noImplicitOverride": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src", "test"]
}
```

### `vitest.config.ts`

```ts
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      remoteBindings: false,
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: { bindings: { API_TOKEN: "test" } },
    }),
  ],
});
```

## Tests

### `test/receipts.test.ts`

```ts
import { env } from "cloudflare:workers";
import {
  createExecutionContext,
  createMessageBatch,
  getQueueResult,
} from "cloudflare:test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import worker from "../src/index";

const api = vi.fn<typeof fetch>();
beforeEach(() => {
  api.mockImplementation(async () => new Response());
  vi.stubGlobal("fetch", api);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  api.mockReset();
});

const message = () => ({ version: 1, orderId: crypto.randomUUID() });
const keys = () =>
  api.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get("idempotency-key"),
  );

async function deliver(bodies: unknown[], attempts = 1) {
  const batch = createMessageBatch(
    "receipts",
    bodies.map((body, index) => ({
      id: `message-${index}`,
      timestamp: new Date(),
      attempts,
      body,
    })),
  );
  const retries = batch.messages.map((item) => vi.spyOn(item, "retry"));
  await worker.queue(batch, env);
  const result = await getQueueResult(batch, createExecutionContext());
  const delays = retries.flatMap(({ mock }) =>
    mock.calls.map(([options]) => options?.delaySeconds),
  );
  return { acknowledged: result.explicitAcks, delays };
}

it("delivers a message from the producer to the API", async () => {
  const body = message();
  await env.RECEIPTS.send(body);
  await vi.waitFor(
    () => {
      expect(keys()).toEqual([`receipt-${body.orderId}`]);
    },
    { timeout: 8000, interval: 100 },
  );
});

it("a repeated message has the same key", async () => {
  const body = message();
  const { acknowledged } = await deliver([body, body]);
  expect(acknowledged).toHaveLength(2);
  expect(new Set(keys())).toEqual(new Set([`receipt-${body.orderId}`]));
});

it("retries only the message that failed, and waits longer each time", async () => {
  api.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  const { acknowledged, delays } = await deliver([message(), message()], 3);
  expect(acknowledged).toEqual(["message-1"]);
  expect(delays).toEqual([8]);
});

it.each([
  ["with an unknown format", { version: 99 }, 200],
  ["that the API rejects", message(), 422],
])("does not retry a message %s", async (_, body, status) => {
  api.mockImplementation(async () => new Response(null, { status }));
  const failed = vi.spyOn(env.FAILED_RECEIPTS, "send");
  const { acknowledged, delays } = await deliver([body]);
  expect(acknowledged).toEqual(["message-0"]);
  expect(delays).toEqual([]);
  expect(failed).toHaveBeenCalledWith(body);
});
```

### `test/refund.test.ts`

```ts
import { env } from "cloudflare:workers";
import { introspectWorkflowInstance } from "cloudflare:test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.fn<typeof fetch>();
beforeEach(() => {
  api.mockImplementation(async () => new Response());
  vi.stubGlobal("fetch", api);
});
afterEach(() => {
  vi.unstubAllGlobals();
  api.mockReset();
});

async function start(approved: boolean) {
  const id = crypto.randomUUID();
  const instance = await introspectWorkflowInstance(env.REFUND, id);
  await instance.modify(async (modifier) => {
    await modifier.disableRetryDelays();
    await modifier.mockEvent({ type: "decision", payload: { approved } });
  });
  await env.REFUND.create({ id, params: { orderId: crypto.randomUUID() } });
  return instance;
}

it("asks for the refund only after the approval", async () => {
  await using instance = await start(true);
  await instance.waitForStatus("complete");
  expect(await instance.getOutput()).toEqual({ refunded: true });
  expect(api).toHaveBeenCalledOnce();
});

it("does nothing when the person refuses", async () => {
  await using instance = await start(false);
  await instance.waitForStatus("complete");
  expect(await instance.getOutput()).toEqual({ refunded: false });
  expect(api).not.toHaveBeenCalled();
});

it("repeats a failed step with the same key", async () => {
  api.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  await using instance = await start(true);
  await instance.waitForStatus("complete");
  const keys = api.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get("idempotency-key"),
  );
  expect(keys).toHaveLength(2);
  expect(new Set(keys).size).toBe(1);
});

it("stops when the API rejects the refund", async () => {
  api.mockImplementation(async () => new Response(null, { status: 409 }));
  await using instance = await start(true);
  await instance.waitForStatus("errored");
  expect(api).toHaveBeenCalledOnce();
});
```
