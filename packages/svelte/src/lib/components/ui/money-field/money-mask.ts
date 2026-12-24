// money-mask: the MoneyField's Mask for the smart-field edit engine, and its
// validator. Glue only: the arithmetic is money-expr, the paste reading is
// money-paste, the words are money-messages.
//
// Typed keys go through `typeInto` (refusals with a reason, the calculator
// rule as a whole-value `replace`). Everything longer — paste, drop,
// dictation, a composed word, a suggestion taken — goes through `pasteInto`,
// which needs the context `normalize` cannot see (join with `+` next to a
// number; a pasted third decimal passes, a typed one does not). So
// `normalize` hands the text on untouched: tabs and newlines are the
// structure of a pasted column, and money-paste cleans every cell with the
// foundation's `baseNormalize` itself.

import type { Validation } from "../smart-field/SmartField.svelte";
import {
  defineMask,
  type Mask,
  type Refusal,
} from "../smart-field/edit-model.js";
import { graphemeCount } from "../smart-field/normalize-text.js";
import {
  carryCut,
  deleteAsking,
  deleteFrom,
  displayMoney,
  formatAmountRaw,
  evaluateMoney,
  isOp,
  markCuts,
  moneyAtRest,
  prettyExpression,
  readCuts,
  settleMoney,
  typeInto,
  type MoneyConfig,
  type MoneySettled,
} from "./money-expr.js";
import { pasteInto } from "./money-paste.js";
import {
  issueText,
  noteText,
  refusalText,
  type FormatAmount,
  type MoneyMessages,
} from "./money-messages.js";

/** What the field emits as `parsed`. */
export interface MoneyParsed {
  /** Minor units (cents for EUR). */
  cents: number;
  /** The working as a sentence shows it (`12,50 + 3,20`), null for a plain amount. */
  expression: string | null;
  rounded: boolean;
  terms: number;
}

export interface MoneyMaskHooks {
  config(): MoneyConfig;
  messages(): MoneyMessages;
  /** The foundation's sentence for removed bidi controls. */
  bidiRemoved(): string;
  /** An amount as a sentence shows it (`48,90 €`); default: the raw operand. */
  format?(minor: number): string;
  /** Every settle (leave, submit): the component keeps the working. */
  onsettle?(s: MoneySettled): void;
  /** `typed` (default) or `math` operator glyphs in the input. */
  glyphs?(): "typed" | "math";
  /**
   * What a valid expression becomes on leave: `result`
   * (default, A) collapses it, `expression` (B) keeps it in the field,
   * `ghost` (C) collapses it and the component shows the working beside it.
   */
  afterLeave?(): "result" | "expression" | "ghost";
  /** The component puts back a text of its own (the working of a sum): taken as it stands. */
  own?(text: string): boolean;
  /** A paste was refused: a question about an earlier one is over. */
  onpasterefused?(): void;
  /** The field draws a sign glyph of its own (a hero's „−"): a typed minus changes no meaning there. */
  hasSign?(): boolean;
}

