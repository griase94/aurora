/**
 * The derivation state machine of the postcode field, with a mocked
 * resolver answer per row (the reducer never calls a resolver itself).
 */
import { describe, expect, it } from "vitest";
import {
  derivationView,
  initialDerivation,
  reduceDerivation,
  type CityDerivation,
  type DerivationEffect,
  type DerivationEvent,
  type DerivationOptions,
} from "./city-derivation.js";
import type { PostcodeResolution } from "./resolver.js";

const SEVERAL = ["Neustadt in Holstein", "Altenkrempe", "Schashagen", "Sierksdorf"];
const MANY = [
  "Hohenwestedt",
  "Grauel",
  "Heinkenborstel",
  "Jahrsdorf",
  "Meezen",
  "Mörel",
  "Nindorf",
];

/** Run events in order; collect every effect. */
function run(
  events: DerivationEvent[],
  opts: DerivationOptions = {},
  start: CityDerivation = initialDerivation("DE"),
): { state: CityDerivation; effects: NonNullable<DerivationEffect>[] } {
  let state = start;
  const effects: NonNullable<DerivationEffect>[] = [];
  for (const event of events) {
    const step = reduceDerivation(state, event, opts);
    state = step.state;
    if (step.effect) effects.push(step.effect);
  }
  return { state, effects };
}

/** Type a complete PLZ and let the (mocked) resolver answer. */
const plz = (code: string, result: PostcodeResolution): DerivationEvent[] => [
  { type: "postcode", code },
  { type: "resolved", code, result },
];
const ort = (value: string): DerivationEvent => ({ type: "city", value });

describe("one town", () => {
  it("empty Ort: filled, flashed and announced once, source line", () => {
    const { state, effects } = run(plz("80331", ["München"]));
    expect(state).toMatchObject({ city: "München", origin: "derived", derivedFrom: "80331" });
    expect(effects).toEqual([{ kind: "filled", town: "München" }]);
    const view = derivationView(state);
    expect(view.city).toMatchObject({ verdict: "valid", line: { kind: "source" }, derived: true });
    expect(view.postcode).toEqual({ verdict: "valid", line: null });
  });

  it("Ort last filled by derivation: replaced by the new town", () => {
    const { state, effects } = run([...plz("80331", ["München"]), ...plz("10115", ["Berlin"])]);
    expect(state).toMatchObject({ city: "Berlin", origin: "derived", derivedFrom: "10115" });
    expect(effects.map((e) => e.town)).toEqual(["München", "Berlin"]);
  });

  it("a new code with the same town neither flashes nor announces again", () => {
    const { state, effects } = run([...plz("80331", ["München"]), ...plz("80333", ["München"])]);
    expect(state.derivedFrom).toBe("80333");
    expect(effects).toHaveLength(1);
    expect(derivationView(state).city.line).toEqual({ kind: "source" });
  });

  it("typed by hand, same town: never changed; spelled differently, the data's spelling is offered quietly", () => {
    const exact = run([ort("München"), ...plz("80331", ["München"])]);
    expect(derivationView(exact.state).city).toMatchObject({ verdict: "valid", line: null });
    for (const typed of ["muenchen", "MÜNCHEN", "Munchen", "münchen"]) {
      const { state, effects } = run([ort(typed), ...plz("80331", ["München"])]);
      expect(state).toMatchObject({ city: typed, origin: "person" });
      expect(effects).toEqual([]);
      expect(derivationView(state).city).toMatchObject({
        verdict: "valid",
        line: { kind: "suggest", town: "München" },
      });
    }
  });

  it("typed by hand, different: Ort untouched, soft mismatch line, unusual", () => {
    const { state, effects } = run([ort("Schwabing"), ...plz("80331", ["München"])]);
    expect(state.city).toBe("Schwabing");
    expect(effects).toEqual([]);
    expect(derivationView(state).city).toMatchObject({
      verdict: "unusual",
      line: { kind: "mismatch", code: "80331", towns: ["München"] },
    });
  });

  it("the source line is only a statement: it names no action", () => {
    const { state } = run(plz("80331", ["München"]));
    expect(Object.keys(derivationView(state).city.line ?? {})).toEqual(["kind"]);
  });
});

