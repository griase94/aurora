import { describe, expect, it } from "vitest";
import {
  createAnnounceGate,
  createSoftStop,
  initialTiming,
  isBlocking,
  lineFor,
  monotonicProgress,
  reduceTiming,
  shouldAnnounce,
  viewTiming,
  wakeAt,
  type Snapshot,
  type TimingEvent,
  type TimingState,
  type Verdict,
} from "./timing.js";

const snap = (verdict: Verdict, o: Partial<Snapshot> = {}): Snapshot => ({
  verdict,
  closure: "open",
  atRest: verdict !== "empty",
  required: false,
  ...o,
});

function run(s: TimingState, ...events: TimingEvent[]): TimingState {
  return events.reduce(reduceTiming, s);
}

/** Drive a typed sequence with gaps, ticking whenever the machine asks. */
function typeSeq(s: TimingState, steps: [Snapshot, number][]): TimingState {
  let cur = s;
  for (const [sn, now] of steps) {
    const w = wakeAt(cur);
    if (w !== null && w <= now)
      cur = reduceTiming(cur, { type: "tick", now: w });
    cur = reduceTiming(cur, { type: "edit", snap: sn, source: "type", now });
  }
  return cur;
}

describe("hold before bloom (doctrine 2)", () => {
  it("max@gmx.n -> .ne -> .net with 120 ms gaps blooms ONCE, after the pause following .net", () => {
    let s = initialTiming();
    s = run(s, { type: "focus", now: 0 });
    s = typeSeq(s, [
      [snap("partial"), 0], // max@gmx.n
      [snap("valid"), 120], // max@gmx.ne (a real TLD, but the value is open)
      [snap("valid"), 240], // max@gmx.net
    ]);
    expect(viewTiming(s, 240).status).toBe("ring");
    expect(s.bloom).toBe(0);
    expect(wakeAt(s)).toBe(240 + 900);
    s = reduceTiming(s, { type: "tick", now: 1140 });
    expect(viewTiming(s, 1140).status).toBe("check");
    expect(s.bloom).toBe(1);
  });

  it("a closed value blooms on the keystroke that completes it", () => {
    let s = initialTiming();
    s = typeSeq(s, [
      [snap("partial", { closure: "closed", atRest: false }), 0],
      [snap("valid", { closure: "closed", atRest: true }), 100],
    ]);
    expect(s.check).toBe(true);
    expect(s.bloom).toBe(1);
  });

  it("leave shows the check of an open value at once", () => {
    let s = typeSeq(initialTiming(), [[snap("valid"), 0]]);
    s = reduceTiming(s, { type: "leave", now: 100 });
    expect(s.check).toBe(true);
    expect(s.bloom).toBe(1);
  });

  it("hysteresis: a check that returns within 450 ms does not replay the bloom", () => {
    const closed = (v: Verdict) => snap(v, { closure: "closed" });
    let s = typeSeq(initialTiming(), [[closed("valid"), 0]]);
    expect(s.bloom).toBe(1);
    s = typeSeq(s, [
      [closed("partial"), 100], // a digit deleted
      [closed("valid"), 300], // typed back
    ]);
    expect(s.check).toBe(true);
    expect(s.bloom).toBe(1);
    s = typeSeq(s, [
      [closed("partial"), 400],
      [closed("valid"), 1000], // long after: blooms again
    ]);
    expect(s.bloom).toBe(2);
  });

  it("a check that stays valid while typing stays (no unbloom)", () => {
    let s = typeSeq(initialTiming(), [[snap("valid"), 0]]);
    s = reduceTiming(s, { type: "tick", now: 900 });
    s = typeSeq(s, [[snap("valid"), 1000]]);
    expect(s.check).toBe(true);
    expect(s.bloom).toBe(1);
  });

  it("prefill and autofill: check without a bloom, never dirty", () => {
    const s = run(initialTiming(), {
      type: "edit",
      snap: snap("valid"),
      source: "prefill",
      now: 0,
    });
    expect(s.check).toBe(true);
    expect(s.bloom).toBe(0);
    expect(s.dirty).toBe(false);
    const a = run(initialTiming(), {
      type: "edit",
      snap: snap("valid"),
      source: "autofill",
      now: 0,
    });
    expect(a.bloom).toBe(0);
  });

  it("a value the page puts back after an edit has a quiet check, not the one the person earned", () => {
    const typed = typeSeq(initialTiming(), [[snap("valid", { closure: "closed" }), 0]]);
    expect(typed.check && !typed.checkQuiet).toBe(true);
    const back = run(typed, {
      type: "edit",
      snap: snap("valid", { closure: "closed" }),
      source: "prefill",
      now: 400,
    });
    expect(back.check).toBe(true);
    expect(back.checkQuiet).toBe(true);
    expect(back.bloom).toBe(typed.bloom);
  });

  it("a taken suggestion counts as rest: an open value blooms at once", () => {
    let s = typeSeq(initialTiming(), [[snap("partial"), 0]]); // max@gmial.con
    s = run(
      s,
      { type: "edit", snap: snap("valid"), source: "paste", now: 300 }, // -> gmail.com
      { type: "accept", now: 300 },
    );
    expect(viewTiming(s, 300).status).toBe("check");
    expect(s.bloom).toBe(1);
    expect(wakeAt(s)).toBe(null);
  });

  it("a taken suggestion that is not at rest yet, or acceptIsRest off, keeps the hold", () => {
    const open = typeSeq(initialTiming(), [[snap("partial", { atRest: false }), 0]]);
    const notYet = run(open, { type: "accept", now: 100 });
    expect(notYet.rested).toBe(false);
    let b = typeSeq(initialTiming({ acceptIsRest: false }), [[snap("partial"), 0]]);
    b = run(
      b,
      { type: "edit", snap: snap("valid"), source: "paste", now: 300 },
      { type: "accept", now: 300 },
    );
    expect(b.check).toBe(false);
    expect(wakeAt(b)).toBe(1200);
  });

  it("a prefilled half value waits for the person, unless the field judges what it was handed", () => {
    const half = { type: "edit" as const, snap: snap("partial"), source: "prefill" as const, now: 0 };
    expect(viewTiming(run(initialTiming(), half), 0).problem).toBeNull();
    const judged = run(initialTiming({ judgeStored: true }), half);
    expect(viewTiming(judged, 0).problem).toBe("leave");
    expect(viewTiming(judged, 0).invalid).toBe(true);
    // A browser autofill is the person's: judgeStored does not reach it early.
    const auto = run(initialTiming({ judgeStored: true }), { ...half, source: "autofill" });
    expect(viewTiming(auto, 0).problem).toBeNull();
  });

  it("a prefilled problem is shown as if left", () => {
    const s = run(initialTiming(), {
      type: "edit",
      snap: snap("invalid"),
      source: "prefill",
      now: 0,
    });
    expect(viewTiming(s, 0).invalid).toBe(true);
  });
});

