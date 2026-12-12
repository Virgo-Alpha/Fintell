import { describe, expect, it, vi } from "vitest";
import {
  buildSearchSnippet,
  computeReadingTime,
  createExcerpt,
  findMatchRanges,
  getSafeReturnPath,
  isSafeInternalPath,
  normalizeTags,
  sanitizeUrl,
  segmentTextByRanges,
  slugifyTitle,
  stripMarkdown,
} from "@/lib/markdown";
import { formatDate } from "@/lib/format";
import { isServiceError, ServiceError } from "@/services/contracts";
import { applyServiceFieldErrors } from "@/lib/form-errors";
import type { UseFormSetError } from "react-hook-form";

describe("markdown & safety utilities", () => {
  it("formats valid dates and safely handles missing or invalid values", () => {
    expect(formatDate("2026-12-12T00:00:00Z")).toBe("Dec 12, 2026");
    expect(formatDate(null)).toBe("");
    expect(formatDate("not-a-date")).toBe("");
  });

  it("classifies service errors and authentication statuses", () => {
    const unauthorized = new ServiceError({
      status: 401,
      code: "unauthorized",
      message: "Sign in.",
    });
    const forbidden = new ServiceError({
      status: 403,
      code: "forbidden",
      message: "Denied.",
    });
    const missing = new ServiceError({
      status: 404,
      code: "not_found",
      message: "Missing.",
    });
    expect(isServiceError(unauthorized)).toBe(true);
    expect(isServiceError(new Error("plain error"))).toBe(false);
    expect(unauthorized.isUnauthorized).toBe(true);
    expect(forbidden.isUnauthorized).toBe(true);
    expect(missing.isUnauthorized).toBe(false);
  });

  it("maps only non-empty allowed service field errors and formats unknown failures", () => {
    type Values = { title: string };
    const setError = vi.fn() as unknown as UseFormSetError<Values>;
    expect(
      applyServiceFieldErrors(new Error("Request failed."), setError, [
        "title",
      ]),
    ).toBe("Request failed.");
    expect(applyServiceFieldErrors("unknown", setError, ["title"])).toBe(
      "An unexpected error occurred. Please try again.",
    );
    const noFields = new ServiceError({
      status: 500,
      code: "server_error",
      message: "Server failed.",
    });
    expect(applyServiceFieldErrors(noFields, setError, ["title"])).toBe(
      "Server failed.",
    );
    const fieldErrors = new ServiceError({
      status: 400,
      code: "validation_error",
      message: "Check fields.",
      fieldErrors: {
        title: ["Required."],
        ignored: ["Not mapped."],
        empty: [],
      },
    });
    expect(applyServiceFieldErrors(fieldErrors, setError, ["title"])).toBe(
      "Check fields.",
    );
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith("title", {
      type: "server",
      message: "Required.",
    });
  });

  it("sanitizes URLs and blocks unsafe schemes", () => {
    expect(sanitizeUrl("https://example.com/docs")).toBe(
      "https://example.com/docs",
    );
    expect(sanitizeUrl("http://example.com")).toBe("http://example.com/");
    expect(sanitizeUrl("mailto:team@fintell.example")).toBe(
      "mailto:team@fintell.example",
    );
    expect(sanitizeUrl("/posts/hello")).toBe("/posts/hello");
    expect(sanitizeUrl("#section-1")).toBe("#section-1");

    // Unsafe schemes and protocol-relative URLs
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("JAVASCRIPT:alert(1)")).toBeNull();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeUrl("vbscript:msgbox(1)")).toBeNull();
    expect(sanitizeUrl("//evil.example/phish")).toBeNull();
    expect(sanitizeUrl("https://ok.example\u0000bad")).toBeNull();
    expect(sanitizeUrl("")).toBeNull();
    expect(sanitizeUrl(null)).toBeNull();
  });

  it("prevents open redirects in post-login return paths", () => {
    expect(isSafeInternalPath("/write")).toBe(true);
    expect(isSafeInternalPath("/posts/my-post/edit?tab=preview")).toBe(true);
    expect(isSafeInternalPath("//evil.example")).toBe(false);
    expect(isSafeInternalPath("/\\evil.example")).toBe(false);
    expect(isSafeInternalPath("https://evil.example")).toBe(false);
    expect(isSafeInternalPath("javascript:alert(1)")).toBe(false);
    expect(isSafeInternalPath("")).toBe(false);

    expect(getSafeReturnPath("/my-posts")).toBe("/my-posts");
    expect(getSafeReturnPath("//evil.example", "/")).toBe("/");
  });

  it("strips markdown cleanly without executing HTML", () => {
    const md =
      "## Heading\n\n> A **bold** [link](https://example.com) and `code` plus ![img](https://x/y.png) <script>alert(1)</script>";
    const plain = stripMarkdown(md);
    expect(plain).toContain("Heading");
    expect(plain).toContain("bold link and code");
    expect(plain).not.toContain("https://example.com");
    expect(plain).not.toContain("<script>");
  });

  it("computes reading time and excerpts accurately", () => {
    expect(computeReadingTime("")).toBe(1);
    const words = Array.from({ length: 450 }, () => "word").join(" ");
    expect(computeReadingTime(words)).toBe(3);

    const longText =
      "Editorial software should prioritize clarity over visual noise. ".repeat(
        10,
      );
    const excerpt = createExcerpt(longText, 120);
    expect(excerpt.length).toBeLessThanOrEqual(122);
    expect(excerpt.endsWith("…")).toBe(true);
  });

  it("normalizes, deduplicates, and caps tags at 10", () => {
    const tags = normalizeTags([
      " TypeScript ",
      "typescript",
      "Web Design",
      "React!!",
      "",
      "a".repeat(45),
      "t1",
      "t2",
      "t3",
      "t4",
      "t5",
      "t6",
      "t7",
      "t8",
    ]);
    expect(tags).toEqual([
      "typescript",
      "web-design",
      "react",
      "t1",
      "t2",
      "t3",
      "t4",
      "t5",
      "t6",
      "t7",
    ]);
    expect(tags.length).toBe(10);
  });

  it("generates safe slugs and protects reserved route segments", () => {
    expect(slugifyTitle("Hello, World! 2026")).toBe("hello-world-2026");
    expect(slugifyTitle("mine")).toBe("mine-article");
    expect(slugifyTitle("write")).toBe("write-article");
    expect(slugifyTitle("   ")).toBe("post-article");
  });

  it("finds non-overlapping match ranges and segments plain text safely", () => {
    const ranges = findMatchRanges(
      "PostgreSQL Full-Text Search with PostgreSQL",
      "postgresql search",
    );
    expect(ranges.length).toBe(3);

    const segments = segmentTextByRanges("Hello PostgreSQL world", [
      { start: 6, end: 16 },
    ]);
    expect(segments).toEqual([
      { text: "Hello ", highlighted: false },
      { text: "PostgreSQL", highlighted: true },
      { text: " world", highlighted: false },
    ]);
  });

  it("builds centered search snippets from deep inside long articles", () => {
    const intro = "Introductory context about publishing systems. ".repeat(12);
    const body = `${intro}The specialized tsvector index speeds up ranking. More trailing notes.`;
    const { snippet, matches } = buildSearchSnippet(body, "tsvector", 120);
    expect(snippet).toContain("tsvector");
    expect(matches.length).toBeGreaterThan(0);
  });
});
