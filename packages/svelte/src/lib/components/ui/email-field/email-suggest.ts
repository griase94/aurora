/**
 * email-suggest — the typo radar and the domain completion of the EmailField.
 * Pure functions, no DOM.
 *
 * Two jobs, one data set (`email-domains.ts`):
 *
 *  - COMPLETION: after "@", the likely provider finishes itself as a ghost
 *    ("max@gma" → "il.com"), a completion chip on touch, starter chips after
 *    a bare "@", and the person's own remembered address above all of them.
 *  - SUGGESTION: at rest or on leave, a domain that is almost certainly a
 *    typo gets one kind question ("Meintest du max@gmail.com?"). Ranked with a
 *    QWERTZ-aware Damerau–Levenshtein distance, and built to ABSTAIN: a real
 *    domain we do not know must never be "corrected". Every rule below either
 *    has a provider fact behind it or a margin over the runner-up.
 *
 * The local part (before the "@") is never corrected. The one suggestion made
 * there is the transliteration of umlauts, and it is only ever offered.
 */
import { isIanaTld } from "./iana-tlds.js";
import {
  COMMON_TLDS,
  PROVIDERS,
  PROVIDER_ENDINGS,
  REAL_MAIL_DOMAINS,
  STARTER_DOMAINS,
  type ProviderEndings,
} from "./email-domains.js";

/** A product domain merged over the provider list (the field's `domains` prop). */
export interface ExtraDomain {
  domain: string;
  /** Ranking weight; default: above every provider. */
  weight?: number;
  /** The complete set of endings, if the product knows it (enables rule 4 for it). */
  tlds?: string[];
}

export type SuggestionReason =
  /** Rule 2: "gmailcom" → "gmail.com". */
  | "missingDot"
  /** Rule 3: "gmail" → "gmail.com". */
  | "missingTld"
  /** Rule 4: "gmail.de" → "gmail.com" (verified provider endings only). */
  | "wrongTld"
  /** Rule 5: "gmial.con" → "gmail.com". */
  | "typo"
  /** Rule 6: "verein.con" → "verein.com" (unknown provider, broken ending). */
  | "tldFix"
  /** Leave with a live ghost: "max@gma" → "max@gmail.com". */
  | "completion"
  /** Rule 7: "jürgen@" → "juergen@" (local part, offered only). */
  | "transliterate";

export interface DomainSuggestion {
  domain: string;
  reason: SuggestionReason;
  /** Rules 2–5: sure enough to drive the sign-in soft stop. */
  confident: boolean;
}

/** Weight a product domain gets when it names none: above every provider. */
export const PRODUCT_WEIGHT = 1000;

// ---------------------------------------------------------------------------
// Keyboard distance
// ---------------------------------------------------------------------------

/**
 * German QWERTZ, row by row. Each row sits a little to the right of the row
 * above, so key i of a row touches keys i and i+1 of the row above and keys
 * i-1 and i of the row below (e touches w, r, 3, 4, s, d).
 */
const QWERTZ_ROWS = ["1234567890ß", "qwertzuiopü", "asdfghjklöä", "yxcvbnm,.-"];

const KEY_POS = new Map<string, readonly [number, number]>();
QWERTZ_ROWS.forEach((row, r) =>
  [...row].forEach((ch, i) => KEY_POS.set(ch, [r, i])),
);

/** Are `a` and `b` neighbouring keys on a German keyboard? */
export function adjacentKeys(a: string, b: string): boolean {
  const pa = KEY_POS.get(a.toLowerCase());
  const pb = KEY_POS.get(b.toLowerCase());
  if (!pa || !pb || a === b) return false;
  const [ra, ia] = pa;
  const [rb, ib] = pb;
  if (ra === rb) return Math.abs(ia - ib) === 1;
  if (rb === ra - 1) return ib === ia || ib === ia + 1;
  if (rb === ra + 1) return ib === ia || ib === ia - 1;
  return false;
}

/**
 * Weighted Damerau–Levenshtein (optimal string alignment): a substitution by
 * a neighbouring key costs 0.5, swapping two adjacent characters 0.5, every
 * other edit 1. "gmial.con" → "gmail.com" = 0.5 (ia/ai) + 0.5 (n/m) = 1.
 */
export function keyboardDistance(a: string, b: string): number {
  return alignment(a, b).cost;
}

/** One step of the cheapest way from `from` to `to`, in `to`'s coordinates. */
type Op = "keep" | "sub" | "ins" | "del" | "swap";