describe("revalidate (an async answer without an edit)", () => {
  it("a resolver turning a valid value unusual takes the check away without touching the pause", () => {
    let s = typeSeq(initialTiming(), [[snap("valid", { closure: "closed" }), 0]]);
    expect(s.check).toBe(true);
    s = reduceTiming(s, { type: "revalidate", snap: snap("unusual", { closure: "closed" }), now: 50 });
    expect(s.check).toBe(false);
    expect(s.lastEditAt).toBe(0);
  });

  it("an answer that arrives after leave shows its problem as a leave problem", () => {
    let s = typeSeq(initialTiming(), [[snap("valid", { closure: "closed" }), 0]]);
    s = reduceTiming(s, { type: "leave", now: 10 });
    s = reduceTiming(s, { type: "revalidate", snap: snap("invalid", { closure: "closed" }), now: 20 });
    expect(s.problem).toBe("leave");
  });

  it("a check shown without a bloom is quiet", () => {
    const s = run(initialTiming(), { type: "edit", snap: snap("valid"), source: "prefill", now: 0 });
    expect(s.checkQuiet).toBe(true);
    const t = typeSeq(initialTiming(), [[snap("valid", { closure: "closed" }), 0]]);
    expect(t.checkQuiet).toBe(false);
  });
});

describe("punish late, forgive fast (doctrine 3)", () => {
  it("an invalid value shows its problem only after a pause at rest, without aria-invalid", () => {
    let s = typeSeq(initialTiming(), [[snap("invalid"), 0]]);
    expect(s.problem).toBe(null);
    s = reduceTiming(s, { type: "tick", now: 899 });
    expect(s.problem).toBe(null);
    s = reduceTiming(s, { type: "tick", now: 900 });
    expect(s.problem).toBe("rest");
    expect(viewTiming(s, 900).invalid).toBe(false);
  });

  it("problemAtRest false waits for leave", () => {
    let s = typeSeq(initialTiming({ problemAtRest: false }), [
      [snap("invalid"), 0],
    ]);
    s = reduceTiming(s, { type: "tick", now: 900 });
    expect(s.problem).toBe(null);
    s = reduceTiming(s, { type: "leave", now: 1000 });
    expect(s.problem).toBe("leave");
    expect(viewTiming(s, 1000).invalid).toBe(true);
  });

  it("the pause timer does not run while the mask says the value is not at rest", () => {
    const s = typeSeq(initialTiming(), [
      [snap("invalid", { atRest: false }), 0],
    ]);
    expect(wakeAt(s)).toBe(null);
  });

  it("a partial value is never a problem while typing, but is on leave", () => {
    let s = typeSeq(initialTiming(), [[snap("partial"), 0]]);
    s = reduceTiming(s, { type: "tick", now: 5000 });
    expect(s.problem).toBe(null);
    s = reduceTiming(s, { type: "leave", now: 5000 });
    expect(s.problem).toBe("leave");
  });

  it("a shown problem disappears on the very edit that fixes it, and the fix can bloom", () => {
    let s = typeSeq(initialTiming(), [
      [snap("partial", { closure: "closed" }), 0],
    ]);
    s = reduceTiming(s, { type: "leave", now: 10 });
    s = reduceTiming(s, { type: "focus", now: 20 });
    s = typeSeq(s, [[snap("valid", { closure: "closed" }), 30]]);
    expect(s.problem).toBe(null);
    expect(viewTiming(s, 30).invalid).toBe(false);
    expect(s.check).toBe(true);
  });

  it("a shown problem belongs to its value: the next keystroke makes it pending, the next rest or leave shows it again", () => {
    let s = typeSeq(initialTiming(), [[snap("partial"), 0]]);
    s = reduceTiming(s, { type: "leave", now: 10 });
    expect(s.problem).toBe("leave");
    s = reduceTiming(s, { type: "focus", now: 20 });
    s = typeSeq(s, [[snap("partial"), 30]]);
    expect(s.problem).toBe(null);
    expect(viewTiming(s, 30).status).toBe("ring");
    expect(viewTiming(s, 30).invalid).toBe(false);
    s = reduceTiming(s, { type: "leave", now: 40 });
    expect(s.problem).toBe("leave");
    // An invalid value typed on stays pending until the next rest.
    s = reduceTiming(s, { type: "focus", now: 50 });
    s = typeSeq(s, [[snap("invalid"), 60]]);
    expect(s.problem).toBe(null);
    s = reduceTiming(s, { type: "tick", now: 960 });
    expect(s.problem).toBe("rest");
  });

  it("a settle (the field's own normalisation) keeps a problem the value still has", () => {
    let s = typeSeq(initialTiming(), [[snap("partial"), 0]]);
    s = reduceTiming(s, { type: "leave", now: 10 });
    s = reduceTiming(s, { type: "edit", snap: snap("partial"), source: "type", now: 20, settle: true });
    expect(s.problem).toBe("leave");
  });

  it("a rest problem goes away when typing continues into a partial value", () => {
    let s = typeSeq(initialTiming(), [[snap("invalid"), 0]]);
    s = reduceTiming(s, { type: "tick", now: 900 });
    s = typeSeq(s, [[snap("partial"), 1000]]);
    expect(s.problem).toBe(null);
  });

  it("empty + required: nothing on leave (tabbing through is not a mistake), a problem on submit", () => {
    const req = snap("empty", { required: true, atRest: false });
    let s = run(
      initialTiming({}, req),
      { type: "focus", now: 0 },
      { type: "leave", now: 10 },
    );
    expect(s.problem).toBe(null);
    s = reduceTiming(s, { type: "submit", now: 20 });
    expect(s.problem).toBe("submit");
    expect(viewTiming(s, 20).invalid).toBe(true);
  });

  it("isBlocking: unusual never blocks; partial non-empty, invalid, malformed, empty+required do", () => {
    expect(isBlocking(snap("unusual"))).toBe(false);
    expect(isBlocking(snap("valid"))).toBe(false);
    expect(isBlocking(snap("empty"))).toBe(false);
    expect(isBlocking(snap("empty", { required: true }))).toBe(true);
    expect(isBlocking(snap("partial"))).toBe(true);
    expect(isBlocking(snap("invalid"))).toBe(true);
    expect(isBlocking(snap("malformed"))).toBe(true);
  });
});

