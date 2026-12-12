import { segmentTextByRanges } from "@/lib/markdown";
import type { MatchRange } from "@/services";

export function HighlightedText({
  text,
  ranges,
}: {
  text: string;
  ranges?: MatchRange[] | null;
}) {
  const segments = segmentTextByRanges(text, ranges ?? undefined);
  return (
    <>
      {segments.map((seg, i) =>
        seg.highlighted ? (
          <mark key={i} className="fintell-mark">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}
