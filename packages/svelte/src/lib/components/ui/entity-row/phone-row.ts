/**
 * phoneRow: where a phone row (below 30rem) puts its status and its amount.
 *
 * The stylesheet's phone row gives the trail a third line under the meta,
 * always (rows-selection.css). That line's left half is empty, and it makes
 * every row a third taller than what it holds needs. In the `compact` layout
 * each row takes the first place that has room for its own content:
 *
 * - `split`: the amount ends the name's line, the status ends the meta's
 *   last line.
 * - `title`: a trail of one part (or a row without a meta) ends the name's
 *   line whole.
 * - `meta`: the name needs its whole line, so status and amount end the
 *   meta's last line together.
 *
 * The name is never narrowed for it: it shares its line only while it fits
 * that line whole. On the meta's line a strip as wide as the trail is
 * reserved behind the last fact (`--phone-trail-w`, EntityList.svelte). Where
 * the facts leave no room the strip wraps, so the trail gets the third line
 * back and nothing can ever overlap. Every amount keeps the right edge.
 *
 * CSS cannot ask whether two siblings fit one line, so the row is measured:
 * before its first paint in the browser, on a width change, on a change of
 * its content and when a web font has loaded. A server-rendered row shows
 * the third line until it hydrates.
 */
import { partition } from "./row-fit.js";

/**
 * How a phone row places its status and amount.
 *
 *  - `compact`: beside the name and the meta where they fit, else under them.
 *  - `regular`: always on a line of their own under the meta.
 *
 * Set per row with EntityRow's `phoneLayout`, per list with EntityList's, or
 * app-wide with the context's `entityRowPhoneLayout` (`provideAurora`,
 * `AuroraRoot`); the nearest one wins.
 */
export type EntityRowPhoneLayout = "compact" | "regular";

/**
 * The library default, used where neither the row, its list nor the context
 * names one.
 * @default "compact"
 */
export const ENTITY_ROW_PHONE_LAYOUT: EntityRowPhoneLayout = "compact";

export type PhonePlace = "split" | "title" | "meta";

/** What one phone row holds, each at its natural one-line width (px). */
export interface PhoneRowInput {
  /** The width of the row's text column. */
  avail: number;
  /** The name and the pills beside it. */
  title: number;
  /** The row has a meta line. */
  meta: boolean;
  /** The trail's parts in order: the status, then the amount. */
  parts: number[];
  /** The space between two things on one line. */
  gap: number;
}

/** Below this row width a row is a phone row (rows-selection.css). */
const PHONE_BELOW_REM = 30;
/** The trail's gap on a phone row (rows-selection.css). */
const GAP_REM = 0.75;
/** Sub-pixel layout (px). */
const ROUNDING = 0.5;

/**
 * The place of a row's trail and the width to keep free on the meta's last
 * line; null keeps the stylesheet's third line. Pure (phone-row.test.ts).
 */
export function placePhoneTrail(
  row: PhoneRowInput,
): { place: PhonePlace; reserve: number } | null {
  const { avail, title, meta, parts, gap } = row;
  if (parts.length === 0) return null;
  const trail = parts.reduce((sum, w) => sum + w, gap * (parts.length - 1));
  // A trail wider than the row wraps inside itself: it needs its own line.
  if (trail > avail - ROUNDING) return null;
  const besideName = (w: number) => title + gap + w <= avail - ROUNDING;
  if ((parts.length === 1 || !meta) && besideName(trail)) {
    return { place: "title", reserve: 0 };
  }
  if (!meta) return null;
  if (parts.length === 2 && besideName(parts[1]!)) {
    return { place: "split", reserve: parts[0]! + gap };
  }
  return { place: "meta", reserve: trail + gap };
}

const TITLE = ':scope > [data-slot="entity-row-title"]';
const META = ':scope > [data-slot="entity-row-meta"]';
const TRAIL = ':scope > [data-slot="entity-row-trail"]';
const MEASURE = ["data-row-fit-measure", "data-phone-measure"] as const;
/** The place a row was given; the layout's rules read it (EntityList.svelte). */
const PLACE = "data-phone-trail";
const PROPS = ["--phone-trail-w", "--phone-trail-h"] as const;

/** Each registered grid with the width and root size it was measured at. */
const rows = new Map<HTMLElement, string>();
const pending = new Set<HTMLElement>();

let resize: ResizeObserver | undefined;
let mutation: MutationObserver | undefined;
let frame = 0;
let queued = false;

const px = (value: string) => parseFloat(value) || 0;
const rootPx = () =>
  px(getComputedStyle(document.documentElement).fontSize) || 16;
const shown = (el: Element) => el.getClientRects().length > 0;

function clear(grid: HTMLElement): void {
  grid.removeAttribute(PLACE);
  for (const p of PROPS) grid.style.removeProperty(p);
}

