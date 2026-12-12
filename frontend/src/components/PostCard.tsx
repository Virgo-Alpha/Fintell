import { Link } from "react-router-dom";
import type { PostSummary } from "@/services";
import { HighlightedText } from "@/components/HighlightedText";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PostCard({
  post,
  view = "list",
  searching = false,
  hideAuthor = false,
}: {
  post: PostSummary;
  view?: "list" | "grid";
  searching?: boolean;
  hideAuthor?: boolean;
}) {
  const body = searching && post.snippet ? post.snippet : post.excerpt;
  const bodyRanges =
    searching && post.snippet ? post.snippet_matches : undefined;
  const titleRanges = searching ? post.title_matches : undefined;
  const date = formatDate(post.published_at ?? post.created_at);
  return (
    <article
      className={cn(
        "group relative",
        view === "list"
          ? "py-9"
          : "flex h-full flex-col rounded-lg border bg-card p-6 transition-colors hover:border-foreground/25",
      )}
      data-testid={`card-post-${post.slug}`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        {!hideAuthor && (
          <>
            <Link
              to={`/authors/${post.author.username}`}
              className="relative z-10 font-medium text-foreground hover:text-primary"
              data-testid={`link-author-${post.slug}`}
            >
              {post.author.display_name || post.author.username}
            </Link>
            <span aria-hidden="true">·</span>
          </>
        )}
        <time dateTime={post.published_at ?? post.created_at}>{date}</time>
      </div>
      <h2
        className={cn(
          "font-display font-medium leading-tight tracking-tight text-balance",
          view === "list" ? "text-[1.75rem] sm:text-3xl" : "text-2xl",
        )}
      >
        <Link
          to={`/posts/${post.slug}`}
          className="decoration-primary/50 underline-offset-4 group-hover:underline"
          data-testid={`link-post-${post.slug}`}
        >
          <HighlightedText text={post.title} ranges={titleRanges} />
        </Link>
      </h2>
      {body && (
        <p
          className={cn(
            "mt-3 font-display text-lg leading-relaxed text-muted-foreground",
            view === "grid" && "line-clamp-4 flex-1",
          )}
          data-testid={`text-excerpt-${post.slug}`}
        >
          <HighlightedText text={body} ranges={bodyRanges} />
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="font-mono text-xs text-muted-foreground">
          {post.reading_time_minutes} min read
        </span>
        {post.tags.map((tag) => (
          <Link
            key={tag}
            to={`/?tag=${encodeURIComponent(tag)}`}
            className="relative z-10 text-muted-foreground hover:text-primary"
            data-testid={`link-tag-${post.slug}-${tag}`}
          >
            #{tag}
          </Link>
        ))}
      </div>
    </article>
  );
}
