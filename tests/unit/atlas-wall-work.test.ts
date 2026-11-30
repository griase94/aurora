/**
 * The wall's specimen budget (wall/work.ts): a mounted tile is kept while the
 * mounted specimens together are under the budget, however far it is, and no
 * rect is read for it; over it, the farthest specimens go first, and never one
 * inside FAR_PX. The wall's own chrome does not count.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FAR_PX,
  distance,
  keep,
  trim,
} from "../../apps/docs/src/lib/kit/showcase/wall/work";

const made: HTMLElement[] = [];

/** A tile with `n` elements inside, whose box starts `top` px from the top of the viewport. */
function tile(top: number, n = 10): HTMLElement {
  const el = document.createElement("div");
  for (let i = 0; i < n; i++) el.appendChild(document.createElement("span"));
  document.body.appendChild(el);
  el.getBoundingClientRect = () =>
    ({
      top,
      bottom: top + 300,
      left: 0,
      right: 300,
      width: 300,
      height: 300,
    }) as DOMRect;
  made.push(el);
  return el;
}

afterEach(() => {
  for (const el of made.splice(0)) el.remove();
});

describe("distance", () => {
  it("is 0 inside the viewport and the gap outside it", () => {
    expect(distance(tile(100))).toBe(0);
    expect(distance(tile(window.innerHeight + 500))).toBe(500);
    expect(distance(tile(-800))).toBe(500);
    expect(distance(undefined)).toBe(Infinity);
  });
});

describe("trim", () => {
  /** Registers `el` with its own elements as the specimen. */
  const hold = (el: HTMLElement, drop: () => void) => keep(el, drop);

  it("drops nothing while the specimens are under their budget, however far a tile is", () => {
    const far = tile(FAR_PX * 3);
    const drop = vi.fn();
    const off = hold(far, drop);
    trim(far.getElementsByTagName("*").length);
    expect(drop).not.toHaveBeenCalled();
    off();
  });

  it("counts the specimens, not the document: the elements around a tile never push it over", () => {
    // A document far larger than the budget, with one small far specimen in it.
    const filler = tile(0, 500);
    const far = tile(FAR_PX * 3, 10);
    const drop = vi.fn();
    const off = hold(far, drop);
    trim(50);
    expect(drop).not.toHaveBeenCalled();
    off();
    filler.remove();
  });

  it("reads no rect while under budget", () => {
    const far = tile(FAR_PX * 3);
    const rect = vi.spyOn(far, "getBoundingClientRect");
    const off = hold(far, vi.fn());
    trim(1000);
    expect(rect).not.toHaveBeenCalled();
    off();
  });

  it("counts the host the tile names, not the whole tile", () => {
    const t = tile(FAR_PX * 3, 0);
    // The tile's own chrome: 30 elements that no drop frees.
    for (let i = 0; i < 30; i++) t.appendChild(document.createElement("i"));
    const host = document.createElement("div");
    for (let i = 0; i < 5; i++) host.appendChild(document.createElement("b"));
    t.appendChild(host);
    const drop = vi.fn();
    const off = keep(t, drop, host);
    // The host holds 5 elements: a budget of 5 is not exceeded, though the tile holds 36.
    trim(5);
    expect(drop).not.toHaveBeenCalled();
    trim(4);
    expect(drop).toHaveBeenCalledTimes(1);
    off();
  });

  it("over the budget drops the farthest first, and only as many as cover the excess", () => {
    const nearish = tile(window.innerHeight + FAR_PX + 100);
    const far = tile(window.innerHeight + FAR_PX * 3);
    const farthest = tile(window.innerHeight + FAR_PX * 6);
    const drops: string[] = [];
    const offs = [
      hold(nearish, () => drops.push("nearish")),
      hold(far, () => drops.push("far")),
      hold(farthest, () => drops.push("farthest")),
    ];
    // 30 specimen elements; a budget of 15 is 15 over: the farthest tile's 10 do not cover it, the next one's do.
    trim(15);
    expect(drops).toEqual(["farthest", "far"]);
    for (const off of offs) off();
  });

  it("never drops a tile inside FAR_PX, even when the budget is zero", () => {
    const here = tile(200);
    const ahead = tile(window.innerHeight + FAR_PX - 10);
    const drop = vi.fn();
    const offs = [hold(here, drop), hold(ahead, drop)];
    trim(0);
    expect(drop).not.toHaveBeenCalled();
    for (const off of offs) off();
  });
});
