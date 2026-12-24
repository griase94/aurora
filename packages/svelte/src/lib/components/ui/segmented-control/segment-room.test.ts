import { describe, expect, it } from "vitest";
import { segmentRooms, wordRoom } from "./segment-room.js";

const turnus = ["Monatlich", "Vierteljährlich", "Jährlich"].map((label) => ({
  label,
  glyph: false,
}));

/** The width a segment ends up with, in a track with `inner` px and 14px text. */
function resolve(rooms: readonly string[], inner: number): number[] {
  const least = rooms.map((room) => {
    const [, em, gaps, part] = room.match(
      /^min\(([\d.]+)em, \(100% - ([\d.]+)rem\) \* ([\d.]+)\)$/,
    )!;
    return Math.min(Number(em) * 14, (inner - Number(gaps) * 16) * Number(part));
  });
  // flex: 1 1 0 with a minimum: who needs more than the equal share is set first.
  const free = inner - (rooms.length - 1) * 4;
  let open = least.map((_, i) => i);
  let left = free;
  for (;;) {
    const share = left / open.length;
    const over = open.filter((i) => least[i]! > share);
    if (over.length === 0) return least.map((w, i) => (open.includes(i) ? share : w));
    left -= over.reduce((sum, i) => sum + least[i]!, 0);
    open = open.filter((i) => !over.includes(i));
  }
}

describe("the room of a stretched segment", () => {
  it("a word is about as wide as it is drawn", () => {
    // Semibold at 14px in the shipped font, in em.
    const drawn = {
      Monatlich: 4.84,
      Vierteljährlich: 6.82,
      Jährlich: 3.95,
      Überweisung: 6.43,
      Zuwendungsbestätigung: 12.14,
      Mahnung: 4.62,
      Offen: 2.68,
    };
    for (const [word, em] of Object.entries(drawn)) {
      expect(wordRoom(word), word).toBeGreaterThanOrEqual(em * 0.99);
      expect(wordRoom(word), word).toBeLessThanOrEqual(em * 1.1);
    }
  });

  it("counts the longest word of a label, not the label", () => {
    expect(wordRoom("Noch zu prüfen")).toBe(wordRoom("prüfen"));
  });

  it("equal shares while every word fits its own", () => {
    const [a, b, c] = resolve(segmentRooms(turnus, "md"), 420);
    expect(a).toBeCloseTo(b!, 6);
    expect(b).toBeCloseTo(c!, 6);
  });

  it("on a phone a long word takes the room its neighbours leave over", () => {
    const inner = 294;
    const widths = resolve(segmentRooms(turnus, "md"), inner);
    const drawn = [4.84, 6.82, 3.95].map((em) => em * 14 + 16);
    widths.forEach((w, i) => expect(w).toBeGreaterThanOrEqual(drawn[i]!));
    expect(widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(inner - 8 + 0.01);
  });

  it("a lock asks for its place, and takes none from a neighbour's word", () => {
    const locked = turnus.map((t, i) => ({ ...t, lock: i === 1 }));
    const [, middle] = resolve(segmentRooms(locked, "md"), 420);
    expect(middle).toBeGreaterThanOrEqual((6.82 + 1.43) * 14 + 16);
    const narrow = resolve(segmentRooms(locked, "md"), 294);
    [4.84, 6.82, 3.95].forEach((em, i) =>
      expect(narrow[i]).toBeGreaterThanOrEqual(em * 14 + 16),
    );
  });

  it("never asks for more than the track has", () => {
    const long = ["Zuwendungsbestätigung", "Aufwandsentschädigung", "Keiner"].map(
      (label) => ({ label, glyph: true }),
    );
    for (const size of ["sm", "md", "row", "field"] as const) {
      const inner = 240;
      const sum = resolve(segmentRooms(long, size), inner).reduce((a, b) => a + b, 0);
      expect(sum, size).toBeLessThanOrEqual(inner - 8 + 0.01);
    }
  });
});
