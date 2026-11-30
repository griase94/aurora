/**
 * PostcodeCity, the moment between the two fields: who owns the Ort, when the
 * town arrives by itself, and what the line under each field offers.
 *
 * A pure reducer plus a pure view, so the whole derivation table is testable row
 * by row without a component:
 *
 *   reduceDerivation(state, event, options) → { state, effect }
 *   derivationView(state, options)          → verdicts, lines, list options
 *
 * OWNERSHIP IS THE WHOLE RULE. The Ort is `empty`, `derived` (we wrote it from
 * the PLZ, or the person took one of our chips) or `person` (typed, autofilled,
 * pasted, prefilled). Only `empty` and `derived` are ever written by a lookup;
 * a `person` Ort is never overwritten, whatever the PLZ does later. It may be
 * offered a town instead (`offer`), or asked about gently (`mismatch`).
 * Clearing the Ort gives it back to us.
 *
 * The component dispatches `city` only for the PERSON's edits (input events,
 * autofill), never for the value it writes itself after a `filled` effect.
 */
import {
  isFullPostcode,
  postcodeVerdict,
  sameSpelling,
  sameTown,
  townKeys,
  townStartsWith,
  type PostcodeCountry,
  type PostcodeVerdict,
} from "./postcode.js";
import { cleanResolution, type PostcodeResolution } from "./resolver.js";

export interface DerivationOptions {
  /** 'fill' (the default) writes a sole town into an empty Ort; 'offer' (B) shows it as a chip and waits. */
  single?: "fill" | "offer";
  /**
   * 'chips' (the default) shows up to `chipLimit` towns as chips, beyond
   * that `chipLimit - 1` chips and „weitere …"; 'list' (B) always opens the
   * Ort list; 'fill-first' (C) fills the first town and offers the others.
   */
  several?: "chips" | "list" | "fill-first";
  /** Chips before the list takes over (4). */
  chipLimit?: number;
}

const DEFAULTS: Required<DerivationOptions> = {
  single: "fill",
  several: "chips",
  chipLimit: 4,
};

export type CityOrigin = "empty" | "derived" | "person";

/** What the data said about one code. */
export type KnownTowns =
  | { code: string; towns: readonly string[] }
  | { code: string; unknown: true };

export interface CityDerivation {
  country: PostcodeCountry;
  /** The PLZ as the mask holds it (digits, maybe short). */
  code: string;
  /** The Ort as its input holds it. */
  city: string;
  origin: CityOrigin;
  /** The code a derived Ort was written from; null for any other origin. */
  derivedFrom: string | null;
  /**
   * The complete PLZ that stood there when the person last wrote the Ort, or
   * ''. A later, different code makes a mismatch an OFFER („Neue PLZ – …").
   */
  personWroteAt: string;
  /** The data's answer; only ever used while `known.code === code`. */
  known: KnownTowns | null;
  /** A town a pasted line brought while the Ort was already the person's. */
  pastedOffer: string | null;
  /**
   * The town a pasted line put into the Ort, while it stands there untouched.
   * When the data spells it differently („MÜNCHEN"), the data's spelling is
   * taken: same town, the person's paste, only the letters' case or umlauts.
   */
  pastedTown: string | null;
  /**
   * The person is in the Ort. Nothing is written into a focused Ort (their
   * next keystroke would land after it): the town waits as a chip, and is
   * filled on leave if the Ort is still ours to fill.
   */
  cityFocused: boolean;
}

export type DerivationEvent =
  /** The PLZ changed (typing, deleting, paste, autofill). */
  | { type: "postcode"; code: string }
  /** A lookup answered for `code` (ignored when the PLZ has moved on). */
  | { type: "resolved"; code: string; result: PostcodeResolution }
  /** A lookup threw, went offline or was aborted: nothing happens. */
  | { type: "failed"; code: string }
  /** The PERSON changed the Ort (typing, autofill, a restored form). */
  | { type: "city"; value: string }
  /** A chip or list choice. */
  | { type: "pick"; town: string }
  /** A whole line pasted into the PLZ („80331 München"). */
  | { type: "pastedLine"; code: string; town: string }
  /** The country prop changed. */
  | { type: "country"; country: PostcodeCountry }
  /** The Ort gained or lost focus. */
  | { type: "cityFocus"; focused: boolean };

