/**
 * The page's `theme-color`: the colour a phone gives its own bars around the
 * page where it reads the tag. One tag for the document, first in the head,
 * because a browser takes the first that matches. The shell that fills the
 * window writes it, or the outermost provider on a page without one.
 *
 * It follows the theme: a switch of scheme, brand or theme changes attributes
 * on html, body or an element around the shell, or the device's own scheme.
 * Scrolling and a dialog's scrim change neither.
 *
 * An app's own tag stays in force until the app names a `themeColor`. Tags
 * marked `data-aurora` are the ones for the first paint, before any script:
 * Aurora's goes before them.
 */

import { forgetEdges, readEdges } from "./edge-reread.js";

/**
 * `top` (default) the fill at the page's upper edge, a banner or the top bar,
 * and the ground on a page without a shell; `ground` the page's ground;
 * `none` writes no tag; or a CSS colour one cannot see through.
 */
export type ThemeColor = "top" | "ground" | "none" | (string & {});

export interface ThemeColorClaim {
  /** What the app named; undefined for the default. */
  readonly color: ThemeColor | undefined;
  /** The band over the bar, a box around whatever the app puts there. */
  readonly band?: HTMLElement | null;
  /** The bar at the upper edge where no band shows. */
  readonly bar?: HTMLElement | null;
  /** The elements whose fills make the ground over the page's own, the lowest first. */
  readonly ground?: readonly (HTMLElement | null | undefined)[];
}

const claims: (() => ThemeColorClaim)[] = [];
let tag: HTMLMetaElement | null = null;
let stop: (() => void) | null = null;
let idle = 0;
let pen: CanvasRenderingContext2D | null | undefined;

const hex = (parts: number[]) => `#${parts.map((n) => n.toString(16).padStart(2, "0")).join("")}`;

/** The fills, the lowest first, laid over each other, as `#rrggbb`: what every browser reads in a tag. */
function flat(all: string[]): string | null {
  const fills = all.filter((fill) => fill && fill !== "transparent" && fill !== "rgba(0, 0, 0, 0)");
  const plain = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(fills.at(-1) ?? "");
  if (plain) return hex(plain.slice(1).map(Number));
  if (fills.length === 0) return null;
  if (pen === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    pen = canvas.getContext?.("2d", { willReadFrequently: true }) ?? null;
  }
  if (!pen) return null;
  pen.clearRect(0, 0, 1, 1);
  for (const fill of fills) {
    pen.fillStyle = "rgba(0, 0, 0, 0)";
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 1, 1);
  }
  const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(0, 0, 1, 1).data;
  return a < 255 ? null : hex([r, g, b]);
}

const COLOUR = /(?:#[\da-f]{3,8}\b|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\))/gi;

/** What an element paints at its upper edge: its colour, and over it that of a gradient, exact for one from top to bottom. */
function fillsOf(el: Element): string[] {
  const { backgroundColor, backgroundImage } = getComputedStyle(el);
  const stops = /gradient\(/.test(backgroundImage) ? backgroundImage.match(COLOUR) : null;
  const up = /^linear-gradient\((?:0deg|to top)\b/.test(backgroundImage);
  const edge = stops?.at(up ? -1 : 0);
  return edge ? [backgroundColor, edge] : [backgroundColor];
}

function resolve({ color = "top", band, bar, ground = [] }: ThemeColorClaim): string | null {
  if (color === "none") return null;
  if (color !== "top" && color !== "ground") {
    // A variable or light-dark() is resolved where the theme stands; one without a value leaves the fill clear.
    const probe = (ground.find(Boolean) ?? document.body).appendChild(document.createElement("i"));
    probe.hidden = true;
    probe.style.backgroundColor = color;
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return flat([value]);
  }
  const page = [document.documentElement, document.body, ...ground].flatMap((el) => (el ? fillsOf(el) : []));
  if (color === "ground") return flat(page);
  const edge = band?.getBoundingClientRect();
  if (!band || !edge?.height) return flat([...page, ...(bar && bar.getBoundingClientRect().height > 0 ? fillsOf(bar) : [])]);
  // Whatever fills the band's upper edge from end to end paints it, however the app has wrapped it.
  const over = [...band.querySelectorAll("*")].filter((el) => {
    const box = el.getBoundingClientRect();
    const fills = box.height > 0 && box.top <= edge.top + 1 && box.width >= edge.width - 1;
    return fills && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  });
  return flat([...page, ...[band, ...over].flatMap(fillsOf)]);
}

function write(): void {
  const claim = claims.at(-1)?.();
  const foreign = document.head.querySelector('meta[name="theme-color"]:not([data-aurora])');
  const value = claim && (claim.color !== undefined || !foreign) ? resolve(claim) : null;
  if (value === null) {
    tag?.remove();
    tag = null;
    return;
  }
  tag ??= Object.assign(document.createElement("meta"), { name: "theme-color" });
  tag.dataset.aurora = "live";
  if (tag.content !== value) tag.content = value;
  const first = document.head.querySelector('meta[name="theme-color"]');
  if (first !== tag) document.head.insertBefore(tag, first ?? document.head.firstChild);
}

/** Runs `write` when the theme can have changed, once a frame at most. */
function watch(): () => void {
  let frame = 0;
  const later = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      write();
      readEdges([document.documentElement, document.body, bar, ...(ground ?? [])], tag?.content);
    });
  };
  const { band, bar, ground } = claims.at(-1)?.() ?? {};
  const seen = new MutationObserver(later);
  // Any attribute can carry a look, an app's own included; what a write finds unchanged it leaves alone.
  let el: HTMLElement | null = ground?.find(Boolean) ?? document.body;
  for (; el; el = el.parentElement) seen.observe(el, { attributes: true });
  if (bar) seen.observe(bar, { attributes: true });
  if (band) seen.observe(band, { attributes: true, childList: true, subtree: true });
  seen.observe(document.head, { childList: true });
  // A fill that fades is read again once it has arrived.
  const faded = (e: TransitionEvent) => {
    const at = e.target as Node;
    if (e.propertyName.startsWith("background") && (at === bar || band?.contains(at) || ground?.includes(at as HTMLElement) || at === document.body || at === document.documentElement)) later();
  };
  document.addEventListener("transitionend", faded);
  const dark = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
  dark?.addEventListener?.("change", later);
  later();
  return () => {
    cancelAnimationFrame(frame);
    seen.disconnect();
    document.removeEventListener("transitionend", faded);
    dark?.removeEventListener?.("change", later);
  };
}

function restart(): void {
  stop?.();
  cancelAnimationFrame(idle);
  stop = claims.length > 0 ? watch() : null;
  // An effect that asks again lets go first: the tag stays until the frame says that nobody did.
  if (!stop)
    idle = requestAnimationFrame(() => {
      write();
      forgetEdges();
    });
}

/**
 * Claims the document's tag until the returned function runs. The latest claim
 * holds; those made as `last`, a provider's, count where there is no other, the
 * first of them. Call it in an effect that reads what the claim reads: it asks again
 * whenever the effect does.
 */
export function claimThemeColor(claim: () => ThemeColorClaim, last = false): () => void {
  if (last) claims.unshift(claim);
  else claims.push(claim);
  restart();
  return () => {
    claims.splice(claims.indexOf(claim), 1);
    restart();
  };
}