export function createMoneyMask(h: MoneyMaskHooks): Mask {
  const refusal = (
    key: Parameters<typeof refusalText>[0],
    glyph: string,
    at: number,
    quote?: string,
    say?: string,
  ): Refusal => {
    const text = refusalText(key, h.messages(), h.config().symbol, quote, say ?? glyph);
    // The clause before „ – " is the reason on its own („Nur zwei
    // Nachkommastellen."): the line's short form for a narrow column, so a
    // refusal never outgrows the row it holds while typing (three lines
    // in a 390 HeroPair moved the next field).
    const dash = text.indexOf(" – ");
    return {
      key,
      text,
      ...(dash > 0 ? { short: `${text.slice(0, dash)}.` } : {}),
      glyph,
      at,
    };
  };

  // The operator the last typed key made on its own, with the value it left:
  // valid only while the value is still exactly that (undo, a paste or a
  // selection edit all end it).
  let auto: { raw: string; idx: number } | null = null;
  // The last typed key: taking it back brings the text that stood there before.
  // `1.23` typed on to `1.234` is `1.23` again, though a dot in `1.234` that the
  // field wrote is a thousands mark (`deleteFrom`).
  let typed: { before: string; after: string } | null = null;

  return defineMask({
    mode: "structural",
    normalize: (text) => ({ raw: text, notes: [] }),
    accept(raw, at, chars, kind) {
      const cfg = h.config();
      // One typed key, or one operator from an in-field key: typing rules.
      if (kind === "type" || (graphemeCount(chars) === 1 && isOp(chars))) {
        const standing = auto && auto.raw === raw ? auto.idx : undefined;
        const r = typeInto(raw, at, chars, cfg, standing);
        auto = null;
        typed = r.refused ? null : { before: raw, after: r.raw };
        carryCut(raw, r.raw, cfg);
        if (r.refused) {
          const no = refusal(r.refused.key, r.refused.glyph, at, undefined, r.refused.say);
          // A minus typed before the amount, where none is taken: „-5" becomes
          // 5,00 €, so the reason holds until the leave.
          if (r.refused.key === "moneyNoMinus" && at === 0 && !h.hasSign?.()) no.hold = true;
          return { insert: "", refused: no };
        }
        if (r.autoOp !== undefined) auto = { raw: r.raw, idx: r.autoOp };
        else if (standing !== undefined && at <= standing && r.raw.length > raw.length) {
          // Typed before the operator (the digits of the amount): it moved on.
          const idx = standing + (r.raw.length - raw.length);
          if (isOp(r.raw[idx])) auto = { raw: r.raw, idx };
        }
        return {
          insert: "",
          refused: null,
          replace: { raw: r.raw, caret: r.caret },
        };
      }
      auto = null;
      typed = null;
      // What the field writes back itself is no foreign text to be judged as a day or a time.
      if (kind === "replace" && raw === "" && h.own?.(chars))
        return { insert: "", refused: null, replace: { raw: chars, caret: chars.length } };
      // A text that left a field with its question open asks it again.
      const cut = kind === "replace" && raw === "" ? readCuts(chars, cfg) : null;
      if (cut !== null)
        return { insert: "", refused: null, replace: { raw: cut, caret: cut.length } };
      const p = pasteInto(raw, at, at, chars, cfg);
      const m = h.messages();
      // „Minus und „Summe“ weggelassen“: one sentence, not two (one line at 390).
      const sign = p.notes.find((n) => n.key === "moneySignDropped");
      const left = p.notes.find((n) => n.key === "moneyPasteLeftOut");
      // The payload travels with the note (the paste question's choices).
      // A summed column says its total: the note holds until the next edit,
      // over the line's own „= 24,60 €".
      const total = (n: (typeof p.notes)[number]): string | null => {
        if (n.key !== "moneyColumnSummed" || n.n < 2 || !h.format) return null;
        const minor = evaluateMoney(p.raw, cfg).minor;
        return minor === null ? null : m.moneyColumnTotal(n.n, h.format(minor));
      };
      const notes = p.notes
        .filter((n) => !(sign && left && n === sign))
        .map((n) => ({
          ...n,
          text:
            sign && left && n === left && n.key === "moneyPasteLeftOut"
              ? m.moneyLeftOutAndSign(n.text)
              : (total(n) ?? noteText(n, m, h.bidiRemoved())),
        }));
      // A refused paste, and a paste that asks, change NOTHING: not the
      // value, not the selection (`keep`); the question is the refusal's
      // sentence, so it is spoken with the action.
      const pick = p.notes.find((n) => n.key === "moneyPastePick");
      if (pick && pick.key === "moneyPastePick") {
        const fmt = h.format ?? ((minor: number) => String(minor));
        const amounts = pick.choices.map((c) => fmt(c.minor));
        return {
          insert: "",
          refused: {
            key: "moneyPastePick",
            text: pick.letter
              ? `${m.moneyLookAlikeLead(pick.letter)} ${amounts[0]}?`
              : m.moneyAsk(amounts),
            glyph: "",
            at,
          },
          keep: true,
          notes,
        };
      }
      if (p.refused) {
        h.onpasterefused?.();
        return {
          insert: "",
          refused: refusal(p.refused.key, p.refused.glyph, at, p.refused.quote),
          keep: true,
          notes,
        };
      }
      carryCut(raw, p.raw, cfg);
      return {
        insert: "",
        refused: null,
        notes,
        replace: { raw: p.raw, caret: p.caret },
      };
    },
    // Deleting an operator must not glue two amounts into one unreadable
    // number (`12,50 + 3,20` → `12,503,20`); `12 + 3` → `123` stays a number.
    acceptDelete(raw, from, to) {
      const gone = [...raw.slice(from, to)].find((c) => isOp(c));
      if (!gone || from === 0) return null;
      const cfg = h.config();
      const unreadable = (r: string) =>
        evaluateMoney(r, cfg).issue?.key === "moneyUnreadable";
      const next = deleteFrom(raw, from, to, cfg).raw;
      if (!unreadable(next) || unreadable(raw)) return null;
      return { key: "moneyWouldFuse", text: h.messages().moneyWouldFuse, glyph: gone, at: from };
    },
    deleteFrom(raw, from, to) {
      const plain = raw.slice(0, from) + raw.slice(to);
      const back = typed?.after === raw && typed.before === plain;
      typed = null;
      if (back) return { raw: plain, caret: from };
      return deleteAsking(raw, from, to, h.config());
    },
    display: (raw) => displayMoney(raw, { glyphs: h.glyphs?.() ?? "typed" }),
    settle(raw) {
      const s = settleMoney(raw, h.config());
      h.onsettle?.(s);
      // The working stays in the field (tidied, trailing operator gone).
      if (s.expressionRaw && h.afterLeave?.() === "expression")
        return s.expressionRaw;
      return s.raw;
    },
    // The shell's canonical is minor units (`2460`); seeds and remounts show
    // it as the amount (`24,60`). Anything else is typed text, unchanged.
    fromCanonical: (v) =>
      /^-?\d+$/.test(v) ? formatAmountRaw(BigInt(v), h.config()) : v,
    atRest: moneyAtRest,
    // An amount is never "complete": it holds until a pause (doctrine 2).
    closure: () => "open",
  });
}