/** What the component does once: flash the Ort shell and announce the town politely. */
export type DerivationEffect = { kind: "filled"; town: string } | null;

export interface DerivationStep {
  state: CityDerivation;
  effect: DerivationEffect;
}

/**
 * Start state. A prefilled Ort is the person's (it came from the server or a
 * draft, not from us), so it is never overwritten.
 */
export function initialDerivation(
  country: PostcodeCountry,
  postcode = "",
  city = "",
): CityDerivation {
  const hasCity = city.trim().length > 0;
  return {
    country,
    code: postcode,
    city,
    origin: hasCity ? "person" : "empty",
    derivedFrom: null,
    personWroteAt: hasCity && isFullPostcode(postcode, country) ? postcode : "",
    known: null,
    pastedOffer: null,
    pastedTown: null,
    cityFocused: false,
  };
}

export function reduceDerivation(
  state: CityDerivation,
  event: DerivationEvent,
  options: DerivationOptions = {},
): DerivationStep {
  const opts = { ...DEFAULTS, ...options };
  const quiet = (s: CityDerivation): DerivationStep => ({
    state: s,
    effect: null,
  });

  switch (event.type) {
    case "postcode": {
      if (event.code === state.code) return quiet(state);
      return quiet({
        ...state,
        code: event.code,
        known: state.known?.code === event.code ? state.known : null,
        pastedOffer: null,
        pastedTown: null,
      });
    }

    case "failed":
      return quiet(state);

    case "country":
      if (event.country === state.country) return quiet(state);
      return quiet({ ...state, country: event.country, known: null });

    case "cityFocus": {
      const next = { ...state, cityFocused: event.focused };
      // On leave, what the data said while the person was in the Ort applies.
      const k = next.known;
      if (event.focused || !k || k.code !== next.code) return quiet(next);
      return reduceDerivation(
        next,
        {
          type: "resolved",
          code: k.code,
          result: "towns" in k ? k.towns : "unknown",
        },
        opts,
      );
    }

    case "city": {
      if (!event.value.trim())
        return quiet({
          ...state,
          city: event.value,
          origin: "empty",
          derivedFrom: null,
          personWroteAt: "",
          pastedOffer: null,
          pastedTown: null,
        });
      return quiet({
        ...state,
        city: event.value,
        origin: "person",
        derivedFrom: null,
        personWroteAt: isFullPostcode(state.code, state.country)
          ? state.code
          : "",
        pastedOffer: null,
        pastedTown: null,
      });
    }

    case "pick":
      return fill(state, event.town);

    case "pastedLine": {
      const moved = reduceDerivation(
        state,
        { type: "postcode", code: event.code },
        opts,
      ).state;
      // An Ort that still holds the town of an earlier pasted line belongs to
      // that line: a new whole line replaces both halves together.
      const fromLine =
        state.pastedTown !== null && state.city === state.pastedTown;
      if (moved.origin === "person" && !fromLine) {
        return quiet(
          sameTown(moved.city, event.town)
            ? moved
            : { ...moved, pastedOffer: event.town },
        );
      }
      // The pasted town is the person's own text: it fills like a derivation
      // (flash, announcement) but is never overwritten by the lookup.
      return {
        state: {
          ...moved,
          city: event.town,
          origin: "person",
          derivedFrom: null,
          personWroteAt: isFullPostcode(moved.code, moved.country)
            ? moved.code
            : "",
          pastedTown: event.town,
        },
        effect: { kind: "filled", town: event.town },
      };
    }

    case "resolved": {
      if (event.code !== state.code) return quiet(state);
      const result = cleanResolution(event.result);
      if (result === "unsupported") return quiet({ ...state, known: null });
      if (result === "unknown") {
        const known: KnownTowns = { code: event.code, unknown: true };
        // A derived Ort belonged to an older code; it would now look like data.
        return quiet(
          state.origin === "derived" && !state.cityFocused
            ? { ...clear(state), known }
            : { ...state, known },
        );
      }
      const next: CityDerivation = {
        ...state,
        known: { code: event.code, towns: result },
      };
      if (next.origin === "person") {
        // The data just confirmed the person's Ort for this code, so a later
        // change of the PLZ is an OFFER, as if they had typed it against it.
        const match = result.find((town) => sameTown(next.city, town));
        if (!match) return quiet(next);
        const confirmed = { ...next, personWroteAt: event.code };
        // A pasted „MÜNCHEN" takes the data's spelling: same town, same letters.
        if (
          next.pastedTown !== null &&
          next.city === next.pastedTown &&
          next.city !== match &&
          sameSpelling(next.city, match) &&
          !next.cityFocused
        )
          return quiet({ ...confirmed, city: match, pastedTown: match });
        return quiet(confirmed);
      }
      // Never write into the Ort the person is in: the town waits as a chip.
      if (next.cityFocused) return quiet(next);

      const stillRight =
        next.origin === "derived" &&
        result.some((town) => sameTown(next.city, town));
      if (stillRight) return quiet({ ...next, derivedFrom: event.code });

      const [first] = result;
      if (first !== undefined) {
        if (result.length === 1 && opts.single === "fill")
          return fill(next, first);
        if (result.length > 1 && opts.several === "fill-first")
          return fill(next, first);
      }
      return quiet(next.origin === "derived" ? clear(next) : next);
    }
  }
}

