import { describe, expect, it } from "vitest";
import { fitChips, rowsFor } from "./chip-fit.js";

// Widths measured in Chromium (Inter, chips 12.5 px / 500, lead-ins 12 px).
const PICK = [145, 72]; // „Welcher Ort gehört dazu?", „Welcher Ort?"
const MORE = 79;
const NEUSTADT = [141, 97, 90, 84]; // 23730
const HOHEN = [107, 58, 120]; // 24594 (3 chips + 8 behind „weitere …")

describe("rowsFor", () => {
  it("wraps greedily like text, back to the line's start, and never splits an item", () => {
    expect(rowsFor([100, 100, 100], 210, 6)).toBe(2);
    expect(rowsFor([100, 100], 206, 6)).toBe(1);
    // The lead-in takes the first row's start; later rows start at 0.
    expect(rowsFor([100, 100], 250, 6, 100)).toBe(2);
    expect(rowsFor([140, 100], 250, 6, 100)).toBe(2);
    expect(rowsFor([300], 200, 6)).toBe(Number.POSITIVE_INFINITY);
    expect(rowsFor([], 200, 6)).toBe(0);
  });
});

describe("fitChips", () => {
  const pick = (avail: number, chips: number[], hidden = 0) =>
    fitChips({ avail, gap: 6, prompts: PICK, chips, more: MORE, hidden, maxRows: 2 });

  it("a desktop line: every town, one row, the short lead-in before a second row", () => {
    expect(pick(512, NEUSTADT)).toEqual({ count: 4, prompt: 1, rows: 1, more: false });
    expect(pick(700, NEUSTADT)).toEqual({ count: 4, prompt: 0, rows: 1, more: false });
  });

  it("a 390 px phone (318 px line): all four towns, in two rows, with a lead-in", () => {
    const f = pick(318, NEUSTADT);
    expect(f.count).toBe(4);
    expect(f.more).toBe(false);
    expect(f.rows).toBe(2);
  });

  it("a 320 px phone (248 px line): two rows cannot hold four long names, so two chips, „weitere …“ and the short lead-in", () => {
    expect(pick(248, NEUSTADT)).toEqual({ count: 2, prompt: 1, rows: 2, more: true });
    // Short names still all fit there.
    expect(pick(248, [70, 60, 80, 66])).toMatchObject({ count: 4, more: false });
  });

  it("beyond the chip limit „weitere …“ is always there", () => {
    expect(pick(318, HOHEN, 8)).toMatchObject({ count: 3, more: true });
  });

  it("only when two rows cannot hold them do towns go behind „weitere …“; the lead-in stays", () => {
    const f = pick(200, NEUSTADT);
    expect(f.count).toBeLessThan(4);
    expect(f.count).toBeGreaterThanOrEqual(0);
    expect(f).toMatchObject({ prompt: 1, more: true });
    expect(f.rows).toBeLessThanOrEqual(2);
  });

  it("one town with nothing behind it is never hidden: it is truncated to the room left", () => {
    // 320 px phone: „Laut PLZ:" (55) beside „Neukirchen beim Heiligen Blut" (230) in 248 px.
    expect(
      fitChips({ avail: 244, gap: 4, prompts: [180, 55], chips: [230], more: MORE, hidden: 0, maxRows: 1 }),
    ).toEqual({ count: 1, prompt: 1, rows: 1, more: false, truncate: 185 });
    // When it fits, nothing is truncated.
    expect(
      fitChips({ avail: 312, gap: 6, prompts: [170, 81], chips: [70], more: MORE, hidden: 0, maxRows: 1 }),
    ).toEqual({ count: 1, prompt: 0, rows: 1, more: false });
  });

  it("the more chip is measured as what it says: „weitere …“ beside towns, „4 Orte zeigen“ alone", () => {
    // 390 px: „Welcher Ort?“ (72) + „Neustadt in Holstein“ (141) + „weitere …“ (79) fit in 313;
    // with the wider „4 Orte zeigen“ (95) counted beside it, the town would be lost.
    expect(
      fitChips({ avail: 313, gap: 4, prompts: [146, 72], chips: [141, 97, 90, 84], more: 79, moreAlone: 95, hidden: 0, maxRows: 1 }),
    ).toMatchObject({ count: 1, prompt: 1, more: true });
  });

  it("exact widths: four towns that fit by 4 px are four chips, not three and a more chip", () => {
    const f = fitChips({
      avail: 508,
      gap: 0,
      prompts: [0],
      chips: [140.9, 96.3, 93.9, 82.4],
      more: MORE,
      hidden: 0,
      maxRows: 1,
    });
    expect(f).toMatchObject({ count: 4, more: false });
  });

  it("a mismatch question stays one row: chips go behind the more chip first, all of them if need be", () => {
    const lead = [190, 81]; // „Zu 23730 gehören“, „Laut PLZ:“
    // 390 px phone: the line holds 318 − 6 (the trailing gap every chip carries).
    const f = fitChips({ avail: 312, gap: 6, prompts: lead, chips: NEUSTADT, more: MORE, hidden: 0, maxRows: 1 });
    expect(f).toEqual({ count: 0, prompt: 1, rows: 1, more: true });
    // A little wider, the first town fits beside it.
    expect(
      fitChips({ avail: 330, gap: 6, prompts: lead, chips: NEUSTADT, more: MORE, hidden: 0, maxRows: 1 }),
    ).toEqual({ count: 1, prompt: 1, rows: 1, more: true });
    const one = fitChips({ avail: 318, gap: 6, prompts: [170, 80], chips: [70], more: MORE, hidden: 0, maxRows: 1 });
    expect(one).toEqual({ count: 1, prompt: 0, rows: 1, more: false });
  });
});