describe("view", () => {
  it("problemAtRest false holds the correction chip until leave too", () => {
    let s = typeSeq(initialTiming({ problemAtRest: false }), [
      [snap("unusual"), 0],
    ]);
    s = reduceTiming(s, { type: "tick", now: 1000 });
    expect(viewTiming(s, 1000).suggest).toBe(false);
    s = reduceTiming(s, { type: "leave", now: 1100 });
    expect(viewTiming(s, 1100).suggest).toBe(true);
  });

  it("unusual shows its suggestion at rest or after leave, never mid-typing", () => {
    let s = typeSeq(initialTiming(), [[snap("unusual"), 0]]);
    expect(viewTiming(s, 100).suggest).toBe(false);
    s = reduceTiming(s, { type: "tick", now: 900 });
    expect(viewTiming(s, 900).suggest).toBe(true);
    s = typeSeq(s, [[snap("unusual"), 1000]]);
    expect(viewTiming(s, 1000).suggest).toBe(false);
    s = reduceTiming(s, { type: "leave", now: 1100 });
    expect(viewTiming(s, 1100).suggest).toBe(true);
  });

  it("a closed value complete but invalid shows no glyph, with or without its problem", () => {
    let s = typeSeq(initialTiming(), [
      [snap("invalid", { closure: "closed" }), 0],
    ]);
    expect(viewTiming(s, 0).status).toBe("none");
    s = reduceTiming(s, { type: "leave", now: 10 });
    expect(viewTiming(s, 10).problem).toBe("leave");
    expect(viewTiming(s, 10).status).toBe("none");
  });

  it("the ring shows while focused or non-empty, and not when the field has no charge", () => {
    const s = run(initialTiming(), { type: "focus", now: 0 });
    expect(viewTiming(s, 0).status).toBe("ring");
    expect(viewTiming(s, 0, { ring: false }).status).toBe("none");
    expect(viewTiming(initialTiming(), 0).status).toBe("none");
  });

  it("typing is true within the pause after an edit", () => {
    const s = typeSeq(initialTiming(), [[snap("partial"), 0]]);
    expect(viewTiming(s, 500).typing).toBe(true);
    expect(viewTiming(s, 950).typing).toBe(false);
  });
});

