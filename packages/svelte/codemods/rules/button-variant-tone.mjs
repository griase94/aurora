/**
 * Button moves to emphasis × tone. Rewrites the old `variant` names on `<Button>` and
 * `<IconButton>` to `variant` + `tone`, `loading` to `pending`, the old size names to the
 * size map, and a `--button-fill` that a `<Button>` or `<IconButton>` (or a `buttonVariants`
 * call's class) sets on itself to `--au-button-fill`; gives every `<InlineConfirm>` without
 * one its old `data-testid="inline-confirm"`. Reports what needs a person: square `icon*`
 * sizes (IconButton), `size="row"` (a row scope), dynamic variants, `buttonVariants` calls,
 * and every other `--button-fill`, which it leaves as is: an ancestor's `--button-fill` now
 * reaches only the buttons migrated from `variant="fill"`.
 *
 * `size="lg"` was an alias of `md` and is now the 52px step. The rule decides per tag: a
 * `<Button>` that does not use the new API yet (no `tone=`, no `pending`, no new variant name)
 * gets `size="md"`, so migrated code looks the same. A tag that already does keeps its `lg`,
 * and every `lg` the rule leaves is reported, as are `buttonVariants({ size: "lg" })`, a
 * dynamic `size={…}` and `<Button.Root>`.
 */

/** Where the opening tag that starts at `at` ends (its `>`), braces and quotes skipped. */
function tagEnd(/** @type {string} */ text, /** @type {number} */ at) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let i = at; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (depth === 0 && (c === '"' || c === "'")) quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return i;
  }
  return -1;
}

/** The 1-based line of `index` in `text`. */
function lineOf(/** @type {string} */ text, /** @type {number} */ index) {
  return text.slice(0, index).split("\n").length;
}

/** A `--button-fill` that sets the property (`--button-fill: x`, `[--button-fill:x]`), not a read. */
const SETS_FILL = /--button-fill(?=\s*:)/g;

/** The old fill's own colour: an ancestor's `--button-fill`, else the brand's strong pink. */
const OLD_FILL = "--au-button-fill: var(--button-fill, var(--primary-strong))";

const ANCESTOR_NOTE =
  'an ancestor\'s --button-fill now reaches only buttons migrated from variant="fill"; a plain primary ignores it';

/** Notes every `--button-fill` outside the `[from, to)` ranges, which the rule handled. */
function reportFill(
  /** @type {string} */ text,
  /** @type {[number, number][]} */ ranges,
  /** @type {string[]} */ manual,
) {
  for (const m of text.matchAll(/--button-fill\b/g))
    if (!ranges.some(([from, to]) => m.index >= from && m.index < to))
      manual.push(`line ${lineOf(text, m.index)}: ${ANCESTOR_NOTE}`);
}

/** Renames the `--button-fill` a `buttonVariants({ … })` call sets in its class; returns the call ranges. */
function renameCalls(/** @type {string} */ text) {
  /** @type {[number, number][]} */
  const ranges = [];
  const out = text.replace(/buttonVariants\(\s*\{[^}]*\}/g, (call, at) => {
    ranges.push([at, at + call.length]);
    return call.replace(SETS_FILL, "--au-button-fill");
  });
  return { out, ranges };
}

/** @type {Record<string, [string, string]>} */
const VARIANTS = {
  default: ["primary", "neutral"],
  outline: ["secondary", "neutral"],
  quiet: ["ghost", "neutral"],
  critical: ["primary", "critical"],
  danger: ["primary", "critical"],
  "critical-subtle": ["secondary", "critical"],
  destructive: ["secondary", "critical"],
  "danger-outline": ["secondary", "critical"],
  "warn-subtle": ["secondary", "warn"],
  success: ["primary", "success"],
  safe: ["primary", "success"],
  fill: ["primary", "neutral"],
};

/** @type {Record<string, string>} */
const SIZES = { cta: "md", row: "md", xs: "sm", default: "sm" };

/** A tag that already uses the new API: `tone=`, `pending` or a new variant name. */
const MIGRATED =
  /\stone=|\spending[=\s/>]|\{pending\}|\svariant="(primary|secondary|ghost|link)"/;

