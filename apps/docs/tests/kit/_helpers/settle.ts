/**
 * Settling a story before axe samples it (axe-stories.spec.ts), in its own
 * module so apps/docs/tests/kit/kit-mechanics.spec.ts can prove the settle-on-need
 * shortcut against a late-ending animation.
 */
import type { Page } from "@playwright/test";
import { RECORDING } from "./ab-ledger";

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
): Promise<{ needed: boolean; late: boolean }> {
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
  // Settle on need (KIT_MECHANICS): the quiet window
  // below costs ~0.8 s per scan and finds nothing to wait for on most
  // stories. It still runs whenever something can move: a play function, a
  // finite animation that has not finished (running, pending or paused), or
  // a smart field's line, whose ink is driven by timers. Two looks a pass
  // apart, so an animation that starts right after the first look still
  // counts. The ledger records, in the flag-off arm, whether the full loop
  // ever finished something on a story the probe called still: that is the
  // inversion this shortcut must never fail.
  const needed = onNeed || RECORDING ? await settleNeeded(page) : true;
  if (onNeed && !needed) return { needed, late: false };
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
  return { needed, late };
}

/** Browser-side: can anything in this story still move? */
const MOVING = `(() => {
  const preview = window.__STORYBOOK_PREVIEW__;
  const story = preview && preview.currentRender && preview.currentRender.story;
  if (story && (story.playFunction || (story.tags || []).includes("play-fn"))) return "play";
  const frames = [document, ...[...document.querySelectorAll("iframe")]
    .map((f) => { try { return f.contentDocument; } catch { return null; } })
    .filter(Boolean)];
  for (const doc of frames) {
    for (const a of doc.getAnimations()) {
      const t = a.effect && a.effect.getComputedTiming();
      if (t && t.iterations !== Infinity && a.playState !== "finished") return "animation";
    }
    if (doc.querySelector(".smart-line-text")) return "smart-line";
  }
  return null;
})()`;

export async function settleNeeded(page: Page): Promise<boolean> {
  if ((await page.evaluate(MOVING)) !== null) return true;
  await page.waitForTimeout(60);
  return (await page.evaluate(MOVING)) !== null;
}
