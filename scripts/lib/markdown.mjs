import { parsers } from "prettier/plugins/markdown";

/** The document as a tree, read by the parser that also formats it. */
export const parse = (text) =>
  parsers.markdown.parse(text, { originalText: text });

export function* nodes(node) {
  yield node;
  for (const child of node.children ?? []) yield* nodes(child);
}

const HIDDEN = new Set(["html", "image", "definition"]);

/** The text that a reader sees, without the marks. */
export function plainText(node) {
  if (HIDDEN.has(node.type)) return "";
  if (!node.children) return node.value ?? "";
  const between = node.children.some(({ type }) => type === "text") ? "" : "\n";
  return node.children.map(plainText).join(between);
}

const withoutComments = (html) => html.replace(/<!--[^]*?-->/g, "");

/** The headings and identifiers, as GitHub turns them into anchors. */
export function anchors(tree) {
  const seen = new Map();
  const result = new Set();
  const add = (heading) => {
    const slug = heading
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
      .replaceAll(" ", "-");
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    result.add(count === 0 ? slug : `${slug}-${count}`);
  };
  for (const node of nodes(tree)) {
    if (node.type === "heading") {
      add(node.children.map(plainText).join(""));
    }
    if (node.type !== "html") continue;
    const html = withoutComments(node.value);
    for (const [, id] of html.matchAll(/<\w[^>]*\s(?:id|name)="([^"]+)"/g)) {
      result.add(id);
    }
    for (const [, text] of html.matchAll(/<h[1-6]\b[^>]*>([^]*?)<\/h[1-6]>/g)) {
      add(text.replace(/<[^>]+>/g, ""));
    }
  }
  return result;
}

/** Every address that a reader can open. A link inside a code block is an example. */
export function links(tree) {
  return [...nodes(tree)].flatMap((node) => {
    if (node.url !== undefined) return [node.url];
    if (node.type !== "html") return [];
    const html = withoutComments(node.value);
    return [...html.matchAll(/\s(?:href|src|srcset)="([^"]+)"/g)].map(
      ([, url]) => url,
    );
  });
}