describe("several towns (≤ 4)", () => {
  it("empty Ort stays empty; every town is a chip", () => {
    const { state, effects } = run(plz("23730", SEVERAL));
    expect(state).toMatchObject({ city: "", origin: "empty" });
    expect(effects).toEqual([]);
    const view = derivationView(state);
    expect(view.city).toMatchObject({
      verdict: "empty",
      line: { kind: "pick", towns: SEVERAL, more: [] },
      options: SEVERAL,
    });
  });

  it("a derived Ort from an older code is cleared (it would look like data)", () => {
    const { state } = run([...plz("80331", ["München"]), ...plz("23730", SEVERAL)]);
    expect(state).toMatchObject({ city: "", origin: "empty", derivedFrom: null });
  });

  it("a derived Ort that is one of the towns stays", () => {
    const { state, effects } = run([
      ...plz("23730", SEVERAL),
      { type: "pick", town: "Schashagen" },
      { type: "postcode", code: "2373" },
      ...plz("23730", SEVERAL),
    ]);
    expect(state).toMatchObject({ city: "Schashagen", origin: "derived", derivedFrom: "23730" });
    expect(effects).toEqual([{ kind: "filled", town: "Schashagen" }]);
  });

  it("a chip tap fills the Ort as derived, with the source line", () => {
    const { state, effects } = run([...plz("23730", SEVERAL), { type: "pick", town: "Sierksdorf" }]);
    expect(state).toMatchObject({ city: "Sierksdorf", origin: "derived", derivedFrom: "23730" });
    expect(effects).toEqual([{ kind: "filled", town: "Sierksdorf" }]);
    expect(derivationView(state).city.line).toEqual({ kind: "source" });
  });
});

describe("many towns (> 4)", () => {
  it("first three as chips, the rest behind the more chip (the Ort list)", () => {
    const { state } = run(plz("24594", MANY));
    const view = derivationView(state);
    expect(view.city.line).toEqual({
      kind: "pick",
      towns: MANY.slice(0, 3),
      more: MANY.slice(3),
    });
    expect(view.city.options).toEqual(MANY);
  });

  it("the limit is an option", () => {
    const { state } = run(plz("23730", SEVERAL));
    expect(derivationView(state, { chipLimit: 3 }).city.line).toEqual({
      kind: "pick",
      towns: SEVERAL.slice(0, 2),
      more: SEVERAL.slice(2),
    });
  });
});

describe("unknown, unsupported, failed", () => {
  it("'unknown': soft line under the PLZ, PLZ unusual, a typed Ort untouched", () => {
    const { state } = run([ort("Irgendwo"), ...plz("99999", "unknown")]);
    const view = derivationView(state);
    expect(view.postcode).toEqual({ verdict: "unusual", line: { kind: "unknown" } });
    expect(state.city).toBe("Irgendwo");
    expect(view.city).toMatchObject({ verdict: "valid", line: null });
  });

  it("'unknown' clears a derived Ort from an older code", () => {
    const { state } = run([...plz("80331", ["München"]), ...plz("99999", "unknown")]);
    expect(state).toMatchObject({ city: "", origin: "empty" });
  });

  it("an empty town list is the same as 'unknown'", () => {
    const { state } = run(plz("99999", []));
    expect(derivationView(state).postcode.line).toEqual({ kind: "unknown" });
  });

  it("'unsupported': nothing at all, the moment is skipped", () => {
    const { state, effects } = run(plz("80331", "unsupported"));
    expect(effects).toEqual([]);
    const view = derivationView(state);
    expect(view.postcode).toEqual({ verdict: "valid", line: null });
    expect(view.city).toMatchObject({ verdict: "empty", line: null, options: [] });
  });

  it("failed / offline / aborted: nothing, an ordinary field", () => {
    const { state, effects } = run([{ type: "postcode", code: "80331" }, { type: "failed", code: "80331" }]);
    expect(effects).toEqual([]);
    expect(derivationView(state).city.line).toBeNull();
    expect(derivationView(state).postcode.verdict).toBe("valid");
  });

  it("an answer for a code the PLZ has already left is ignored", () => {
    const { state, effects } = run([
      { type: "postcode", code: "80331" },
      { type: "postcode", code: "8033" },
      { type: "resolved", code: "80331", result: ["München"] },
    ]);
    expect(effects).toEqual([]);
    expect(state).toMatchObject({ city: "", known: null });
  });
});

