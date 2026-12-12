import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PenLine, Search } from "lucide-react";
import {
  useDeletePost,
  useMyPosts,
  usePublishPost,
  useUnpublishPost,
} from "@/features/posts/hooks";
import { parseMyPostsParams, serializeMyPostsParams } from "@/lib/query-params";
import type { MyPostsQuery, PostStatus, PostSummary } from "@/services";
import { formatDate } from "@/lib/format";
import { PaginationControls } from "@/components/PaginationControls";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PostListSkeleton, StateBlock } from "@/components/StateBlocks";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const TABS: { label: string; value: PostStatus | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Drafts", value: "draft" },
  { label: "Published", value: "published" },
];

export default function MyPostsPage() {
  const [sp, setSp] = useSearchParams();
  const query = useMemo(() => parseMyPostsParams(sp), [sp]);
  const [input, setInput] = useState(query.q ?? "");
  const [prevUrlQ, setPrevUrlQ] = useState(query.q ?? "");

  if ((query.q ?? "") !== prevUrlQ) {
    setPrevUrlQ(query.q ?? "");
    setInput(query.q ?? "");
  }

  const { toast } = useToast();
  const posts = useMyPosts(query);
  const publish = usePublishPost();
  const unpublish = useUnpublishPost();
  const del = useDeletePost();
  const [confirm, setConfirm] = useState<{
    kind: "delete" | "unpublish";
    post: PostSummary;
  } | null>(null);

  const update = useCallback(
    (patch: Partial<MyPostsQuery>, resetPage = true) => {
      const next = { ...query, ...patch };
      if (resetPage) next.page = 1;
      setSp(serializeMyPostsParams(next));
    },
    [query, setSp],
  );

  useEffect(() => {
    const t = input.trim();
    if (t === (query.q ?? "")) return;
    const id = window.setTimeout(() => update({ q: t || undefined }), 250);
    return () => window.clearTimeout(id);
  }, [input, query.q, update]);

  const err = (e: unknown) =>
    e instanceof Error ? e.message : "Something went wrong.";
  const busy = publish.isPending || unpublish.isPending || del.isPending;
  const totalPages = Math.max(1, Math.ceil((posts.data?.count ?? 0) / 12));

  const runConfirm = () => {
    if (!confirm) return;
    const { kind, post } = confirm;
    const opts = {
      onSuccess: () => {
        setConfirm(null);
        toast({
          title: kind === "delete" ? "Article deleted" : "Moved to drafts",
        });
      },
      onError: (e: unknown) =>
        toast({
          title: "Action failed",
          description: err(e),
          variant: "destructive",
        }),
    };
    if (kind === "delete") del.mutate(post.slug, opts);
    else unpublish.mutate(post.slug, opts);
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
            Your desk
          </p>
          <h1 className="mt-3 font-display text-5xl font-medium tracking-tight">
            My Posts
          </h1>
        </div>
        <Button asChild data-testid="link-new-post">
          <Link to="/write">
            <PenLine className="h-4 w-4" />
            New article
          </Link>
        </Button>
      </header>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label="Filter by status"
          className="flex gap-1"
        >
          {TABS.map((t) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={query.status === t.value}
              onClick={() => update({ status: t.value })}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm",
                query.status === t.value
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-accent",
              )}
              data-testid={`tab-status-${t.label.toLowerCase()}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative sm:ml-auto sm:w-64">
          <label htmlFor="mine-search" className="sr-only">
            Search your posts
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="mine-search"
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search your posts"
            className="h-9 w-full rounded-md border bg-transparent pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            data-testid="input-search-mine"
          />
        </div>
      </div>

      <div className="mt-4">
        {posts.isLoading ? (
          <PostListSkeleton count={4} />
        ) : posts.isError ? (
          <StateBlock title="Could not load your posts." testId="state-error">
            <Button
              onClick={() => void posts.refetch()}
              data-testid="button-retry"
            >
              Retry
            </Button>
          </StateBlock>
        ) : (posts.data?.results.length ?? 0) === 0 ? (
          query.q || query.status ? (
            <StateBlock
              title="No posts match."
              body="Try another filter or search term."
              testId="state-no-results"
            >
              <Button
                variant="outline"
                onClick={() => {
                  setInput("");
                  setSp(new URLSearchParams());
                }}
                data-testid="button-clear-filters"
              >
                Clear filters
              </Button>
            </StateBlock>
          ) : (
            <StateBlock
              eyebrow="Blank page"
              title="You have not written anything yet."
              body="Start a draft. Nobody sees it until you publish."
              testId="state-empty"
            >
              <Button asChild>
                <Link to="/write">Start writing</Link>
              </Button>
            </StateBlock>
          )
        ) : (
          <ul className="divide-y">
            {posts.data!.results.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-4 py-7 sm:flex-row sm:items-start"
                data-testid={`row-post-${p.slug}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span
                      className={cn(
                        "rounded-sm px-2 py-0.5 font-mono uppercase tracking-wider",
                        p.status === "draft"
                          ? "bg-primary/10 text-primary"
                          : "bg-secondary text-secondary-foreground",
                      )}
                      data-testid={`status-${p.slug}`}
                    >
                      {p.status === "draft" ? "Draft" : "Published"}
                    </span>
                    <span className="text-muted-foreground">
                      {p.status === "published" && p.published_at
                        ? `Published ${formatDate(p.published_at)}`
                        : `Updated ${formatDate(p.updated_at)}`}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {p.reading_time_minutes} min
                    </span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-medium leading-snug">
                    <Link
                      to={`/posts/${p.slug}`}
                      className="hover:text-primary"
                    >
                      {p.title}
                    </Link>
                  </h2>
                  {p.tags.length > 0 && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {p.tags.map((t) => `#${t}`).join("  ")}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1 sm:justify-end">
                  <Button asChild size="sm" variant="ghost">
                    <Link
                      to={`/posts/${p.slug}`}
                      data-testid={`link-view-${p.slug}`}
                    >
                      View
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link
                      to={`/posts/${p.slug}/edit`}
                      data-testid={`link-edit-${p.slug}`}
                    >
                      Edit
                    </Link>
                  </Button>
                  {p.status === "draft" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      data-testid={`button-publish-${p.slug}`}
                      onClick={() =>
                        publish.mutate(p.slug, {
                          onSuccess: () => toast({ title: "Published" }),
                          onError: (e) =>
                            toast({
                              title: "Publish failed",
                              description: err(e),
                              variant: "destructive",
                            }),
                        })
                      }
                    >
                      Publish
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setConfirm({ kind: "unpublish", post: p })}
                      data-testid={`button-unpublish-${p.slug}`}
                    >
                      Unpublish
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={busy}
                    onClick={() => setConfirm({ kind: "delete", post: p })}
                    data-testid={`button-delete-${p.slug}`}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!posts.isLoading && (
        <PaginationControls
          page={query.page ?? 1}
          totalPages={totalPages}
          onPageChange={(page) => update({ page }, false)}
        />
      )}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={
          confirm?.kind === "delete"
            ? "Delete this article?"
            : "Unpublish this article?"
        }
        description={
          confirm?.kind === "delete"
            ? `"${confirm.post.title}" will be permanently removed.`
            : `"${confirm?.post.title ?? ""}" will return to your drafts.`
        }
        confirmLabel={confirm?.kind === "delete" ? "Delete" : "Unpublish"}
        destructive={confirm?.kind === "delete"}
        pending={del.isPending || unpublish.isPending}
        onConfirm={runConfirm}
      />
    </div>
  );
}
