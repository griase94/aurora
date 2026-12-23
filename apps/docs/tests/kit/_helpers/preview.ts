/**
 * One preview document for many stories (app#742).
 *
 * Every kit scan used to open `iframe.html` afresh: a full Storybook boot
 * (bundle, CSS, fonts, preview.ts) twice per story test, once per theme. That
 * boot, not axe, was most of a scan's cost. `StoryNavigator` boots the preview
 * once and then switches stories over Storybook's channel
 * (`setCurrentStory`, as @storybook/test-runner does), which re-renders the
 * story in the same document.
 *
 * WHAT MAKES A SWITCH SAFE. A switched-to story must see the document a fresh
 * load would have given it, or its verdict is about the previous story's
 * leftovers. So a switch is only trusted when all of this holds, and
 * otherwise the story is opened with a fresh `page.goto` instead (a
 * "fallback", counted and reported):
 *
 *  - Scope: the page only ever switches between stories of ONE stories file.
 *    A stories file imports the same modules, and so the same CSS chunks, for
 *    each of its stories; a story of another file would render under CSS a
 *    fresh load never gives it (chunk CSS from an earlier file stays in the
 *    document, and several chunks carry global rules: `:root`, `html:has()`,
 *    utility layers). axe-stories.spec.ts makes one test per stories file for
 *    exactly this reason; `show()` refuses a cross-file switch with a fresh
 *    load.
 *  - Clean document, checked in the page at Storybook's `storyChanged` event,
 *    which fires after the previous story was torn down and before the next
 *    one renders. Compared with the snapshot taken before the FIRST story of
 *    this document rendered: the same `<head>` nodes (a story that injected a
 *    style or loaded a chunk's CSS lazily leaves one behind; a module preload,
 *    which runs and styles nothing, is not counted), the same `<body>`
 *    children (a portal its teardown did not remove; bits-ui's live-region
 *    announcer is allowed while it is empty) with the same attributes (an
 *    `aria-hidden` an overlay left on the story root), the same attributes on
 *    `<html>` (the theme's `dark` class aside: the theme is checked separately)
 *    and `<body>` (Storybook's own `sb-*` layout classes aside: they belong to
 *    the next story's layout), and focus back on the body.
 *  - Browser storage is replayed, not inherited. A per-story test ran in a
 *    fresh browser context, so its Light pass started with empty storage and
 *    its Dark pass with what the Light pass left (same tab, `goto`). At each
 *    switch the hook clears localStorage, sessionStorage and the page's
 *    cookies and writes exactly that state back (`StorageState`), before the
 *    next story renders. A fresh load does the same before `goto`.
 *  - Everything a spec added to the previous story is removed at the switch:
 *    its freeze style (`data-kit-freeze`) and the scroll position.
 *
 * The theme stays a URL global: one document per theme. `updateGlobals` next
 * to `setCurrentStory` is known to reload the preview on this Storybook line
 * (percy-storybook#1397), so a theme change is a fresh load, and every theme
 * guard of the caller (`.dark`, `data-theme`, pinned story globals, Stage
 * frames) runs after a switch exactly as after a load.
 *
 * What a switch cannot reset is module state: a store, a cache or an id
 * counter a story's module keeps between renders. Scoping a document to one
 * stories file bounds that to the file's own stories. A timer a module started
 * under an earlier story counts as that story's, so settle on need does not
 * wait for it (`settle.ts`). The A/B ledger
 * (`ab-ledger.ts`) comparing the two mechanics is the proof that no current story depends on it.
 */
import type { Page } from "@playwright/test";
import { watchSettle } from "./settle";
import { storyUrl, type KitThemeGlobal } from "./story-url";

/** Browser storage a story starts with: `[key, value]` pairs in order. */
export type StorageState = {
  local: Array<[string, string]>;
  session: Array<[string, string]>;
  cookies: Array<[string, string]>;
};

/** An empty browser, as a fresh context starts. */
export const EMPTY_STORAGE: StorageState = {
  local: [],
  session: [],
  cookies: [],
};