describe("the person's Ort is theirs", () => {
  it("a hand-typed Ort is never overwritten, whatever the PLZ does", () => {
    const { state, effects } = run([
      ort("Schwabing"),
      ...plz("80331", ["München"]),
      ...plz("10115", ["Berlin"]),
      ...plz("23730", SEVERAL),
      ...plz("99999", "unknown"),
      ...plz("24594", MANY),
    ]);
    expect(state).toMatchObject({ city: "Schwabing", origin: "person" });
    expect(effects).toEqual([]);
  });

  it("the same holds in every derivation mode", () => {
    for (const single of ["fill", "offer"] as const)
      for (const several of ["chips", "list", "fill-first"] as const) {
        const { state } = run([ort("Irgendwo"), ...plz("80331", ["München"]), ...plz("23730", SEVERAL)], {
          single,
          several,
        });
        expect(state.city).toBe("Irgendwo");
      }
  });

  it("editing a derived Ort makes it the person's", () => {
    const { state } = run([
      ...plz("80331", ["München"]),
      ort("München-Pasing"),
      ...plz("10115", ["Berlin"]),
    ]);
    expect(state).toMatchObject({ city: "München-Pasing", origin: "person" });
  });

  it("a later PLZ change offers the new town instead of overwriting", () => {
    const { state } = run([...plz("80331", ["München"]), ort("München"), ...plz("10115", ["Berlin"])]);
    expect(state.city).toBe("München");
    expect(derivationView(state).city).toMatchObject({
      verdict: "unusual",
      line: { kind: "offer", town: "Berlin" },
    });
  });

  it("… and taking the offer makes the Ort derived again", () => {
    const { state, effects } = run([
      ...plz("80331", ["München"]),
      ort("München"),
      ...plz("10115", ["Berlin"]),
      { type: "pick", town: "Berlin" },
      ...plz("20095", ["Hamburg"]),
    ]);
    expect(state).toMatchObject({ city: "Hamburg", origin: "derived" });
    expect(effects.map((e) => e.town)).toEqual(["München", "Berlin", "Hamburg"]);
  });

  it("a later change to a code with several towns offers them as chips", () => {
    const { state } = run([ort("Kiel"), ...plz("24103", ["Kiel"]), ...plz("23730", SEVERAL)]);
    expect(derivationView(state).city.line).toEqual({ kind: "pick", towns: SEVERAL, more: [] });
  });

  it("an Ort typed before the PLZ is a mismatch, not an offer", () => {
    const { state } = run([ort("Berlin"), ...plz("80331", ["München"])]);
    expect(derivationView(state).city.line?.kind).toBe("mismatch");
  });

  it("while the person types toward a known town, chips narrow and complete", () => {
    const partial = run([...plz("24594", MANY), ort("H")]).state;
    expect(derivationView(partial).city.line).toEqual({
      kind: "pick",
      towns: ["Hohenwestedt", "Heinkenborstel"],
      more: [],
    });
    const one = run([...plz("24594", MANY), ort("gra")]).state;
    expect(derivationView(one).city).toMatchObject({
      verdict: "unusual",
      line: { kind: "suggest", town: "Grauel" },
    });
    const done = run([...plz("24594", MANY), ort("Grauel")]).state;
    expect(derivationView(done).city).toMatchObject({ verdict: "valid", line: null });
  });

  it("a mismatch with many towns names them all for the message to shorten", () => {
    const { state } = run([ort("Kiel"), ...plz("24594", MANY)]);
    expect(derivationView(state).city.line).toEqual({ kind: "mismatch", code: "24594", towns: MANY });
  });

  it("clearing the Ort gives it back: the next code fills it", () => {
    const { state, effects } = run([ort("Schwabing"), ort(""), ...plz("80331", ["München"])]);
    expect(state).toMatchObject({ city: "München", origin: "derived" });
    expect(effects).toHaveLength(1);
  });

  it("clearing a filled Ort offers the town back as one chip instead of refilling", () => {
    const { state, effects } = run([...plz("80331", ["München"]), ort("")]);
    expect(state.city).toBe("");
    expect(effects).toHaveLength(1);
    expect(derivationView(state).city).toMatchObject({
      verdict: "empty",
      line: { kind: "suggest", town: "München" },
    });
  });

  it("browser autofill of both fields counts as hand-typed", () => {
    // Autofill writes the Ort as a person edit; the PLZ lookup lands after it.
    const { state, effects } = run([
      { type: "postcode", code: "80331" },
      ort("München"),
      { type: "resolved", code: "80331", result: ["München"] },
    ]);
    expect(state.origin).toBe("person");
    expect(effects).toEqual([]);
  });

  it("autofill that lands after a fast derivation simply wins", () => {
    const { state } = run([...plz("80331", ["München"]), ort("Muenchen")]);
    expect(state).toMatchObject({ city: "Muenchen", origin: "person" });
    expect(derivationView(state).city.line).toEqual({ kind: "suggest", town: "München" });
  });

  it("a prefilled Ort is the person's", () => {
    const start = initialDerivation("DE", "80331", "Schwabing");
    expect(start).toMatchObject({ origin: "person", personWroteAt: "80331" });
    const { state } = run([{ type: "resolved", code: "80331", result: ["München"] }], {}, start);
    expect(state.city).toBe("Schwabing");
    expect(derivationView(state).city.line?.kind).toBe("mismatch");
  });
});

