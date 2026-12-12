import type {
  MyPostsQuery,
  PostListQuery,
  PostSort,
  PostStatus,
} from "@/services/contracts";

const VALID_SORTS = new Set<PostSort>(["relevance", "newest", "oldest"]);
const VALID_STATUSES = new Set<PostStatus>(["draft", "published"]);

export function parsePositivePage(raw: string | null): number {
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function parsePostListParams(
  searchParams: URLSearchParams,
): PostListQuery {
  const q = searchParams.get("q")?.trim() || undefined;
  const tag = searchParams.get("tag")?.trim().toLowerCase() || undefined;
  const author = searchParams.get("author")?.trim() || undefined;
  const rawSort = searchParams.get("sort") as PostSort | null;
  const defaultSort: PostSort = q ? "relevance" : "newest";
  const sort: PostSort =
    rawSort && VALID_SORTS.has(rawSort) ? rawSort : defaultSort;
  const page = parsePositivePage(searchParams.get("page"));

  return { q, tag, author, sort, page };
}

export function serializePostListParams(query: PostListQuery): URLSearchParams {
  const params = new URLSearchParams();
  const q = query.q?.trim();
  if (q) params.set("q", q);
  if (query.tag?.trim()) params.set("tag", query.tag.trim().toLowerCase());
  if (query.author?.trim()) params.set("author", query.author.trim());

  const defaultSort: PostSort = q ? "relevance" : "newest";
  if (query.sort && query.sort !== defaultSort) {
    params.set("sort", query.sort);
  }
  if (query.page && query.page > 1) {
    params.set("page", String(query.page));
  }
  return params;
}

export function parseMyPostsParams(
  searchParams: URLSearchParams,
): MyPostsQuery {
  const rawStatus = searchParams.get("status") as PostStatus | null;
  const status =
    rawStatus && VALID_STATUSES.has(rawStatus) ? rawStatus : undefined;
  const q = searchParams.get("q")?.trim() || undefined;
  const rawSort = searchParams.get("sort") as PostSort | null;
  const sort: PostSort =
    rawSort && VALID_SORTS.has(rawSort) ? rawSort : "newest";
  const page = parsePositivePage(searchParams.get("page"));

  return { status, q, sort, page };
}

export function serializeMyPostsParams(query: MyPostsQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q?.trim()) params.set("q", query.q.trim());
  if (query.sort && query.sort !== "newest") params.set("sort", query.sort);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  return params;
}
