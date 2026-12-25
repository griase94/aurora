/**
 * Links between Handbuch pages from inside a Svelte block.
 *
 * A block renders inside the preview iframe (`iframe.html`), so a relative
 * `?path=…` would load the docs page INSIDE the frame without the sidebar.
 * The manager lives next to the preview; `target="_top"` takes the whole
 * window there.
 *
 * WHERE THE MANAGER IS. Not at `/`. The deployed site is composed: Aurora
 * Atlas at `/`, the Handbook at `/handbook/`. A root-absolute `/?path=…`
 * left the Handbook for the Atlas overview. The preview document sits
 * in the Handbook's own folder (`/handbook/iframe.html`, or `/iframe.html` when
 * the Storybook is served alone, as the kit specs do), so the folder of the
 * document the block runs in IS the manager's address, whatever it is
 * mounted under.
 */

/** The folder a document lives in, with a trailing slash: "/handbook/" for /handbook/iframe.html?id=… */
export function folderOf(href: string): string {
  return new URL(".", href).pathname;
}

/** The Handbook's folder as seen from the running preview; "/" where there is no window (unit tests, SSR). */
export function handbookBase(): string {
  const href = (globalThis as { location?: { href: string } }).location?.href;
  return href ? folderOf(href) : "/";
}

/** The manager URL of a docs page. */
export function docsHref(docsId: string, base = handbookBase()): string {
  return `${base}?path=/docs/${docsId}`;
}

/** The manager URL of one story (a Keymap row's proving story). */
export function storyHref(storyId: string, base = handbookBase()): string {
  return `${base}?path=/story/${storyId}`;
}

export const TOP = "_top";

/**
 * A same-site address the Handbook itself serves, relative to the document the
 * link is clicked in: the manager (`?path=`), the preview and the Markdown
 * pages, all under the Handbook's own folder, and the agent index. The agent
 * index (`kit.json`, `llms*.txt`) is published at the site root AND in the
 * Handbook's folder, so both are the Handbook's own. Nothing else at the root
 * is: in the composed site `/?path=` is the Atlas overview, and `/c/` and
 * `/iframe.html` do not exist there.
 */
export function isHandbookAddress(
  pathAndSearch: string,
  base = handbookBase(),
): boolean {
  const agentIndex = /^(?:(?:kit|catalog)\.json|llms[\w-]*\.txt)$/;
  const inFolder =
    /^(?:$|\?|(?:kit|catalog)\.json$|llms[\w-]*\.txt$|iframe\.html|c\/)/;
  if (
    pathAndSearch.startsWith(base) &&
    inFolder.test(pathAndSearch.slice(base.length))
  )
    return true;
  return (
    pathAndSearch.startsWith("/") && agentIndex.test(pathAndSearch.slice(1))
  );
}

/**
 * The Atlas beside this Handbook, or null when there is none. The composed
 * site serves the Atlas at its root and the Handbook at `/handbook/`; a
 * Handbook served alone (`pnpm kit:dev`, the kit specs) has no Atlas beside
 * it, and a link would point at itself.
 */
export function atlasBase(base = handbookBase()): string | null {
  return /\/handbook\/$/.test(base) ? base.replace(/handbook\/$/, "") : null;
}

/**
 * An Atlas page by its id (`#/c/<id>`, from `kit-atlas.json`: kit-gen joins
 * the Atlas's own index, so only a page that exists is ever linked), or the
 * Atlas's front door without an id; null without an Atlas beside the Handbook.
 */
export function atlasHref(id?: string, base = handbookBase()): string | null {
  const atlas = atlasBase(base);
  if (atlas === null) return null;
  return id ? `${atlas}#/c/${encodeURIComponent(id)}` : atlas;
}

/** The Atlas's own page (its root document; its routes live in the hash), as seen from this Handbook. */
export function isAtlasAddress(
  pathname: string,
  base = handbookBase(),
): boolean {
  const atlas = atlasBase(base);
  return (
    atlas !== null && (pathname === atlas || pathname === `${atlas}index.html`)
  );
}
