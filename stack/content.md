---
title: "Content & Editing"
version: "4.4.1"
updated: "2026-12-26"
tier: 1
---

# Content & Editing

## Lexical (Primary)

| Attribute | Value                             |
| --------- | --------------------------------- |
| Role      | Rich text editing                 |
| Status    | ✅ Core (primary)                 |
| Install   | `pnpm add lexical @lexical/react` |

### Why Lexical

- Meta-backed — active development, large community
- Extensible plugin architecture
- Excellent React integration via `@lexical/react`
- Good performance for large documents
- Modern API with immutable state model

### When to Use

- Rich text editors (blog posts, comments, notes)
- WYSIWYG content creation
- Collaborative editing basics
- Content with embedded media, mentions, hashtags

---

## ProseMirror (Fallback)

| Attribute | Value                                                           |
| --------- | --------------------------------------------------------------- |
| Version   | `prosemirror-view` ≥1.42.3, which fixes a security flaw         |
| Role      | Rich text editing (advanced)                                    |
| Status    | ⚠️ Secondary                                                    |
| Install   | `pnpm add prosemirror-state prosemirror-view prosemirror-model` |

### When to Use (instead of Lexical)

- Collaborative editing that Lexical with [Yjs](https://lexical.dev/docs/collaboration/react) cannot cover
- Existing ProseMirror-based ecosystem integration (Tiptap)
- Highly custom document schemas

**Agent behavior:** In a new project, use Lexical first. Only suggest
ProseMirror if the project has specific collaborative editing needs
that Lexical cannot satisfy.

---

## Shiki

| Attribute | Value               |
| --------- | ------------------- |
| Role      | Syntax highlighting |
| Status    | ✅ Core             |
| Install   | `pnpm add shiki`    |

### Why Shiki

- TextMate grammar-based — same highlighting as VS Code
- Theme support (dark/light modes)
- Server-side and client-side rendering
- Accurate highlighting for 100+ languages

### When to Use

- Code blocks in documentation
- Code snippets in blog posts
- Source code display in developer tools
- Syntax-highlighted previews

### Pattern

```typescript
import { codeToHtml } from "shiki";

const html = await codeToHtml("const x = 1;", {
  lang: "typescript",
  theme: "github-dark",
});
```

---

## Advanced Content Surfaces

Markdown rendering, technical diagrams, interactive code editing,
collaboration, terminal surfaces, and PDF viewing are optional capabilities.
They MUST NOT be installed as part of the base content stack.

When the product explicitly needs one of those surfaces, follow
[Advanced Capabilities](advanced-capabilities.md) for the approved package,
security boundary, state ownership, and lifecycle rules.
