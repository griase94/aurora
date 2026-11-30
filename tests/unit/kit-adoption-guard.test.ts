/**
 * Two things the Kit already owns, guarded so the twelfth copy can't be born
 * (the spinner and the CTA). Both are the same failure mode: the primitive exists, the
 * callsite doesn't know, and the copy diverges in exactly one detail nobody
 * notices — one spinner was `mr-2 h-4 w-4`, another `size-4`, a third tinted
 * `text-pink-600`; one CTA had `min-h-11` without the `md:` release and
 * rendered 4px taller than the button beside it.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sourceDirs } from "./helpers/source-dirs";
import { itApp } from "./helpers/scan-roots";

const ROOT = process.cwd();

/** The hand-rolled spinner arc, verbatim in all twelve copies. */
const SPINNER_PATH = /M4 12a8 8 0 018-8/;

/**
 * A CTA rebuilt as a class chain: the page-CTA fill together with the
 * page-CTA height. Toolbar/row controls (TOOLBAR_CONTROL) and the Kit's own
 * `cta` size are what these callsites should be reaching for.
 */
const CTA_FILL = /bg-primary-strong\b/;
const CTA_GEOMETRY = /\bh-11\b/;

function classChains(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/class\s*=\s*"([^"]*)"/g)) out.push(m[1]!);
  for (const m of src.matchAll(/class\s*=\s*'([^']*)'/g)) out.push(m[1]!);
  for (const m of src.matchAll(/class\s*=\s*\{([\s\S]{0,900}?)\}/g))
    out.push(m[1]!);
  return out;
}

export function offendingCtaChains(src: string): string[] {
  return [
    ...new Set(
      classChains(src).filter(
        (chain) => CTA_FILL.test(chain) && CTA_GEOMETRY.test(chain),
      ),
    ),
  ];
}

function files(dir: string, exts: string[] = [".svelte"]): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    if (statSync(abs).isDirectory()) out.push(...files(abs, exts));
    else if (exts.some((ext) => entry.endsWith(ext))) out.push(abs);
  }
  return out;
}

describe("one spinner, from the Kit button", () => {
  it("nobody hand-copies the animate-spin SVG", () => {
    const offenders = sourceDirs(ROOT)
      .flatMap((d) => files(d))
      .filter((abs) => SPINNER_PATH.test(readFileSync(abs, "utf-8")))
      .map((abs) => relative(ROOT, abs));
    expect(
      offenders,
      "use <Button loading /> (or lucide LoaderCircle where there is no button) — twelve copies of one arc, each with its own size and margin",
    ).toEqual([]);
  });

  it("the detector fires (self-test)", () => {
    expect(SPINNER_PATH.test('<path d="M4 12a8 8 0 018-8v8z" />')).toBe(true);
    expect(SPINNER_PATH.test('<LoaderCircle class="animate-spin" />')).toBe(
      false,
    );
  });
});

describe("one CTA geometry, from Button size='cta'", () => {
  it("no callsite rebuilds the page CTA as a class chain", () => {
    const offenders = sourceDirs(ROOT)
      .flatMap((d) => files(d))
      .filter(
        (abs) =>
          !relative(ROOT, abs).startsWith(
            "packages/svelte/src/lib/components/ui/",
          ),
      )
      .flatMap((abs) =>
        offendingCtaChains(readFileSync(abs, "utf-8")).map(
          (chain) => `${relative(ROOT, abs)}: ${chain.slice(0, 100)}`,
        ),
      );
    expect(
      offenders,
      'use <Button size="cta"> (or size="row" in a head or toolbar) — a hand-built CTA is one `md:min-h-10` away from standing 4px taller than the control beside it',
    ).toEqual([]);
  });

  it("the detector separates a CTA chain from its parts (self-test)", () => {
    expect(
      offendingCtaChains(
        '<button class="inline-flex h-11 rounded-[10px] bg-primary-strong px-4">Fertig</button>',
      ),
    ).toHaveLength(1);
    // A fill without the CTA height (e.g. a chip or a bar) is not this rule's
    // business, and neither is a height without the fill.
    expect(
      offendingCtaChains('<span class="bg-primary-strong h-1"></span>'),
    ).toEqual([]);
    expect(
      offendingCtaChains('<button class="h-11 border">x</button>'),
    ).toEqual([]);
  });
});

