---
title: "Why FastAPI, Litestar, and Django Ninja"
updated: "2026-12-25"
tier: 3
---

# Why FastAPI, Litestar, and Django Ninja

## Decision

The Python stack, which is [planned](../backlog/ROADMAP.md#planned) and not released, has one default
for APIs and two alternatives with a clear reason to choose them.

| Framework                                 | Version (2026-12-25) | Choose it when                                                                   |
| ----------------------------------------- | -------------------- | -------------------------------------------------------------------------------- |
| [FastAPI](https://fastapi.tiangolo.com/)  | `0.168.5`            | **Default.** APIs, AI services, and agents                                       |
| [Litestar](https://litestar.dev/)         | `2.25.0`             | A large API benefits from a stricter structure, such as controllers and layers   |
| [Django Ninja](https://django-ninja.dev/) | `1.8.0`              | The product needs the ORM, login, admin, and business rules that Django provides |

## Reasons

1. **Largest ecosystem** — FastAPI is the most used of the three, so agents know it well and most
   AI libraries show how to work with it.
2. **Types at the boundary** — All three validate input from Python types and generate OpenAPI. That
   is the same contract that the Rust stack gives to a frontend.
3. **Django when it fits** — Building login, admin, and an ORM around FastAPI costs more than using
   the framework that has them.

## Trade-offs

- FastAPI is still below 1.0, so pin a range inside one minor.
- FastAPI does not impose a structure. The guide must define one, with modules by feature.
- Litestar has a smaller community and fewer examples.
- Django Ninja brings all of Django, which is too much for a small service.

## Alternatives Considered

| Alternative           | Why Not                                                                       |
| --------------------- | ----------------------------------------------------------------------------- |
| Django REST Framework | Fits projects that already use it; types are not the source of its validation |
| Flask                 | Validation, OpenAPI, and async support need extensions or extra work          |

## Rule

Start with FastAPI. Record a decision when a project uses one of the other two.

## Status

⭐ FastAPI is the default of the planned Python stack; Litestar and Django Ninja are alternatives
([ADR-038](../docs/adr/0012-python-stack-foundation.md)).