describe("paste a whole line into the PLZ", () => {
  const pasted = (code: string, town: string): DerivationEvent => ({ type: "pastedLine", code, town });

  it("fills an empty Ort with the pasted town, flash + announcement", () => {
    const { state, effects } = run([pasted("80331", "München")]);
    expect(state).toMatchObject({ code: "80331", city: "München", origin: "person" });
    expect(effects).toEqual([{ kind: "filled", town: "München" }]);
  });

  it("the pasted town is the person's: the lookup never overwrites it", () => {
    const { state } = run([pasted("80331", "Schwabing"), { type: "resolved", code: "80331", result: ["München"] }]);
    expect(state.city).toBe("Schwabing");
    expect(derivationView(state).city.line).toEqual({
      kind: "mismatch",
      code: "80331",
      towns: ["München"],
    });
  });

  it("replaces a derived Ort", () => {
    const { state } = run([...plz("10115", ["Berlin"]), pasted("80331", "München")]);
    expect(state).toMatchObject({ city: "München", origin: "person" });
  });

  it("offers the pasted town when the person had typed a different Ort", () => {
    const { state, effects } = run([ort("Berlin"), pasted("80331", "München")]);
    expect(state.city).toBe("Berlin");
    expect(effects).toEqual([]);
    // No earlier PLZ, so no „Neue PLZ": a plain suggestion.
    expect(derivationView(state).city.line).toEqual({ kind: "suggest", town: "München" });
    const taken = run([{ type: "pick", town: "München" }], {}, state).state;
    expect(taken).toMatchObject({ city: "München", pastedOffer: null });
  });

  it("says nothing when the typed Ort already agrees", () => {
    const { state } = run([ort("muenchen"), pasted("80331", "München")]);
    expect(state.pastedOffer).toBeNull();
  });

  it("the offer goes when the PLZ changes again", () => {
    const { state } = run([ort("Berlin"), pasted("80331", "München"), { type: "postcode", code: "8033" }]);
    expect(state.pastedOffer).toBeNull();
  });
});