function alignment(a: string, b: string): { cost: number; ops: Op[] } {
  const w = b.length + 1;
  const d = new Float64Array((a.length + 1) * w);
  const at = (i: number, j: number) => d[i * w + j] ?? 0;
  for (let i = 0; i <= a.length; i++) d[i * w] = i;
  for (let j = 0; j <= b.length; j++) d[j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const ai = a[i - 1] ?? "";
      const bj = b[j - 1] ?? "";
      const sub = ai === bj ? 0 : adjacentKeys(ai, bj) ? 0.5 : 1;
      let v = Math.min(
        at(i - 1, j) + 1,
        at(i, j - 1) + 1,
        at(i - 1, j - 1) + sub,
      );
      if (i > 1 && j > 1 && ai === b[j - 2] && a[i - 2] === bj && ai !== bj) {
        v = Math.min(v, at(i - 2, j - 2) + 0.5);
      }
      d[i * w + j] = v;
    }
  }
  // Walk back to name the edits (for marking the changed characters).
  const ops: Op[] = [];
  let i = a.length;
  let j = b.length;
  const eq = (x: number, y: number) => Math.abs(x - y) < 1e-9;
  while (i > 0 || j > 0) {
    const cur = at(i, j);
    const ai = a[i - 1] ?? "";
    const bj = b[j - 1] ?? "";
    if (i > 0 && j > 0 && ai === bj && eq(cur, at(i - 1, j - 1))) {
      ops.push("keep");
      i--;
      j--;
    } else if (
      i > 1 &&
      j > 1 &&
      ai === b[j - 2] &&
      a[i - 2] === bj &&
      ai !== bj &&
      eq(cur, at(i - 2, j - 2) + 0.5)
    ) {
      ops.push("swap", "swap");
      i -= 2;
      j -= 2;
    } else if (
      i > 0 &&
      j > 0 &&
      eq(cur, at(i - 1, j - 1) + (adjacentKeys(ai, bj) ? 0.5 : 1))
    ) {
      ops.push("sub");
      i--;
      j--;
    } else if (j > 0 && eq(cur, at(i, j - 1) + 1)) {
      ops.push("ins");
      j--;
    } else {
      ops.push("del");
      i--;
    }
  }
  return { cost: at(a.length, b.length), ops: ops.reverse() };
}

/** A run of the suggested text, and whether the person's text differed there. */
export interface DiffPart {
  text: string;
  changed: boolean;
  /** Characters the suggestion REMOVES at this point ("yahooo" → "yahoo"); `text` is "". */
  removed?: string;
}

/**
 * Split `to` into unchanged and changed runs against `from`, so the chip can
 * mark only what differs: „Meintest du max@g**ai**l.com?". A transposition
 * marks both swapped characters; a removal is a zero-width part with `removed`.
 */
export function diffParts(from: string, to: string): DiffPart[] {
  const { ops } = alignment(from, to);
  const parts: DiffPart[] = [];
  let j = 0;
  let fi = 0;
  const push = (text: string, changed: boolean) => {
    const last = parts[parts.length - 1];
    if (last && last.changed === changed && last.removed === undefined)
      last.text += text;
    else parts.push({ text, changed });
  };
  for (const op of ops) {
    if (op === "del") {
      const last = parts[parts.length - 1];
      if (last && last.text === "" && last.removed !== undefined)
        last.removed += from[fi] ?? "";
      else parts.push({ text: "", changed: true, removed: from[fi] ?? "" });
      fi++;
      continue;
    }
    push(to[j] ?? "", op !== "keep");
    j++;
    if (op !== "ins") fi++;
  }
  return slideRemovals(parts.filter((p) => p.text || p.removed));
}

/**
 * A doubled letter taken out is marked after the run it belongs to, never
 * inside it: „gmx.dee" → „gmx.de|", not „gmx.d|e" (the alignment picks the
 * first of two equal letters; the reader looks at the end of the run).
 */
function slideRemovals(parts: DiffPart[]): DiffPart[] {
  const out = parts.map((p) => ({ ...p }));
  for (let i = 0; i < out.length; i++) {
    const r = out[i]!;
    if (r.text || !r.removed) continue;
    const next = out[i + 1];
    while (next && !next.changed && next.text.startsWith(r.removed)) {
      const prev = out[i - 1];
      if (prev && !prev.changed && prev.removed === undefined) prev.text += r.removed;
      else {
        out.splice(i, 0, { text: r.removed, changed: false });
        i++;
      }
      next.text = next.text.slice(r.removed.length);
    }
  }
  return out.filter((p) => p.text || p.removed);
}

/**
 * Fit a chip's parts into `max` characters with ONE middle ellipsis in an
 * unchanged run of the local part (before index `domainFrom`, the "@"):
 * „julia.berger-schmidt@gm**ai**l.com" becomes „julia.…schmidt@gm**ai**l.com"
 * on a phone. Changed characters and the whole domain always stay, because
 * they are what the chip asks about; the accessible name keeps the full
 * address. Returns the parts unchanged when they fit or cannot be shortened.
 */
