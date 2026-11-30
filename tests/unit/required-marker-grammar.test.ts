/**
 * One required/optional grammar (FieldGroup): a required field draws
 * nothing, an optional one carries the quiet word „optional" beside its label.
 * The public Auslage form once showed „Betrag *" beside
 * „Wofür optional", two grammars on one screen.
 *
 * This refuses a drawn asterisk (`>*<` / `> * <` as element text) in any
 * Svelte file of the source trees (the kit's packages, and an application's
 * `src/` where there is one). The files still drawing one belong to other wave-2
 * lanes; each row names its owner and leaves when that lane migrates it. A
 * row whose file no longer draws an asterisk fails too, so the list only
 * shrinks.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceDirs } from "./helpers/source-dirs";

const ALLOWED: Record<string, string> = {
  // The Do/Don't page's "Don't" specimen draws the old grammar on purpose.
  "packages/svelte/src/lib/components/ui/field-group/FieldGroup.stories.svelte":
    "The second design pass (Don't)",
  // The forms drew theirs beside FieldGroups that draw none; the FieldGroup
  // change stripped them at every call site (two grammars on one screen
  // until then).
};

/**
 * A drawn asterisk: a `*` that is the last glyph before a tag, after a tag
 * boundary, a space or a no-break space (`&nbsp;`, `&#160;`, U+00A0). Round 2
 * missed BelegUpload's `Begründung<span>&nbsp;*</span>`: the old pattern
 * allowed only `\s` around the star, and `&nbsp;` is not whitespace in source.
 */
const SPACE = String.raw`(?:\s|&nbsp;|&#160;|\u00a0)`;
export const ASTERISK = new RegExp(
  String.raw`(?:>|${SPACE})${SPACE}*\*${SPACE}*<`,
);

function svelteFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...svelteFiles(p));
    else if (p.endsWith(".svelte")) out.push(p);
  }
  return out;
}

/** Markup only: comments and script blocks may quote the old grammar. */
function markup(src: string): string {
  return src
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

describe("the asterisk pattern itself", () => {
  it.each([
    ["a bare star", "<span>*</span>"],
    ["a spaced star", "<span> * </span>"],
    [
      "a no-break space entity",
      'Begründung<span aria-hidden="true">&nbsp;*</span>',
    ],
    ["a numeric no-break space", "Name<span>&#160;*</span>"],
    ["a literal U+00A0", "Name<span>\u00a0*</span>"],
    ["a star at the end of label text", "<label>Adresse *</label>"],
  ])("catches %s", (_name, src) => {
    expect(ASTERISK.test(src)).toBe(true);
  });

  it.each([
    ["arithmetic in an expression", "<span>{count * 2}</span>"],
    ["a star inside a word", "<span>Sternchen*innen</span>"],
    ["the optional word", '<span data-slot="field-optional">optional</span>'],
  ])("lets %s through", (_name, src) => {
    expect(ASTERISK.test(src)).toBe(false);
  });
});

describe("required/optional grammar", () => {
  const root = process.cwd();
  const files = sourceDirs(root)
    .flatMap((d) => svelteFiles(d))
    .map((f) => relative(root, f));

  it("no Svelte file outside the owner list draws a required asterisk", () => {
    const offenders = files.filter(
      (f) => !(f in ALLOWED) && ASTERISK.test(markup(readFileSync(f, "utf8"))),
    );
    expect(
      offenders,
      "draw nothing for required; FieldGroup `optional` for optional",
    ).toEqual([]);
  });

  it("every owner-list row still draws one (migrated rows leave the list)", () => {
    const stale = Object.keys(ALLOWED).filter(
      (f) => !ASTERISK.test(markup(readFileSync(f, "utf8"))),
    );
    expect(stale).toEqual([]);
  });
});