describe("the derivation alternatives stay switchable", () => {
  it("'offer': a sole town waits as a chip", () => {
    const { state, effects } = run(plz("80331", ["München"]), { single: "offer" });
    expect(state.city).toBe("");
    expect(effects).toEqual([]);
    expect(derivationView(state, { single: "offer" }).city.line).toEqual({
      kind: "suggest",
      town: "München",
    });
  });

  it("clears a derived Ort from an older code", () => {
    const { state } = run(
      [...plz("80331", ["München"]), { type: "pick", town: "München" }, ...plz("10115", ["Berlin"])],
      { single: "offer" },
    );
    expect(state.city).toBe("");
  });

  it("'list': several towns open the Ort list", () => {
    const opts = { several: "list" } as const;
    const { state } = run(plz("23730", SEVERAL), opts);
    expect(derivationView(state, opts).city.line).toEqual({ kind: "list", towns: SEVERAL });
  });

  it("'fill-first': the first town is filled, the others offered as chips", () => {
    const opts = { several: "fill-first" } as const;
    const { state, effects } = run(plz("24594", MANY), opts);
    expect(state).toMatchObject({ city: "Hohenwestedt", origin: "derived" });
    expect(effects).toEqual([{ kind: "filled", town: "Hohenwestedt" }]);
    expect(derivationView(state, opts).city.line).toEqual({
      kind: "pick",
      towns: MANY.slice(1, 4),
      more: MANY.slice(4),
    });
  });
});

describe("PLZ edits and country", () => {
  it("a derived Ort stays while the PLZ is being corrected, without its source line", () => {
    const { state } = run([...plz("80331", ["München"]), { type: "postcode", code: "8033" }]);
    expect(state.city).toBe("München");
    const view = derivationView(state);
    expect(view.city.line).toBeNull();
    expect(view.postcode.verdict).toBe("partial");
  });

  it("an answer for the same code is kept across a no-op PLZ event", () => {
    const { state } = run([...plz("80331", ["München"]), { type: "postcode", code: "80331" }]);
    expect(state.known).toEqual({ code: "80331", towns: ["München"] });
  });

  it("a country change forgets the data's answer", () => {
    const { state } = run([...plz("80331", ["München"]), { type: "country", country: "AT" }]);
    expect(state).toMatchObject({ country: "AT", known: null });
  });

  it("AT uses four digits for 'complete'", () => {
    const { state, effects } = run(plz("1010", ["Wien"]), {}, initialDerivation("AT"));
    expect(state).toMatchObject({ city: "Wien", derivedFrom: "1010" });
    expect(effects).toHaveLength(1);
  });

  it("resolver noise is tidied: blanks and repeats dropped", () => {
    const { state } = run(plz("80331", [" München ", "München", ""]));
    expect(state.known).toEqual({ code: "80331", towns: ["München"] });
    expect(state.city).toBe("München");
  });
});

describe("the Ort the person is in is never written", () => {
  const focus = (focused: boolean): DerivationEvent => ({ type: "cityFocus", focused });

  it("a lookup that answers while the person is in the Ort waits as a chip", () => {
    const { state, effects } = run([
      { type: "postcode", code: "80331" },
      focus(true),
      { type: "resolved", code: "80331", result: ["München"] },
    ]);
    expect(state).toMatchObject({ city: "", origin: "empty" });
    expect(effects).toEqual([]);
    expect(derivationView(state).city.line).toEqual({ kind: "suggest", town: "München" });
    // Typing what the chip says makes it the person's; nothing is appended.
    const typed = run([ort("München")], {}, state).state;
    expect(typed).toMatchObject({ city: "München", origin: "person" });
  });

  it("left empty, the Ort is filled on leave (it is still ours to fill)", () => {
    const { state, effects } = run([
      { type: "postcode", code: "80331" },
      focus(true),
      { type: "resolved", code: "80331", result: ["München"] },
      focus(false),
    ]);
    expect(state).toMatchObject({ city: "München", origin: "derived" });
    expect(effects).toEqual([{ kind: "filled", town: "München" }]);
  });

  it("a stale derived Ort is not cleared under the person's caret, only on leave", () => {
    const start = run(plz("80331", ["München"])).state;
    const { state } = run(
      [focus(true), { type: "postcode", code: "99999" }, { type: "resolved", code: "99999", result: "unknown" }],
      {},
      start,
    );
    expect(state.city).toBe("München");
    expect(run([focus(false)], {}, state).state.city).toBe("");
  });
});

