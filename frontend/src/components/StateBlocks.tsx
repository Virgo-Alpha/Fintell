import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function StateBlock({
  eyebrow,
  title,
  body,
  children,
  testId,
}: {
  eyebrow?: string;
  title: string;
  body?: ReactNode;
  children?: ReactNode;
  testId?: string;
}) {
  return (
    <div
      className="animate-rise mx-auto max-w-xl py-20 text-center"
      data-testid={testId}
    >
      {eyebrow && (
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-primary">
          {eyebrow}
        </p>
      )}
      <h2 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
        {title}
      </h2>
      {body && <p className="mt-4 text-muted-foreground">{body}</p>}
      {children && (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {children}
        </div>
      )}
    </div>
  );
}

export function PostListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading articles"
      className="divide-y"
      data-testid="skeleton-posts"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3 py-8">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}