/**
 * Where a story's pass starts: `"fresh"` is a new browser context (what a
 * per-story test's first pass had: empty before the boot, the boot's own
 * writes after it), a `StorageState` is what an earlier pass left.
 */
export type StartingStorage = "fresh" | StorageState;

/** `window.name` prefix that hands a starting storage to the next document. */
const STORAGE_HANDOFF = "kit-storage:";

/** How a story was opened, for the run's statistics. */
export type OpenedBy = "fresh" | "channel" | "fallback";

/** Elements Storybook itself puts on `<body>`; never a story's leftover. */
const BODY_CHROME_IDS = [
  "storybook-root",
  "storybook-docs",
  "storybook-highlights-root",
  "storybook-a11y-vision-filters",
];

/**
 * The in-page half, installed before any preview script runs. It hooks the
 * channel the moment Storybook assigns it (`globalThis.__STORYBOOK_ADDONS_CHANNEL__`),
 * so the first `storyPrepared` of the document, which arrives after the
 * stories file was imported and before anything rendered, becomes the
 * baseline. A string, because `page.evaluate(fn)` is unreliable under this
 * repo's TS transform (axe-stories.spec.ts).
 */
export const NAV_INIT_SCRIPT = `(() => {
  if (window.__kitNav) return;
  const CHROME = ${JSON.stringify(BODY_CHROME_IDS)};
  const nav = {
    seq: 0,
    prepared: [],
    switches: [],
    baseline: null,
    boot: null,
    pendingStorage: null,
  };
  window.__kitNav = nav;

  const attrs = (el, keep) => {
    const out = {};
    if (!el) return out;
    for (const a of el.attributes) {
      const v = keep(a.name, a.value);
      if (v !== null) out[a.name] = v;
    }
    return out;
  };
  // An empty class or style attribute is the same document as none.
  const classesWithout = (value, drop) =>
    value.split(/\\s+/).filter((c) => c && !drop(c)).sort().join(" ") || null;
  const htmlAttrs = () => attrs(document.documentElement, (n, v) =>
    n === "class" ? classesWithout(v, (c) => c === "dark") : n === "style" ? v.trim() || null : v);
  // The a11y addon's vision decorator writes "filter: none" on <body> in
  // every render and in its cleanup (addon-a11y, "visionFilter"), so a fresh
  // document has it the moment its story renders: furniture, not a leftover.
  const bodyStyle = () => {
    const out = [];
    for (const p of document.body.style) if (p !== "filter") out.push(p + ":" + document.body.style.getPropertyValue(p));
    return out.length ? out.sort().join(";") : null;
  };
  const bodyAttrs = () => attrs(document.body, (n, v) =>
    n === "class" ? classesWithout(v, (c) => c.startsWith("sb-")) : n === "style" ? bodyStyle() : v);
  const ours = (el) => el.hasAttribute && el.hasAttribute("data-kit-freeze");
  // A module preload only fetches a script's bytes: it runs nothing and
  // styles nothing, so a lazily imported chunk's preload is no leftover.
  // (Its module having RUN is module state; see the header.)
  const inertHead = (el) => el.tagName === "LINK" && el.rel === "modulepreload";
  // bits-ui's live-region announcer is created once per document and kept.
  // EMPTY, it is a hidden element without text or role, which no axe rule
  // can report and no layout sees; with text in it, it is a leftover.
  const idleAnnouncer = (el) =>
    el.getAttribute("data-slot") === "announcer" &&
    el.hasAttribute("aria-live") &&
    el.childElementCount === 0 &&
    (el.textContent || "").trim() === "";

  const readStorage = () => {
    const pairs = (s) => {
      const out = [];
      try { for (let i = 0; i < s.length; i += 1) { const k = s.key(i); out.push([k, s.getItem(k)]); } } catch {}
      return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    };
    const cookies = (document.cookie || "").split(/;\\s*/).filter(Boolean).map((c) => {
      const at = c.indexOf("=");
      return at < 0 ? [c, ""] : [c.slice(0, at), c.slice(at + 1)];
    }).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return { local: pairs(localStorage), session: pairs(sessionStorage), cookies };
  };
  const writeStorage = (state) => {
    try { localStorage.clear(); sessionStorage.clear(); } catch {}
    for (const [name] of readStorage().cookies) {
      document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
      document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    }
    try {
      for (const [k, v] of state.local) localStorage.setItem(k, v);
      for (const [k, v] of state.session) sessionStorage.setItem(k, v);
    } catch {}
    for (const [k, v] of state.cookies) document.cookie = k + "=" + v + "; path=/";
  };
  nav.readStorage = readStorage;
  nav.writeStorage = writeStorage;
  if (typeof window.name === "string" && window.name.startsWith(${JSON.stringify(STORAGE_HANDOFF)})) {
    const state = JSON.parse(window.name.slice(${STORAGE_HANDOFF.length}));
    window.name = "";
    writeStorage(state);
  }

  // A body child that stays (the story root above all) keeps its attributes
  // too: an "aria-hidden" or "inert" a story's overlay left on it would hide
  // the next story from axe. Storybook shows and hides its own two roots with
  // "hidden", which belongs to the next story's view.
  const childAttrs = (el) => JSON.stringify(attrs(el, (n, v) =>
    n === "hidden" && CHROME.includes(el.id) ? null
    : n === "class" ? classesWithout(v, () => false)
    : n === "style" ? v.trim() || null : v));

  const snapshot = () => ({
    head: [...document.head.children].filter((el) => !ours(el)),
    body: [...document.body.children],
    children: new Map([...document.body.children].map((el) => [el, childAttrs(el)])),
    html: JSON.stringify(htmlAttrs()),
    bodyAttrs: JSON.stringify(bodyAttrs()),
  });

  // Why the document is not what a fresh load would show the next story.
  const dirt = () => {
    const base = nav.baseline;
    if (!base) return ["no baseline: the first story of this document never reached storyPrepared"];
    const reasons = [];
    const head = [...document.head.children].filter((el) => !ours(el));
    const addedHead = head.filter((el) => !base.head.includes(el) && !inertHead(el));
    if (addedHead.length > 0) reasons.push("head gained " + addedHead.map((el) => el.outerHTML.slice(0, 120)).join(", "));
    if (base.head.some((el) => !head.includes(el))) reasons.push("head lost a node");
    const body = [...document.body.children];
    const addedBody = body.filter((el) => !base.body.includes(el) && !CHROME.includes(el.id) && !idleAnnouncer(el));
    if (addedBody.length > 0) reasons.push("body kept " + addedBody.map((el) => el.outerHTML.slice(0, 160)).join(", "));
    if (base.body.some((el) => !body.includes(el))) reasons.push("body lost a node");
    for (const [el, was] of base.children) {
      if (body.includes(el) && childAttrs(el) !== was) reasons.push("body child " + (el.id ? "#" + el.id : "<" + el.tagName.toLowerCase() + ">") + " attributes " + childAttrs(el) + " vs " + was);
    }
    if (JSON.stringify(htmlAttrs()) !== base.html) reasons.push("<html> attributes " + JSON.stringify(htmlAttrs()) + " vs " + base.html);
    if (JSON.stringify(bodyAttrs()) !== base.bodyAttrs) reasons.push("<body> attributes " + JSON.stringify(bodyAttrs()) + " vs " + base.bodyAttrs);
    const active = document.activeElement;
    if (active && active !== document.body && active !== document.documentElement) reasons.push("focus stayed on <" + active.tagName.toLowerCase() + ">");
    return reasons;
  };

  const attached = new WeakSet();
  const attach = (channel) => {
    if (!channel || typeof channel.on !== "function" || attached.has(channel)) return;
    attached.add(channel);
    // After the previous story's teardown, before the next one renders.
    channel.on("storyChanged", (id) => {
      for (const el of document.querySelectorAll("[data-kit-freeze]")) el.remove();
      nav.switches.push({ id, reasons: dirt() });
      window.scrollTo(0, 0);
      if (nav.pendingStorage) {
        writeStorage(nav.pendingStorage);
        nav.pendingStorage = null;
      }
    });
    channel.on("storyPrepared", (payload) => {
      nav.seq += 1;
      nav.prepared.push({ id: payload && payload.id, seq: nav.seq });
      if (!nav.baseline) {
        nav.baseline = snapshot();
        nav.boot = readStorage();
      }
    });
  };

  let current = globalThis.__STORYBOOK_ADDONS_CHANNEL__;
  attach(current);
  Object.defineProperty(globalThis, "__STORYBOOK_ADDONS_CHANNEL__", {
    configurable: true,
    enumerable: true,
    get() { return current; },
    set(value) { current = value; attach(value); },
  });
})()`;

