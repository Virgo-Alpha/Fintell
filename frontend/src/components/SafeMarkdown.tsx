import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { sanitizeUrl } from "@/lib/markdown";
import { cn } from "@/lib/utils";

const components: Components = {
  a: ({ href, children }) => {
    const safe = sanitizeUrl(href);
    if (!safe) return <span className="text-muted-foreground">{children}</span>;
    const external = /^(https?:|mailto:)/i.test(safe);
    return (
      <a
        href={safe}
        className="text-primary underline decoration-primary/40 underline-offset-[3px] hover:decoration-primary"
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  },
  img: ({ alt }) => (
    <span className="my-2 inline-block rounded border border-dashed px-2 py-0.5 font-sans text-xs text-muted-foreground">
      Image omitted{alt ? `: ${alt}` : ""}
    </span>
  ),
  h1: ({ children }) => (
    <h2 className="mt-12 mb-4 font-sans text-3xl font-semibold tracking-tight">
      {children}
    </h2>
  ),
  h2: ({ children }) => (
    <h2 className="mt-12 mb-4 font-sans text-2xl font-semibold tracking-tight">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-10 mb-3 font-sans text-xl font-semibold tracking-tight">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-8 mb-2 font-sans text-lg font-semibold">{children}</h4>
  ),
  p: ({ children }) => <p className="my-6">{children}</p>,
  blockquote: ({ children }) => (
    <blockquote className="my-8 border-l-2 border-primary pl-6 italic text-foreground/80">
      {children}
    </blockquote>
  ),
  ul: ({ children }) => (
    <ul className="my-6 list-disc space-y-2 pl-6 marker:text-primary">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-6 list-decimal space-y-2 pl-6 marker:font-sans marker:text-sm marker:text-muted-foreground">
      {children}
    </ol>
  ),
  hr: () => (
    <hr className="my-12 border-0 text-center before:text-muted-foreground before:tracking-[1em] before:content-['***']" />
  ),
  code: ({ className, children }) => {
    const isBlock =
      /language-/.test(className ?? "") || String(children).includes("\n");
    if (isBlock)
      return <code className={cn("font-mono", className)}>{children}</code>;
    return (
      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.82em]">
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-8 overflow-x-auto rounded-md border bg-muted/60 p-5 font-mono text-[0.82rem] leading-relaxed">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="my-8 overflow-x-auto">
      <table className="w-full border-collapse font-sans text-sm">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b-2 border-foreground/20 px-3 py-2 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b px-3 py-2 align-top">{children}</td>
  ),
};

export function SafeMarkdown({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "font-display text-[1.2rem] leading-[1.75] text-foreground/90 [&>*:first-child]:mt-0",
        className,
      )}
      data-testid="markdown-body"
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
        skipHtml
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
