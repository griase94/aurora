/**
 * A text with every moved `file:line` replaced by where those lines are now.
 *
 * Pure, with the map as an argument, so it imports no dataset: the Svelte
 * blocks call it through `currentCitation` (data/citations.ts, which holds the
 * eager map) and the React doc blocks call it with the map they loaded lazily
 * (.storybook/blocks/data.ts).
 */
export function rewriteCitationText(
  text: string,
  moved: Record<string, string> | null | undefined,
): string {
  if (!moved) return text;
  let out = text;
  for (const [was, now] of Object.entries(moved)) {
    if (out.includes(was)) out = out.split(was).join(now);
  }
  return out;
}
