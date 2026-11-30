import { describe, expect, it } from "vitest";
import {
  CUE_MIN,
  edgeState,
  restingScroll,
  type TabLabelBox,
} from "./tab-scroll.js";

const FADE = { hidden: 12, fade: 40 };

/** Label boxes from tab boxes (offsetLeft, width) and the tab's padding. */
function labels(tabs: [number, number][], pad: number): TabLabelBox[] {
  return tabs.map(([x, w]) => ({ start: x + pad, end: x + w - pad }));
}

/** Is a label cut by the leading transparent edge and still legible? */
function leadingHalfWord(left: number, ls: TabLabelBox[]): boolean {
  if (left <= 0) return false;
  const edge = left + FADE.hidden;
  return ls.some((l) => l.start < edge - 1 && l.end > edge + 2);
}

describe("restingScroll", () => {
  // The Overflow story at 390 (underline, measured): r3 rested at 45 of 51
  // and showed „daten" under the leading fade.
  const underline = labels(
    [
      [0, 104],
      [108, 90],
      [201, 96],
      [301, 69],
    ],
    12,
  );

  it("keeps whole words at the leading edge when the range is short", () => {
    const { left } = restingScroll({
      width: 320,
      max: 51,
      current: 0,
      labels: underline,
      active: 2,
      ...FADE,
    });
    expect(leadingHalfWord(left, underline)).toBe(false);
    expect(left).toBe(0);
  });

  // The segmented Overflow at 390: only 13px of „Verlauf" would show, too
  // little to read as a cue, but every other position cuts a leading
  // word, so the strip stays and that edge gets its chevron (edgeState).
  it("stays put rather than cut a leading word when no legible cue exists", () => {
    const seg = labels(
      [
        [0, 96],
        [100, 82],
        [185, 88],
        [277, 61],
      ],
      8,
    );
    const { left } = restingScroll({
      width: 310,
      max: 29,
      current: 0,
      labels: seg,
      active: 2,
      ...FADE,
    });
    expect(left).toBe(0);
  });

  it("scrolls to the last tab without a half word in front of it", () => {
    // Six tabs of 100px in a 320px strip, the last one active.
    const six = labels(
      Array.from({ length: 6 }, (_, i) => [i * 104, 100] as [number, number]),
      12,
    );
    const { left } = restingScroll({
      width: 320,
      max: 6 * 104 - 4 - 320,
      current: 0,
      labels: six,
      active: 5,
      ...FADE,
    });
    const act = six[5]!;
    expect(act.end).toBeLessThanOrEqual(left + 320);
    expect(leadingHalfWord(left, six)).toBe(false);
  });

  // The same story at 768 (measured): 63px of range, and „Stammdaten" is
  // 80px of text, so no position hides it. r3 rested at 57 and showed „ten";
  // now the strip stays at its start and the trailing fade shortens so the
  // active „Auslagen 2" is not faded.
  it("shortens the trailing fade rather than cut a leading word or fade the active label", () => {
    const at768: TabLabelBox[] = [
      { start: 12, end: 92 },
      { start: 124, end: 190 },
      { start: 221, end: 293 },
      { start: 325, end: 370 },
    ];
    const rest = restingScroll({
      width: 320,
      max: 63,
      current: 0,
      labels: at768,
      active: 2,
      ...FADE,
    });
    expect(rest.left).toBe(0);
    expect(rest.fadeStart).toBe(40);
    expect(rest.fadeEnd).toBe(320 - 293);
    expect(rest.fadeEnd).toBeGreaterThanOrEqual(FADE.hidden + 8);
  });

  it("keeps the active label clear of both fades in the middle of a long strip", () => {
    const ten = labels(
      Array.from({ length: 10 }, (_, i) => [i * 104, 100] as [number, number]),
      12,
    );
    const { left } = restingScroll({
      width: 320,
      max: 10 * 104 - 4 - 320,
      current: 0,
      labels: ten,
      active: 5,
      ...FADE,
    });
    const act = ten[5]!;
    expect(act.start).toBeGreaterThanOrEqual(left + 40);
    expect(act.end).toBeLessThanOrEqual(left + 320 - 40);
    expect(leadingHalfWord(left, ten)).toBe(false);
  });

  it("does not move a strip that already rests well", () => {
    const ten = labels(
      Array.from({ length: 10 }, (_, i) => [i * 104, 100] as [number, number]),
      12,
    );
    const input = {
      width: 320,
      max: 10 * 104 - 4 - 320,
      labels: ten,
      active: 5,
      ...FADE,
    };
    const first = restingScroll({ ...input, current: 0 }).left;
    expect(restingScroll({ ...input, current: first }).left).toBe(first);
  });

  it("shows the active label's start when nothing fits", () => {
    const wide = labels(
      [
        [0, 100],
        [104, 400],
      ],
      12,
    );
    const { left } = restingScroll({
      width: 320,
      max: 504 - 320,
      current: 0,
      labels: wide,
      active: 1,
      ...FADE,
    });
    expect(left).toBe(Math.min(184, 116 - 40));
  });
});

