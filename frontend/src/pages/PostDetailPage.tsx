import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import {
  useDeletePost,
  usePostDetail,
  usePublishPost,
  useUnpublishPost,
} from "@/features/posts/hooks";
import { useAuth } from "@/features/auth/AuthContext";
import { isServiceError } from "@/services";
import { formatDate } from "@/lib/format";
import { SafeMarkdown } from "@/components/SafeMarkdown";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StateBlock } from "@/components/StateBlocks";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

export default function PostDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const post = usePostDetail(slug);
  const publish = usePublishPost();
  const unpublish = useUnpublishPost();
  const del = useDeletePost();
  const [confirm, setConfirm] = useState<"delete" | "unpublish" | null>(null);

  const errMsg = (e: unknown) =>
    e instanceof Error ? e.message : "Something went wrong.";

  if (post.isLoading) {
    return (
      <div
        className="mx-auto max-w-[44rem] space-y-5 px-5 py-20"
        aria-busy="true"
        data-testid="skeleton-post"
      >
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-2/3" />
        <div className="space-y-3 pt-10">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (post.isError) {
    const status = isServiceError(post.error) ? post.error.status : 0;
    const props =
      status === 403
        ? {
            eyebrow: "Private draft",
            title: "This draft is not public yet.",
            body: isAuthenticated
              ? "Only its author can read it before publication."
              : "If you wrote it, sign in to continue.",
          }
        : status === 404
          ? {
              eyebrow: "Error 404",
              title: "This article is gone.",
              body: "It may have been unpublished, deleted, or the link is wrong.",
            }
          : {
              eyebrow: "Connection",
              title: "We could not load this article.",
              body: "Check your connection and try again.",
            };
    return (
      <div className="px-5">
        <StateBlock
          {...props}
          testId={`state-post-error-${status || "network"}`}
        >
          {status === 0 && (
            <Button
              onClick={() => void post.refetch()}
              data-testid="button-retry"
            >
              Retry
            </Button>
          )}
          {status === 403 && !isAuthenticated && (
            <Button asChild>
              <Link to={`/login?next=${encodeURIComponent(`/posts/${slug}`)}`}>
                Sign in
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/">Back to articles</Link>
          </Button>
        </StateBlock>
      </div>
    );
  }

  const p = post.data!;
  const isOwner = user?.username === p.author.username;
  const isDraft = p.status === "draft";
  const busy = publish.isPending || unpublish.isPending || del.isPending;

  const doPublish = () =>
    publish.mutate(p.slug, {
      onSuccess: () =>
        toast({
          title: "Published",
          description: "Your article is now public.",
        }),
      onError: (e) =>
        toast({
          title: "Publish failed",
          description: errMsg(e),
          variant: "destructive",
        }),
    });
  const doUnpublish = () =>
    unpublish.mutate(p.slug, {
      onSuccess: () => {
        setConfirm(null);
        toast({ title: "Moved to drafts" });
      },
      onError: (e) =>
        toast({
          title: "Unpublish failed",
          description: errMsg(e),
          variant: "destructive",
        }),
    });
  const doDelete = () =>
    del.mutate(p.slug, {
      onSuccess: () => {
        setConfirm(null);
        toast({ title: "Article deleted" });
        navigate("/my-posts");
      },
      onError: (e) =>
        toast({
          title: "Delete failed",
          description: errMsg(e),
          variant: "destructive",
        }),
    });

  return (
    <article className="mx-auto max-w-[44rem] px-5 pb-24 pt-10 sm:pt-14">
      <Link
        to="/"
        className="mb-10 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        data-testid="link-back"
      >
        <ArrowLeft className="h-4 w-4" /> All articles
      </Link>

      {isOwner && isDraft && (
        <div
          className="mb-8 flex items-start gap-3 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm"
          role="note"
          data-testid="notice-draft"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            <strong className="font-semibold">Private preview.</strong> This
            draft is visible only to you. Publish it when it is ready for
            readers.
          </p>
        </div>
      )}

      <header className="animate-rise">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          {isDraft && (
            <span
              className="rounded-sm bg-primary px-2 py-0.5 font-mono text-[0.7rem] uppercase tracking-wider text-primary-foreground"
              data-testid="badge-draft"
            >
              Draft
            </span>
          )}
          {p.tags.map((t) => (
            <Link
              key={t}
              to={`/?tag=${encodeURIComponent(t)}`}
              className="font-mono text-xs uppercase tracking-[0.15em] text-primary hover:underline"
              data-testid={`link-tag-${t}`}
            >
              {t}
            </Link>
          ))}
        </div>
        <h1
          className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-balance sm:text-[3.4rem]"
          data-testid="text-post-title"
        >
          {p.title}
        </h1>
        <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 border-y py-4 text-sm text-muted-foreground">
          <Link
            to={`/authors/${p.author.username}`}
            className="font-medium text-foreground hover:text-primary"
            data-testid="link-post-author"
          >
            {p.author.display_name || p.author.username}
          </Link>
          <span aria-hidden="true">·</span>
          <span>
            {p.published_at ? (
              <>
                Published{" "}
                <time dateTime={p.published_at}>
                  {formatDate(p.published_at)}
                </time>
              </>
            ) : (
              <>Created {formatDate(p.created_at)}</>
            )}
          </span>
          {p.updated_at &&
            p.updated_at !== (p.published_at ?? p.created_at) && (
              <>
                <span aria-hidden="true">·</span>
                <span>Updated {formatDate(p.updated_at)}</span>
              </>
            )}
          <span aria-hidden="true">·</span>
          <span className="font-mono text-xs">
            {p.reading_time_minutes} min read
          </span>
        </div>
        {isOwner && (
          <div
            className="mt-4 flex flex-wrap gap-2"
            data-testid="owner-controls"
          >
            <Button asChild size="sm" variant="outline">
              <Link to={`/posts/${p.slug}/edit`} data-testid="link-edit">
                Edit
              </Link>
            </Button>
            {isDraft ? (
              <Button
                size="sm"
                onClick={doPublish}
                disabled={busy}
                data-testid="button-publish"
              >
                {publish.isPending ? "Publishing…" : "Publish"}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirm("unpublish")}
                disabled={busy}
                data-testid="button-unpublish"
              >
                Unpublish
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => setConfirm("delete")}
              disabled={busy}
              data-testid="button-delete"
            >
              Delete
            </Button>
          </div>
        )}
      </header>

      <div className="mt-12">
        {p.content.trim() ? (
          <SafeMarkdown content={p.content} />
        ) : (
          <p className="font-display text-lg italic text-muted-foreground">
            This draft has no content yet.
          </p>
        )}
      </div>

      <footer className="mt-16 border-t pt-8 text-sm text-muted-foreground">
        Written by{" "}
        <Link
          to={`/authors/${p.author.username}`}
          className="font-medium text-foreground hover:text-primary"
        >
          {p.author.display_name || p.author.username}
        </Link>
        .
      </footer>

      <ConfirmDialog
        open={confirm === "unpublish"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Unpublish this article?"
        description="It will return to your drafts and disappear from public listings until you publish again."
        confirmLabel="Unpublish"
        pending={unpublish.isPending}
        onConfirm={doUnpublish}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Delete this article?"
        description="This permanently removes the article. It cannot be undone."
        confirmLabel="Delete"
        destructive
        pending={del.isPending}
        onConfirm={doDelete}
      />
    </article>
  );
}
