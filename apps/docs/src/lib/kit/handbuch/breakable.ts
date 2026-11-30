/**
 * Where a path, an import line or an inline code span may break.
 *
 * Round 1 offered a <wbr> after every `/` and `-`; round 2 added one before a
 * file's extension. The browser takes the LAST break that fits, so a line
 * that overflowed by a few characters broke before the extension
 * (`…/DecisionBand` ⏎ `.test.ts`) or after a hyphen, which reads as
 * hyphenation (`close-` ⏎ `button`, `bg-` ⏎ `destructive/10`).
 *
 * Now a piece of code breaks only between path segments (after `/`) and at
 * its own spaces. Each segment is kept whole (`nowrap`) unless it alone is
 * longer than `LONG_SEGMENT` characters, which would overflow a phone's line;
 * such a segment is left to the browser as the last resort. A span of at most
 * `SHORT_CODE` characters without a `/` is kept whole altogether; one with a
 * `/` still breaks there, or `layout/PageHeader.svelte` overran a table
 * column into its neighbour.
 *
 * A compound attribute selector breaks between its brackets.
 *
 * A source citation also breaks between the file and its line numbers
 * (`a-long-file-name.svelte:` ⏎ `380-394`): at 34 characters such a
 * citation was one nowrap piece, 18px wider than a list item on a 320 page.
 *
 * Shared by the Svelte blocks (CodeText.svelte) and the MDX pages
 * (apps/docs/.storybook/remark-code-breaks.ts), so a page and a block break the same way.
 */
export interface CodePiece {
  text: string;
  /** Keep this piece on one line. */
  nowrap: boolean;
  /** Offer a line break after this piece (a <wbr>). */
  breakAfter: boolean;
}

/** A segment longer than this may break inside itself (about a phone line at 12px mono). */
export const LONG_SEGMENT = 34;
/** Code up to this length without a `/` never breaks: `loading={false}`, `kit-story-coverage`. */
export const SHORT_CODE = 24;

export function codePieces(text: string): CodePiece[] {
  if (text.length <= SHORT_CODE && !/[\s/]/.test(text)) {
    return [{ text, nowrap: true, breakAfter: false }];
  }
  const pieces: CodePiece[] = [];
  for (const token of text.split(/(\s+)/)) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      pieces.push({ text: token, nowrap: false, breakAfter: false });
      continue;
    }
    // After a `/`, and after the `:` of a `file.ext:12` citation.
    // Between the brackets of a compound attribute selector too:
    // `[data-theme="aurora"]` ⏎ `[data-brand="yours"]` (the
    // selector ran 51 px past a 320 px screen as one nowrap piece).
    const segments = token.split(
      /(?<=\/)|(?<=\.[A-Za-z]+:)(?=\d)|(?<=\])(?=\[)/,
    );
    segments.forEach((seg, i) => {
      pieces.push({
        text: seg,
        nowrap: seg.length <= LONG_SEGMENT,
        breakAfter: i < segments.length - 1,
      });
    });
  }
  return pieces;
}
