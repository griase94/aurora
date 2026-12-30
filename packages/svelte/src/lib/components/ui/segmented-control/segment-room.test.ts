import { describe, expect, it } from "vitest";
import { besideGlyph, segmentRooms, wordRoom } from "./segment-room.js";

const segments = (...labels: string[]) => labels.map((label) => ({ label, glyph: false }));
const intervals = segments("Monatlich", "Vierteljährlich", "Jährlich");

/** Semibold in the shipped font, in em, as a browser draws it. */
const drawn = {
  Monatlich: 4.84,
  Vierteljährlich: 6.82,
  Jährlich: 3.95,
  Überweisung: 6.43,
  Zuwendungsbestätigung: 12.14,
  Mahnung: 4.62,
  Offen: 2.68,
};
const INTERVALS_EM = [drawn.Monatlich, drawn.Vierteljährlich, drawn.Jährlich];

interface Drawn {
  /** The track's inside, in px. */
  inner: number;
  /** The room beside a label, in px, and the size of its text. */
  pad: number;
  text?: number;
  /** `--segment-lock-room`, where an app sets it. */
  lockRoom?: string;
}

/** The px a value of `segmentRooms` comes to, as a browser would work it out. */
function px(value: string, { inner, pad, text = 14, lockRoom }: Drawn): number {
  const units: Record<string, number> = { px: 1, rem: 16, em: text, "%": inner / 100 };
  const sum = value
    .replaceAll("var(--_segment-pad)", `${pad}px`)
    .replace(/var\(--segment-lock-room, ([^)]+)\)/g, (_, unset) => lockRoom ?? unset)
    .replace(/([\d.]+)(px|rem|em|%)/g, (_, n, unit) => String(Number(n) * units[unit]!))
    .replace(/\b(min|max)\(/g, "Math.$1(")
    .replace("calc(", "(");
  expect(sum, value).toMatch(/^(?:Math\.(?:min|max)|clamp|[\d.e\s,()*/+-])+$/);
  const clamp = (least: number, wish: number, most: number) =>
    Math.min(Math.max(least, wish), most);
  return Number(new Function("clamp", `return ${sum}`)(clamp));
}

/** The width each segment ends up with. */
function resolve(rooms: readonly string[], drawing: Drawn): number[] {
  const least = rooms.map((room) => px(room, drawing));
  // flex: 1 1 0 with a minimum: who needs more than the equal share is set first.
  let open = least.map((_, i) => i);
  let left = drawing.inner - (rooms.length - 1) * 4;
  for (;;) {
    const share = left / open.length;
    const over = open.filter((i) => least[i]! > share);
    if (over.length === 0) return least.map((w, i) => (open.includes(i) ? share : w));
    left -= over.reduce((sum, i) => sum + least[i]!, 0);
    open = open.filter((i) => !over.includes(i));
  }
}

const total = (widths: readonly number[]) => widths.reduce((a, b) => a + b, 0);

