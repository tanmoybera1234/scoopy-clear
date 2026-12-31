export type HighlightTone = "confirmed" | "unclear";

export interface SourceSpan {
  id: string;
  start: number;
  end: number;
  tone: HighlightTone;
}

export interface TextSegment {
  text: string;
  span: SourceSpan | null;
}

/**
 * Safely locates a verbatim quote inside the original request (exact match first,
 * falling back to case-insensitive match if needed without inventing text).
 */
export function resolveSpan(
  originalText: string,
  id: string,
  quote: string,
  tone: HighlightTone,
  explicitStart?: number,
  explicitEnd?: number
): SourceSpan | null {
  if (!quote || !originalText) return null;

  if (
    typeof explicitStart === "number" &&
    typeof explicitEnd === "number" &&
    explicitStart >= 0 &&
    explicitEnd > explicitStart &&
    explicitEnd <= originalText.length
  ) {
    return { id, start: explicitStart, end: explicitEnd, tone };
  }

  const exactIdx = originalText.indexOf(quote);
  if (exactIdx !== -1) {
    return { id, start: exactIdx, end: exactIdx + quote.length, tone };
  }

  const lowerIdx = originalText.toLowerCase().indexOf(quote.toLowerCase());
  if (lowerIdx !== -1) {
    return { id, start: lowerIdx, end: lowerIdx + quote.length, tone };
  }

  return null;
}

/**
 * Splits text into non-overlapping segments for safe React rendering.
 * When spans overlap, the currently active/selected span wins; otherwise
 * shorter specific spans take precedence inside wider enclosing spans.
 */
export function buildTextSegments(
  originalText: string,
  spans: SourceSpan[],
  activeId: string | null
): TextSegment[] {
  if (!originalText) return [];
  const validSpans = spans.filter(
    (s) => s.start >= 0 && s.end > s.start && s.end <= originalText.length
  );
  if (validSpans.length === 0) {
    return [{ text: originalText, span: null }];
  }

  // Collect boundary points
  const points = new Set<number>([0, originalText.length]);
  for (const s of validSpans) {
    points.add(s.start);
    points.add(s.end);
  }
  const sorted = Array.from(points).sort((a, b) => a - b);

  const segments: TextSegment[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const segStart = sorted[i];
    const segEnd = sorted[i + 1];
    if (segStart === segEnd) continue;

    const covering = validSpans.filter(
      (s) => s.start <= segStart && s.end >= segEnd
    );

    let chosen: SourceSpan | null = null;
    if (covering.length > 0) {
      const activeMatch = activeId
        ? covering.find((s) => s.id === activeId)
        : undefined;
      if (activeMatch) {
        chosen = activeMatch;
      } else {
        // Prefer shortest (most specific) enclosing span; tie-break unclear over confirmed
        chosen = [...covering].sort((a, b) => {
          const lenDiff = a.end - a.start - (b.end - b.start);
          if (lenDiff !== 0) return lenDiff;
          if (a.tone === b.tone) return 0;
          return a.tone === "unclear" ? -1 : 1;
        })[0];
      }
    }

    const slice = originalText.slice(segStart, segEnd);
    const prev = segments[segments.length - 1];
    if (prev && prev.span?.id === chosen?.id && prev.span?.tone === chosen?.tone) {
      prev.text += slice;
    } else {
      segments.push({ text: slice, span: chosen });
    }
  }

  return segments;
}