/**
 * The verdict and everything the line says about a raw value. Pure: the
 * component adds the working it kept from the last settle.
 *
 * - `canonical` is the amount in minor units as a string (what is posted);
 * - progress is NaN: nothing honest can be counted;
 * - the live sum is the progress voice: shown while focused, never announced;
 *   an amount that will be rounded says so there too (the fourth moment);
 * - the `1,234` question is a chip suggestion, never confident (no soft stop);
 *   that of a cut group leaves the field as a mark in its text (`draft`).
 */
export function validateMoney(
  raw: string,
  cfg: MoneyConfig,
  m: MoneyMessages,
  fmt: FormatAmount,
): Validation<MoneyParsed> {
  const ev = evaluateMoney(raw, cfg);
  const valid = ev.verdict === "valid" && ev.minor !== null;
  const marked = ev.ambiguous ? markCuts(raw, cfg) : raw;
  return {
    verdict: ev.verdict,
    progress: NaN,
    canonical: valid ? String(ev.minor) : undefined,
    draft: marked === raw ? undefined : marked,
    parsed: valid
      ? {
          cents: ev.minor!,
          expression: ev.expression ? prettyExpression(raw) : null,
          rounded: ev.rounded,
          terms: ev.terms,
        }
      : null,
    problem: ev.issue ? issueText(ev.issue, m, fmt) : undefined,
    // The live sum, and a rounding said while it still can be fixed.
    progressText:
      ev.minor === null
        ? undefined
        : ev.rounded
          ? m.moneyRoundedLive(fmt(ev.minor))
          : ev.expression
            ? m.moneySumLive(fmt(ev.minor))
            : undefined,
    suggestion: ev.ambiguous
      ? { kind: "chip", value: ev.ambiguous.thousands.raw, confident: false }
      : null,
  };
}