describe("the room of a stretched segment", () => {
  it("a word is about as wide as it is drawn", () => {
    for (const [word, em] of Object.entries(drawn)) {
      expect(wordRoom(word), word).toBeGreaterThanOrEqual(em * 0.99);
      expect(wordRoom(word), word).toBeLessThanOrEqual(em * 1.1);
    }
  });

  it("counts the longest word of a label, not the label", () => {
    expect(wordRoom("Noch zu prüfen")).toBe(wordRoom("prüfen"));
  });

  it("a figure and its unit are one word, and what is not drawn takes no room", () => {
    expect(wordRoom("100\u00a0€")).toBeGreaterThan(wordRoom("100 €"));
    expect(wordRoom("Beitrags\u00adfrei")).toBe(wordRoom("Beitragsfrei"));
    expect(wordRoom("Ja\u0308hrlich")).toBeCloseTo(wordRoom("Jahrlich"), 6);
  });

  it("equal shares while every word fits its own", () => {
    const [a, b, c] = resolve(segmentRooms(intervals), { inner: 420, pad: 8 });
    expect(a).toBeCloseTo(b!, 6);
    expect(b).toBeCloseTo(c!, 6);
  });

  it.each([
    ["alone on a phone", { inner: 294, pad: 8, text: 14 }],
    ["in a row of controls", { inner: 296, pad: 12, text: 13 }],
    ["with the room an app gives it", { inner: 342, pad: 16, text: 14 }],
  ])("a long word takes the room its neighbours leave over, %s", (_, drawing) => {
    // The words fit side by side, and an equal share would divide the middle one.
    const need = INTERVALS_EM.map((em) => em * drawing.text + 2 * drawing.pad);
    const share = (drawing.inner - 8) / 3;
    expect(total(need)).toBeLessThanOrEqual(drawing.inner - 8);
    expect(need[1]).toBeGreaterThan(share);
    const widths = resolve(segmentRooms(intervals), drawing);
    widths.forEach((w, i) => expect(w).toBeGreaterThanOrEqual(need[i]!));
    expect(total(widths)).toBeLessThanOrEqual(drawing.inner - 8 + 0.01);
  });

  it.each([
    ["two words of twenty letters", ["Zuwendungsbestätigung", "Aufwandsentschädigung", "Keiner"], 340, 14],
    ["dense, on the narrowest phone", ["Monatlich", "Vierteljährlich", "Jährlich"], 278, 13],
    ["in a card on a small phone", ["Monatlich", "Vierteljährlich", "Jährlich"], 248, 14],
    ["one after the other", ["Keiner", "Zuwendungsbestätigung", "Monatlich", "Alle"], 340, 14],
  ])("a word that no rule divides stays whole: %s", (_, labels, inner, text) => {
    const drawing = { inner, pad: text === 13 ? 12 : 8, text };
    const widths = resolve(segmentRooms(segments(...labels)), drawing);
    labels.forEach((label, i) => {
      const need = wordRoom(label) * text;
      const has = widths[i]! - 2 * drawing.pad;
      if (label.length < 14) return expect(has, label).toBeGreaterThanOrEqual(need - 0.01);
      expect(has, label).toBeLessThan(need);
      // Room for its longer half: "Viertel-jährlich".
      expect(has, label).toBeGreaterThanOrEqual(need * 0.58);
    });
  });

  it("two words that are divided have the same room, whichever is longer", () => {
    const labels = segments("Zuwendungsbestätigung", "Aufwandsentschädigung", "Keiner");
    // Too narrow for the longer half of both, so neither has all it asks for.
    const [a, b] = resolve(segmentRooms(labels), { inner: 310, pad: 8 });
    expect(a).toBeCloseTo(b!, 6);
  });

  it("where nothing is divided, the shorter words come first", () => {
    const labels = segments("Überweisung", "Bar", "Lastschrift");
    const drawing = { inner: 190, pad: 8 };
    const [transfer, cash, debit] = resolve(segmentRooms(labels), drawing);
    expect(cash! - 16).toBeGreaterThanOrEqual(wordRoom("Bar") * 14 - 0.01);
    expect(transfer).toBeCloseTo(debit!, 6);
  });

  it("a word fits where the screen sets letters on whole pixels", () => {
    // Semibold at 14px, every letter rounded to a whole pixel, as Linux and many Windows screens draw it.
    const whole = { Monatlich: 70, Wöchentlich: 88, Halbjährlich: 85, Jährlich: 57, Offene: 46, Ausgaben: 71, Einnahmen: 78, Mitglieder: 70 };
    for (const [word, drawn] of Object.entries(whole)) expect(wordRoom(word) * 14, word).toBeGreaterThanOrEqual(drawn);
    // The three words in a card on a 320px phone: the short ones stay whole.
    const [month, , year] = resolve(segmentRooms(intervals), { inner: 246, pad: 8 });
    expect(month! - 16).toBeGreaterThanOrEqual(whole.Monatlich);
    expect(year! - 16).toBeGreaterThanOrEqual(whole.Jährlich);
  });

  it("a short word beside a long one in the same label stays whole", () => {
    const labels = segments("Vierteljährliche Lastschrift", "Monatliche Überweisung");
    const [quarter] = resolve(segmentRooms(labels), { inner: 200, pad: 8 });
    expect(quarter! - 16).toBeGreaterThanOrEqual(wordRoom("Lastschrift") * 14 - 0.01);
  });

  it("each of two long words keeps room for its longer half", () => {
    const labels = ["Mitgliedschaft", "Freundschaftsmitgliedschaft"];
    const widths = resolve(segmentRooms(segments(...labels)), { inner: 225, pad: 8 });
    labels.forEach((label, i) =>
      expect(widths[i]! - 16, label).toBeGreaterThanOrEqual(wordRoom(label) * 14 * 0.6 - 0.01),
    );
  });

  it.each([
    ["a soft hyphen", "Beitrags\u00adfreiheit"],
    ["a hyphen", "Beitrags-Freiheit"],
    ["a slash", "Beitrag/Freiheit"],
  ])("%s divides a word", (_, divided) => {
    const beside = (word: string) =>
      resolve(segmentRooms(segments("Bar", word, "Überweisung")), { inner: 250, pad: 8 })[2]! - 16;
    const need = wordRoom("Überweisung") * 14;
    expect(beside(divided)).toBeGreaterThanOrEqual(need - 0.01);
    expect(beside("Beitragsfrei1")).toBeLessThan(need);
  });

  it("a figure after a slash is no place to end a line", () => {
    const [year] = segmentRooms(segments("2025/26"));
    expect(px(year!, { inner: 60, pad: 0 })).toBeCloseTo(wordRoom("2025/26") * 14, 0);
  });

  it("a glyph asks for its own place", () => {
    const [plain] = segmentRooms(segments("Liste", "Karte"));
    const [glyph] = segmentRooms([{ label: "Liste", glyph: true }, { label: "Karte", glyph: false }]);
    const drawing = { inner: 400, pad: 12 };
    expect(px(glyph!, drawing) - px(plain!, drawing)).toBeCloseTo(22, 6);
  });

  it("a lock asks for its place, and takes none from a word", () => {
    const locked = intervals.map((t, i) => ({ ...t, lock: i === 1 }));
    // What segmented-control.css needs beside the word before it draws the lock.
    const shows = (width: number, drawing: Drawn) =>
      width - 2 * drawing.pad - wordRoom("Vierteljährlich") * 14 > 20;
    for (const pad of [8, 10, 12]) {
      const tight = { inner: 278 + 6 * pad, pad };
      const [, plain] = resolve(segmentRooms(intervals), tight);
      const [, middle] = resolve(segmentRooms(locked), tight);
      expect(shows(plain!, tight), `${pad}`).toBe(false);
      expect(shows(middle!, tight), `${pad}`).toBe(true);
    }
    const narrow = { inner: 294, pad: 8 };
    const widths = resolve(segmentRooms(locked), narrow);
    INTERVALS_EM.forEach((em, i) => expect(widths[i]).toBeGreaterThanOrEqual(em * 14 + 16));
    expect(total(widths)).toBeLessThanOrEqual(286 + 0.01);
  });

  it("without the lock's room the widths are those of a track without a lock", () => {
    const locked = intervals.map((t, i) => ({ ...t, lock: i === 1 }));
    for (const inner of [240, 300, 330, 380, 520]) {
      const drawing = { inner, pad: 8 };
      const plain = resolve(segmentRooms(intervals), drawing);
      resolve(segmentRooms(locked), { ...drawing, lockRoom: "0px" }).forEach((w, i) =>
        expect(w, `${inner}`).toBeCloseTo(plain[i]!, 6),
      );
    }
    // The hook is what makes the difference: with the lock the middle one is wider.
    const [, middle] = resolve(segmentRooms(locked), { inner: 330, pad: 8 });
    expect(middle).toBeGreaterThan(resolve(segmentRooms(intervals), { inner: 330, pad: 8 })[1]! + 10);
  });

  it("never asks for more than the track has", () => {
    const long = segments("Zuwendungsbestätigung", "Aufwandsentschädigung", "Keiner").map((s) => ({
      ...s,
      glyph: true,
    }));
    for (const pad of [8, 10, 12, 16]) {
      const drawing = { inner: 240, pad };
      const sum = total(segmentRooms(long).map((room) => px(room, drawing)));
      expect(sum, `${pad}`).toBeLessThanOrEqual(232 + 0.01);
    }
  });

  it("no option and an empty label are no trouble", () => {
    expect(segmentRooms([])).toEqual([]);
    expect(px(segmentRooms(segments(""))[0]!, { inner: 300, pad: 8 })).toBe(16);
  });
});

describe("the words beside a glyph", () => {
  const widest = (label: string, inner: number) => px(besideGlyph(label)!, { inner, pad: 0 });

  it("one word needs no limit", () => {
    expect(besideGlyph("Keiner")).toBeUndefined();
    expect(besideGlyph("")).toBeUndefined();
  });

  it("have the whole width where they fit on one line", () => {
    // "Verzicht begründen", semibold at 14px: 133px as drawn.
    expect(widest("Verzicht begründen", 133 + 22)).toBeGreaterThanOrEqual(133);
    expect(widest("Beleg hochladen", 200)).toBe(200);
  });

  it("are as wide as two balanced lines where they wrap", () => {
    const word = wordRoom("begründen") * 14;
    const box = widest("Verzicht begründen", 120);
    expect(box).toBeGreaterThan(word);
    expect(box).toBeLessThan(word * 1.1);
    // Three words: the best place to end the first line.
    expect(widest("Noch zu prüfen", 90)).toBeLessThan(wordRoom("Nochzu") * 14 * 1.2);
  });
});