describe("spelling", () => {
  it("a pasted town takes the data's spelling: same town, same letters", () => {
    for (const town of ["MÜNCHEN", "münchen", "Muenchen"]) {
      const { state } = run([
        { type: "pastedLine", code: "80331", town },
        { type: "resolved", code: "80331", result: ["München"] },
      ]);
      expect(state).toMatchObject({ city: "München", origin: "person" });
    }
  });

  it("a pasted shorter name is not rewritten into a longer one", () => {
    const { state } = run([
      { type: "pastedLine", code: "60311", town: "Frankfurt" },
      { type: "resolved", code: "60311", result: ["Frankfurt am Main"] },
    ]);
    expect(state.city).toBe("Frankfurt");
    expect(derivationView(state).city.line).toEqual({ kind: "suggest", town: "Frankfurt am Main" });
  });

  it("a more specific name that starts with the data's town is accepted, not offered over", () => {
    for (const typed of ["München-Au", "München Au"]) {
      const { state } = run([ort(typed), ...plz("81541", ["München"])]);
      expect(state.city).toBe(typed);
      expect(derivationView(state).city.line).toBeNull();
    }
  });

  it("a typed spelling is never changed by itself", () => {
    const { state } = run([ort("MÜNCHEN"), ...plz("80331", ["München"])]);
    expect(state.city).toBe("MÜNCHEN");
  });
});

describe("postal forms of the same town are never questioned", () => {
  it.each([
    ["Frankfurt a. M.", "60311", "Frankfurt am Main"],
    ["Frankfurt a.M.", "60311", "Frankfurt am Main"],
    ["Frankfurt/Main", "60311", "Frankfurt am Main"],
    ["Frankfurt (Main)", "60311", "Frankfurt am Main"],
    ["Neustadt i. H.", "23730", "Neustadt in Holstein"],
    ["Neustadt/Holstein", "23730", "Neustadt in Holstein"],
    ["Halle an der Saale", "06108", "Halle (Saale)"],
    ["Halle a. d. Saale", "06108", "Halle (Saale)"],
    ["St. Ingbert", "66386", "Sankt Ingbert"],
  ])("%s with %s: the data's spelling is offered quietly", (typed, code, town) => {
    const { state } = run([ort(typed), ...plz(code, [town, "Anderswo"])]);
    expect(derivationView(state).city).toMatchObject({
      verdict: "valid",
      line: { kind: "suggest", town },
    });
  });

  it.each([
    ["Frankfurt (Oder)", "Frankfurt am Main"],
    ["Neustadt a. d. W.", "Neustadt in Holstein"],
    ["Halle (Westf.)", "Halle (Saale)"],
  ])("%s is another place than %s: a question", (typed, town) => {
    const { state } = run([ort(typed), ...plz("12345", [town])]);
    expect(derivationView(state).city.line?.kind).toBe("mismatch");
  });
});

describe("a new pasted line", () => {
  it("replaces the town of an earlier pasted line, but never a typed one", () => {
    const first = run([
      { type: "pastedLine", code: "80331", town: "München" },
      { type: "resolved", code: "80331", result: ["München"] },
    ]).state;
    const { state, effects } = run([{ type: "pastedLine", code: "10115", town: "Berlin" }], {}, first);
    expect(state.city).toBe("Berlin");
    expect(effects).toEqual([{ kind: "filled", town: "Berlin" }]);
    const typed = run([ort("München"), { type: "pastedLine", code: "10115", town: "Berlin" }]).state;
    expect(typed).toMatchObject({ city: "München", pastedOffer: "Berlin" });
  });
});