function fill(state: CityDerivation, town: string): DerivationStep {
  return {
    state: {
      ...state,
      city: town,
      origin: "derived",
      derivedFrom: isFullPostcode(state.code, state.country)
        ? state.code
        : null,
      personWroteAt: "",
      pastedOffer: null,
      pastedTown: null,
    },
    effect: state.city === town ? null : { kind: "filled", town },
  };
}

function clear(state: CityDerivation): CityDerivation {
  return { ...state, city: "", origin: "empty", derivedFrom: null };
}

// ---------------------------------------------------------------------------
// View
// ---------------------------------------------------------------------------

/**
 * The line under the Ort. Every kind but `mismatch` shows as soon as it
 * exists; `mismatch` is an `unusual` verdict and waits for the timing machine
 * (at rest ≥ 900 ms, or leave). `source` is text only, never a button.
 */
export type CityLine =
  /** „aus der PLZ". */
  | { kind: "source" }
  /** „Welcher Ort gehört dazu?" + one chip per town; `more` behind „weitere …" (the Ort list). */
  | { kind: "pick"; towns: string[]; more: string[] }
  /** Open the Ort list, limited to these towns. */
  | { kind: "list"; towns: string[] }
  /** One town as a chip: a cleared Ort, or completion of what the person is typing. */
  | { kind: "suggest"; town: string }
  /** „Neue PLZ – {town} übernehmen?": the PLZ changed under the person's own Ort. */
  | { kind: "offer"; town: string }
  /** „Zu {code} gehört {town}" + the towns as chips: a quiet statement, never a question. */
  | { kind: "mismatch"; code: string; towns: string[] }
  /** Nothing to say. */
  | null;

export interface DerivationView {
  postcode: {
    verdict: PostcodeVerdict;
    /** „Die PLZ kennen wir (noch) nicht – …" (an `unusual` verdict: timing-gated like any). */
    line: { kind: "unknown" } | null;
  };
  city: {
    verdict: "empty" | "valid" | "unusual";
    line: CityLine;
    /** Towns for the Ort's own list (Combobox), when the data knows several. */
    options: string[];
    /** The Ort currently holds a value we derived (for `onstate`). */
    derived: boolean;
  };
}

