/**
 * Settling a story before axe samples it (axe-stories.spec.ts), in its own
 * module so apps/docs/tests/kit/kit-mechanics.spec.ts can prove the settle-on-need
 * shortcut against a late-ending animation.
 */
import type { Page, Request } from "@playwright/test";
import { RECORDING } from "./ab-ledger";

/** What the settle step saw, for the A/B ledger. */
export type Settle = {
  /** Whether anything in the story could still move. */
  needed: boolean;
  /** Whether the full loop saw something move or change. */
  late: boolean;
  /** What could still move, null when nothing could. */
  why: string | null;
};

/**
 * A timer that fires within this many milliseconds counts as "can still
 * move". It is longer than the quiet window itself, so whatever a timer puts
 * on the page before the full loop would have ended (a bar that shows only
 * after 300 ms of waiting, a busy dot after 400 ms) is there for the scan. A
 * timer further out (a toast that leaves after 8 s) was never waited for.
 */
const SOON_MS = 1_000;

/**
 * The in-page half: which timers are pending, and how often the document
 * changed. Neither can be asked of a page afterwards, so this runs before any
 * script of the document, in every frame. It wraps the timer functions only
 * to note when each one is due and which render set it: a timer of the preview's
 * start-up or of the story shown before (Storybook leaves a 5 s one behind every
 * render) says nothing about the story on the page. A string, as in preview.ts.
 */
const WATCH_INIT_SCRIPT = `(() => {
  // A frame's first page can take over the window of its empty start page:
  // the timers are wrapped already, the document is a new one.
  if (window.__kitWatch) return window.__kitWatch.observe(document);
  const now = performance.now.bind(performance);
  const timers = new Map();
  const render = () => window.__STORYBOOK_PREVIEW__ && window.__STORYBOOK_PREVIEW__.currentRender;
  const note = (id, ms) => timers.set(id, { at: now() + (Number(ms) || 0), by: render() });
  const observer = new MutationObserver((records) => { watch.changes += records.length; });
  const watch = {
    changes: 0,
    document: null,
    observe(doc) {
      if (watch.document === doc) return;
      watch.document = doc;
      observer.observe(doc, { subtree: true, childList: true, attributes: true, characterData: true });
    },
    // Milliseconds until the last of this render's timers due within "ms" has fired, or null.
    dueWithin(ms) {
      let last = null;
      for (const { at, by } of timers.values()) {
        if (by !== render()) continue;
        const left = Math.max(0, at - now());
        if (left <= ms) last = Math.max(last ?? 0, left);
      }
      return last;
    },
  };
  window.__kitWatch = watch;
  watch.observe(document);
  const { setTimeout, setInterval, clearTimeout, clearInterval } = window;
  window.setTimeout = (handler, ms, ...args) => {
    const id = setTimeout.call(window, typeof handler !== "function" ? handler : (...given) => {
      timers.delete(id);
      return handler.apply(window, given);
    }, ms, ...args);
    note(id, ms);
    return id;
  };
  window.setInterval = (handler, ms, ...args) => {
    const id = setInterval.call(window, typeof handler !== "function" ? handler : (...given) => {
      const timer = timers.get(id);
      if (timer) timer.at = now() + (Number(ms) || 0);
      return handler.apply(window, given);
    }, ms, ...args);
    note(id, ms);
    return id;
  };
  // Either function clears either kind.
  window.clearTimeout = (id) => { timers.delete(id); clearTimeout.call(window, id); };
  window.clearInterval = (id) => { timers.delete(id); clearInterval.call(window, id); };
})()`;

/** The requests a watched page has not finished yet. */
const inFlight = new WeakMap<Page, Set<Request>>();

/**
 * Watch a page for what settle on need asks about. Call it before the first
 * navigation; a document that was not watched counts as one that can move.
 */
export async function watchSettle(page: Page): Promise<void> {
  if (inFlight.has(page)) return;
  const open = new Set<Request>();
  inFlight.set(page, open);
  page.on("request", (request) => open.add(request));
  page.on("requestfinished", (request) => open.delete(request));
  page.on("requestfailed", (request) => open.delete(request));
  await page.addInitScript({ content: WATCH_INIT_SCRIPT });
}

/**
 * Let the specimen go QUIET before axe samples: no finite Web Animation
 * running for a whole window.
 *
 * FREEZE_CSS cannot reach them: Svelte 5 transitions (`in:`, `out:`, `fade`)
 * run through `element.animate()`, which `animation: none` does not touch. A
 * story that types into a smart field (its play function) swaps the line text
 * through such a fade, and axe measured the half-faded colour (1.17:1 on one
 * run, a different story failing on the next). Each pass finishes what is
 * running; the window restarts whenever something was, because a play step
 * can start the next fade right after the first ends. The measurement itself
 * still runs once. Looping animations (spinners) are left alone: finishing
 * them would throw.
 */
