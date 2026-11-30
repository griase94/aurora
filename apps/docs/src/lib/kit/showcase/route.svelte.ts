// Hash routes plus a query-state codec. Hash only: it works on a static host,
// on file:// and inside a claude.ai artifact. Every piece of view
// state lives in the hash, and only non-default values are written.
import brandList from "virtual:showcase-brands";
import { onFromParent } from "./frame/channel";

export type Theme = "day" | "night";
export type Lang = "en" | "de";
/**
 * The brand theme the whole page wears: `aurora` (Aurora's default brand,
 * the values of aurora.css) and one more per brand file the showcase-brands
 * plugin finds (plugins/brand-css.ts; the brand toolbar will point it at the
 * package's brands/*.css). With one brand the switch is hidden (HAS_BRANDS).
 */
export type Brand = string;
export const BRANDS: Brand[] = brandList;
export const HAS_BRANDS = BRANDS.length > 1;

const boot = typeof window !== "undefined" ? window.__SC_BOOT__ : undefined;

export const ui = $state({
  /** e.g. "/", "/c/button", "/f/colour" */
  path: "/",
  /** view state: control args, view, vp, ground, xray, inspect, peek… */
  query: {} as Record<string, string>,
  theme: (boot?.theme ?? "day") as Theme,
  lang: (boot?.lang ?? "en") as Lang,
  brand: (boot?.brand ?? "aurora") as Brand,
  /** Rendering as a same-origin frame (#frame=…): the page is only a stage. */
  frame: false,
  /** Reduced motion, read live. */
  reduced: false,
  /**
   * A specimen frame (`settle=end`) under Reduce Motion: the scripted gesture
   * still reaches its end state (`reduced` stays false), but jumps there
   * instead of playing.
   */
  instant: false,
  /** Coarse pointer (touch), read live. */
  coarse: false,
  /** Chrome state that is not in the hash. */
  paletteOpen: false,
  keysOpen: false,
  /**
   * The single-key shortcuts (N, I, X, A, /, ?). On by default; a viewer can
   * turn them off in the Keyboard list (WCAG 2.1.4), and the choice is kept
   * per browser. ⌘K / Ctrl K stays either way.
   */
  singleKeys: readSingleKeys(),
  drawerOpen: false,
  announce: "",
});

/**
 * decodeURIComponent that never throws: a hand-typed `%` (`?label=50%`) is
 * kept as written instead of blanking the page with a URIError.
 */