// A strip must never rest with content hidden and
// nothing legible at that edge. Either a cut label shows at least CUE_MIN
// (about three letters), or edgeState calls the edge bare and Tabs draws a
// chevron there.
describe("edgeState", () => {
  const four = labels(
    [
      [0, 104],
      [108, 90],
      [201, 96],
      [301, 69],
    ],
    12,
  );

  it("calls a 7px sliver bare, not a cue", () => {
    // „Verlauf" starts at 313; the transparent edge at 320 - 12 = 308 hides it.
    expect(edgeState({ width: 320, max: 51, left: 0, labels: four, hidden: 12 }))
      .toEqual({ start: "none", end: "bare" });
    // 7px of it before the edge is still bare.
    const sliver = four.map((l, i) => (i === 3 ? { start: 301, end: 346 } : l));
    expect(
      edgeState({ width: 320, max: 51, left: 0, labels: sliver, hidden: 12 }).end,
    ).toBe("bare");
  });

  it("calls a cut label a cue once CUE_MIN of it shows", () => {
    const cut = four.map((l, i) =>
      i === 3 ? { start: 308 - CUE_MIN, end: 340 } : l,
    );
    expect(
      edgeState({ width: 320, max: 51, left: 0, labels: cut, hidden: 12 }).end,
    ).toBe("cue");
  });

  it("names nothing at an edge with nothing past it", () => {
    expect(edgeState({ width: 320, max: 51, left: 51, labels: four, hidden: 12 }).end).toBe(
      "none",
    );
    expect(edgeState({ width: 400, max: 0, left: 0, labels: four, hidden: 12 })).toEqual({
      start: "none",
      end: "none",
    });
  });
});

describe("restingScroll with a cue to choose", () => {
  it("prefers a position that shows a legible trailing label", () => {
    // Ten tabs of 100px, the second active: from 0 the trailing edge cuts
    // the fourth label after only a few px; a short move shows enough of it.
    const ten = labels(
      Array.from({ length: 10 }, (_, i) => [i * 104, 100] as [number, number]),
      12,
    );
    const input = {
      width: 330,
      max: 10 * 104 - 4 - 330,
      current: 0,
      labels: ten,
      active: 1,
      ...FADE,
    };
    const { left } = restingScroll(input);
    const g = edgeState({ ...input, left, hidden: FADE.hidden });
    expect(g.end === "cue" || g.end === "none").toBe(true);
  });

  it("with chevrons, a missing cue costs nothing, so the strip does not move for one", () => {
    const ten = labels(
      Array.from({ length: 10 }, (_, i) => [i * 104, 100] as [number, number]),
      12,
    );
    const { left } = restingScroll({
      width: 330,
      max: 10 * 104 - 4 - 330,
      current: 0,
      labels: ten,
      active: 0,
      hidden: 28,
      fade: 56,
      chevrons: true,
    });
    expect(left).toBe(0);
  });
});


describe("restingScroll in a tight strip", () => {
  it("rests a label that just fits between the two shortest fades clear of both", () => {
    // 274px strip, chevron runs of 28px and an 8px gradient each side: a
    // 202px label fits exactly once, 36px in from either edge.
    const labels: TabLabelBox[] = [
      { start: 12, end: 160 },
      { start: 184, end: 386 },
      { start: 410, end: 600 },
    ];
    const rest = restingScroll({ width: 274, max: 340, current: 0, labels, active: 1, hidden: 28, fade: 56, chevrons: true });
    expect(184 - rest.left).toBeGreaterThanOrEqual(36);
    expect(rest.left + 274 - 386).toBeGreaterThanOrEqual(36);
    expect(Math.min(rest.fadeStart, rest.fadeEnd)).toBeGreaterThanOrEqual(36);
  });
});

describe("restingScroll when every position cuts a leading label", () => {
  // The underline Overflow at 390 with a fine pointer (polish, measured):
  // the chevron's 28px transparent run plus a 56px fade leave the active
  // „Auslagen" no clean position, so the strip rests at the end of its range
  // and „Stammdaten" ends 13px past the transparent run, a stray „en".
  const stammdaten: TabLabelBox = { start: 12, end: 92 };
  const auslagen: TabLabelBox = { start: 213, end: 285 };
  const verlauf: TabLabelBox = { start: 313, end: 358 };
  const strip: TabLabelBox[] = [stammdaten, { start: 120, end: 186 }, auslagen, verlauf];
  const input = {
    width: 320,
    max: 51,
    current: 0,
    labels: strip,
    active: 2,
    hidden: 28,
    fade: 56,
    chevrons: true,
  };

  it("widens the leading transparent run over the fragment", () => {
    const rest = restingScroll(input);
    expect(rest.left).toBe(51);
    // Nothing of „Stammdaten" is left outside the transparent run.
    expect(rest.left + rest.clearStart).toBeGreaterThan(stammdaten.end);
    // The active label still starts past the shortest gradient after it.
    expect(rest.clearStart + 8).toBeLessThanOrEqual(auslagen.start - rest.left);
  });

  it("leaves the run alone where the active label would meet the gradient", () => {
    const rest = restingScroll({ ...input, labels: [stammdaten, { start: 96, end: 160 }, verlauf], active: 1 });
    if (rest.clearStart > 0)
      expect(rest.clearStart + 8).toBeLessThanOrEqual(96 - rest.left);
  });

  it("keeps a wide leading fragment as a cut label rather than an empty well", () => {
    // „Geschäftsstelle Büromaterial" ends 125px past the transparent run:
    // hidden, it left a 125px well before the first tab.
    const wide: TabLabelBox = { start: -100, end: 79 + 125 };
    const rest = restingScroll({ ...input, labels: [wide, auslagen, verlauf], active: 1 });
    expect(rest.clearStart).toBe(0);
  });

  it("reports no run when a clean position exists", () => {
    const rest = restingScroll({ ...input, hidden: 12, fade: 40, chevrons: false });
    expect(rest.clearStart).toBe(0);
  });
});
