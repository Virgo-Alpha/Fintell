import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

function pageList(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current - 1, current, current + 1]);
  const pages = [...set]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1]! > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

export function PaginationControls({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const btn =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-md px-3 text-sm transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <nav
      aria-label="Pagination"
      className="mt-12 flex items-center justify-center gap-1 border-t pt-8"
      data-testid="pagination"
    >
      <button
        type="button"
        className={btn}
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        data-testid="button-page-prev"
      >
        <ChevronLeft className="mr-1 h-4 w-4" /> Previous
      </button>
      <ul className="flex items-center gap-1">
        {pageList(page, totalPages).map((p, i) =>
          p === "gap" ? (
            <li
              key={`gap-${i}`}
              className="px-2 text-muted-foreground"
              aria-hidden="true"
            >
              …
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  btn,
                  "font-mono tabular-nums",
                  p === page &&
                    "bg-foreground text-background hover:bg-foreground",
                )}
                onClick={() => onPageChange(p)}
                data-testid={`button-page-${p}`}
              >
                {p}
              </button>
            </li>
          ),
        )}
      </ul>
      <button
        type="button"
        className={btn}
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        data-testid="button-page-next"
      >
        Next <ChevronRight className="ml-1 h-4 w-4" />
      </button>
    </nav>
  );
}
