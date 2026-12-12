import { describe, expect, it } from "vitest";
import {
  parseMyPostsParams,
  parsePostListParams,
  serializeMyPostsParams,
  serializePostListParams,
} from "@/lib/query-params";

describe("query parameter mapping", () => {
  it("defaults sort to newest without search and relevance with search", () => {
    const browse = parsePostListParams(new URLSearchParams());
    expect(browse).toEqual({
      q: undefined,
      tag: undefined,
      author: undefined,
      sort: "newest",
      page: 1,
    });

    const search = parsePostListParams(new URLSearchParams("q=csrf"));
    expect(search.sort).toBe("relevance");
    expect(search.q).toBe("csrf");
  });

  it("parses and serializes filters, explicit sort, and pagination", () => {
    const parsed = parsePostListParams(
      new URLSearchParams(
        "q=react&tag=Frontend&author=elena_vance&sort=oldest&page=2",
      ),
    );
    expect(parsed).toEqual({
      q: "react",
      tag: "frontend",
      author: "elena_vance",
      sort: "oldest",
      page: 2,
    });

    const serialized = serializePostListParams(parsed);
    expect(serialized.get("q")).toBe("react");
    expect(serialized.get("tag")).toBe("frontend");
    expect(serialized.get("author")).toBe("elena_vance");
    expect(serialized.get("sort")).toBe("oldest");
    expect(serialized.get("page")).toBe("2");

    // Omits default sort and page=1
    const clean = serializePostListParams({ sort: "newest", page: 1 });
    expect(clean.toString()).toBe("");
  });

  it("handles invalid page and sort values gracefully", () => {
    const parsed = parsePostListParams(
      new URLSearchParams("sort=invalid&page=-3"),
    );
    expect(parsed.sort).toBe("newest");
    expect(parsed.page).toBe(1);
  });

  it("parses and serializes my-posts query params", () => {
    const parsed = parseMyPostsParams(
      new URLSearchParams("status=draft&q=notes&sort=oldest&page=3"),
    );
    expect(parsed).toEqual({
      status: "draft",
      q: "notes",
      sort: "oldest",
      page: 3,
    });

    const serialized = serializeMyPostsParams(parsed);
    expect(serialized.toString()).toBe(
      "status=draft&q=notes&sort=oldest&page=3",
    );
  });
});
