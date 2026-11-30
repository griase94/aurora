/**
 * Remove comments before matching.
 *
 * Conservative on purpose: it may leave code in (a `//` inside a string), it
 * may never take code out. An imperfect strip can therefore only cause a false
 * RED, never a false green — which is the right direction for a guard.
 */
export function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/^[ \t]*\/\/.*$/gm, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

/**
 * True for a kit-site file under src/: a page's `*.stories.svelte` or
 * `*.mdx`, an Atlas specimen (`*.showcase.svelte`, whose Do/Don't pairs
 * show the wrong way on purpose), or anything in the sites themselves
 * (`apps/docs/src/lib/kit/`).
 *
 * The app's source guards (raw <select>, hand-written year sets, table cell
 * density, the card edge census, one StageBanner, radio keyboards) were
 * written for code that ships. The Handbuch ships nothing — the build proof
 * shows the app's CSS byte-identical to main's — and it shows raw markup ON
 * PURPOSE: a Don't, a fixture year, a specimen table, the Stage's own width
 * picker. Those guards skip these files; the kit guards (tests/unit/kit-*)
 * are the ones that read them.
 */
export function isHandbuchFile(path: string): boolean {
  const p = path.replaceAll("\\", "/");
  return (
    p.endsWith(".stories.svelte") ||
    p.endsWith(".showcase.svelte") ||
    p.endsWith(".mdx") ||
    /(^|\/)src\/lib\/kit\//.test(p)
  );
}