export function derivationView(
  state: CityDerivation,
  options: DerivationOptions = {},
): DerivationView {
  const opts = { ...DEFAULTS, ...options };
  const full = isFullPostcode(state.code, state.country);
  const known = full && state.known?.code === state.code ? state.known : null;
  const unknown = known !== null && "unknown" in known;
  const towns: string[] = known && "towns" in known ? [...known.towns] : [];

  const postcode = {
    verdict: postcodeVerdict(
      state.code,
      state.country,
      known ? (unknown ? "unknown" : "known") : "unchecked",
    ),
    line: unknown ? ({ kind: "unknown" } as const) : null,
  };
  const city = (
    verdict: DerivationView["city"]["verdict"],
    line: CityLine,
  ) => ({
    postcode,
    city: {
      verdict,
      line,
      options: towns.length > 1 ? towns : [],
      derived: state.origin === "derived",
    },
  });
  const several = (list: string[]): CityLine => {
    if (opts.several === "list") return { kind: "list", towns: list };
    if (list.length <= opts.chipLimit)
      return { kind: "pick", towns: list, more: [] };
    const shown = Math.max(1, opts.chipLimit - 1);
    return {
      kind: "pick",
      towns: list.slice(0, shown),
      more: list.slice(shown),
    };
  };
  const oneOrSeveral = (list: string[]): CityLine => {
    const [only] = list;
    return list.length === 1 && only !== undefined
      ? { kind: "suggest", town: only }
      : several(list);
  };

  // A town that came with a pasted line, beside the person's own Ort: there
  // was no earlier PLZ, so it is a plain suggestion, never „Neue PLZ".
  if (state.pastedOffer)
    return city(state.city.trim() ? "valid" : "empty", {
      kind: "suggest",
      town: state.pastedOffer,
    });

  if (state.origin === "derived") {
    if (!full || state.derivedFrom !== state.code) return city("valid", null);
    if (towns.length > 1 && opts.several === "fill-first") {
      const others = towns.filter((town) => !sameTown(state.city, town));
      if (others.length) return city("valid", several(others));
    }
    return city("valid", { kind: "source" });
  }

  if (state.origin === "empty") {
    if (!towns.length) return city("empty", null);
    return city("empty", oneOrSeveral(towns));
  }

  // The person's own Ort.
  if (!towns.length) return city("valid", null);
  const same = towns.find((town) => sameTown(state.city, town));
  if (same !== undefined) {
    // Right town, another spelling („MÜNCHEN", „Muenchen"): the data's
    // spelling is offered quietly, never put in by itself.
    const spelled =
      towns.some((town) => town === state.city.trim()) ||
      towns.some((town) => extendsTown(state.city, town));
    return city(
      "valid",
      spelled ? null : { kind: "suggest", town: same },
    );
  }
  const typedToward = towns.filter((town) => townStartsWith(town, state.city));
  if (typedToward.length) return city("unusual", oneOrSeveral(typedToward));
  if (state.personWroteAt && state.personWroteAt !== state.code) {
    const [only] = towns;
    return city(
      "unusual",
      towns.length === 1 && only !== undefined
        ? { kind: "offer", town: only }
        : several(towns),
    );
  }
  return city("unusual", { kind: "mismatch", code: state.code, towns });
}

/**
 * A more specific name that starts with the data's town („München-Au",
 * „Berlin Mitte" for München / Berlin): the person knows the Ortsteil, so the
 * data's shorter name is not offered over it.
 */
function extendsTown(typed: string, town: string): boolean {
  const kt = townKeys(town);
  return townKeys(typed).some((x) =>
    kt.some((y) => y !== "" && x.startsWith(`${y} `)),
  );
}
