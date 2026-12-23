// The wall's work, paced. A tile mounts its specimen and later solves its fit
// with forced style and layout reads; all at once as a flick of the scroll
// brings twenty tiles in, that is one task of hundreds of milliseconds. Two
// lanes, both run from one animation frame:
//
// - Mounts: every frame mounts the nearest few queued tiles together and
//   flushes once. N mounts in one flush cost one style recalculation; one
//   flush per tile cost N of them (a recalculation can touch the whole
//   document, so mounting tile by tile made a wall pay it again and again).
// - Fits: solved in a slice of BUDGET_MS per frame (always at least one when
//   no tile mounted), after the frame's mounts, so a cheap fit (solved
//   earlier) costs no frame of its own and a heavy one is the frame's only
//   work.
//
// Both run nearest first: ordered by how far each job's element is from the
// viewport, so what the reader sees fills before what is only ahead of it (a
// Back to the wall mounts the restored position first). A queue is ordered
// once per frame, and only when jobs were added since the last time, so a
// frame with nothing new reads no rect.
//
// A mounted tile is kept until the mounted specimens together hold more than
// SPECIMEN_BUDGET elements; only then are the farthest ones (beyond FAR_PX)
// dropped, farthest first. The budget counts the specimens, not the document:
// the wall's own chrome is constant and outside what a drop can free, so a
// document-wide count sat below the empty wall itself and dropped every far
// tile at every batch. Distance alone never drops one: a wall scrolled back and
// forth would mount and drop the same tiles, and the way back up would pay
// for every one of them again. Under the budget no rect is read for it.

import { flushSync } from "svelte";

type Job = { run: () => void; el?: Element };
const fits: Job[] = [];
const mounts: Job[] = [];
let frame = 0;
let fitsDirty = false;
let mountsDirty = false;

/** The time one frame spends on fits, in ms (a frame is 16 ms; the rest is the browser's). */
export const BUDGET_MS = 6;
/** The most tiles one frame mounts, in one flush: about a screen of them. */
export const MOUNT_BATCH = 12;
/**
 * The elements the mounted specimens may hold together before far ones are
 * dropped. It is a ceiling on the live DOM, set by what the wall was measured
 * to scroll without long tasks (app#864: the whole wall mounted, no tile
 * dropped), not a fraction of today's count. Measured 14.11.2026 with every
 * tile mounted (100 specimens, median 19 elements, largest 289): 3,453 at
 * 1440, 3,604 at 390, 3,591 at 2560. So today's wall is never trimmed, with
 * about 400 elements (11 %, some 20 median specimens) to spare; once the kit
 * grows past that, the farthest tiles are dropped instead of the DOM growing
 * past what was measured. Raise it only with a new scroll measurement.
 */
export const SPECIMEN_BUDGET = 4000;
/** A specimen is dropped only this far (px) from the viewport. */
export const FAR_PX = 4000;

/** How far an element is from the viewport vertically: 0 inside it. */
export function distance(el: Element | undefined): number {
  if (!el) return Infinity;
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  if (r.bottom < 0) return -r.bottom;
  if (r.top > vh) return r.top - vh;
  return 0;
}

/** Orders a queue nearest first; reads every rect once, in one pass. */
function byDistance(queue: Job[]) {
  if (queue.length < 2) return;
  const d = new Map(queue.map((j) => [j, distance(j.el)] as const));
  queue.sort((a, b) => d.get(a)! - d.get(b)!);
}

function pump() {
  frame = 0;
  const start = performance.now();
  const spent = () => performance.now() - start;
  let mounted = false;
  if (mounts.length) {
    if (mountsDirty) byDistance(mounts);
    mountsDirty = false;
    for (const j of mounts.splice(0, MOUNT_BATCH)) j.run();
    // One flush for the whole batch: one style recalculation, not one per tile.
    flushSync();
    mounted = true;
    trim();
  }
  if (fits.length) {
    if (fitsDirty) byDistance(fits);
    fitsDirty = false;
    // A frame whose mounts used its slice leaves the fits to the next one.
    while (fits.length && !(mounted && spent() >= BUDGET_MS)) {
      fits.shift()!.run();
      if (spent() >= BUDGET_MS) break;
    }
  }
  if (fits.length || mounts.length) frame = requestAnimationFrame(pump);
}

// ── Whether the wall is still settling.
let loads = 0;

/**
 * Counts a tile's specimen code while it loads (its chunk), so `settling`
 * knows a tile is about to mount and change height. Returns the promise.
 */
export function loading<T>(p: Promise<T>): Promise<T> {
  loads++;
  const done = () => void loads--;
  p.then(done, done);
  return p;
}

/**
 * True while a tile's code is loading or a mount or a fit is queued: the
 * wall's heights may still change. A scroll held in place (anchor.ts) keeps
 * holding until this is false, or a tile above its target that mounts late
 * (its chunk waited behind the ones a long scroll started) pushes the target
 * down after the hold has let go.
 */
export function settling(): boolean {
  return loads > 0 || mounts.length > 0 || fits.length > 0;
}

function add(queue: Job[], job: () => void, el?: Element): () => void {
  const j: Job = { run: job, el };
  queue.push(j);
  if (queue === fits) fitsDirty = true;
  else mountsDirty = true;
  if (!frame) frame = requestAnimationFrame(pump);
  return () => {
    const i = queue.indexOf(j);
    if (i >= 0) queue.splice(i, 1);
  };
}

/**
 * Runs a fit on a coming animation frame, in order of the distance of `el`
 * (the tile) from the viewport; returns a cancel for a job not yet run.
 */
export function schedule(job: () => void, el?: Element): () => void {
  return add(fits, job, el);
}

/**
 * Queues a mount. The nearest MOUNT_BATCH queued mounts run together on a
 * coming frame and are flushed once, so `job` only sets the tile's state and
 * never flushes itself. Returns a cancel for a job not yet run.
 */
export function scheduleMount(job: () => void, el?: Element): () => void {
  return add(mounts, job, el);
}

// ── What is mounted, and the budget that decides when a far tile goes.
type Kept = { drop: () => void; host: Element };
const kept = new Map<Element, Kept>();

/**
 * Registers a mounted tile with the function that unmounts it; returns the
 * unregister. `host` is the element that holds the specimen: its elements are
 * what the budget counts (default: the tile). A tile unmounted by the budget
 * unregisters itself in its `drop`.
 */
export function keep(
  el: Element,
  drop: () => void,
  host: Element = el,
): () => void {
  kept.set(el, { drop, host });
  return () => void kept.delete(el);
}

/** The elements the mounted specimens hold now; a tree walk, no style or layout read. */
function specimenElements(): number {
  let n = 0;
  for (const { host } of kept.values())
    n += host.getElementsByTagName("*").length;
  return n;
}

/**
 * Over budget: drops the farthest specimens (beyond FAR_PX) until the elements
 * they free cover the excess. Under it nothing is dropped and no rect is read.
 */
export function trim(budget = SPECIMEN_BUDGET) {
  let over = specimenElements() - budget;
  if (over <= 0) return;
  const far = [...kept]
    .map(([el, k]) => ({ el, k, d: distance(el) }))
    .filter((x) => x.d > FAR_PX)
    .sort((a, b) => b.d - a.d);
  for (const x of far) {
    if (over <= 0) break;
    over -= x.k.host.getElementsByTagName("*").length;
    x.k.drop();
  }
}