describe("lineFor: the precedence table", () => {
  it("while typing, a refusal speaks over a problem, never over a chip or the server", () => {
    expect(lineFor({ problem: "Stimmt so nicht.", refusal: "Eine zu viel.", typing: true }).voice).toBe("refusal");
    expect(lineFor({ problem: "Stimmt so nicht.", refusal: "Eine zu viel." }).voice).toBe("problem");
    expect(lineFor({ chip: true, refusal: "Eine zu viel.", typing: true }).voice).toBe("chip");
    expect(lineFor({ server: "Gibt es schon.", refusal: "Eine zu viel.", typing: true }).voice).toBe("server");
  });

  it("ranks server > problem > chip > refusal > confirmation > progress > hint", () => {
    const all = {
      server: "S",
      problem: "P",
      chip: true,
      refusal: "R",
      confirmation: "C",
      progress: "G",
      hint: "H",
    };
    expect(lineFor(all).voice).toBe("server");
    expect(lineFor({ ...all, server: null }).voice).toBe("problem");
    expect(lineFor({ ...all, server: null, problem: null }).voice).toBe("chip");
    expect(
      lineFor({ refusal: "R", confirmation: "C", progress: "G", hint: "H" }),
    ).toMatchObject({
      voice: "refusal",
      tone: "nudge",
      text: "R",
    });
    expect(lineFor({ confirmation: "C", progress: "G", hint: "H" }).tone).toBe(
      "success",
    );
    expect(lineFor({ progress: "G", hint: "H" }).voice).toBe("progress");
    expect(lineFor({ hint: "H" }).voice).toBe("hint");
    expect(lineFor({}).voice).toBe(null);
  });

  it("a refusal never hides a chip: it goes to the status region only", () => {
    const c = lineFor({ chip: true, refusal: "R" });
    expect(c.voice).toBe("chip");
    expect(c.refusalStatusOnly).toBe(true);
  });

  it("problems are warn (amber), server errors critical (red)", () => {
    expect(lineFor({ problem: "x" }).tone).toBe("warn");
    expect(lineFor({ server: "x" }).tone).toBe("critical");
  });
});