export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function parse(hash: string): {
  path: string;
  query: Record<string, string>;
  frame: boolean;
} {
  let h = hash.replace(/^#/, "");
  let frame = false;
  if (h.startsWith("frame=")) {
    frame = true;
    h = safeDecode(h.slice(6));
  }
  const qi = h.indexOf("?");
  const path = (qi >= 0 ? h.slice(0, qi) : h) || "/";
  const query: Record<string, string> = {};
  if (qi >= 0) {
    for (const kv of h.slice(qi + 1).split("&")) {
      if (!kv) continue;
      const i = kv.indexOf("=");
      const k = safeDecode((i < 0 ? kv : kv.slice(0, i)).replace(/\+/g, " "));
      query[k] = i < 0 ? "1" : safeDecode(kv.slice(i + 1).replace(/\+/g, " "));
    }
  }
  return { path: path.startsWith("/") ? path : "/" + path, query, frame };
}

export function hrefFor(
  path: string,
  query: Record<string, string> = {},
): string {
  const q = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  return "#" + path + (q ? "?" + q : "");
}

/** The hash for the current state, with theme and language carried when non-default. */
function currentHash(): string {
  const q = { ...ui.query };
  delete q["theme"];
  delete q["lang"];
  delete q["brand"];
  if (ui.theme === "night") q["theme"] = "night";
  if (ui.lang === "de") q["lang"] = "de";
  if (ui.brand !== "aurora") q["brand"] = ui.brand;
  return hrefFor(ui.path, q);
}

let applying = false;

function readHash() {
  if (typeof location === "undefined") return;
  const frameCfg = window.__SC_FRAME__;
  const r = frameCfg ? parse("#frame=" + frameCfg.route) : parse(location.hash);
  ui.frame = r.frame;
  ui.path = r.path;
  const q = { ...r.query };
  if (q["theme"] === "night" || q["theme"] === "day")
    setTheme(q["theme"] as Theme, { write: false, animate: false });
  if (q["lang"] === "de" || q["lang"] === "en")
    setLang(q["lang"] as Lang, { write: false });
  if (BRANDS.includes(q["brand"] as Brand))
    setBrand(q["brand"] as Brand, { write: false });
  delete q["theme"];
  delete q["lang"];
  delete q["brand"];
  ui.query = q;
}

// ── Scroll per history entry ─────────────────────────────────────────────
// A forward navigation (a link, the sidebar, ⌘K) opens the next page at its
// top. Back and Forward return to where the reader was on that entry: the
// position is kept in history.state, saved while scrolling and right before
// every navigation.
let saveTimer: ReturnType<typeof setTimeout> | undefined;

/** Remember the current scroll position on the current history entry. */
export function saveScroll() {
  if (ui.frame || typeof history === "undefined") return;
  try {
    const st = (history.state ?? {}) as Record<string, unknown>;
    if (st["sy"] === window.scrollY) return;
    history.replaceState({ ...st, sy: window.scrollY }, "");
  } catch {
    /* a sandboxed host may refuse; nothing to restore then */
  }
}

let restoreRun = 0;
/**
 * Scroll for the entry just arrived at: its saved position (Back/Forward) or
 * the top (a new entry). A lazily loaded page may not be tall enough on the
 * first frame, so a restore retries for a moment until it lands.
 */
function scrollForEntry() {
  const st = (history.state ?? {}) as Record<string, unknown>;
  const target = typeof st["sy"] === "number" ? (st["sy"] as number) : 0;
  const run = ++restoreRun;
  let tries = 0;
  const step = () => {
    if (run !== restoreRun) return;
    window.scrollTo({ top: target, behavior: "instant" as ScrollBehavior });
    if (Math.abs(window.scrollY - target) > 2 && tries++ < 90)
      requestAnimationFrame(step);
  };
  step();
}

/** Navigate to a page (a history entry). */
export function nav(path: string, query: Record<string, string> = {}) {
  saveScroll();
  ui.path = path;
  ui.query = query;
  if (!ui.frame) {
    applying = true;
    location.hash = currentHash();
    applying = false;
  }
  if (typeof window !== "undefined" && !ui.frame) {
    restoreRun++;
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }
}

/** Open (or close) the quick look without leaving the page underneath. */
export function peek(id: string | null, from: "home" | "all" = "home") {
  if (id) {
    ui.path = `/c/${id}`;
    ui.query = from === "all" ? { peek: "1", from: "all" } : { peek: "1" };
  } else {
    ui.path = from === "all" ? "/all" : "/";
    ui.query = {};
  }
  writeHash();
}

/** Change view state on the current page (replaces the entry, no history spam). */
export function setQuery(patch: Record<string, string | undefined | null>) {
  const q = { ...ui.query };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === null || v === "") delete q[k];
    else q[k] = v;
  }
  ui.query = q;
  writeHash();
}

function writeHash() {
  if (ui.frame || typeof history === "undefined") return;
  const h = currentHash();
  if (location.hash !== h) {
    try {
      history.replaceState(history.state, "", h);
    } catch {
      /* sandboxed hosts may refuse; the state still lives in memory */
    }
  }
}

function applyThemeToDom(theme: Theme) {
  document.documentElement.setAttribute("data-theme", "aurora");
  document.documentElement.classList.toggle("dark", theme === "night");
}

/**
 * Theme: data-theme="aurora" plus `.dark` on <html>. Never ModeWatcher — it
 * wipes data-theme and strips .dark. The morph is a View Transitions
 * crossfade (220 ms), instant under reduced motion.
 */
export function setTheme(
  theme: Theme,
  opts: { write?: boolean; animate?: boolean } = {},
) {
  const { write = true, animate = true } = opts;
  if (typeof document === "undefined") return;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  const change = () => {
    ui.theme = theme;
    applyThemeToDom(theme);
  };
  if (
    animate &&
    doc.startViewTransition &&
    !ui.reduced &&
    ui.theme !== theme &&
    !ui.frame
  ) {
    doc.startViewTransition(change);
  } else change();
  // A frame is the page's picture of a theme, never the reader's choice:
  // it writes neither storage nor the hash.
  if (write && !ui.frame) {
    try {
      localStorage.setItem("atlas.theme", theme);
    } catch {
      /* private window */
    }
    writeHash();
  }
}