/** A fresh `iframe.html` load is at most this many switches old. */
export const RECYCLE_AFTER = 50;

/**
 * Opens stories in one preview document per theme, switching over the
 * channel where that is safe and loading afresh where it is not.
 */
export class StoryNavigator {
  /** Per kind of open, for the run's annotation. */
  readonly counts: Record<OpenedBy, number> = {
    fresh: 0,
    channel: 0,
    fallback: 0,
  };
  /** Why each fallback happened, `story: reason`. */
  readonly fallbacks: string[] = [];

  private theme: KitThemeGlobal | null = null;
  private importPath: string | null = null;
  private switchesSinceLoad = 0;
  private installed = false;
  private forceFresh = true;
  /** This document booted from an empty browser, so its boot state is "fresh". */
  private bootedEmpty = false;

  constructor(private readonly page: Page) {}

  /** The next `show()` loads afresh (after a failed story, say). */
  invalidate(): void {
    this.forceFresh = true;
  }

  /**
   * Show `id` in theme `theme`, starting from `storage`. Resolves once
   * Storybook prepared the story in a clean document; the caller then waits
   * for the render and runs its guards exactly as after a `page.goto`.
   */
  async show(
    id: string,
    importPath: string,
    theme: KitThemeGlobal,
    storage: StartingStorage,
  ): Promise<OpenedBy> {
    const sameDocument =
      !this.forceFresh &&
      this.theme === theme &&
      this.importPath === importPath &&
      this.switchesSinceLoad < RECYCLE_AFTER &&
      (storage !== "fresh" || this.bootedEmpty);
    if (sameDocument) {
      const reasons = await this.switchTo(id, storage);
      if (reasons.length === 0) {
        this.switchesSinceLoad += 1;
        this.counts.channel += 1;
        return "channel";
      }
      this.fallbacks.push(`${id} (${theme}): ${reasons.join("; ")}`);
      await this.load(id, importPath, theme, storage);
      this.counts.fallback += 1;
      return "fallback";
    }
    await this.load(id, importPath, theme, storage);
    this.counts.fresh += 1;
    return "fresh";
  }