export function fitParts(
  parts: readonly DiffPart[],
  max: number,
  domainFrom: number,
): DiffPart[] {
  // One unchanged run gives up characters first (the longest); where that is
  // not enough, the next longest does too (an umlaut name has little
  // unchanged text between its marks). Each cut is a middle ellipsis, the
  // changed characters and the domain never shrink.
  let cur: DiffPart[] = [...parts];
  for (let guard = 0; guard < 6; guard++) {
    const next = cutLongestRun(cur, max, domainFrom);
    if (!next) break;
    // The "@" moved left by what was cut before it.
    domainFrom -=
      cur.reduce((n, q) => n + q.text.length, 0) -
      next.reduce((n, q) => n + q.text.length, 0);
    cur = next;
  }
  return cur;
}

type Ch = { c: string; changed: boolean };
const charsOf = (parts: readonly DiffPart[]): Ch[] => {
  const out: Ch[] = [];
  for (const p of parts) for (const c of p.text) out.push({ c, changed: p.changed });
  return out;
};
const partsOf = (chars: readonly (Ch | "…")[]): DiffPart[] => {
  const out: DiffPart[] = [];
  for (const x of chars) {
    const text = x === "…" ? "…" : x.c;
    const changed = x === "…" ? false : x.changed;
    const last = out[out.length - 1];
    if (last && last.changed === changed && last.removed === undefined) last.text += text;
    else out.push({ text, changed });
  }
  return out;
};

/**
 * The local part elided AROUND its changed letters: the first
 * 3 characters, every changed run with `ctx` characters on each side, and the
 * last character before the „@" stay; each hidden run becomes one „…". Then
 * the kept islands grow back, left to right, until the budget is used, so a
 * row that has room shows it. Null when even that does not fit `max`.
 */
function keepChanges(chars: Ch[], max: number, at: number, ctx: number): DiffPart[] | null {
  const HEAD = 3;
  const keep = chars.map((_, k) => k >= at || k < HEAD || k === at - 1);
  chars.forEach((x, k) => {
    if (!x.changed || k >= at) return;
    for (let j = Math.max(0, k - ctx); j <= Math.min(at - 1, k + ctx); j++) keep[j] = true;
  });
  const cost = () => {
    let n = 0;
    for (let k = 0; k < chars.length; k++) {
      if (keep[k]) n++;
      else if (k === 0 || keep[k - 1]) {
        // A hidden run: one „…", or its one character when it is a single one.
        let e = k;
        while (e < chars.length && !keep[e]) e++;
        n += 1;
      }
    }
    return n;
  };
  if (cost() > max) return null;
  const tryShow = (k: number) => {
    if (keep[k]) return false;
    keep[k] = true;
    if (cost() > max) {
      keep[k] = false;
      return false;
    }
    return true;
  };
  // Grow the islands back while the budget holds: first the context around
  // each change (a letter either side, then the next), then every run's
  // first hidden character, left to right.
  for (let d = 1; d <= 3; d++) {
    for (let k = 0; k < at; k++) {
      if (!chars[k]!.changed) continue;
      tryShow(k - d >= 0 ? k - d : k);
      if (k + d < at) tryShow(k + d);
    }
  }
  for (let guard = 0; guard < chars.length; guard++) {
    let grew = false;
    for (let k = 0; k < at; k++) {
      if (keep[k] || (k > 0 && !keep[k - 1])) continue;
      if (tryShow(k)) grew = true;
    }
    if (!grew) break;
  }
  const out: (Ch | "…")[] = [];
  for (let k = 0; k < chars.length; k++) {
    if (keep[k]) out.push(chars[k]!);
    else if (k === 0 || keep[k - 1]) {
      let e = k;
      while (e < chars.length && !keep[e]) e++;
      out.push(e - k === 1 ? chars[k]! : "…");
    }
  }
  return partsOf(out);
}

/**
 * The blocking chip's fit, down to whatever fits. In this order:
 *  1. one middle ellipsis in the local part, where it hides no changed letter;
 *  2. the local part elided around its changed letters (a second „…" is
 *     fine: the changes are what the chip exists to show);
 *  3. both again with the domain's leftmost labels behind one „…";
 *  4. the last resort: one ellipsis that hides the fewest changed letters.
 * The accessible name keeps the whole address. Returns the parts unchanged
 * when they fit.
 */
