// The brand layer, as the showcase needs it.
//
// Brand files are custom properties only, one file per brand, selected by
// `data-brand` on the SAME element as `data-theme="aurora"`. Aurora's own
// brand files live in packages/tokens/src/lib/brands/*.css. The default
// brand's file and the token-generated brands there (`default.css`,
// `neutral.css`) are scoped by `data-aurora-brand`, not by this switch, so
// only a file written for the switch (a `[data-brand="…"]` selector) joins
// it. Until one exists, the one brand is Aurora's default theme,
// packages/tokens/src/lib/aurora.css itself: it is the default (`aurora`),
// needs no file, and the brand switch stays hidden while it is the only one.
//
// The showcase sets `data-brand` on <html>, but its Day and Night twins,
// colour chips and probes each carry their own `data-theme="aurora"` (a twin
// re-declares the theme's tokens on itself). So each brand selector is widened
// to also match a themed element anywhere under a branded ancestor:
//
//   [data-theme="aurora"][data-brand="neutral"]
//     → :is([data-theme="aurora"][data-brand="neutral"],
//           [data-brand="neutral"] [data-theme="aurora"]:where(:not([data-brand]), [data-brand="neutral"]))
//
// The `:where()` lets an element that names a DIFFERENT brand for itself (a
// swatch on the Adopt page) keep its own. `:is()` keeps the specificity of
// its most specific argument (0,2,0) and `:where()` adds none, so the result
// is exactly the original's, and every ordering argument in the brand files
// (the `.dark` twin at 0,3,0 beating the theme's `.dark` at 0,2,0) still
// holds. The files themselves are read, never copied: one source.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import type { Plugin } from "vite";

/** The brand aurora.css itself carries: always present, never a file. */
export const DEFAULT_BRAND = "aurora";

/** Aurora's brand files, one per brand: in the kit's tree, never an application's. */
export const BRAND_DIR = "packages/tokens/src/lib/brands";

/** The brands the build ships: the default, then one per brand file, by name. */
export function brandIds(
  repo: string,
  dir: string = join(repo, BRAND_DIR),
): string[] {
  const files = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => /^[a-z0-9-]+\.css$/.test(f))
        // Only a file written for the switch; the generated brand files are
        // scoped by data-aurora-brand and would do nothing here.
        .filter((f) =>
          readFileSync(join(dir, f), "utf8").includes('[data-brand="'),
        )
        .map((f) => f.replace(/\.css$/, ""))
        .filter((id) => id !== DEFAULT_BRAND)
        .sort()
    : [];
  return [DEFAULT_BRAND, ...files];
}

export function widenBrandSelectors(css: string): string {
  return css.replace(
    /\[data-theme="aurora"\]\[data-brand="([a-z0-9-]+)"\]/g,
    (_m, b: string) =>
      `:is([data-theme="aurora"][data-brand="${b}"], [data-brand="${b}"] [data-theme="aurora"]:where(:not([data-brand]), [data-brand="${b}"]))`,
  );
}

export function deriveBrandCss(
  repo: string,
  dir: string = join(repo, BRAND_DIR),
): string {
  let css = `/* Atlas: the brand layer, widened from ${relative(repo, dir)} (plugins/brand-css.ts). */\n`;
  for (const b of brandIds(repo, dir).slice(1)) {
    const f = join(dir, `${b}.css`);
    css +=
      `\n/* ── ${b}.css ── */\n` + widenBrandSelectors(readFileSync(f, "utf8"));
  }
  const out = join(repo, "node_modules/.cache/atlas");
  mkdirSync(out, { recursive: true });
  const file = join(out, "brands.css");
  writeFileSync(file, css);
  return file;
}

/**
 * `virtual:showcase-brands`: the brand ids for the page, and the same list for
 * the pre-paint bootstrap in index.html, so an unknown `?brand=` never paints.
 */
export function showcaseBrands(opts: {
  repo: string;
  /** The brand files' folder (absolute); default BRAND_DIR in `repo`. */
  brandsDir?: string;
}): Plugin {
  const ID = "virtual:showcase-brands";
  return {
    name: "showcase-brands",
    resolveId(id) {
      return id === ID ? "\0" + id : null;
    },
    load(id) {
      if (id !== "\0" + ID) return null;
      return `export default ${JSON.stringify(brandIds(opts.repo, opts.brandsDir))};`;
    },
    transformIndexHtml(html) {
      return html.replace(
        '/*sc-brands*/ ["aurora"]',
        JSON.stringify(brandIds(opts.repo, opts.brandsDir)),
      );
    },
  };
}