export async function finishWebAnimations(
  page: Page,
  onNeed: boolean,
  probing = onNeed || RECORDING,
): Promise<Settle> {
  // A play function types with pauses longer than the quiet window, so wait
  // for it to END first (Storybook's render phase), whatever the quiet check
  // below would conclude between two keystrokes.
  await page
    .waitForFunction(
      `(() => {
        const r = window.__STORYBOOK_PREVIEW__ && window.__STORYBOOK_PREVIEW__.currentRender;
        return !r || ["played", "completing", "finished", "errored", "aborted"].includes(r.phase);
      })()`,
      undefined,
      { timeout: 15_000 },
    )
    .catch(() => undefined);
  // Storybook ends a render with a 100 ms timer of its own and then waits for
  // what still animates. Let that step pass, or the probe takes its timer for
  // the story's; an animation the probe has to see ends the wait.
  if (probing)
    await page
      .waitForFunction(RENDER_ENDED, undefined, { timeout: 1_000 })
      .catch(() => undefined);
  // Settle on need (KIT_MECHANICS): the quiet window below costs ~0.8 s per
  // scan and finds nothing to wait for on most stories. It still runs whenever
  // something can move (`whatMoves`), and only after a timer that is due soon
  // has fired and an open request was answered (or had SOON_MS for it). The
  // ledger records, in the KIT_MECHANICS=0 arm, whether the full loop saw
  // anything move or change on a story the probe called still: that is the
  // inversion this shortcut must never fail.
  const probe = probing ? await whatMoves(page) : null;
  if (onNeed && probe) {
    if (probe.why === null) return { needed: false, late: false, why: null };
    if (probe.timerMs !== null) await page.waitForTimeout(probe.timerMs);
    const until = Date.now() + SOON_MS;
    while (requestsOpen(page) && Date.now() < until)
      await page.waitForTimeout(30);
  }
  const QUIET_PASSES = 6;
  const PASS_MS = 60;
  let quiet = 0;
  let lastInk = "";
  let late = false;
  for (let pass = 0; pass < 80 && quiet < QUIET_PASSES; pass += 1) {
    const { finished, moved, ink } = (await page.evaluate(`(() => {
      const frames = [document, ...[...document.querySelectorAll("iframe")]
        .map((f) => { try { return f.contentDocument; } catch { return null; } })
        .filter(Boolean)];
      let n = 0;
      let moved = 0;
      let ink = "";
      for (const doc of frames) {
        for (const a of doc.getAnimations()) {
          const t = a.effect && a.effect.getComputedTiming();
          if (t && t.iterations !== Infinity) {
            if (a.playState !== "finished") moved += 1;
            try { a.finish(); n += 1; } catch {}
          }
        }
        // A fade driven from script (a timer writing opacity or colour) is
        // no Web Animation: its ink must also stand still for the window.
        for (const el of doc.querySelectorAll(".smart-line-text, .smart-line-text *")) {
          const cs = getComputedStyle(el);
          ink += cs.color + cs.opacity + "|";
        }
      }
      return { finished: n, moved, ink };
    })()`)) as { finished: number; moved: number; ink: string };
    // Something the probe would have had to see: an animation that was
    // still running when the loop reached it, or line ink that changed.
    if (moved > 0 || (pass > 0 && ink !== lastInk)) late = true;
    quiet = finished === 0 && ink === lastInk ? quiet + 1 : 0;
    lastInk = ink;
    await page.waitForTimeout(PASS_MS);
  }
  if (probe && (await look(page)).changes !== probe.changes) late = true;
  return { needed: probe?.why !== null, late, why: probe?.why ?? null };
}

type Look = {
  /** What can still move in this document, or null. */
  why: string | null;
  /** Until the last timer due within SOON_MS has fired, or null without one. */
  timerMs: number | null;
  /** How often the document and its frames have changed so far. */
  changes: number;
};

/** Browser-side: has Storybook ended the render, or does something animate? */
const RENDER_ENDED = `(() => {
  const r = window.__STORYBOOK_PREVIEW__ && window.__STORYBOOK_PREVIEW__.currentRender;
  return !r || !r.phase || ["completed", "afterEach", "finished", "errored", "aborted"].includes(r.phase) ||
    document.getAnimations().some((a) => {
      const t = a.effect && a.effect.getComputedTiming();
      return t && t.iterations !== Infinity && a.playState !== "finished";
    });
})()`;

/** Browser-side: can anything in this story still move? */
const LOOK = `(() => {
  const out = { why: null, timerMs: null, changes: 0 };
  const say = (why) => { out.why ??= why; };
  const preview = window.__STORYBOOK_PREVIEW__;
  const story = preview && preview.currentRender && preview.currentRender.story;
  if (story && (story.playFunction || (story.tags || []).includes("play-fn"))) say("play function");
  const frames = [document, ...[...document.querySelectorAll("iframe")]
    .map((f) => { try { return f.contentDocument; } catch { return null; } })
    .filter(Boolean)];
  for (const doc of frames) {
    for (const a of doc.getAnimations()) {
      const t = a.effect && a.effect.getComputedTiming();
      if (t && t.iterations !== Infinity && a.playState !== "finished") say("animation");
    }
    if (doc.querySelector(".smart-line-text")) say("smart line");
    const watch = doc.defaultView && doc.defaultView.__kitWatch;
    if (!watch || watch.document !== doc) { say("unwatched document"); continue; }
    out.changes += watch.changes;
    const due = watch.dueWithin(${SOON_MS});
    if (due !== null) {
      say("timer");
      out.timerMs = Math.max(out.timerMs ?? 0, due);
    }
  }
  return out;
})()`;

const requestsOpen = (page: Page): boolean =>
  (inFlight.get(page)?.size ?? 0) > 0;

async function look(page: Page): Promise<Look> {
  const seen = (await page.evaluate(LOOK)) as Look;
  return requestsOpen(page) ? { ...seen, why: seen.why ?? "request" } : seen;
}

/**
 * What can still move in the story: a play function, a finite animation that
 * has not finished (running, pending or paused), a smart field's line (its ink
 * is driven by timers), a timer of this render due within SOON_MS, or a request that has not
 * been answered (a part that is loaded when it is first needed). Two looks
 * 60 ms apart, so something that starts right after the first one still
 * counts, and so does a document that changed between them.
 */
async function whatMoves(page: Page): Promise<Look> {
  const first = await look(page);
  if (first.why !== null) return first;
  await page.waitForTimeout(60);
  const second = await look(page);
  if (second.why !== null) return second;
  if (second.changes !== first.changes) return { ...second, why: "change" };
  return second;
}