export function fitSingleEllipsis(
  parts: readonly DiffPart[],
  max: number,
  domainFrom: number,
): DiffPart[] {
  if (charsOf(parts).length <= max) return [...parts];
  const tryLocal = (ps: readonly DiffPart[]): DiffPart[] | null => {
    const chars = charsOf(ps);
    const at = chars.findIndex((x) => x.c === "@");
    if (at < 0) return null;
    const single = oneEllipsis(ps, max, at);
    if (single.hidden === 0 && charsOf(single.parts).length <= max) return single.parts;
    for (const ctx of [2, 1, 0]) {
      const k = keepChanges(chars, max, at, ctx);
      if (k) return k;
    }
    return null;
  };
  const whole = tryLocal(parts);
  if (whole) return whole;
  // The domain's leftmost labels, one more at a time, until the local part fits.
  const seen = new Set<string>();
  for (let t = charsOf(parts).length - 1; t >= 0; t--) {
    const d = fitDomainLabels([...parts], t);
    const key = d.map((x) => x.text).join("");
    if (seen.has(key)) continue;
    seen.add(key);
    if (key === parts.map((x) => x.text).join("")) continue;
    const cut = tryLocal(d);
    if (cut) return cut;
  }
  return fitDomainLabels(oneEllipsis(parts, max, domainFrom).parts, max);
}

/** One middle ellipsis in the local part; `hidden` counts the changed letters it hides. */
function oneEllipsis(
  parts: readonly DiffPart[],
  max: number,
  domainFrom: number,
): { parts: DiffPart[]; hidden: number } {
  const chars = charsOf(parts);
  const total = chars.length;
  const HEAD = 3;
  if (total <= max) return { parts: [...parts], hidden: 0 };
  const need = Math.min(total - max + 1, domainFrom - HEAD - 1); // hides need chars, shows the ellipsis
  if (!(domainFrom > HEAD + 1 && need > 1)) return { parts: [...parts], hidden: 0 };
  const hide = need;
  let best = -1;
  let bestCost = Infinity;
  let bestDot = true;
  let bestDist = Infinity;
  const mid = (domainFrom - hide) / 2;
  for (let s = HEAD; s + hide <= domainFrom; s++) {
    let cost = 0;
    for (let k = s; k < s + hide; k++) if (chars[k]!.changed) cost++;
    // An ellipsis beside a literal dot reads as four dots („maximil….huber"):
    // a cut that keeps a letter on both sides wins a tie.
    const dot = chars[s - 1]?.c === "." || chars[s + hide]?.c === ".";
    const dist = Math.abs(s - mid);
    if (
      cost < bestCost ||
      (cost === bestCost && (dot ? 1 : 0) < (bestDot ? 1 : 0)) ||
      (cost === bestCost && dot === bestDot && dist < bestDist)
    ) {
      best = s;
      bestCost = cost;
      bestDot = dot;
      bestDist = dist;
    }
  }
  if (best < 0) return { parts: [...parts], hidden: 0 };
  const out: (Ch | "…")[] = [];
  chars.forEach((x, k) => {
    if (k === best) out.push("…");
    if (k >= best && k < best + hide) return;
    out.push(x);
  });
  return { parts: partsOf(out), hidden: bestCost };
}

/**
 * Step two of the blocking chip's fit: when the local part is
 * down to its minimum and the row is still too long, the domain gives up its
 * LEFTMOST labels behind one leading ellipsis („@…uni-tuebingen.de"), always
 * keeping the last two labels. It cuts whole labels, so a CSS cut never has to.
 * Returns the parts unchanged when they fit or the domain has two labels.
 */
function fitDomainLabels(parts: DiffPart[], max: number): DiffPart[] {
  const chars: { c: string; changed: boolean }[] = [];
  for (const p of parts)
    for (const c of p.text) chars.push({ c, changed: p.changed });
  if (chars.length <= max) return parts;
  const at = chars.findIndex((x) => x.c === "@");
  if (at < 0) return parts;
  // Label starts (index after each ".") inside the domain.
  const starts: number[] = [];
  for (let k = at + 1; k < chars.length; k++)
    if (chars[k]!.c === ".") starts.push(k + 1);
  // Keep the last two labels: the last label starts after the last ".", the one
  // before it after the second to last; fewer than two dots means nothing to cut.
  if (starts.length < 2) return parts;
  const keepFrom = starts[starts.length - 2]!;
  let from = -1;
  // Smallest cut (drop the leftmost k labels) that fits, else the maximum cut.
  for (const s of [at + 1, ...starts]) {
    if (s > keepFrom) break;
    if (s === at + 1) continue;
    from = s;
    if (chars.length - (s - (at + 1)) + 1 <= max) break;
  }
  if (from < 0) return parts;
  const outParts: DiffPart[] = [];
  const push = (text: string, changed: boolean) => {
    const last = outParts[outParts.length - 1];
    if (last && last.changed === changed && last.removed === undefined)
      last.text += text;
    else outParts.push({ text, changed });
  };
  chars.forEach((x, k) => {
    if (k === at + 1) push("…", false);
    if (k > at && k < from) return;
    push(x.c, x.changed);
  });
  return outParts;
}

