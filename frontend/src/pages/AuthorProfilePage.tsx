import { Link, useParams, useSearchParams } from "react-router-dom";
import { useAuthorProfile } from "@/features/profile/hooks";
import { usePublishedPosts } from "@/features/posts/hooks";
import { parsePositivePage } from "@/lib/query-params";
import { isServiceError } from "@/services";
import { formatDate } from "@/lib/format";
import { PostCard } from "@/components/PostCard";
import { PaginationControls } from "@/components/PaginationControls";
import { PostListSkeleton, StateBlock } from "@/components/StateBlocks";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function AuthorProfilePage() {
  const { username } = useParams();
  const [sp, setSp] = useSearchParams();
  const page = parsePositivePage(sp.get("page"));
  const profile = useAuthorProfile(username);
  const posts = usePublishedPosts({ author: username, page, sort: "newest" });

  if (profile.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-5 py-20">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-4 w-1/4" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (profile.isError) {
    const notFound =
      isServiceError(profile.error) && profile.error.status === 404;
    return (
      <div className="px-5">
        <StateBlock
          eyebrow={notFound ? "Error 404" : "Connection"}
          title={
            notFound
              ? "No writer by that name."
              : "Could not load this profile."
          }
          body={
            notFound
              ? `There is no author @${username} on Fintell.`
              : "Please try again in a moment."
          }
          testId="state-author-error"
        >
          {!notFound && (
            <Button onClick={() => void profile.refetch()}>Retry</Button>
          )}
          <Button asChild variant="outline">
            <Link to="/">Browse articles</Link>
          </Button>
        </StateBlock>
      </div>
    );
  }
  const a = profile.data!;
  const totalPages = Math.max(1, Math.ceil((posts.data?.count ?? 0) / 12));
  return (
    <div className="mx-auto max-w-3xl px-5 sm:px-8">
      <header className="animate-rise border-b py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
          Author
        </p>
        <h1
          className="mt-4 font-display text-5xl font-medium tracking-tight"
          data-testid="text-author-name"
        >
          {a.display_name || a.username}
        </h1>
        <p
          className="mt-2 text-muted-foreground"
          data-testid="text-author-username"
        >
          @{a.username}
        </p>
        {a.bio && (
          <p
            className="mt-6 max-w-2xl font-display text-xl leading-relaxed"
            data-testid="text-author-bio"
          >
            {a.bio}
          </p>
        )}
        <dl className="mt-8 flex gap-10 text-sm">
          <div>
            <dt className="text-muted-foreground">Member since</dt>
            <dd className="mt-1 font-medium">{formatDate(a.created_at)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Published</dt>
            <dd
              className="mt-1 font-mono font-medium"
              data-testid="text-published-count"
            >
              {a.published_count}{" "}
              {a.published_count === 1 ? "article" : "articles"}
            </dd>
          </div>
        </dl>
      </header>
      <section aria-label="Published articles" className="pb-16">
        {posts.isLoading ? (
          <PostListSkeleton count={3} />
        ) : posts.isError ? (
          <StateBlock title="Articles failed to load.">
            <Button onClick={() => void posts.refetch()}>Retry</Button>
          </StateBlock>
        ) : (posts.data?.results.length ?? 0) === 0 ? (
          <StateBlock
            title="Nothing published yet."
            body="This writer's drafts are still in the drawer."
            testId="state-author-empty"
          />
        ) : (
          <div className="divide-y">
            {posts.data!.results.map((p) => (
              <PostCard key={p.id} post={p} hideAuthor />
            ))}
          </div>
        )}
        <PaginationControls
          page={page}
          totalPages={totalPages}
          onPageChange={(p) => setSp(p > 1 ? { page: String(p) } : {})}
        />
      </section>
    </div>
  );
}