  /**
   * Open `id` once more with a fresh load: the switch that showed it passed
   * the clean-document check, but a guard after it failed. Counted as a
   * fallback instead of the switch.
   */
  async reload(
    id: string,
    importPath: string,
    theme: KitThemeGlobal,
    storage: StartingStorage,
    reason: string,
  ): Promise<void> {
    this.fallbacks.push(`${id} (${theme}): ${reason}`);
    await this.load(id, importPath, theme, storage);
    this.counts.channel -= 1;
    this.counts.fallback += 1;
  }

  /** The current document's storage, to hand to the story's next pass. */
  async storage(): Promise<StorageState> {
    return (await this.page.evaluate(
      `window.__kitNav ? window.__kitNav.readStorage() : ${JSON.stringify(EMPTY_STORAGE)}`,
    )) as StorageState;
  }

  /** A one-line summary for a test annotation. */
  summary(): string {
    const { fresh, channel, fallback } = this.counts;
    return `fresh ${fresh}, channel ${channel}, fallback ${fallback}`;
  }

  private async load(
    id: string,
    importPath: string,
    theme: KitThemeGlobal,
    storage: StartingStorage,
  ): Promise<void> {
    if (!this.installed) {
      await watchSettle(this.page);
      await this.page.addInitScript({ content: NAV_INIT_SCRIPT });
      this.installed = true;
    }
    // Replay the story's starting storage before the new document's boot:
    // the init script writes it from `window.name`, which survives a
    // same-origin navigation, so whatever the outgoing story writes while it
    // unloads cannot reach the next one. The first load of a page comes from
    // about:blank in a new context, whose storage is empty already.
    if (this.page.url().startsWith("http")) {
      const state = storage === "fresh" ? EMPTY_STORAGE : storage;
      await this.page.evaluate(
        `window.name = ${JSON.stringify(STORAGE_HANDOFF)} + ${JSON.stringify(JSON.stringify(state))}`,
      );
    }
    await this.page.goto(storyUrl(id, theme), { waitUntil: "load" });
    await this.page.waitForFunction(
      `!!(window.__kitNav && window.__kitNav.prepared.some((p) => p.id === ${JSON.stringify(id)})) || document.body.classList.contains("sb-show-errordisplay")`,
      undefined,
      { timeout: 20_000 },
    );
    this.theme = theme;
    this.importPath = importPath;
    this.switchesSinceLoad = 0;
    this.forceFresh = false;
    this.bootedEmpty = storage === "fresh";
  }