/**
 * Last resort: the last two labels alone are wider than the row.
 * The domain then ends in one deliberate „…" (JS, never a CSS cut), keeping at
 * least two domain characters. The accessible name and the tap keep the whole
 * address. Returns the parts unchanged when they fit.
 */
export function truncateDomainEnd(parts: DiffPart[], max: number): DiffPart[] {
  const chars: { c: string; changed: boolean }[] = [];
  for (const p of parts)
    for (const c of p.text) chars.push({ c, changed: p.changed });
  if (chars.length <= max) return parts;
  const at = chars.findIndex((x) => x.c === "@");
  if (at < 0) return parts;
  const keep = Math.max(at + 1 + 2, max - 1);
  if (keep >= chars.length) return parts;
  const out: DiffPart[] = [];
  for (const x of chars.slice(0, keep)) {
    const last = out[out.length - 1];
    if (last && last.changed === x.changed && last.removed === undefined)
      last.text += x.c;
    else out.push({ text: x.c, changed: x.changed });
  }
  out.push({ text: "…", changed: false });
  return out;
}

/**
 * The fewest characters the blocking chip can fit into: 3 local characters, an
 * ellipsis, the last local character, the "@", and the domain — or, for a domain of three labels or more,
 * a second ellipsis plus its last two labels.
 */
export function blockingChipFloor(address: string): number {
  const at = address.indexOf("@");
  if (at < 0) return address.length;
  const domain = address.slice(at + 1);
  const labels = domain.split(".");
  const kept = labels.length > 2 ? 1 + labels.slice(-2).join(".").length : domain.length;
  return 5 + 1 + kept;
}

function cutLongestRun(
  parts: readonly DiffPart[],
  max: number,
  domainFrom: number,
): DiffPart[] | null {
  const total = parts.reduce((n, p) => n + p.text.length, 0);
  if (total <= max) return null;
  const need = total - max + 1; // + the ellipsis itself
  const HEAD = 3; // characters always kept before the ellipsis
  let best: { i: number; from: number; to: number } | null = null;
  let pos = 0;
  parts.forEach((p, i) => {
    const start = pos;
    pos += p.text.length;
    if (p.changed || start >= domainFrom || p.text.includes("…")) return;
    const end = Math.min(pos, domainFrom);
    if (end - start <= HEAD + 1) return;
    if (!best || end - start > best.to - best.from) best = { i, from: start, to: end };
  });
  if (!best) return null;
  const { i, from, to } = best as { i: number; from: number; to: number };
  const p = parts[i]!;
  const local = p.text.slice(0, to - from);
  const rest = p.text.slice(to - from);
  const cut = Math.min(need, local.length - HEAD);
  // Keep the tail as long as the head where the cut allows it (…schmidt@),
  // down to nothing (jul…@gmail.com) on the narrowest rows.
  const keep = local.length - cut;
  let head = Math.max(HEAD, Math.ceil(keep / 2));
  // Never „…" beside a literal dot („maximil….huber" reads as four dots):
  // the cut moves a character or two along the run.
  const dotBeside = (h: number) =>
    local[h - 1] === "." || (keep - h > 0 && local[local.length - (keep - h)] === ".");
  for (const shift of [0, 1, -1, 2, -2]) {
    const h = head + shift;
    if (h < HEAD || h > keep) continue;
    if (!dotBeside(h)) {
      head = h;
      break;
    }
  }
  const tail = keep - head;
  const text = `${local.slice(0, head)}…${tail > 0 ? local.slice(local.length - tail) : ""}${rest}`;
  return parts.map((q, k) => (k === i ? { ...q, text } : q));
}

/**
 * The smallest single range that turns `from` into `to`, for `setRangeText`
 * (one native undo step, and the characters outside it never move).
 */
export function replacementRange(
  from: string,
  to: string,
): { start: number; end: number; text: string } {
  let p = 0;
  while (p < from.length && p < to.length && from[p] === to[p]) p++;
  let s = 0;
  while (
    s < from.length - p &&
    s < to.length - p &&
    from[from.length - 1 - s] === to[to.length - 1 - s]
  )
    s++;
  return { start: p, end: from.length - s, text: to.slice(p, to.length - s) };
}

