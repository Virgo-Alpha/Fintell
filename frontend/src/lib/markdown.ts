import type { MatchRange } from "@/services/contracts";

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export const RESERVED_SLUGS = new Set([
  "mine",
  "write",
  "new",
  "edit",
  "login",
  "register",
  "settings",
  "authors",
  "tags",
  "api",
]);

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Validates a URL for Markdown links. Only http:, https:, mailto:, and relative paths
 * without protocol-relative double-slash prefixes are allowed.
 */
export function sanitizeUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Reject control characters and whitespace-obfuscated schemes
  if (hasControlChars(trimmed)) return null;

  // Allow safe hash anchors and single-slash relative paths
  if (trimmed.startsWith("#")) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Prevents open redirects when returning after login.
 * Only accepts single-slash internal paths (no //evil.com, no http://, no backslash tricks).
 */
export function isSafeInternalPath(path: string | null | undefined): boolean {
  if (!path) return false;
  const trimmed = path.trim();
  if (!trimmed.startsWith("/")) return false;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return false;
  if (hasControlChars(trimmed)) return false;
  try {
    const url = new URL(trimmed, "https://fintell.local");
    return url.origin === "https://fintell.local";
  } catch {
    return false;
  }
}

export function getSafeReturnPath(
  path: string | null | undefined,
  fallback = "/",
): string {
  return isSafeInternalPath(path) ? path!.trim() : fallback;
}

/**
 * Converts Markdown into clean plain text for excerpts, reading time, and search snippets.
 */
export function stripMarkdown(markdown: string): string {
  if (!markdown) return "";
  return markdown
    .replace(/```[\s\S]*?```/g, (block) =>
      block.replace(/^```[^\n]*\n?/, "").replace(/```$/, " "),
    )
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^(\s*[-*+]|\s*\d+\.)\s+/gm, "")
    .replace(/[*~]{1,3}([^*~]+)[*~]{1,3}/g, "$1")
    .replace(/(^|[^\w])_{1,3}([^_]+)_{1,3}(?=$|[^\w])/g, "$1$2")
    .replace(/<[^>]+>/g, "")
    .replace(/\r?\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeReadingTime(markdown: string): number {
  const plain = stripMarkdown(markdown);
  if (!plain) return 1;
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function createExcerpt(markdown: string, maxLength = 200): string {
  const plain = stripMarkdown(markdown);
  if (!plain) return "";
  if (plain.length <= maxLength) return plain;
  const sliced = plain.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trimEnd()}…`;
}

/**
 * Normalizes tags: lowercase, trim, collapse whitespace to single hyphen, deduplicate, max 10.
 */
export function normalizeTags(rawTags: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const raw of rawTags) {
    const clean = raw
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");
    if (!clean || clean.length > 40) continue;
    if (!seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
    if (normalized.length >= 10) break;
  }
  return normalized;
}

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);

  if (!base || RESERVED_SLUGS.has(base)) {
    return `${base || "post"}-article`;
  }
  return base;
}

export function tokenizeSearchQuery(query: string): string[] {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .map((t) => t.replace(/[^\p{L}\p{N}_-]/gu, ""))
        .filter((t) => t.length >= 1),
    ),
  );
}

/**
 * Finds non-overlapping case-insensitive match ranges in plain text.
 */
export function findMatchRanges(text: string, query: string): MatchRange[] {
  const terms = tokenizeSearchQuery(query);
  if (!text || terms.length === 0) return [];

  const lower = text.toLowerCase();
  const rawRanges: MatchRange[] = [];

  for (const term of terms) {
    let idx = lower.indexOf(term);
    while (idx !== -1) {
      rawRanges.push({ start: idx, end: idx + term.length });
      idx = lower.indexOf(term, idx + term.length);
    }
  }

  if (rawRanges.length === 0) return [];

  rawRanges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: MatchRange[] = [rawRanges[0]!];
  for (let i = 1; i < rawRanges.length; i++) {
    const current = rawRanges[i]!;
    const prev = merged[merged.length - 1]!;
    if (current.start <= prev.end) {
      prev.end = Math.max(prev.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }

  return merged;
}

/**
 * Builds a plain-text search snippet centered around the first query match in the full article body.
 */
export function buildSearchSnippet(
  markdown: string,
  query: string,
  maxLength = 210,
): { snippet: string; matches: MatchRange[] } {
  const plain = stripMarkdown(markdown);
  if (!plain) return { snippet: "", matches: [] };

  const allMatches = findMatchRanges(plain, query);
  if (allMatches.length === 0) {
    const excerpt = createExcerpt(markdown, maxLength);
    return { snippet: excerpt, matches: [] };
  }

  const first = allMatches[0]!;
  const half = Math.floor(maxLength / 2);
  let start = Math.max(0, first.start - half);
  let end = Math.min(plain.length, start + maxLength);
  if (end - start < maxLength) {
    start = Math.max(0, end - maxLength);
  }

  // Snap to word boundaries
  if (start > 0) {
    const nextSpace = plain.indexOf(" ", start);
    if (nextSpace !== -1 && nextSpace < first.start) {
      start = nextSpace + 1;
    }
  }
  if (end < plain.length) {
    const lastSpace = plain.lastIndexOf(" ", end);
    if (lastSpace > first.end) {
      end = lastSpace;
    }
  }

  const prefix = start > 0 ? "…" : "";
  const suffix = end < plain.length ? "…" : "";
  const snippet = `${prefix}${plain.slice(start, end).trim()}${suffix}`;
  const matches = findMatchRanges(snippet, query);

  return { snippet, matches };
}

export interface TextSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Splits plain text into highlighted and non-highlighted React-safe segments (no raw HTML).
 */
export function segmentTextByRanges(
  text: string,
  ranges?: MatchRange[],
): TextSegment[] {
  if (!text) return [];
  if (!ranges || ranges.length === 0) {
    return [{ text, highlighted: false }];
  }

  const valid = ranges
    .filter((r) => r.start >= 0 && r.end > r.start && r.start < text.length)
    .sort((a, b) => a.start - b.start);

  if (valid.length === 0) {
    return [{ text, highlighted: false }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const range of valid) {
    const safeStart = Math.max(cursor, range.start);
    const safeEnd = Math.min(text.length, range.end);
    if (safeStart > cursor) {
      segments.push({
        text: text.slice(cursor, safeStart),
        highlighted: false,
      });
    }
    if (safeEnd > safeStart) {
      segments.push({
        text: text.slice(safeStart, safeEnd),
        highlighted: true,
      });
      cursor = safeEnd;
    }
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }

  return segments;
}
