/** The addresses in a text, without examples and placeholders. */
export function externalLinks(text) {
  // A parenthesis belongs to the address only when it opens there too.
  const found = text.matchAll(/https?:\/\/(?:\([^\s()]*\)|[^\s()<>"'`|\\])+/g);
  return [...found]
    .map(([url]) => url.replace(/[.,;:*]+$/, "").split("#")[0])
    .filter((url) => {
      if (!URL.canParse(url) || /[{}$[\]…]/.test(url)) return false;
      const { hostname } = new URL(url);
      return hostname.includes(".") && !/^[\d.]+$|example\.com$/.test(hostname);
    });
}

/** The dates of "read on 2026-12-26" and "as of 2026-12-26" that are older than the limit. */
export function oldDates(text, maxDays, now = Date.now()) {
  const found = text.matchAll(
    /\b(?:(?:read|checked|verified)\b[^.|]{0,60}?\bon|as\s+of)\s+`?(\d{4}-\d{2}-\d{2})/gi,
  );
  return [...found]
    .map(([, date]) => date)
    .filter((date) => now - Date.parse(date) > maxDays * 86_400_000);
}

/** What an answer or an error proves about the page. Many sites refuse a script with 403 or 429. */
export function verdict({ status, code }) {
  if (status >= 200 && status < 300) return "ok";
  return status === 404 || status === 410 || code === "ENOTFOUND"
    ? "gone"
    : "unknown";
}

/** With no network every site looks gone, so one failed run must not accuse them all. */
export const isOffline = ({ ok, gone, unknown }) =>
  ok.length < gone.length + unknown.length;
