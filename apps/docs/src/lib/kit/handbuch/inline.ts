/**
 * Markdown-lite for one line of page text written in a story's parameters or
 * a page's chapter 03: `code` spans become code, **bold** loses its stars.
 * Anything richer belongs in MDX, not in a string.
 */
export interface InlinePart {
  code: boolean;
  text: string;
}

export function inlineParts(text: string): InlinePart[] {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .split(/(`[^`]+`)/)
    .filter(Boolean)
    .map((p) =>
      p.startsWith("`") && p.endsWith("`")
        ? { code: true, text: p.slice(1, -1) }
        : { code: false, text: p },
    );
}
