// @vitest-environment node
/**
 * X-ray tags never sit on a component or a line of text: placeLabelFree
 * reports when nothing round the component is free, and nearestFreeSpot
 * finds the closest free place in the scene for a tag with a leader line.
 */
import { describe, expect, it } from "vitest";
import {
  edgePoint,
  nearestFreeSpot,
  segmentHits,
  overlaps,
  placeLabelFree,
} from "../../apps/docs/src/lib/kit/showcase/stage/geometry";

const bounds = { x: 0, y: 0, w: 400, h: 300 };

describe("X-ray label placement", () => {
  it("places a tag above its component when that is free", () => {
    const box = { x: 100, y: 100, w: 80, h: 30 };
    const label = placeLabelFree(box, 60, 16, [], bounds);
    expect(label).not.toBeNull();
    expect(label!.y + label!.h).toBeLessThanOrEqual(box.y);
  });

  it("reports null when text surrounds the component on every side", () => {
    const box = { x: 100, y: 100, w: 80, h: 30 };
    const text = [
      { x: 0, y: 0, w: 400, h: 98 },
      { x: 0, y: 132, w: 400, h: 168 },
      { x: 0, y: 98, w: 98, h: 34 },
      { x: 182, y: 98, w: 218, h: 34 },
    ];
    expect(placeLabelFree(box, 60, 16, text, bounds)).toBeNull();
  });

  it("finds the nearest free spot clear of every obstacle", () => {
    const box = { x: 100, y: 100, w: 80, h: 30 };
    const text = [{ x: 0, y: 0, w: 400, h: 200 }];
    const spot = nearestFreeSpot(box, 60, 16, text, bounds);
    expect(spot).not.toBeNull();
    expect(text.some((t) => overlaps(spot!, t))).toBe(false);
    expect(spot!.y).toBeGreaterThanOrEqual(200);
  });

  it("aims the leader at the component's nearest edge", () => {
    const box = { x: 100, y: 100, w: 80, h: 30 };
    expect(edgePoint(box, { x: 140, y: 260 })).toEqual({ x: 140, y: 130 });
  });
  it("keeps a leader line off another component's box", () => {
    // The review card: an avatar above the medallion. Free space sits above
    // the avatar; a leader from there would cross the avatar.
    const medallion = { x: 20, y: 120, w: 50, h: 50 };
    const avatar = { x: 20, y: 60, w: 46, h: 46 };
    const bounds = { x: 0, y: 0, w: 400, h: 300 };
    const blocked = [
      { x: 80, y: 40, w: 320, h: 260 },
      avatar,
      { x: 0, y: 180, w: 80, h: 120 },
    ];
    const spot = nearestFreeSpot(medallion, 60, 16, blocked, bounds, 10, [
      avatar,
    ]);
    expect(spot).not.toBeNull();
    const from = { x: spot!.x + 30, y: spot!.y + 8 };
    const to = {
      x: Math.max(20, Math.min(70, from.x)),
      y: Math.max(120, Math.min(170, from.y)),
    };
    expect(segmentHits(from, to, avatar)).toBe(false);
    expect(segmentHits({ x: 40, y: 20 }, { x: 40, y: 130 }, avatar)).toBe(true);
    expect(segmentHits({ x: 0, y: 20 }, { x: 10, y: 130 }, avatar)).toBe(false);
  });
});
