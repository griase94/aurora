// @vitest-environment node
/**
 * Where the Anatomy puts a pin (apps/docs/src/lib/kit/handbuch/pin.ts).
 *
 * Pins centred on a part's top edge covered the words of a
 * text part ("0 ausgewählt", ErrorScreen's lines), and two parts with one
 * box (a row and its stretched link) drew one pin on top of the other.
 * Round 3: the same centred pin hid 50 to 100% of every small part it named
 * (Select's chevron, StatCard's dot, OptionGrid's radio dot, Timeline's
 * connector), floated in empty space over a fieldset, and sat 2px from the
 * screen edge for a part on the host's left edge.
 */
import { describe, expect, it } from "vitest";
import {
  PIN_REACH,
  SMALL_PART,
  anchorFor,
  candidatesFor,
  coverage,
  placePins,
  spreadPins,
  type PartGeometry,
} from "../../apps/docs/src/lib/kit/handbuch/pin";

const box = (over: Partial<PartGeometry>): PartGeometry => ({
  left: 100,
  top: 40,
  width: 120,
  height: 44,
  textLike: false,
  textTop: 52,
  container: false,
  unpainted: false,
  ...over,
});

describe("anchorFor", () => {
  it("centres a large box's pin on its top edge", () => {
    expect(anchorFor(box({}))).toEqual({ x: 160, y: 40 });
  });

  it("sets a text part's pin in the margin beside its first line", () => {
    const at = anchorFor(
      box({
        textLike: true,
        width: 300,
        height: 40,
        firstLine: { left: 100, top: 42, height: 16 },
      }),
    );
    // The tag and its ring end 4px before the first letter, centred on
    // the line, so it reaches neither the letter nor the line above.
    expect(at.x + PIN_REACH).toBe(96);
    expect(at.y).toBe(50);
  });

  it("puts a text part's pin above the line where it has no margin", () => {
    const at = anchorFor(
      box({
        textLike: true,
        left: 8,
        width: 300,
        height: 20,
        firstLine: { left: 8, top: 40, height: 16 },
      }),
    );
    expect(at.y + PIN_REACH).toBeLessThanOrEqual(40);
    expect(at.x - PIN_REACH).toBeGreaterThanOrEqual(0);
  });

  it("follows a right-aligned sentence to its first line, not its box", () => {
    const at = anchorFor(
      box({
        textLike: true,
        width: 400,
        height: 32,
        firstLine: { left: 380, top: 40, height: 16 },
      }),
    );
    expect(at.x).toBe(364);
  });

  // Every small shape the round-3 probe found covered, at its real size.
  const small: [string, number, number][] = [
    ["StatCard dot", 8, 8],
    ["Timeline connector", 1, 10],
    ["ListStatusPill glyph", 12, 12],
    ["Select chevron", 16, 16],
    ["OptionGrid radio dot", 16, 16],
    ["EntityRow chevron", 18, 18],
    ["StatusPill", 64, 22],
    ["CountBadge", 22, 18],
  ];
  for (const [name, width, height] of small) {
    it(`covers at most a quarter of a small part (${name}, ${width}x${height})`, () => {
      const part = box({ width, height, textTop: null });
      expect(coverage(anchorFor(part), part)).toBeLessThanOrEqual(0.25);
    });
  }

  it("covers at most a quarter of any small part, wherever it sits", () => {
    for (let left = 0; left < 40; left += 7)
      for (let w = 1; w < SMALL_PART; w += 3)
        for (let h = 1; h < 60; h += 4) {
          const part = box({ left, top: 0, width: w, height: h });
          expect(coverage(anchorFor(part), part)).toBeLessThanOrEqual(0.25);
        }
  });

  it("seats an unpainted group's pin outside its corner", () => {
    for (const over of [
      { unpainted: true },
      { unpainted: true, container: true },
    ]) {
      const at = anchorFor(box({ width: 600, height: 200, ...over }));
      expect(at).toEqual({ x: 96, y: 40 - PIN_REACH });
    }
  });

  it("seats a painted hull's pin on its own corner", () => {
    const at = anchorFor(box({ width: 600, height: 200, container: true }));
    expect(at).toEqual({ x: 100, y: 40 });
  });

  it("moves a pin off a box whose text starts right under its top edge", () => {
    const part = box({ width: 90, height: 34, textTop: 44 });
    expect(anchorFor(part).y).toBeLessThan(part.top);
  });

  it("keeps the tag inside the host for a part on its left edge", () => {
    const at = anchorFor(box({ left: 0, width: 16, height: 16 }));
    expect(at.x - PIN_REACH).toBeGreaterThanOrEqual(0);
  });
});