  /** Emit the switch; resolve with the hook's reasons the document is dirty. */
  private async switchTo(
    id: string,
    storage: StartingStorage,
  ): Promise<string[]> {
    // A fresh context's storage, after the boot: what this document's own
    // first story started with (its documents always load from empty).
    const state = storage === "fresh" ? "nav.boot" : JSON.stringify(storage);
    const before = (await this.page.evaluate(
      `(() => {
        const nav = window.__kitNav;
        const channel = globalThis.__STORYBOOK_ADDONS_CHANNEL__;
        if (!nav || !channel) return -1;
        nav.pendingStorage = ${state};
        const seq = nav.seq;
        channel.emit("setCurrentStory", { storyId: ${JSON.stringify(id)}, viewMode: "story" });
        return seq;
      })()`,
    )) as number;
    if (before < 0)
      return ["the channel hook is not installed in this document"];
    try {
      await this.page.waitForFunction(
        `window.__kitNav.prepared.some((p) => p.seq > ${before} && p.id === ${JSON.stringify(id)}) || document.body.classList.contains("sb-show-errordisplay")`,
        undefined,
        { timeout: 20_000 },
      );
    } catch {
      return [`Storybook never prepared ${id} after setCurrentStory`];
    }
    const switched = (await this.page.evaluate(
      `(() => {
        const nav = window.__kitNav;
        const last = nav.switches[nav.switches.length - 1];
        return last && last.id === ${JSON.stringify(id)} ? last.reasons : ["no storyChanged event for this switch"];
      })()`,
    )) as string[];
    if (switched.length > 0) return switched;
    // Wait until the new story has MOUNTED, not merely been prepared. The
    // caller's render check accepts content portaled onto the body, and an
    // allowed leftover there (the idle announcer) would otherwise pass it
    // before the new story put anything on the page. A fresh document has
    // no such leftover, so a load needs no such wait.
    try {
      await this.page.waitForFunction(
        `(() => {
          const r = window.__STORYBOOK_PREVIEW__ && window.__STORYBOOK_PREVIEW__.currentRender;
          return document.body.classList.contains("sb-show-errordisplay") ||
            (!!r && r.id === ${JSON.stringify(id)} && (r.notYetRendered === false || ["errored", "aborted"].includes(r.phase)));
        })()`,
        undefined,
        { timeout: 20_000 },
      );
    } catch {
      return [`${id} never mounted after the switch`];
    }
    return [];
  }
}
