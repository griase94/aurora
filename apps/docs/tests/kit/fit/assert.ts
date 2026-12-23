/**
 * The measurements of the robustness sweep, run inside the page. Each is
 * self-contained (no closures, no imports of values), because
 * `page.evaluate` serialises the function. Each returns problem lines, empty
 * when the story holds.
 */

import type { FitCell } from "./matrix";

export type FitOptions = {
  /** Selector of the part boxes that may not overlap; `[data-fit-part]` is always included. */
  parts?: string[];
  /** Selectors of elements allowed to cut their text (a deliberate scroller). */
  allowClip?: string[];
  /** Selectors of controls the target-size rule leaves out (a link in a sentence). */
  exemptTargets?: string[];
  /**
   * Selectors of frames that pass a press on to the control inside them (a
   * field frame around its bare input): the frame's box is the target.
   */
  targetFrames?: string[];
  /** Lay the page out in this direction (`dir` on `<html>`, set before the story loads). */
  dir?: "rtl";
  /** Replaces the sampled matrix with these cells (a pointer kind runs its own). */
  cells?: readonly FitCell[];
  /** Also fail an element with a `container-type` that is under 1 px wide. */
  collapsedContainers?: boolean;
};

/** The smallest side of a coarse-pointer target, in px. */
export const COARSE_TARGET = 44;

/** Horizontal overflow of the page and of the story root. */
export const measureOverflow = (): string[] => {
  const out: string[] = [];
  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth + 1)
    out.push(`page scrolls sideways: ${doc.scrollWidth} > ${doc.clientWidth}`);
  const root = document.querySelector<HTMLElement>("#storybook-root");
  if (root && root.scrollWidth > root.clientWidth + 1)
    out.push(`story root overflows: ${root.scrollWidth} > ${root.clientWidth}`);
  return out;
};

/**
 * Text cut without a trace: an element that clips its overflow (`hidden`,
 * `clip`, a scroller) and holds text wider or taller than its box, unless it
 * ends the text with an ellipsis or a line clamp on purpose.
 */
export const measureClipped = ({
  allowClip,
}: {
  allowClip: string[];
}): string[] => {
  const out: string[] = [];
  const clips = (v: string) => v === "hidden" || v === "clip";
  for (const el of document.querySelectorAll<HTMLElement>(
    "#storybook-root *",
  )) {
    if (el.getClientRects().length === 0) continue;
    if (allowClip.some((s) => el.matches(s))) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden") continue;
    // Text in a child counts: a clipping box around a span cuts it too.
    if ((el.textContent ?? "").trim() === "") continue;
    const box = el.getBoundingClientRect();
    // A visually hidden box (screen-reader-only) clips by design.
    if (box.width <= 1 || box.height <= 1) continue;
    const clamp = cs.getPropertyValue("-webkit-line-clamp");
    const intended =
      cs.textOverflow === "ellipsis" || (clamp && clamp !== "none");
    if (intended) continue;
    const label = `${el.getAttribute("data-slot") ?? el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 30)}"`;
    if (clips(cs.overflowX) && el.scrollWidth > el.clientWidth + 1)
      out.push(`${label} clips ${el.scrollWidth - el.clientWidth}px sideways`);
    if (clips(cs.overflowY) && el.scrollHeight > el.clientHeight + 1)
      out.push(
        `${label} clips ${el.scrollHeight - el.clientHeight}px vertically`,
      );
  }
  return out;
};

/**
 * A container that collapsed: an element with a `container-type` other than
 * `normal` that is under 1 px wide while its content has width. A container is
 * sized ignoring its children, so a shrink-to-fit one shrinks to nothing.
 */
export const measureCollapsedContainers = (): string[] => {
  const out: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>(
    "#storybook-root *",
  )) {
    if (getComputedStyle(el).containerType === "normal") continue;
    if (el.getClientRects().length === 0) continue;
    // A container with nothing in it may be empty on purpose.
    if (el.getBoundingClientRect().width < 1 && el.scrollWidth > 1)
      out.push(
        `${el.getAttribute("data-slot") ?? el.tagName.toLowerCase()} is a container ${Math.round(el.getBoundingClientRect().width * 10) / 10}px wide`,
      );
  }
  return out;
};

/**
 * Overlap of named parts: any two matched boxes that are not nested and share
 * more than a pixel of area.
 */
export const measureOverlap = ({ parts }: { parts: string[] }): string[] => {
  const out: string[] = [];
  const els = [
    ...new Set(
      parts.flatMap((s) => [...document.querySelectorAll<HTMLElement>(s)]),
    ),
  ].filter((el) => el.getClientRects().length > 0);
  const name = (el: HTMLElement) =>
    el.getAttribute("data-fit-part") ??
    el.getAttribute("data-slot") ??
    el.tagName.toLowerCase();
  for (let i = 0; i < els.length; i++)
    for (let j = i + 1; j < els.length; j++) {
      const a = els[i]!;
      const b = els[j]!;
      if (a.contains(b) || b.contains(a)) continue;
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 1 && h > 1)
        out.push(
          `${name(a)} overlaps ${name(b)} by ${Math.round(w)}x${Math.round(h)}px`,
        );
    }
  return out;
};

/**
 * Coarse-pointer targets: every enabled control is at least `min` px on both
 * sides, or a `min` square around its centre lands on it at the centre and the
 * four corners (a hit area its pseudo-element extends). A native field inside
 * one of `frames` is measured by that frame, which forwards a press to it.
 */
export const measureTargets = async ({
  min,
  exempt,
  frames = [],
}: {
  min: number;
  exempt: string[];
  frames?: string[];
}): Promise<string[]> => {
  const out: string[] = [];
  const selector =
    "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=checkbox], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=option], [role=link]";
  for (const el of document.querySelectorAll<HTMLElement>(
    `#storybook-root :is(${selector})`,
  )) {
    if (
      el.matches(":disabled, [aria-disabled=true]") ||
      el.closest("[inert], [aria-hidden=true]") ||
      exempt.some((s) => el.matches(s))
    )
      continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.pointerEvents === "none") continue;
    // Only the native field is the frame's; a button inside the frame is its own target.
    const frame =
      frames.length && el.matches("input, textarea, select")
        ? (el.parentElement?.closest<HTMLElement>(frames.join(", ")) ?? el)
        : el;
    let r = frame.getBoundingClientRect();
    if (r.width <= 1 && r.height <= 1) continue;
    if (r.width >= min && r.height >= min) continue;
    // elementFromPoint answers null outside the viewport: bring it in view.
    // `instant`: a page with smooth scrolling would answer from a rect still moving.
    frame.scrollIntoView({
      block: "center",
      inline: "center",
      behavior: "instant",
    });
    const moved = frame.getBoundingClientRect();
    // A scroller answers its scroll event a frame later (a tab strip hides the
    // chevron at the edge it reached): probe what a finger would meet.
    if (moved.left !== r.left || moved.top !== r.top)
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    r = frame.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const half = min / 2;
    const reached = [
      [0, 0],
      [-half + 1, -half + 1],
      [half - 1, -half + 1],
      [-half + 1, half - 1],
      [half - 1, half - 1],
    ].every(([dx, dy]) => {
      const x = cx + dx!;
      const y = cy + dy!;
      // A probe point off the screen (an edge, a tall control) tests nothing.
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true;
      const hit = document.elementFromPoint(x, y);
      return hit !== null && (hit === frame || frame.contains(hit));
    });
    if (!reached)
      out.push(
        `${el.getAttribute("data-slot") ?? el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 30)}" is ${Math.round(r.width)}x${Math.round(r.height)}px, under ${min}`,
      );
  }
  return out;
};