describe("spreadPins", () => {
  it("keeps pins that do not touch where they are", () => {
    const pins = [
      { n: 1, x: 0, y: 0 },
      { n: 2, x: 100, y: 0 },
    ];
    expect(spreadPins(pins)).toEqual(pins);
  });

  it("moves the later of two overlapping pins sideways, in reading order", () => {
    const [a, b] = spreadPins([
      { n: 2, x: 50, y: 10 },
      { n: 1, x: 50, y: 10 },
    ]);
    expect(a).toEqual({ n: 1, x: 50, y: 10 });
    expect(b!.n).toBe(2);
    expect(b!.x - a!.x).toBeGreaterThanOrEqual(24);
  });
});

describe("placePins", () => {
  const line = (left: number, top: number, right: number, bottom: number) => ({
    left,
    top,
    right,
    bottom,
  });

  it("draws pins a few pixels apart in height on one line", () => {
    const pins = placePins(
      [
        { n: 1, ownText: [], candidates: [{ x: 50, y: 93 }] },
        { n: 2, ownText: [], candidates: [{ x: 90, y: 93 }] },
        { n: 3, ownText: [], candidates: [{ x: 130, y: 91 }] },
        { n: 4, ownText: [], candidates: [{ x: 170, y: 140 }] },
      ],
      [],
      { width: 400 },
    );
    expect(pins.map((p) => p.y)).toEqual([91, 91, 91, 140]);
  });

  it("moves a pin to a candidate that clears every line of text", () => {
    // MultiselectChip: "Zweckbetrieb"'s margin is "Sphäre"'s last letters.
    const sphaere = line(13, 5, 57, 25);
    const zweck = line(63, 5, 148, 25);
    const [pin] = placePins(
      [
        {
          n: 3,
          ownText: [zweck],
          candidates: candidatesFor({
            left: 63,
            top: 5,
            width: 85,
            height: 20,
            textLike: true,
            firstLine: { left: 63, top: 5, height: 20 },
            container: false,
            unpainted: true,
          }),
        },
      ],
      [sphaere, zweck],
      { width: 200 },
    );
    const tag = {
      left: pin!.x - 10,
      right: pin!.x + 10,
      top: pin!.y - 10,
      bottom: pin!.y + 10,
    };
    for (const t of [sphaere, zweck])
      expect(
        Math.min(tag.right, t.right) - Math.max(tag.left, t.left) <= 1 ||
          Math.min(tag.bottom, t.bottom) - Math.max(tag.top, t.top) <= 1,
      ).toBe(true);
  });

  it("never stacks two pins", () => {
    const corner = candidatesFor({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
      textLike: false,
      container: true,
      unpainted: false,
    });
    const placed = placePins(
      [1, 2, 3].map((n) => ({ n, ownText: [], candidates: corner })),
      [],
      { width: 400 },
    );
    for (const a of placed)
      for (const b of placed)
        if (a !== b)
          expect(Math.abs(a.x - b.x) >= 24 || Math.abs(a.y - b.y) >= 24).toBe(
            true,
          );
  });
});

describe("placePins around small parts and the host's edge", () => {
  it("keeps a pin off a neighbouring small part (StatCardStrip's meter)", () => {
    const meter = { left: 12, top: 12, right: 200, bottom: 16 };
    const summary = {
      left: 12,
      top: 20,
      width: 188,
      height: 44,
      textLike: false,
      container: false,
      unpainted: true,
    };
    const [pin] = placePins(
      [{ n: 3, ownText: [], candidates: candidatesFor(summary) }],
      [meter],
      { width: 220 },
    );
    expect(pin!.y - 10).toBeGreaterThanOrEqual(meter.bottom - 1);
  });

  it("never puts a pin past the host's right edge", () => {
    const card = {
      left: 0,
      top: 40,
      width: 358,
      height: 48,
      textLike: false,
      container: true,
      unpainted: false,
    };
    const blocked = [{ left: 0, top: 0, right: 358, bottom: 30 }];
    const [pin] = placePins(
      [{ n: 1, ownText: [], candidates: candidatesFor(card) }],
      blocked,
      { width: 358 },
    );
    expect(pin!.x + PIN_REACH).toBeLessThanOrEqual(358);
  });
  it("pushes a crowded pin left when the right would leave the host", () => {
    // Three parts that share the host's top right corner and no candidate
    // that clears the others: pushing right would put the tags past the edge.
    const corner = [{ x: 76, y: 0 }];
    const pins = placePins(
      [1, 2, 3].map((n) => ({ n, ownText: [], candidates: corner })),
      [],
      { width: 100 },
    );
    for (const pin of pins) {
      expect(pin.x - PIN_REACH).toBeGreaterThanOrEqual(0);
      expect(pin.x + PIN_REACH).toBeLessThanOrEqual(100);
    }
    const xs = pins.map((p) => p.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++)
      expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(24);
  });
});