// ---------------------------------------------------------------------------
// The known list, with product domains merged in
// ---------------------------------------------------------------------------

interface Known {
  weights: Map<string, number>;
  /** Weight order, highest first; the list order breaks ties. */
  ranked: string[];
  endings: ProviderEndings[];
  real: Set<string>;
}

let coreKnown: Known | null = null;

function known(extra: readonly ExtraDomain[] = []): Known {
  if (!extra.length && coreKnown) return coreKnown;
  const weights = new Map<string, number>();
  for (const p of PROVIDERS) weights.set(p.domain, p.weight);
  const endings = [...PROVIDER_ENDINGS];
  for (const e of extra) {
    const domain = e.domain.trim().toLowerCase();
    if (!domain.includes(".")) continue;
    weights.set(domain, e.weight ?? PRODUCT_WEIGHT);
    if (e.tlds?.length) {
      const base = domain.slice(0, domain.lastIndexOf("."));
      const i = endings.findIndex((x) => x.base === base);
      const own: ProviderEndings = {
        base,
        endings: e.tlds.map((t) => t.replace(/^\./, "").toLowerCase()),
        verified: true,
        // A product that names its endings claims its name under every other.
        exclusive: true,
      };
      if (i >= 0) endings[i] = own;
      else endings.push(own);
    }
  }
  const order = [...weights.keys()];
  const ranked = [...order].sort(
    (x, y) =>
      (weights.get(y) ?? 0) - (weights.get(x) ?? 0) ||
      order.indexOf(x) - order.indexOf(y),
  );
  const k = { weights, ranked, endings, real: new Set(REAL_MAIL_DOMAINS) };
  if (!extra.length) coreKnown = k;
  return k;
}

/** Is `domain` a listed provider, a product domain or another real mail domain? */
export function isKnownMailDomain(
  domain: string,
  extra: readonly ExtraDomain[] = [],
): boolean {
  const k = known(extra);
  const d = domain.toLowerCase();
  return k.weights.has(d) || k.real.has(d) || providerOf(d, k)?.inSet === true;
}

/** The provider whose base this domain uses, and its ending ("gmx.co.uk" → gmx, "co.uk"). */
function providerOf(
  domain: string,
  k: Known,
): { p: ProviderEndings; ending: string; inSet: boolean } | null {
  let best: { p: ProviderEndings; ending: string; inSet: boolean } | null =
    null;
  for (const p of k.endings) {
    if (!domain.startsWith(p.base + ".")) continue;
    const ending = domain.slice(p.base.length + 1);
    if (!ending) continue;
    // The longest base wins ("mail" must not claim "mail.gmx.de"; bases never nest today).
    if (!best || p.base.length > best.p.base.length)
      best = { p, ending, inSet: p.endings.includes(ending) };
  }
  return best;
}

// ---------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------

export interface Completion {
  /** What the ghost draws after the caret ("il.com"). */
  tail: string;
  /** The whole address once taken (the completion chip on touch). */
  full: string;
  source: "provider" | "remembered";
}

/**
 * The provider domain a typed domain prefix most likely means, or null:
 * the top candidate if it weighs at least twice the
 * runner-up; otherwise the common prefix of the top two, but only when it
 * ends at a label boundary ("hotmail."). `minTail` hides noise: a ghost of
 * one letter or a lone dot is never worth drawing (default 2).
 */
export function completeDomain(
  prefix: string,
  opts: { domains?: readonly ExtraDomain[]; minTail?: number } = {},
): string | null {
  const typed = prefix.toLowerCase();
  if (!typed) return null;
  const k = known(opts.domains);
  const hits = k.ranked.filter((d) => d.startsWith(typed) && d !== typed);
  const [h0, h1] = hits;
  if (!h0) return null;
  let full: string | null = null;
  if (!h1 || (k.weights.get(h0) ?? 0) >= 2 * (k.weights.get(h1) ?? 0))
    full = h0;
  else {
    let i = 0;
    while (i < h0.length && h0[i] === h1[i]) i++;
    const lcp = h0.slice(0, i);
    if (lcp.endsWith(".") && lcp.length > typed.length) full = lcp;
  }
  if (!full) return null;
  const tail = full.slice(typed.length);
  const minTail = opts.minTail ?? 2;
  if (tail.length < minTail || tail === ".") return null;
  return full;
}

/**
 * The ghost for what is typed so far. The person's own
 * remembered addresses rank above every provider: on an empty field the first
 * one whole, and any typed prefix of one completes it whole. Otherwise, after
 * "@", the provider completion. Casing typed by the person is kept.
 */