/** Brand: `data-brand` on <html>; every specimen and probe below re-themes. */
export function setBrand(brand: Brand, opts: { write?: boolean } = {}) {
  ui.brand = brand;
  if (typeof document !== "undefined")
    document.documentElement.setAttribute("data-brand", brand);
  if (opts.write !== false && !ui.frame) {
    try {
      localStorage.setItem("atlas.brand", brand);
    } catch {
      /* private window */
    }
    writeHash();
  }
}

function readSingleKeys(): boolean {
  try {
    return localStorage.getItem("atlas.keys") !== "off";
  } catch {
    return true;
  }
}

export function setSingleKeys(on: boolean) {
  ui.singleKeys = on;
  if (ui.frame) return;
  try {
    if (on) localStorage.removeItem("atlas.keys");
    else localStorage.setItem("atlas.keys", "off");
  } catch {
    /* private window: the choice lasts for this visit */
  }
}

export function setLang(lang: Lang, opts: { write?: boolean } = {}) {
  ui.lang = lang;
  if (typeof document !== "undefined")
    document.documentElement.setAttribute("lang", lang);
  if (opts.write !== false && !ui.frame) {
    try {
      localStorage.setItem("atlas.lang", lang);
    } catch {
      /* private window */
    }
    writeHash();
  }
}

/** Announce through the one polite live region. */
export function announce(msg: string) {
  ui.announce = "";
  queueMicrotask(() => (ui.announce = msg));
}

export function startRouter() {
  readHash();
  const mqR = matchMedia("(prefers-reduced-motion: reduce)");
  const mqC = matchMedia("(pointer: coarse)");
  // A moment framed as evidence of a design option asks for
  // `settle=end`: its scripted gesture plays to the end state whatever the
  // viewer's motion setting, or every option rested on one look under
  // Reduce Motion; under Reduce Motion it jumps there.
  const settleEnd = () => ui.frame && ui.query["settle"] === "end";
  const readMotion = () => {
    ui.reduced = mqR.matches && !settleEnd();
    ui.instant = mqR.matches && settleEnd();
    document.documentElement.toggleAttribute("data-settle-instant", ui.instant);
  };
  readMotion();
  ui.coarse = mqC.matches;
  mqR.addEventListener("change", readMotion);
  mqC.addEventListener("change", () => (ui.coarse = mqC.matches));
  if (!ui.frame) {
    try {
      history.scrollRestoration = "manual";
    } catch {
      /* not all hosts allow it */
    }
  }
  window.addEventListener(
    "scroll",
    () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveScroll, 180);
    },
    { passive: true },
  );
  // Save right before a link navigates, so Back returns to this exact spot.
  document.addEventListener(
    "click",
    (e) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      if (a) saveScroll();
    },
    { capture: true },
  );
  window.addEventListener("hashchange", () => {
    if (applying) return;
    const before = { path: ui.path, peek: ui.query["peek"] === "1" };
    readHash();
    const peekMove = before.peek || ui.query["peek"] === "1";
    if (!ui.frame && ui.path !== before.path && !peekMove) scrollForEntry();
  });
  // A frame is driven by its parent: route, theme and language by message.
  if (ui.frame) {
    onFromParent((d) => {
      if (d.type !== "sc:frame") return;
      if (d.brand) setBrand(d.brand, { write: false });
      if (d.route) {
        const r = parse("#frame=" + d.route);
        ui.path = r.path;
        ui.query = r.query;
      }
      if (d.theme) setTheme(d.theme, { write: false, animate: false });
      if (d.lang) setLang(d.lang, { write: false });
      // The page's choice, kept in memory only: the frame never writes storage.
      if (typeof d.singleKeys === "boolean") ui.singleKeys = d.singleKeys;
    });
  }
}

export const q = {
  get(k: string, def = ""): string {
    return ui.query[k] ?? def;
  },
  on(k: string): boolean {
    return ui.query[k] === "1";
  },
};
