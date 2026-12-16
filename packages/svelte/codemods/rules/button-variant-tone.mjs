/**
 * Button moves to emphasis × tone. Rewrites the old `variant` names on `<Button>` and
 * `<IconButton>` to `variant` + `tone`, `loading` to `pending`, the old size names to the
 * size map, and `--button-fill` to `--au-button-fill`; gives every `<InlineConfirm>` without
 * one its old `data-testid="inline-confirm"`. Reports what needs a person: square `icon*`
 * sizes (IconButton), `size="row"` (a row scope), dynamic variants, `buttonVariants` calls.
 *
 * `size="lg"` was an alias of `md` and is now the 52px step: in a file that does not use the
 * new API yet (no `tone=`, `pending`, `IconButton` or `size="xl"`), it becomes `size="md"`, so
 * migrated code looks the same. A file that already uses the new API keeps its `lg`.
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

/** Rewrites one opening tag; returns the new tag text. */
function rewriteTag(
  /** @type {string} */ tag,
  /** @type {boolean} */ migrated,
  /** @type {string} */ where,
  /** @type {string[]} */ manual,
) {
  let out = tag.replace(/(\s)variant="([\w-]+)"/, (all, sp, name) => {
    const to = VARIANTS[name];
    if (!to) return all;
    if (name === "fill")
      manual.push(
        `${where}: variant="fill" became variant="primary": set --au-button-fill for its colour`,
      );
    return `${sp}variant="${to[0]}"${to[1] === "neutral" ? "" : ` tone="${to[1]}"`}`;
  });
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
    if (size === "lg" && !migrated) return `${sp}size="md"`;
    return SIZES[size] ? `${sp}size="${SIZES[size]}"` : all;
  });
  return out;
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "button-variant-tone",
  description:
    "Rewrites Button's old variant names to variant + tone, loading to pending, old sizes to the size map and --button-fill to --au-button-fill; reports square and row sizes.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text, path = "") {
    /** @type {string[]} */
    const manual = [];
    let out = text.replace(/--button-fill\b/g, "--au-button-fill");
    if (!path.endsWith(".svelte")) {
      for (const m of out.matchAll(
        /buttonVariants\(\s*\{[^}]*\b(variant|size):\s*['"]([\w-]+)['"]/g,
      ))
        if (
          VARIANTS[m[2]] ||
          SIZES[m[2]] ||
          m[2].startsWith("icon") ||
          m[2] === "lg"
        )
          manual.push(
            `line ${lineOf(out, m.index)}: buttonVariants with an old ${m[1]} name "${m[2]}": use variant + tone and sm | md | lg | xl`,
          );
      return { text: out, manual };
    }
    const migrated =
      /\stone=|\spending[=\s/>]|<IconButton[\s/>]|size="xl"/.test(out);
    const open = /<(Button|IconButton|InlineConfirm)(?=[\s/>])/g;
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
      } else next = rewriteTag(tag, migrated, where, manual);
      out = out.slice(0, m.index) + next + out.slice(end + 1);
      open.lastIndex = m.index + next.length;
    }
    for (const b of out.matchAll(
      /buttonVariants\(\s*\{[^}]*\b(variant|size):\s*['"]([\w-]+)['"]/g,
    ))
      if (VARIANTS[b[2]] || SIZES[b[2]] || b[2].startsWith("icon"))
        manual.push(
          `line ${lineOf(out, b.index)}: buttonVariants with an old ${b[1]} name "${b[2]}": use variant + tone and sm | md | lg | xl`,
        );
    return { text: out, manual };
  },
};

export default rule;