// ── the CTA, second half: cta is flat, row is the row CTA ─────────────────────

/**
 * A breakpoint height or min-height. The lookbehind keeps `max-lg:h-10` out:
 * a `max-*` range override is an explicit local design (auslage-eingereicht's
 * quiet link), not a step-down of the whole scale.
 */
export const BP_HEIGHT = /(?<![\w:-])(sm|md|lg|xl|2xl):(min-)?h-/;

/** The body `size="cta"` and `size="row"` share (button.svelte CTA_BODY). */
const CTA_FINGERPRINT = ["h-11", "rounded-[10px]", "px-5", "font-semibold"];

const CLOSE: Record<string, string> = { "{": "}", "(": ")", "[": "]" };

/**
 * Index just past the construct that opens at `src[i]`: a quoted attribute
 * value (which may hold `{…}` interpolations), a `{…}`/`(…)`/`[…]` expression,
 * or a JS string/template literal inside one. Tracks quote state and nesting,
 * so a `>` or `}` inside a string or an arrow function does not end it early.
 */
function skip(src: string, i: number, inExpr = false): number {
  const open = src[i]!;
  if (open === '"' || open === "'") {
    // In an expression a quote is a JS string; in a tag it is an attribute
    // value, where `{` opens an interpolation.
    for (let j = i + 1; j < src.length; j++) {
      const c = src[j]!;
      if (inExpr && c === "\\") j++;
      else if (c === open) return j + 1;
      else if (!inExpr && c === "{") j = skip(src, j, true) - 1;
    }
    return src.length;
  }
  if (open === "`") {
    for (let j = i + 1; j < src.length; j++) {
      const c = src[j]!;
      if (c === "\\") j++;
      else if (c === "`") return j + 1;
      else if (c === "$" && src[j + 1] === "{") j = skip(src, j + 1, true) - 1;
    }
    return src.length;
  }
  const close = CLOSE[open]!;
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j]!;
    if (c === close) return j + 1;
    if (c in CLOSE || c === '"' || c === "'" || c === "`")
      j = skip(src, j, true) - 1;
  }
  return src.length;
}

/** Whitespace-split contents of every string literal in a JS expression, plus
 * every identifier outside them (so `x ? undefined : PRIMARY_COMPACT` yields
 * PRIMARY_COMPACT). */
function exprTokens(expr: string): string[] {
  const out: string[] = [];
  let code = "";
  for (let j = 0; j < expr.length; j++) {
    const c = expr[j]!;
    if (c === '"' || c === "'" || c === "`") {
      const end = skip(expr, j, true);
      const body = expr.slice(j + 1, end - 1);
      if (c === "`") {
        // Static parts, then each `${…}` as an expression of its own.
        let k = 0;
        let stat = "";
        while (k < body.length) {
          if (body[k] === "$" && body[k + 1] === "{") {
            const e = skip(body, k + 1, true);
            out.push(...exprTokens(body.slice(k + 2, e - 1)));
            k = e;
          } else stat += body[k++];
        }
        out.push(...stat.split(/\s+/));
      } else out.push(...body.split(/\s+/));
      code += " ";
      j = end - 1;
    } else code += c;
  }
  out.push(...(code.match(/[A-Za-z_$][\w$]*/g) ?? []));
  return out.filter(Boolean);
}

/** Tokens of a quoted attribute value: its literal words plus the tokens of
 * each `{…}` interpolation. */
