import { useRef, type ReactNode } from "react";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
} from "lucide-react";

type Action = {
  label: string;
  icon: ReactNode;
  apply: (sel: string) => { text: string; select?: [number, number] };
};

const linePrefix =
  (prefix: string | ((i: number) => string)) => (sel: string) => {
    const lines = (sel || "Text").split("\n");
    const text = lines
      .map((l, i) => (typeof prefix === "string" ? prefix : prefix(i)) + l)
      .join("\n");
    return { text };
  };

const ACTIONS: Action[] = [
  {
    label: "Bold",
    icon: <Bold />,
    apply: (s) => ({
      text: `**${s || "bold text"}**`,
      select: [2, 2 + (s || "bold text").length],
    }),
  },
  {
    label: "Italic",
    icon: <Italic />,
    apply: (s) => ({
      text: `_${s || "italic text"}_`,
      select: [1, 1 + (s || "italic text").length],
    }),
  },
  { label: "Heading 2", icon: <Heading2 />, apply: linePrefix("## ") },
  { label: "Heading 3", icon: <Heading3 />, apply: linePrefix("### ") },
  { label: "Blockquote", icon: <Quote />, apply: linePrefix("> ") },
  { label: "Unordered List", icon: <List />, apply: linePrefix("- ") },
  {
    label: "Ordered List",
    icon: <ListOrdered />,
    apply: linePrefix((i) => `${i + 1}. `),
  },
  {
    label: "Link",
    icon: <Link2 />,
    apply: (s) => ({
      text: `[${s || "link text"}](https://)`,
      select: [(s || "link text").length + 3, (s || "link text").length + 11],
    }),
  },
];

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  id?: string;
}

export function MarkdownEditor({
  value,
  onChange,
  onBlur,
  invalid,
  id,
}: MarkdownEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const run = (action: Action) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: start, selectionEnd: end } = el;
    const selected = value.slice(start, end);
    const result = action.apply(selected);
    const next = value.slice(0, start) + result.text + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const [a, b] = result.select ?? [result.text.length, result.text.length];
      el.setSelectionRange(start + a, start + b);
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex flex-wrap gap-0.5 border-b pb-2"
      >
        {ACTIONS.map((a) => (
          <button
            key={a.label}
            type="button"
            aria-label={a.label}
            title={a.label}
            onClick={() => run(a)}
            className="rounded p-2 text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:h-4 [&_svg]:w-4"
            data-testid={`button-format-${a.label.toLowerCase().replace(/\s+/g, "-")}`}
          >
            {a.icon}
          </button>
        ))}
      </div>
      <textarea
        id={id}
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid || undefined}
        aria-label="Article content (Markdown)"
        placeholder="Tell your story in Markdown…"
        className="mt-3 min-h-[460px] w-full flex-1 resize-y bg-transparent font-mono text-[0.92rem] leading-7 outline-none placeholder:text-muted-foreground/60"
        data-testid="input-content"
      />
    </div>
  );
}
