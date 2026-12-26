---
title: "Vector Database and Agent Framework Candidates"
version: "4.2.0"
updated: "2026-12-25"
tier: 3
---

# Vector Database and Agent Framework Candidates

> **Updated by [ADR-044](../adr/0018-choose-a-stack.md):** Rust comes first for a backend, and the Python stack comes before
> the agents, in 4.6 and 4.7. The text below is the original plan.

## Decision and scope

The blueprint will cover vector search and AI agents, after [queues and messaging](2026-12-messaging-and-queues.md), in **TypeScript and Rust first**.
Python comes later, because it needs a stack of its own: profiles, checker support,
a guide, and tested templates, as Rust did.

Nothing here is approved or recommended for projects yet. This page records candidates and
what each one must prove. We ran no benchmark or trial.

The versions come from npm, PyPI, crates.io, and GitHub on 2026-12-25. Check them again when
an evaluation starts.

## Vector search

| Candidate                                                            | Version                                                             | Role to evaluate                                    | What it must prove                                                                                                                           |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [pgvector](https://github.com/pgvector/pgvector)                     | `1.0.0` (2026-12-08); clients `pgvector` npm `0.3.1`, crate `0.4.2` | Default, in the Postgres that a project already has | Neon offers 1.0, and the clients work with Prisma and sqlx                                                                                   |
| [Cloudflare Vectorize](https://developers.cloudflare.com/vectorize/) | Managed service                                                     | Option inside Workers; already capability-gated     | The [limits](https://developers.cloudflare.com/vectorize/platform/limits/) fit: 1,536 dimensions per vector and 20 million vectors per index |
| [Qdrant](https://github.com/qdrant/qdrant)                           | `1.21.0`; clients npm and crate `1.21.0`                            | Dedicated database, when Postgres is not enough     | A measured limit of pgvector that justifies a second database                                                                                |

Managed search over documents is already covered by Cloudflare AI Search, as an optional
capability.

## Agents in TypeScript

| Candidate                                                       | Version                           | Notes                                                                      |
| --------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------- |
| [Vercel AI SDK](https://github.com/vercel/ai)                   | `ai` `7.1.20`                     | Established toolkit for model calls, streaming, and tools                  |
| [TanStack AI](https://github.com/TanStack/ai)                   | `@tanstack/ai` `1.16.0`           | 1.0 in October 2026; from the maintainers of our routing and data defaults |
| [Mastra](https://github.com/mastra-ai/mastra)                   | `@mastra/core` `1.91.0`           | 1.0 in January 2026; review the license of each package                    |
| [Cloudflare Agents](https://github.com/cloudflare/agents)       | `agents` `0.38.1`                 | Closest to our hosting default, but below 1.0                              |
| [Flue](https://github.com/withastro/flue)                       | `@flue/runtime` `2.3.1`           | New in 2026; has a Vite plugin and runs on Cloudflare Workers              |
| [eve](https://github.com/vercel/eve)                            | `eve` `1.28.0`                    | New in 2026, 1.0 in November; prove that it runs well outside Vercel       |
| [LangGraph](https://github.com/langchain-ai/langgraphjs)        | `@langchain/langgraph` `1.8.2`    | Graphs for long workflows                                                  |
| [Strands](https://github.com/strands-agents/harness-sdk)        | `@strands-agents/sdk` `1.30.0`    | Also in Python, and in Rust as a developer preview                         |
| [Google ADK](https://github.com/google/adk-js)                  | `@google/adk` `2.7.0`             | Also in Python and Go                                                      |
| [Copilot SDK](https://github.com/microsoft/copilot-sdk)         | `@microsoft/copilot-sdk` `2.0.16` | New in 2026; embeds the Copilot agent, with an SDK for Rust too            |
| [OpenAI Agents SDK](https://github.com/openai/openai-agents-js) | `@openai/agents` `0.25.0`         | Below 1.0                                                                  |

## Agents in Rust

| Candidate                                                | Version           | Notes                                                            |
| -------------------------------------------------------- | ----------------- | ---------------------------------------------------------------- |
| [Rig](https://github.com/0xPlaygrounds/rig)              | `rig` `0.47.2`    | Its README says that releases break APIs before 1.0              |
| [Strands](https://github.com/strands-agents/harness-sdk) | `strands` `0.1.0` | Developer preview                                                |
| [rmcp](https://github.com/modelcontextprotocol/rust-sdk) | `rmcp` `3.17.0`   | Official SDK for MCP servers and clients, not an agent framework |

A Rust framework below 1.0 needs a recorded reason and a range inside one minor, as in the
[Rust stack](../../stack/rust.md).

## What an agent framework must prove

Choose one default and at most two alternatives for each language. A candidate must:

1. be at 1.0 or later, or meet the rule for Rust crates below 1.0;
2. work with more than one model provider;
3. run on our default hosting, Cloudflare Workers or Containers, without a paid platform;
4. stop for human approval before an action with side effects;
5. record each model and tool call, and let tests run without a real model;
6. have a license that allows commercial use, for every package that the template needs.

First answer whether a project needs a framework. A few model calls with tools may need only
a model SDK, and the guide must say when to stop there.

## Python, for later

| Candidate                                                                 | Version (2026-12-25) | State                                                   |
| ------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------- |
| [Pydantic AI](https://github.com/pydantic/pydantic-ai)                    | `2.84.0`             | First shortlist                                         |
| [LangGraph](https://github.com/langchain-ai/langgraph)                    | `1.3.6`              | First shortlist                                         |
| [Google ADK](https://github.com/google/adk-python)                        | `2.17.1`             | First shortlist                                         |
| [Microsoft Agent Framework](https://github.com/microsoft/agent-framework) | `1.29.0`             | Successor of AutoGen and Semantic Kernel; also for .NET |
| [CrewAI](https://github.com/crewAIInc/crewAI)                             | `1.15.54`            | Active                                                  |
| [Agno](https://github.com/agno-agi/agno)                                  | `3.3.6`              | Active                                                  |
| [AgentScope](https://github.com/agentscope-ai/agentscope)                 | `2.0.13`             | Active                                                  |
| [smolagents](https://github.com/huggingface/smolagents)                   | `1.26.2`             | Active                                                  |
| [Strands](https://github.com/strands-agents/harness-sdk)                  | `1.71.0`             | Active; the repository was `strands-agents/sdk-python`  |
| [Parlant](https://github.com/emcie-co/parlant)                            | `4.0.9`              | Active; focused on customer support                     |
| [Agent Squad](https://github.com/2FastLabs/agent-squad)                   | Not checked          | Active; moved from `awslabs`                            |
| [LlamaIndex](https://github.com/run-llama/llama_index)                    | `0.14.26`            | Below 1.0; focused on documents                         |
| [OpenAI Agents SDK](https://github.com/openai/openai-agents-python)       | `0.30.0`             | Below 1.0                                               |
| [Dynamiq](https://github.com/dynamiq-ai/dynamiq)                          | `0.77.0`             | Below 1.0                                               |

The first shortlist is a starting point, not a result.

Do not evaluate these for new projects:

- **[AutoGen](https://github.com/microsoft/autogen):** archived. Microsoft points to Agent
  Framework.
- **[Semantic Kernel](https://github.com/microsoft/semantic-kernel):** still gets releases,
  but its README names Agent Framework as the successor.
- **Mangaba AI:** `github.com/Mangaba-ai/mangaba_ai` returned 404 on 2026-12-25. The package
  is still on PyPI (`4.0.0`). Look at it again if the source is public.