function quotedValueTokens(value: string): string[] {
  const out: string[] = [];
  let lit = "";
  for (let j = 0; j < value.length; j++) {
    if (value[j] === "{") {
      const end = skip(value, j, true);
      out.push(...exprTokens(value.slice(j + 1, end - 1)));
      lit += " ";
      j = end - 1;
    } else lit += value[j];
  }
  out.push(...lit.split(/\s+/));
  return out.filter(Boolean);
}

export interface ButtonTag {
  /** `"cta"`, `"row"`, …; `"default"` when absent; `null` when dynamic. */
  size: string | null;
  /** `"safe"`, `"outline"`, …; `"default"` when absent; `null` when dynamic. */
  variant: string | null;
  classTokens: string[];
  raw: string;
}

/**
 * Every `<Button …>` opening tag in a Svelte source, with its size and the
 * tokens of its class value. A tag with a `{...spread}` and no `size` is
 * skipped: the spread may carry one.
 */
export function buttonTags(src: string): ButtonTag[] {
  const text = src.replace(/<!--[\s\S]*?-->/g, "");
  const out: ButtonTag[] = [];
  for (const m of text.matchAll(/<Button(?=[\s>/])/g)) {
    const start = m.index!;
    let i = start + "<Button".length;
    let size: string | null | undefined;
    let variant: string | null | undefined;
    let spread = false;
    const classTokens: string[] = [];
    while (i < text.length) {
      const c = text[i]!;
      if (c === ">") break;
      if (/\s|\//.test(c)) {
        i++;
        continue;
      }
      if (c === "{") {
        const end = skip(text, i, true);
        if (/^\{\s*\.\.\./.test(text.slice(i, end))) spread = true;
        i = end;
        continue;
      }
      const name = /^[^\s=>/{"']+/.exec(text.slice(i))![0];
      i += name.length;
      while (/\s/.test(text[i] ?? "")) i++;
      if (text[i] !== "=") continue;
      i++;
      while (/\s/.test(text[i] ?? "")) i++;
      const q = text[i]!;
      const end =
        q === '"' || q === "'" || q === "{"
          ? skip(text, i, q === "{")
          : i + /^[^\s>]*/.exec(text.slice(i))![0].length;
      const inner =
        q === '"' || q === "'" || q === "{"
          ? text.slice(i + 1, end - 1)
          : text.slice(i, end);
      if (name === "size" || name === "variant") {
        const lit = /^\s*(['"])([\w-]+)\1\s*$/.exec(inner);
        const value = q === "{" ? (lit ? lit[2]! : null) : inner;
        if (name === "size") size = value;
        else variant = value;
      } else if (name === "class") {
        classTokens.push(
          ...(q === "{" ? exprTokens(inner) : quotedValueTokens(inner)),
        );
      }
      i = end;
    }
    if (size === undefined && spread) continue;
    out.push({
      size: size === undefined ? "default" : size,
      // A spread may carry the variant, so an absent one is unknown there.
      variant: variant === undefined ? (spread ? null : "default") : variant,
      classTokens,
      raw: text.slice(start, i + 1),
    });
  }
  return out;
}

/** The body of every `{#snippet primary(…)}`, nested snippets included. */
export function primarySnippetBodies(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/\{#snippet primary\(/g)) {
    let depth = 1;
    const re = /\{#snippet\b|\{\/snippet\}/g;
    re.lastIndex = m.index! + 1;
    let hit: RegExpExecArray | null;
    while ((hit = re.exec(src))) {
      depth += hit[0] === "{/snippet}" ? -1 : 1;
      if (depth === 0) {
        out.push(src.slice(m.index!, hit.index));
        break;
      }
    }
  }
  return out;
}

/** String literals that carry the CTA body AND a breakpoint height. */
export function steppingCtaLiterals(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)) {
    const lit = m[1] ?? m[2] ?? m[3] ?? "";
    const tokens = lit.split(/\s+/);
    if (CTA_FINGERPRINT.every((t) => tokens.includes(t)) && BP_HEIGHT.test(lit))
      out.push(lit);
  }
  return out;
}

const CTA_VARIANTS_CALL = /buttonVariants\(\s*\{[^}]*\bsize:\s*['"]cta['"]/;

const UI_DIR = "packages/svelte/src/lib/components/ui/";
const rel = (abs: string) => relative(ROOT, abs);

/**
 * Rule (b), over one source: a Button that wears the header primary anatomy
 * (PRIMARY_COMPACT) must be size "md" (the deprecated alias "row" fails).
 * Returns the offending tags; a source without such a Button has none.
 */
export function primaryCompactOffenders(src: string): string[] {
  return buttonTags(src)
    .filter(
      (tag) => tag.classTokens.includes("PRIMARY_COMPACT") && tag.size !== "md",
    )
    .map((tag) => tag.raw.slice(0, 120));
}

/**
 * Rule (c), over one source: a `{#snippet primary()}` body (the primary slot
 * of a ListHead or PageHeader) holds no `size="cta"` Button.
 */
export function primarySnippetCtaOffenders(src: string): string[] {
  return primarySnippetBodies(src).flatMap((body) =>
    buttonTags(body)
      .filter((tag) => tag.size === "cta")
      .map((tag) => tag.raw.slice(0, 120)),
  );
}

describe("cta is flat, row is the row CTA", () => {
  const svelte = sourceDirs(ROOT)
    .flatMap((d) => files(d))
    .map((abs) => ({
      path: rel(abs),
      src: readFileSync(abs, "utf-8"),
    }));
  const tags = svelte.flatMap(({ path, src }) =>
    buttonTags(src).map((tag) => ({ path, tag })),
  );

  it("every Button size is a literal the guard can classify", () => {
    // Two kinds of file may write a dynamic size: a Kit-Handbuch story and a
    // Atlas specimen (`*.showcase.svelte`, whose playground binds the
    // size control). The
    // Button page's variant x size matrix enumerates
    // `buttonVariants.variants.size` so that it can never show fewer sizes
    // than the component has — a literal there would be the hand-typed list
    // the page exists to replace. A story or a specimen is not a callsite,
    // and rules (a)–(c) below still read every one of them.
    expect(
      tags
        .filter(
          ({ path }) =>
            !path.endsWith(".stories.svelte") &&
            !path.endsWith(".showcase.svelte"),
        )
        .filter(({ tag }) => tag.size === null)
        .map(({ path, tag }) => `${path}: ${tag.raw.slice(0, 120)}`),
      "a dynamic size={expr} cannot be checked for cta vs row; write the literal",
    ).toEqual([]);
  });

  it("(a) no breakpoint height on a flat cta", () => {
    expect(
      tags
        .filter(
          ({ tag }) =>
            tag.size === "cta" &&
            tag.classTokens.some((t) => BP_HEIGHT.test(t)),
        )
        .map(({ path, tag }) => `${path}: ${tag.raw.slice(0, 160)}`),
      'size="cta" is 44px at every width; a button that steps down is size="row" (inverted)',
    ).toEqual([]);
  });

  // `row` was renamed `md` (the old name stays a deprecated alias until the next
  // major version). Every call site and the kit pages moved over, so only the new
  // name passes: a fresh `size="row"` would otherwise slip in unnoticed.
  it("(b) the header primary anatomy (PRIMARY_COMPACT) is size md", () => {
    expect(
      svelte.flatMap(({ path, src }) =>
        primaryCompactOffenders(src).map((raw) => `${path}: ${raw}`),
      ),
      'a list-head or page-head primary wears size="md" ("row" is the deprecated alias)',
    ).toEqual([]);
  });

  itApp("(b) the scan finds the header primaries (PRIMARY_COMPACT)", () => {
    expect(
      tags.filter(({ tag }) => tag.classTokens.includes("PRIMARY_COMPACT"))
        .length,
    ).toBeGreaterThan(0);
  });

  // `printAction` on /app/mitglieder/bericht/[year] is a head primary passed
  // under another name; the render pass covers it, this rule cannot.
  it("(c) a {#snippet primary()} body holds no size=cta", () => {
    expect(
      svelte.flatMap(({ path, src }) =>
        primarySnippetCtaOffenders(src).map((raw) => `${path}: ${raw}`),
      ),
      'the primary slot of a ListHead or PageHeader is size="row"',
    ).toEqual([]);
  });

  // The snippets are an application's: a kit-only tree has none to read.
  itApp("(c) the scan finds the {#snippet primary()} bodies", () => {
    expect(
      svelte.flatMap(({ src }) => primarySnippetBodies(src)).length,
    ).toBeGreaterThan(0);
  });

  it("(d) no hand-rolled CTA body steps down", () => {
    const offenders = sourceDirs(ROOT)
      .flatMap((d) => files(d, [".svelte", ".ts"]))
      .filter((abs) => !rel(abs).startsWith(UI_DIR))
      .flatMap((abs) =>
        steppingCtaLiterals(readFileSync(abs, "utf-8")).map(
          (lit) => `${rel(abs)}: ${lit.slice(0, 120)}`,
        ),
      );
    expect(
      offenders,
      "a copy of the cta body stands beside a 44px cta; drop its breakpoint height",
    ).toEqual([]);
  });

  // Allowlist: empty. A real flat case outside ui/ adds itself with a reason.
  it("(e) buttonVariants({ size: 'cta' }) is not called outside ui/", () => {
    const offenders = sourceDirs(ROOT)
      .flatMap((d) => files(d, [".svelte", ".ts"]))
      .filter((abs) => !rel(abs).startsWith(UI_DIR))
      .filter((abs) => CTA_VARIANTS_CALL.test(readFileSync(abs, "utf-8")))
      .map(rel);
    expect(
      offenders,
      "buttonVariants() outside ui/ dresses a bits-ui trigger, which is a head primary: size 'row'",
    ).toEqual([]);
  });

  describe("self-tests", () => {
    it("parses a multi-line tag with attributes in any order", () => {
      const [tag] = buttonTags(`<Button
        class="w-full"
        onclick={() => go()}
        size="cta"
      >Los</Button>`);
      expect(tag!.size).toBe("cta");
      expect(tag!.classTokens).toEqual(["w-full"]);
    });

    it("reads size={'x'}, defaults a bare tag, and skips a sizeless spread", () => {
      expect(buttonTags(`<Button size={'row'}>x</Button>`)[0]!.size).toBe(
        "row",
      );
      expect(
        buttonTags(`<Button size={big ? 'cta' : 'row'}>x</Button>`)[0]!.size,
      ).toBeNull();
      expect(buttonTags(`<Button onclick={go}>x</Button>`)[0]!.size).toBe(
        "default",
      );
      expect(buttonTags(`<Button {...props}>x</Button>`)).toEqual([]);
      expect(
        buttonTags(`<Button size="cta" {...props}>x</Button>`)[0]!.size,
      ).toBe("cta");
    });

    it("an arrow function's > does not end the tag", () => {
      const [tag] = buttonTags(
        `<Button onclick={() => n > 1} size="cta" class="md:h-10">x</Button>`,
      );
      expect(tag!.size).toBe("cta");
      expect(tag!.classTokens).toContain("md:h-10");
    });

    const flaggedA = (src: string) =>
      buttonTags(src).some(
        (t) => t.size === "cta" && t.classTokens.some((c) => BP_HEIGHT.test(c)),
      );

    it("(a) flags a cn() ternary and the old sm:min-h-0 footer", () => {
      expect(
        flaggedA(
          `<Button size="cta" class={cn('w-full', open ? 'md:h-10' : '')}>x</Button>`,
        ),
      ).toBe(true);
      expect(
        flaggedA(
          `<Button size="cta" class="min-h-11 w-full sm:min-h-0 sm:w-auto">x</Button>`,
        ),
      ).toBe(true);
    });

    it("(a) reads identifiers and strings inside a quoted value's interpolations", () => {
      const src = `<Button size="cta" class="{KNOPF} {blocked ? BLOCKED_CTA : 'md:h-10'}">x</Button>`;
      const [tag] = buttonTags(src);
      expect(tag!.classTokens).toEqual(
        expect.arrayContaining(["KNOPF", "BLOCKED_CTA", "md:h-10"]),
      );
      expect(flaggedA(src)).toBe(true);
    });

    it("(a) leaves a max-* range override alone, flags md:", () => {
      expect(
        flaggedA(
          `<Button size="cta" class="max-lg:h-10 max-lg:min-h-10">x</Button>`,
        ),
      ).toBe(false);
      expect(flaggedA(`<Button size="cta" class="md:h-10">x</Button>`)).toBe(
        true,
      );
      expect(
        flaggedA(`<Button size="cta" class="md:min-h-10">x</Button>`),
      ).toBe(true);
      expect(flaggedA(`<Button size="row" class="md:h-10">x</Button>`)).toBe(
        false,
      );
    });

    it("(b) sees PRIMARY_COMPACT inside a ternary branch", () => {
      const [tag] = buttonTags(
        `<Button size="cta" class={x ? undefined : PRIMARY_COMPACT}>x</Button>`,
      );
      expect(tag!.classTokens).toContain("PRIMARY_COMPACT");
      expect(tag!.size).not.toBe("row");
    });

    // The two rules above read an application's callsites, so a tree without
    // an application scans nothing for them (the scan-finds tests are
    // app-only). These samples prove the checks themselves, in any tree.
    it("(b) and (c) judge an inline sample: the bad one is caught, the good one passes", () => {
      const good = `{#snippet primary()}<Button size="md" class={PRIMARY_COMPACT}>Neu</Button>{/snippet}`;
      expect(primaryCompactOffenders(good)).toEqual([]);
      expect(primarySnippetCtaOffenders(good)).toEqual([]);

      const badSize = `<Button size="row" class={PRIMARY_COMPACT}>Neu</Button>`;
      expect(primaryCompactOffenders(badSize)).toHaveLength(1);
      const badSnippet = `{#snippet primary()}<Button size="cta">Neu</Button>{/snippet}`;
      expect(primarySnippetCtaOffenders(badSnippet)).toHaveLength(1);
      // a cta outside a primary snippet, and a size-md compact one, stay allowed
      expect(
        primarySnippetCtaOffenders(`<Button size="cta">Los</Button>`),
      ).toEqual([]);
    });

    it("(c) finds the primary snippet body, nested snippets included", () => {
      const [body] = primarySnippetBodies(
        `{#snippet primary()}{#snippet x()}a{/snippet}<Button size="cta">b</Button>{/snippet}<Button size="cta">c</Button>`,
      );
      expect(buttonTags(body!).map((t) => t.size)).toEqual(["cta"]);
    });

    it("(d) flags the old DEAD pill and passes the new one", () => {
      const old =
        "const DEAD = 'inline-flex h-11 min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-[10px] border border-hairline bg-muted px-5 text-sm font-semibold text-ink-300 sm:h-10 sm:min-h-10 sm:w-auto sm:flex-1';";
      expect(steppingCtaLiterals(old)).toHaveLength(1);
      expect(
        steppingCtaLiterals(old.replace(" sm:h-10 sm:min-h-10", "")),
      ).toEqual([]);
    });

    it("(e) flags buttonVariants({ size: 'cta' }) and passes 'row'", () => {
      expect(CTA_VARIANTS_CALL.test("buttonVariants({ size: 'cta' })")).toBe(
        true,
      );
      expect(
        CTA_VARIANTS_CALL.test(
          "buttonVariants({ variant: 'ghost', size: \"cta\" })",
        ),
      ).toBe(true);
      expect(CTA_VARIANTS_CALL.test("buttonVariants({ size: 'row' })")).toBe(
        false,
      );
    });
  });
});

// ── I13: a Button's colour comes from its variant ────────────────────────────

/**
 * Background utilities that are not a colour (position, size, repeat, clip,
 * attachment, origin). Everything else after `bg-` paints a colour or an image.
 */
const BG_NON_COLOUR =
  /^bg-(none|clip-.*|origin-.*|no-repeat|repeat.*|cover|contain|auto|fixed|local|scroll|center|top|bottom|left|right|left-.*|right-.*|position-.*|size-.*|\[position:.*|\[length:.*)$/;

/**
 * The colour utilities a DEFAULT-variant Button carries that cannot show.
 *
 * The default variant paints the duo as a background IMAGE
 * (`bg-(image:--c-duo)`). A `bg-*` colour class sets background-COLOR,
 * which tailwind-merge keeps because the two do not conflict, and the image
 * is painted on top of it. That is how „Als bezahlt markieren" shipped as
 * green ink on the pink duo at 1.2:1 (audit C01). Two escapes are real: a
 * `disabled:` colour (the variant drops its image when disabled), and a
 * colour in a state that strips the image with `bg-none` itself.
 */
export function hiddenColourOverrides(tag: ButtonTag): string[] {
  if (tag.variant !== "default") return [];
  const prefixOf = (t: string) => t.slice(0, t.lastIndexOf(":") + 1);
  const strips = new Set(
    tag.classTokens
      .filter((t) => t.endsWith("bg-none"))
      .map((t) => prefixOf(t)),
  );
  return tag.classTokens.filter((t) => {
    const prefix = prefixOf(t);
    const utility = t.slice(prefix.length);
    if (!utility.startsWith("bg-") || BG_NON_COLOUR.test(utility)) return false;
    if (prefix.includes("disabled:")) return false;
    return !strips.has("") && !strips.has(prefix);
  });
}

describe("a Button's colour comes from its variant", () => {
  const tags = sourceDirs(ROOT)
    .flatMap((d) => files(d))
    .flatMap((abs) =>
      buttonTags(readFileSync(abs, "utf-8")).map((tag) => ({
        path: rel(abs),
        tag,
      })),
    );

  it("no default-variant Button carries a bg-* colour that the duo hides", () => {
    expect(
      tags
        .map(({ path, tag }) => ({ path, hidden: hiddenColourOverrides(tag) }))
        .filter(({ hidden }) => hidden.length > 0)
        .map(({ path, hidden }) => `${path}: ${hidden.join(" ")}`),
      'pick the variant that means it (variant="safe" for a commit whose outcome is good and final, "outline", "danger", …) instead of painting over the duo: its gradient is a background IMAGE and covers any bg-* colour',
    ).toEqual([]);
  });

  it("the detector fires on the C01 sites and spares the real escapes (self-test)", () => {
    const hidden = (src: string) =>
      buttonTags(src).flatMap((tag) => hiddenColourOverrides(tag));
    expect(
      hidden(
        '<Button class="border bg-severity-success-tint text-severity-success-text hover:bg-severity-success/20">x</Button>',
      ),
    ).toEqual(["bg-severity-success-tint", "hover:bg-severity-success/20"]);
    expect(
      hidden('<Button variant="default" class="bg-emerald-600">x</Button>'),
    ).toEqual(["bg-emerald-600"]);
    // A variant owns its colour; the rule is only about the duo.
    expect(
      hidden('<Button variant="outline" class="bg-card">x</Button>'),
    ).toEqual([]);
    // The escapes: a disabled colour, and a state that strips the image.
    expect(
      hidden(
        "<Button class={cn('w-full', 'disabled:bg-secondary')}>x</Button>",
      ),
    ).toEqual([]);
    expect(
      hidden(
        "<Button class={gated ? 'bg-none bg-primary-strong/70' : ''}>x</Button>",
      ),
    ).toEqual([]);
    // Geometry is not colour.
    expect(hidden('<Button class="bg-clip-padding">x</Button>')).toEqual([]);
  });
});