/** Every pending row in one write, read, write pass. */
function flush(): void {
  const root = rootPx();
  const all = [...pending].filter((g) => g.isConnected && rows.has(g));
  pending.clear();
  // A row that is hidden or skipped now is measured once it is rendered.
  for (const g of all) rows.set(g, "");
  // A month the browser skips (`content-visibility: auto`) is not laid out
  // for this: the observer reports its rows once they are rendered.
  const { laid } = partition(all);
  const phone: HTMLElement[] = [];
  for (const g of laid) {
    const width = g.parentElement?.clientWidth ?? 0;
    rows.set(g, `${width}|${root}`);
    if (width > 0 && width < PHONE_BELOW_REM * root) phone.push(g);
    else clear(g);
  }
  // Measured without a place and with the name on one line, so what is read
  // does not depend on where the trail stood before.
  for (const g of phone) {
    clear(g);
    for (const a of MEASURE) g.setAttribute(a, "");
  }
  const placed = phone.map((g) => read(g, root));
  phone.forEach((g, i) => {
    for (const a of MEASURE) g.removeAttribute(a);
    const p = placed[i];
    if (!p) return;
    g.setAttribute(PLACE, p.place);
    g.style.setProperty("--phone-trail-w", `${Math.ceil(p.reserve)}px`);
    g.style.setProperty("--phone-trail-h", `${p.height}px`);
  });
}

function read(grid: HTMLElement, root: number) {
  const title = grid.querySelector<HTMLElement>(TITLE);
  const trail = grid.querySelector<HTMLElement>(TRAIL);
  if (!title || !trail) return null;
  const parts = [...trail.children].filter(
    (el) => shown(el) && el.getBoundingClientRect().width > 0,
  );
  // `split` finds the amount as the last child: a hidden one ends that.
  if (parts.length > 1 && parts.at(-1) !== trail.lastElementChild) return null;
  const names = [...title.children].filter(shown);
  const gap = px(getComputedStyle(title).columnGap);
  const boxes = parts.map((el) => el.getBoundingClientRect());
  const placed = placePhoneTrail({
    avail: title.getBoundingClientRect().width,
    title: names.reduce(
      (sum, el) => sum + el.getBoundingClientRect().width,
      gap * Math.max(0, names.length - 1),
    ),
    meta: !!grid.querySelector(META),
    parts: boxes.map((b) => b.width),
    gap: GAP_REM * root,
  });
  if (!placed) return null;
  const onMeta = placed.place === "split" ? boxes.slice(0, 1) : boxes;
  return { ...placed, height: Math.max(0, ...onMeta.map((b) => b.height)) };
}

/** Before the next paint: the rows one list mounts are measured together. */
function soon(grid: HTMLElement): void {
  pending.add(grid);
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    flush();
  });
}

function start(): void {
  // In the next frame, not in the callback: a place changes the row's own
  // height, which the observer would report again in the same frame.
  resize ??= new ResizeObserver((entries) => {
    const root = rootPx();
    for (const { target } of entries) {
      const g = target as HTMLElement;
      const key = `${g.parentElement?.clientWidth ?? 0}|${root}`;
      if (rows.has(g) && rows.get(g) !== key) pending.add(g);
    }
    if (pending.size && !frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        flush();
      });
    }
  });
  mutation ??= new MutationObserver((records) => {
    for (const { target } of records) {
      const el = target instanceof Element ? target : target.parentElement;
      const g = el?.closest<HTMLElement>('[data-slot="entity-row-grid"]');
      if (g && rows.has(g)) soon(g);
    }
  });
}

let fonts = false;
function watchFonts(): void {
  if (fonts) return;
  fonts = true;
  document.fonts?.addEventListener?.("loadingdone", () => {
    for (const g of rows.keys()) soon(g);
  });
}

/**
 * Gives a row's grid (`[data-slot="entity-row-grid"]`) the compact phone
 * layout. Returns the cleanup, which restores the regular one. EntityRow
 * calls it; a product row that stands on the same grid calls it from its
 * mount effect, beside `registerRowFit`.
 */
export function registerPhoneRow(grid: HTMLElement): () => void {
  if (
    typeof window === "undefined" ||
    typeof ResizeObserver === "undefined" ||
    typeof MutationObserver === "undefined"
  ) {
    return () => {};
  }
  start();
  watchFonts();
  rows.set(grid, "");
  resize!.observe(grid);
  mutation!.observe(grid, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  soon(grid);
  return () => {
    rows.delete(grid);
    pending.delete(grid);
    resize!.unobserve(grid);
    clear(grid);
    // A MutationObserver cannot let go of one target; it goes with the last.
    if (rows.size === 0) mutation!.disconnect();
  };
}
