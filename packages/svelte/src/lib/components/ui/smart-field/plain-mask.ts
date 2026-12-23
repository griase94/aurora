/**
 * A smart field without a Mask (owner decision, 08.10: a GENERAL progress-capable
 * input). `plainMask` takes any text as typed (native editing, light mode),
 * shows it as it is, rests when non-empty and stays open (a pause before the
 * check blooms). `withRefuse` adds per-character refusals with a reason to any
 * mask, so a product gets the refusal gesture and line from one function:
 *
 *   <SmartField id="code" validate={check} refuse={(ch) => (/\d/.test(ch) ? null : "Nur Ziffern.")} />
 */
import { defineMask, type Mask } from "./edit-model.js";
import { graphemes } from "./normalize-text.js";

export const plainMask: Mask = defineMask({ mode: "light" });

/** Why `char` cannot go in here (shown and spoken), or null to let it in. */
export type Refuse = (char: string, raw: string) => string | null;

/** What a paste does with refused characters: `drop` keeps what fits, `stop` cuts at the first one (positional masks). */
export type PasteRefusal = "drop" | "stop";

export interface RuleResult {
  /** What the rule lets in. */
  allowed: string;
  /** The first refusal's reason, or null when everything fit. */
  why: string | null;
  /** The first refused grapheme. */
  glyph: string;
  /** Length of `allowed` when the first refusal happened (where the pop belongs). */
  firstAt: number;
  /** How many MORE graphemes were refused after the first. */
  more: number;
}

const PLAIN_STRIP_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u200B\u2060\uFEFF]/g;
const FULL_WIDTH_ASCII_RE = /[\uFF01-\uFF5E]/g;

/**
 * The narrow clean-up of a paste into FREE text (Round 10): bidi controls and
 * zero-width U+200B/2060/FEFF go, full-width ASCII folds to ASCII and NBSP
 * becomes a space. Nothing else changes (no NFKC, dashes, ellipsis, fractions,
 * superscripts; ZWJ/ZWNJ stay, they are part of emoji and Indic text). The
 * smart fields' structural masks keep the wider `baseNormalize`.
 */
export function plainNormalize(text: string): string {
  return text
    .replace(PLAIN_STRIP_RE, "")
    .replace(FULL_WIDTH_ASCII_RE, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\u00A0/g, " ");
}

/**
 * Run a refusal rule over typed or pasted text. A paste is normalised first
 * (full-width forms, NBSP, zero-width and bidi controls; see `plainNormalize`) and then loses
 * only the graphemes the rule refuses; the first reason is kept and the rest
 * are counted. `stop` cuts at the first refused grapheme instead; `whole`
 * lets nothing in once one is refused, for a value whose remaining characters
 * would be another value (a number).
 */
export function applyRule(
  text: string,
  rule: Refuse,
  context: (allowed: string) => string,
  o: { paste?: PasteRefusal | "whole"; normalise?: boolean } = {},
): RuleResult {
  const src = o.normalise ? plainNormalize(text) : text;
  let allowed = "";
  let why: string | null = null;
  let glyph = "";
  let firstAt = 0;
  let more = 0;
  for (const g of graphemes(src)) {
    const r = rule(g, context(allowed));
    if (!r) {
      allowed += g;
      continue;
    }
    if (o.paste === "whole") return { allowed: "", why: r, glyph: g, firstAt: 0, more: 0 };
    if (why === null) {
      why = r;
      glyph = g;
      firstAt = allowed.length;
      if ((o.paste ?? "drop") === "stop") break;
    } else more++;
  }
  return { allowed, why, glyph, firstAt, more };
}

export function withRefuse(
  mask: Mask,
  refuse: Refuse | undefined,
  o: { paste?: PasteRefusal } = {},
): Mask {
  if (!refuse) return mask;
  return {
    ...mask,
    accept(raw, at, chars, kind) {
      const r = applyRule(chars, refuse, (allowed) => raw.slice(0, at) + allowed + raw.slice(at), {
        paste: o.paste,
      });
      const acc = mask.accept(raw, at, r.allowed, kind);
      if (r.why && !acc.refused)
        return {
          ...acc,
          refused: {
            key: "refuse",
            text: r.why,
            glyph: r.glyph,
            at: at + Math.min(r.firstAt, acc.insert.length),
            more: r.more || undefined,
          },
        };
      return acc;
    },
  };
}
