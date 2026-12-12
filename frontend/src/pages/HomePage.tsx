import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LayoutGrid, List, Search, X } from "lucide-react";
import { usePublishedPosts, useTags } from "@/features/posts/hooks";
import {
  parsePostListParams,
  serializePostListParams,
} from "@/lib/query-params";
import type { PostListQuery, PostSort } from "@/services";
import { PostCard } from "@/components/PostCard";
import { PaginationControls } from "@/components/PaginationControls";
import { PostListSkeleton, StateBlock } from "@/components/StateBlocks";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;
const VIEW_KEY = "fintell:view_mode";
type ViewMode = "list" | "grid";

function readView(): ViewMode {
  try {
    return window.localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = useMemo(
    () => parsePostListParams(searchParams),
    [searchParams],
  );
  const [view, setView] = useState<ViewMode>(readView);
  const [input, setInput] = useState(query.q ?? "");
  const [prevUrlQ, setPrevUrlQ] = useState(query.q ?? "");

  if ((query.q ?? "") !== prevUrlQ) {
    setPrevUrlQ(query.q ?? "");
    setInput(query.q ?? "");
  }

  const update = useCallback(
    (patch: Partial<PostListQuery>, resetPage = true) => {
      const next: PostListQuery = { ...query, ...patch };
      if (resetPage) next.page = 1;
      if ("q" in patch && !("sort" in patch)) {
        next.sort = next.q ? "relevance" : "newest";
      }
      setSearchParams(serializePostListParams(next));
    },
    [query, setSearchParams],
  );

  useEffect(() => {
    const trimmed = input.trim();
    if (trimmed === (query.q ?? "")) return;
    const t = window.setTimeout(() => update({ q: trimmed || undefined }), 250);
    return () => window.clearTimeout(t);
  }, [input, query.q, update]);

  const changeView = (v: ViewMode) => {
    setView(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const posts = usePublishedPosts(query);
  const tags = useTags();
  const searching = Boolean(query.q);
  const hasFilters = Boolean(query.q || query.tag || query.author);
  const total = posts.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = query.page ?? 1;

  const clearAll = () => {
    setInput("");
    setSearchParams(new URLSearchParams());
  };

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <section className="animate-rise border-b py-14 sm:py-20">
        <p className="mb-5 font-mono text-xs uppercase tracking-[0.22em] text-primary">
          The Fintell Review
        </p>
        <h1 className="max-w-3xl font-display text-5xl font-medium leading-[1.02] tracking-tight text-balance sm:text-7xl">
          Long-form writing,{" "}
          <em className="text-primary">set in plain type.</em>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Essays and technical notes from people who revise. No thumbnails, no
          feeds engineered for outrage. Just the words.
        </p>
      </section>

      <div className="grid gap-12 py-10 lg:grid-cols-[1fr_260px]">
        <div className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <label htmlFor="home-search" className="sr-only">
                Search articles
              </label>
              <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="home-search"
                type="search"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Search titles and full text"
                className="h-11 w-full border-b border-input bg-transparent pl-7 pr-8 font-display text-xl outline-none placeholder:text-muted-foreground/70 focus:border-primary"
                data-testid="input-search"
              />
              {input && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setInput("")}
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                  data-testid="button-clear-search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={query.sort}
                onValueChange={(v) => update({ sort: v as PostSort })}
              >
                <SelectTrigger
                  className="h-9 w-[140px]"
                  aria-label="Sort articles"
                  data-testid="select-sort"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevance">Relevance</SelectItem>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="oldest">Oldest</SelectItem>
                </SelectContent>
              </Select>
              <div
                role="group"
                aria-label="View mode"
                className="flex rounded-md border p-0.5"
              >
                {(["list", "grid"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-label={v === "list" ? "List view" : "Grid view"}
                    aria-pressed={view === v}
                    onClick={() => changeView(v)}
                    className={cn(
                      "rounded p-1.5 text-muted-foreground",
                      view === v && "bg-foreground text-background",
                    )}
                    data-testid={`button-view-${v}`}
                  >
                    {v === "list" ? (
                      <List className="h-4 w-4" />
                    ) : (
                      <LayoutGrid className="h-4 w-4" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {hasFilters && (
            <div
              className="mt-5 flex flex-wrap items-center gap-2 text-sm"
              data-testid="active-filters"
            >
              {query.tag && (
                <button
                  type="button"
                  onClick={() => update({ tag: undefined })}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-primary"
                  data-testid="chip-tag"
                >
                  #{query.tag}{" "}
                  <X className="h-3 w-3" aria-label="Remove tag filter" />
                </button>
              )}
              {query.author && (
                <button
                  type="button"
                  onClick={() => update({ author: undefined })}
                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1"
                  data-testid="chip-author"
                >
                  by @{query.author}{" "}
                  <X className="h-3 w-3" aria-label="Remove author filter" />
                </button>
              )}
              {!posts.isLoading && (
                <span
                  className="font-mono text-xs text-muted-foreground"
                  data-testid="text-result-count"
                >
                  {total} {total === 1 ? "result" : "results"}
                </span>
              )}
              <button
                type="button"
                onClick={clearAll}
                className="ml-auto text-muted-foreground underline-offset-4 hover:underline"
                data-testid="button-clear-filters-inline"
              >
                Clear all
              </button>
            </div>
          )}

          <div className="mt-4">
            {posts.isLoading ? (
              <PostListSkeleton />
            ) : posts.isError ? (
              <StateBlock
                eyebrow="Connection"
                title="The press stalled."
                body="We could not load articles just now."
                testId="state-error"
              >
                <Button
                  onClick={() => void posts.refetch()}
                  data-testid="button-retry"
                >
                  Retry
                </Button>
              </StateBlock>
            ) : (posts.data?.results.length ?? 0) === 0 ? (
              hasFilters ? (
                <StateBlock
                  eyebrow="No matches"
                  title="Nothing fits that description."
                  body="Try fewer words, a different tag, or start fresh."
                  testId="state-no-results"
                >
                  <Button
                    variant="outline"
                    onClick={clearAll}
                    data-testid="button-clear-filters"
                  >
                    Clear filters
                  </Button>
                </StateBlock>
              ) : (
                <StateBlock
                  eyebrow="Blank page"
                  title="No articles published yet."
                  body="The first essay is waiting to be written."
                  testId="state-empty"
                >
                  <Button asChild>
                    <Link to="/write">Write the first one</Link>
                  </Button>
                </StateBlock>
              )
            ) : (
              <div
                className={cn(
                  view === "grid"
                    ? "grid gap-5 pt-4 sm:grid-cols-2"
                    : "divide-y",
                )}
                data-testid="list-posts"
              >
                {posts.data!.results.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    view={view}
                    searching={searching}
                  />
                ))}
              </div>
            )}
          </div>
          {!posts.isLoading && !posts.isError && (
            <PaginationControls
              page={page}
              totalPages={totalPages}
              onPageChange={(p) => {
                update({ page: p }, false);
                window.scrollTo({ top: 0 });
              }}
            />
          )}
        </div>

        <aside
          className="lg:sticky lg:top-24 lg:self-start"
          aria-label="Topics"
        >
          <h2 className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            Topics
          </h2>
          {tags.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading topics…</p>
          ) : tags.isError ? (
            <button
              type="button"
              className="text-sm text-primary"
              onClick={() => void tags.refetch()}
            >
              Retry loading topics
            </button>
          ) : (
            <ul className="flex flex-wrap gap-2" data-testid="list-tags">
              {tags.data?.results.map((t) => {
                const active = query.tag === t.name;
                return (
                  <li key={t.name}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        update({ tag: active ? undefined : t.name })
                      }
                      className={cn(
                        "rounded-full border px-3 py-1 text-sm transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "hover:border-foreground/40",
                      )}
                      data-testid={`button-tag-${t.name}`}
                    >
                      {t.name}{" "}
                      <span className="font-mono text-xs opacity-60">
                        {t.count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