/** `buttonVariants({ … })` calls with an old variant or size name, or `lg` (now 52px). */
function reportCalls(
  /** @type {string} */ text,
  /** @type {string[]} */ manual,
) {
  for (const m of text.matchAll(
    /buttonVariants\(\s*\{[^}]*\b(variant|size):\s*['"]([\w-]+)['"]/g,
  ))
    if (
      VARIANTS[m[2]] ||
      SIZES[m[2]] ||
      m[2].startsWith("icon") ||
      m[2] === "lg"
    )
      manual.push(
        `line ${lineOf(text, m.index)}: buttonVariants with an old ${m[1]} name "${m[2]}": use variant + tone and sm | md | lg | xl (lg is 52px now; the old lg is md)`,
      );
}

/** Rewrites one opening tag; returns the new tag text. */
function rewriteTag(
  /** @type {string} */ tag,
  /** @type {string} */ where,
  /** @type {string[]} */ manual,
) {
  const migrated = MIGRATED.test(tag);
  const ownFill = /--au-button-fill/.test(tag);
  /** @type {"new" | '"' | "'" | null} add a style attribute, or extend the one there (by its quote) */
  let fillStyle = null;
  let out = tag.replace(/(\s)variant="([\w-]+)"/, (all, sp, name) => {
    const to = VARIANTS[name];
    if (!to) return all;
    if (name === "fill" && !ownFill) {
      // The old fill read `--button-fill`, else the brand's strong pink: keep exactly that on
      // the button's own style (a primary paints the fill look only from its own knob), so an
      // ancestor's `--button-fill` keeps reaching the former fill buttons and no other.
      if (/\sstyle=\{/.test(tag)) {
        manual.push(
          `${where}: variant="fill" became variant="primary"; its style is dynamic: add ${OLD_FILL} to its style by hand`,
        );
        return `${sp}variant="primary"`;
      }
      manual.push(
        `${where}: variant="fill" became variant="primary" with ${OLD_FILL} in its style (the old fill's colour; an ancestor's --button-fill still reaches it)`,
      );
      fillStyle = /\sstyle="/.test(tag)
        ? '"'
        : /\sstyle='/.test(tag)
          ? "'"
          : "new";
      if (fillStyle === "new" && /\{\s*\.\.\./.test(tag))
        manual.push(
          `${where}: its spread may carry a style too, and only one of the two applies: merge them by hand`,
        );
      return `${sp}variant="primary"`;
    }
    return `${sp}variant="${to[0]}"${to[1] === "neutral" ? "" : ` tone="${to[1]}"`}`;
  });
  if (fillStyle === "new")
    out = out.replace(
      /(\s)variant="primary"/,
      `$1variant="primary" style="${OLD_FILL}"`,
    );
  else if (fillStyle)
    out = out.replace(
      new RegExp(`(\\s)style=${fillStyle}`),
      `$1style=${fillStyle}${OLD_FILL}; `,
    );
  if (/\ssize=\{/.test(out))
    manual.push(
      `${where}: dynamic size: map old names by hand (cta, row → md; xs, default → sm; the old lg → md; icon* → IconButton)`,
    );
  if (/\svariant=\{/.test(out) && !/\stone=/.test(out))
    manual.push(
      `${where}: dynamic variant: map old names to variant + tone by hand`,
    );
  out = out.replace(
    /(\s)loading(=\{|\s|\/|>)/,
    (all, sp, rest) => `${sp}pending${rest}`,
  );
  out = out.replace(/(\s)\{loading\}/, "$1pending={loading}");
  out = out.replace(/(\s)size="([\w-]+)"/, (all, sp, size) => {
    if (size.startsWith("icon")) {
      const named = /\saria-label(ledby)?=/.test(tag);
      manual.push(
        `${where}: size="${size}" is a square: use <IconButton icon={…} size="${size === "icon-sm" || size === "icon-xs" ? "sm" : "md"}">${named ? "" : " and give it an aria-label"}`,
      );
      return all;
    }
    if (size === "row")
      manual.push(
        `${where}: size="row" became size="md": stamp CONTROL_ROW_SCOPE on the row's container for 40px`,
      );
    if (size === "lg") {
      if (!migrated && tag.startsWith("<Button")) return `${sp}size="md"`;
      if (tag.startsWith("<Button"))
        manual.push(
          `${where}: size="lg" kept: it is 52px now; use size="md" if this Button predates the change`,
        );
    }
    return SIZES[size] ? `${sp}size="${SIZES[size]}"` : all;
  });
  return out;
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "button-variant-tone",
  description:
    "Rewrites Button's old variant names to variant + tone, loading to pending, old sizes to the size map and the --button-fill a Button sets on itself to --au-button-fill; reports square and row sizes and every other --button-fill.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text, path = "") {
    /** @type {string[]} */
    const manual = [];
    if (!path.endsWith(".svelte")) {
      // Script and CSS: only a buttonVariants call's own class is renamed; the rest is reported.
      const { out, ranges } = path.endsWith(".css")
        ? { out: text, ranges: [] }
        : renameCalls(text);
      reportCalls(out, manual);
      reportFill(out, ranges, manual);
      return { text: out, manual };
    }
    let out = renameCalls(text).out;
    for (const m of out.matchAll(/<Button\.Root(?=[\s/>])/g))
      manual.push(
        `line ${lineOf(out, m.index)}: <Button.Root>: map its variant, size and loading by hand (variant + tone, sm | md | lg | xl, pending)`,
      );
    const open = /<(Button|IconButton|InlineConfirm)(?=[\s/>])/g;
    /** @type {[number, number][]} the Button and IconButton tags, where the rule handled it */
    const ranges = [];
    /** @type {RegExpExecArray | null} */
    let m;
    while ((m = open.exec(out))) {
      const end = tagEnd(out, m.index + m[0].length);
      if (end < 0) break;
      const tag = out.slice(m.index, end + 1);
      const where = `line ${lineOf(out, m.index)}`;
      let next = tag;
      if (m[1] === "InlineConfirm") {
        if (!/\sdata-testid=/.test(tag))
          next = tag.replace(
            /^<InlineConfirm/,
            '<InlineConfirm data-testid="inline-confirm"',
          );
      } else {
        if (SETS_FILL.test(tag) && !/\svariant="fill"/.test(tag))
          manual.push(
            `${where}: this Button sets --button-fill without variant="fill": before, it ignored it; now it paints that colour as its own fill (remove it to keep the primary's look)`,
          );
        SETS_FILL.lastIndex = 0;
        next = rewriteTag(
          tag.replace(SETS_FILL, "--au-button-fill"),
          where,
          manual,
        );
        ranges.push([m.index, m.index + next.length]);
      }
      out = out.slice(0, m.index) + next + out.slice(end + 1);
      open.lastIndex = m.index + next.length;
    }
    for (const c of out.matchAll(/buttonVariants\(\s*\{[^}]*\}/g))
      ranges.push([c.index, c.index + c[0].length]);
    reportCalls(out, manual);
    reportFill(out, ranges, manual);
    return { text: out, manual };
  },
};

export default rule;