describe("shouldAnnounce", () => {
  const L = (voice: Parameters<typeof lineFor>[0]) => lineFor(voice);
  it("never announces progress, hints, server errors or submit problems", () => {
    expect(shouldAnnounce(null, L({ progress: "noch 3" }), null)).toBe(false);
    expect(shouldAnnounce(null, L({ hint: "h" }), null)).toBe(false);
    expect(shouldAnnounce(null, L({ server: "s" }), null)).toBe(false);
    // The submit guard focuses the field (aria-describedby reads it) or speaks it.
    expect(shouldAnnounce(null, L({ problem: "p" }), "submit")).toBe(false);
  });
  it("announces a problem found on leave once: focus has moved on, so nobody reads the description", () => {
    const p = L({ problem: "Da fehlen noch 2 Ziffern." });
    expect(shouldAnnounce(null, p, "leave")).toBe(true);
    expect(shouldAnnounce(p, p, "leave")).toBe(false);
  });
  it("announces a rest problem, a chip and a confirmation once per transition", () => {
    expect(shouldAnnounce(null, L({ problem: "p" }), "rest")).toBe(true);
    const chip = L({ chip: true });
    expect(shouldAnnounce(null, chip, null)).toBe(true);
    expect(shouldAnnounce(chip, chip, null)).toBe(false);
    const ok = L({ confirmation: "Passt." });
    expect(shouldAnnounce(chip, ok, null)).toBe(true);
    expect(shouldAnnounce(ok, ok, null)).toBe(false);
  });
  it("announces every refusal (the gate throttles)", () => {
    const r = L({ refusal: "Nur Ziffern." });
    expect(shouldAnnounce(r, r, null)).toBe(true);
  });
});

describe("createAnnounceGate", () => {
  it("speaks at once, deduplicates the same sentence inside the window, repeats it after", () => {
    const g = createAnnounceGate(2000);
    expect(g.offer("A", 0)).toEqual({ at: 0, replaces: false });
    expect(g.offer("A", 1000)).toBe(null);
    expect(g.offer("A", 2500)).toEqual({ at: 2500, replaces: false });
  });

  it("an answer that resolves the last sentence cuts in at once", () => {
    const g = createAnnounceGate(2000);
    g.offer("Prüfziffer passt nicht.", 0);
    expect(g.offer("Gefunden", 600, { now: true })).toEqual({ at: 600, replaces: false });
    // A waiting sentence is replaced by it, and the window restarts from it.
    g.offer("B", 700);
    expect(g.offer("Gefunden 2", 900, { now: true })).toEqual({ at: 900, replaces: true });
    expect(g.offer("C", 1000)).toEqual({ at: 2900, replaces: false });
  });

  it("postpones a different sentence to the window's end, and a newer one replaces it", () => {
    const g = createAnnounceGate(2000);
    g.offer("A", 0);
    expect(g.offer("B", 500)).toEqual({ at: 2000, replaces: false });
    expect(g.offer("C", 800)).toEqual({ at: 2000, replaces: true });
    // after it was spoken, the next window starts at 2000
    expect(g.offer("D", 2100)).toEqual({ at: 4000, replaces: false });
  });

  it("a message offered from inside a slot whose timer fired a hair early takes the next slot", () => {
    const g = createAnnounceGate(2000);
    g.offer("A", 0);
    g.offer("B", 500); // waits for 2000
    g.offer("C", 800); // replaces B at 2000
    // C's timer fires at 1999.6; the displaced B is re-offered at once: not at 2000 again.
    expect(g.offer("B", 1999.6)).toEqual({ at: 4000, replaces: false });
  });
});

describe("createSoftStop", () => {
  it("stops once per value, never twice", () => {
    const s = createSoftStop();
    expect(s.shouldStop("max@gmial.com")).toBe(true);
    expect(s.shouldStop("max@gmial.com")).toBe(false);
    expect(s.shouldStop("max@gmial.co")).toBe(true);
  });
});

describe("monotonicProgress", () => {
  it("never goes backwards unless the person deleted", () => {
    expect(monotonicProgress(0.5, 0.25, false)).toBe(0.5);
    expect(monotonicProgress(0.5, 0.25, true)).toBe(0.25);
    expect(monotonicProgress(0.5, 0.75, false)).toBe(0.75);
    expect(monotonicProgress(0.5, 2, false)).toBe(1);
    expect(monotonicProgress(0.5, NaN, false)).toBeNaN();
    expect(monotonicProgress(NaN, 0.3, false)).toBe(0.3);
  });
});