export function emailCompletion(
  raw: string,
  opts: {
    domains?: readonly ExtraDomain[];
    remembered?: readonly string[];
  } = {},
): Completion | null {
  if (/\s/.test(raw)) return null;
  const lower = raw.toLowerCase();
  for (const r of opts.remembered ?? []) {
    const addr = r.trim();
    if (addr.length > raw.length && addr.toLowerCase().startsWith(lower)) {
      return {
        tail: addr.slice(raw.length),
        full: raw + addr.slice(raw.length),
        source: "remembered",
      };
    }
  }
  const at = raw.indexOf("@");
  if (at <= 0 || raw.indexOf("@", at + 1) >= 0) return null;
  const typed = raw.slice(at + 1);
  if (!typed) return null;
  const domain = completeDomain(typed, opts);
  if (!domain) return null;
  const tail = domain.slice(typed.length);
  return { tail, full: raw + tail, source: "provider" };
}

/**
 * The starter chips after a bare "@" on a touch screen:
 * product domains first, then gmail.com · web.de · gmx.de, three in all, as
 * whole addresses. Empty unless the value is "something@".
 */
export function starterAddresses(
  raw: string,
  domains: readonly ExtraDomain[] = [],
  count = 3,
): string[] {
  const at = raw.indexOf("@");
  if (at <= 0 || at !== raw.length - 1 || /\s/.test(raw)) return [];
  const list = [
    ...domains.map((d) => d.domain.trim().toLowerCase()),
    ...STARTER_DOMAINS,
  ];
  return [...new Set(list)].slice(0, count).map((d) => raw + d);
}

// ---------------------------------------------------------------------------
// Suggestion
// ---------------------------------------------------------------------------

/**
 * The typo radar on a domain (lower-cased; trailing dots are ignored).
 * Returns null whenever it is not sure — that is the common, correct answer.
 */
export function suggestDomain(
  domainIn: string,
  opts: { domains?: readonly ExtraDomain[] } = {},
): DomainSuggestion | null {
  const domain = domainIn.trim().toLowerCase().replace(/\.+$/, "");
  if (!domain) return null;
  const k = known(opts.domains);

  // 1. A known, product or other real mail domain is never a typo.
  if (k.weights.has(domain) || k.real.has(domain)) return null;
  const prov = providerOf(domain, k);
  if (prov?.inSet) return null;

  if (!domain.includes(".")) {
    // 2. Missing dot: "gmailcom" → "gmail.com".
    const joined = k.ranked.find((d) => d.replace(/\./g, "") === domain);
    if (joined)
      return { domain: joined, reason: "missingDot", confident: true };
    // 3. Missing ending: "gmail" → "gmail.com"; a bare name only when one of its
    //    domains clearly leads ("gmx" → gmx.de; "outlook" .de/.com is a tie).
    const same = k.ranked.filter(
      (d) => d.slice(0, d.lastIndexOf(".")) === domain,
    );
    const [s0, s1] = same;
    if (s0 && (!s1 || (k.weights.get(s0) ?? 0) >= 2 * (k.weights.get(s1) ?? 0)))
      return { domain: s0, reason: "missingTld", confident: true };
    return null;
  }

  // 4. Known provider, wrong ending: only a verified, complete set may say so,
  //    and only about ONE label: "web.dresden.de" and "gmail.co.uk" are other
  //    domains under the name, not a wrong ending.
  if (prov) {
    // A provider domain with endings stacked on it ("web.de.de", "gmail.com.de",
    // "gmx.de.com"): the first ending is the provider's own, the rest is a slip
    //. "gmail.co.uk" and "web.dresden.de" are other domains: their
    // first label is not one of the provider's endings.
    if (prov.p.verified && prov.ending.includes(".")) {
      const [first, ...rest] = prov.ending.split(".");
      if (
        first &&
        prov.p.endings.includes(first) &&
        rest.length > 0 &&
        rest.every((l) => /^[a-z]{2,3}$/.test(l) && isIanaTld(l))
      )
        return {
          domain: `${prov.p.base}.${first}`,
          reason: "wrongTld",
          confident: true,
        };
    }
    if (!prov.p.verified || prov.ending.includes(".")) return tldFix(domain);
    const ranked = prov.p.endings
      .map((e) => ({ e, c: keyboardDistance(prov.ending, e) }))
      .sort((x, y) => x.c - y.c);
    // An exclusive single-ending provider means that ending, however far the
    // typed one is ("gmail.de"); otherwise only a single slip is a typo
    // ("gmx.dee", "web.dw"), anything further may be someone else's mailbox
    // ("web.ch", "magenta.at") or an ending we do not know about ("gmx.li").
    const farIsSlip = prov.p.exclusive === true && prov.p.endings.length === 1;
    if (!farIsSlip && (ranked[0]?.c ?? Infinity) > 1) return null;
    const best = ranked.filter((x) => x.c === ranked[0]?.c);
    // A tie is broken only by the list: when exactly one of the tied endings
    // is a listed provider domain ("gmx.dr": gmx.de is listed, gmx.fr is only
    // handed out), it wins; two listed ones ("gmx.dt": de, at) abstain.
    const listed = best.filter((x) => k.weights.has(`${prov.p.base}.${x.e}`));
    // Still tied: a typed ending that is the start of exactly one of the tied
    // endings is that ending cut short ("gmx.ne" is gmx.net, "gmail.co" is
    // gmail.com): truncation is the commonest slip.
    const cut = best.filter((x) => x.e.startsWith(prov.ending));
    const pick =
      best.length === 1
        ? best[0]
        : cut.length === 1
          ? cut[0]
          : listed.length === 1
            ? listed[0]
            : null;
    if (pick)
      return {
        domain: `${prov.p.base}.${pick.e}`,
        reason: "wrongTld",
        confident: true,
      };
    return null;
  }

  // 5. The whole domain against the known list; the best must win clearly.
  const scored = k.ranked
    .map((d) => ({ d, c: keyboardDistance(domain, d) }))
    .sort((x, y) => x.c - y.c);
  const [best, next] = scored;
  if (best && best.c > 0) {
    // The thresholds on the whole domain: one neighbouring-key slip or one
    // swap for up to six characters, up to two edits above. On top, each part
    // keeps its own budget, so a short real name is not "corrected" by
    // spending both edits on it (hey.com is not me.com, cox.net not gmx.net):
    // the name at most one edit (one and a half when it is longer than six:
    // one real edit plus one neighbouring slip, never two unrelated edits —
    // o2online.de is not t-online.de), the ending at most one slip.
    const [name, tld] = splitLast(domain);
    const [bName, bTld] = splitLast(best.d);
    const nameCost = keyboardDistance(name, bName);
    const close =
      (domain.length <= 6 ? best.c < 1 : best.c <= 2) &&
      nameCost <= (name.length <= 6 ? 1 : 1.5) &&
      keyboardDistance(tld, bTld) < 1;
    // A name of three letters or fewer is too short to be sure about: gmc.de
    // may well be gmx.de with a slip, or a real domain. The chip still asks;
    // it never holds a submit (soft stop).
    if (close && (!next || next.c - best.c >= 0.5))
      return { domain: best.d, reason: "typo", confident: name.length > 3 };
  }

  // 6. Unknown provider, an ending that does not exist.
  return tldFix(domain);
}

/** "gmx.co.uk" → ["gmx.co", "uk"]: the name and the last label. */
function splitLast(domain: string): [string, string] {
  const dot = domain.lastIndexOf(".");
  return dot < 0 ? [domain, ""] : [domain.slice(0, dot), domain.slice(dot + 1)];
}

/** Rule 6: a non-existent ending one slip away from a common one ("verein.con"). */
function tldFix(domain: string): DomainSuggestion | null {
  const dot = domain.lastIndexOf(".");
  const tld = domain.slice(dot + 1);
  if (!tld || isIanaTld(tld)) return null;
  const ranked = COMMON_TLDS.map((t) => ({ t, c: keyboardDistance(tld, t) }))
    .filter((x) => x.c <= 1)
    .sort((x, y) => x.c - y.c);
  const [b0, b1] = ranked;
  if (!b0 || (b1 && b1.c === b0.c)) return null;
  return {
    domain: domain.slice(0, dot + 1) + b0.t,
    reason: "tldFix",
    confident: false,
  };
}

// ---------------------------------------------------------------------------
// The local part: transliteration only (rule 7)
// ---------------------------------------------------------------------------

const GERMAN: Record<string, string> = {
  ä: "ae",
  ö: "oe",
  ü: "ue",
  ß: "ss",
  Ä: "Ae",
  Ö: "Oe",
  Ü: "Ue",
  ẞ: "SS",
};

/**
 * The ASCII spelling of a local part with umlauts ("jürgen" → "juergen",
 * "strauß" → "strauss"; other accents lose their mark: "rené" → "rene").
 * Null when the local part is ASCII already or cannot be spelled in ASCII.
 */
export function transliterateLocal(local: string): string | null {
  if (isAscii(local)) return null;
  const out = [...local]
    .map((ch) => GERMAN[ch] ?? ch.normalize("NFD").replace(/\p{M}/gu, ""))
    .join("");
  return out && isAscii(out) ? out : null;
}

/** Every character is 7-bit ASCII. */
export function isAscii(text: string): boolean {
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) > 0x7f) return false;
  return true;
}
