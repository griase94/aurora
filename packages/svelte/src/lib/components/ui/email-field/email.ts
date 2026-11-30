/**
 * email — what an email address IS for the EmailField.
 * Pure functions, no DOM; safe to import on the server.
 *
 *  - `normalizeEmail`: the paste path. `Max Muster <max@web.de>`,
 *    `mailto:max@web.de?subject=x`, `max @ web . de`, full-width text from a
 *    PDF and whole lists all land as one clean address.
 *  - `acceptEmailInsert`: the typing path (light binding).
 *    Refuses only what can NEVER be part of an address at that spot, always
 *    with a reason; a comma after the "@" becomes the dot it must have meant.
 *  - `analyzeEmail`: the verdict, the one problem or suggestion to show, the
 *    payload and the milestone progress.
 *  - `settleEmail`: the canonical form on leave (domain lower case, trailing
 *    dots and spaces gone). The local part keeps its case; it is never changed
 *    without a tap.
 *  - `createEmailMask`: all of the above as a foundation `Mask`.
 *
 * The payload is the local part as typed + "@" + the domain in its ASCII
 * (punycode) form: `max@müller.de` posts `max@xn--mller-kva.de`, which the
 * product's zod `.email()` accepts. Identity matching stays with the server's
 * own `canonicalizeEmail`; this module only removes typing noise.
 */
import { emailToUnicode } from "./email-idn.js";
import { baseNormalize, graphemes } from "../smart-field/normalize-text.js";
import {
  identityDisplay,
  type Acceptance,
  type EditKind,
  type Mask,
  type Note,
  type Refusal,
} from "../smart-field/edit-model.js";
import type { Validation } from "../smart-field/SmartField.svelte";
import { emailMessagesEn, type EmailMessages } from "./email-messages.js";
import { isIanaTld } from "./iana-tlds.js";
import {
  completeDomain,
  isAscii,
  replacementRange,
  suggestDomain,
  transliterateLocal,
  type DomainSuggestion,
  type ExtraDomain,
  type SuggestionReason,
} from "./email-suggest.js";

/** RFC 5321: a whole path is at most 254 characters, a local part 64. */
export const MAX_EMAIL_LENGTH = 254;
export const MAX_LOCAL_LENGTH = 64;

/** ASCII characters that are never part of an address before the "@" (RFC 5322 specials). */
const LOCAL_SPECIALS = new Set([
  "<",
  ">",
  "(",
  ")",
  "[",
  "]",
  ";",
  ":",
  "\\",
  '"',
]);
/** What an ASCII domain label may hold. */
const DOMAIN_ASCII = /^[a-zA-Z0-9-]$/;
/** WHATWG valid-email local part (ASCII atext and dots). */
const LOCAL_ATEXT = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
/** Dots other scripts type, which IDNA treats as label separators. */
const IDEOGRAPHIC_DOTS = /[。．｡]/g;
/** C0 controls and DEL: never part of anything typed. */
const isControl = (ch: string) => {
  const c = ch.charCodeAt(0);
  return c < 0x20 || c === 0x7f;
};
/** How a refused space shows in the glyph pop. */
const SPACE_GLYPH = "␣";

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

export interface EmailParts {
  local: string;
  /** The domain as the person reads it (Unicode, lower case). */
  domain: string;
  /** The domain in ASCII (punycode) form; null when it is not a host name. */
  ascii: string | null;
}

/** Split at the one "@"; null without exactly one. */
export function splitEmail(
  raw: string,
): { local: string; domain: string } | null {
  const at = raw.indexOf("@");
  if (at < 0 || raw.indexOf("@", at + 1) >= 0) return null;
  return { local: raw.slice(0, at), domain: raw.slice(at + 1) };
}

/**
 * The ASCII (punycode) form of a domain, through the platform's own IDNA
 * (`new URL`), lower case. Null for anything that is not a plain host name.
 */
export function domainToAscii(domain: string): string | null {
  if (!domain || /[\s/?#:@%\\[\]<>^|"]/.test(domain)) return null;
  try {
    const host = new URL(`http://${domain}`).hostname;
    return host ? host.toLowerCase() : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Paste path
// ---------------------------------------------------------------------------

/**
 * Split pasted text into list entries on , ; and line breaks, but never
 * inside quotes or angle brackets (`"Muster, Max" <max@web.de>` is ONE entry).
 */
function splitList(text: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let quoted = false;
  let angle = 0;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (ch === "<" && !quoted) angle++;
    else if (ch === ">" && !quoted && angle > 0) angle--;
    if (!quoted && angle === 0 && /[,;\n\r]/.test(ch)) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * The words in front of the one address-like token are a label when the last
 * one ends in a colon, or when there are at least two and every one starts
 * with a capital ("Max Muster max@web.de"). Anything else is part of the
 * address that a space broke.
 */
function isLabelBefore(parts: string[], token: string): boolean {
  const before = parts.slice(0, parts.indexOf(token));
  if (before.length === 0) return true;
  if (before[before.length - 1]?.endsWith(":")) return true;
  return before.length >= 2 && before.every((w) => /^\p{Lu}/u.test(w));
}

/**
 * Clean arbitrary text (paste, drop, autofill, dictation, a text-replacement
 * expansion, a composed Android word) into an address.
 * Never throws. Notes are what the line says once.
 */
export function normalizeEmail(
  text: string,
  messages: EmailMessages = emailMessagesEn,
): { raw: string; notes: Note[] } {
  const notes: Note[] = [];
  let t = baseNormalize(text).text.replace(IDEOGRAPHIC_DOTS, ".");

  // A list: split first, take the first address, say how many there were.
  // Only a real list counts: "max@web,de" is one address with a slip.
  const entries = splitList(t);
  const withAt = entries.filter((e) => e.includes("@"));
  if (withAt.length > 1) {
    t = withAt[0] ?? t;
    notes.push({ key: "listCut", text: messages.emailListCut(withAt.length) });
  } else if (
    withAt.length === 1 &&
    entries.length > 1 &&
    entries.every((e) => e === withAt[0] || !/^[\p{L}\p{N}.-]+$/u.test(e))
  ) {
    // "Muster, Max <max@web.de>": the other entries are a split display name.
    t = withAt[0] ?? t;
  }

  // Display name: take what is inside the angle brackets.
  const angle = /<([^<>]*@[^<>]*)>/.exec(t);
  if (angle?.[1]) t = angle[1];

  // mailto: scheme and query.
  const mailto = /^\s*mailto:/i.exec(t);
  if (mailto) {
    t = t.slice(mailto[0].length).split("?")[0] ?? "";
    try {
      t = decodeURIComponent(t);
    } catch {
      // keep it as it was
    }
  }

  // Whitespace: a sentence around an address keeps only the address
  // ("Kontakt: max@web.de"); several whole addresses are a list whose line
  // breaks became spaces (a spreadsheet column pasted in WebKit or Firefox):
  // the first one, said like any list; only an address broken by spaces is
  // joined ("max @ web . de"). Joining two addresses would glue their parts
  // into one wrong value ("max@web.deanna@gmx.de").
  // A quoted local part with a space ("max muster"@web.de) loses its quotes:
  // the space is then joined like any other (never "muster"@web.de).
  t = t.replace(/^\s*"([^"@]*)"(?=@)/, "$1");
  if (/\s/.test(t)) {
    const parts = t.split(/\s+/).filter(Boolean);
    const tokens = parts.filter((x) => /[^@]@[^@]/.test(x));
    if (tokens.length > 1 && tokens[0]) {
      t = tokens[0];
      if (!notes.some((n) => n.key === "listCut"))
        notes.push({ key: "listCut", text: messages.emailListCut(tokens.length) });
    } else if (tokens.length === 1 && tokens[0] && isLabelBefore(parts, tokens[0])) {
      // "Kontakt: max@web.de", "Max Muster max@web.de": what comes before is a
      // label or a name, not part of the address.
      t = tokens[0];
    } else {
      // Anything else is an address broken by spaces: joined, and said when
      // two words were glued ("max muster@web.de" is maxmuster@web.de, never
      // muster@web.de: no token is dropped silently).
      if (/[\p{L}\p{N}]\s+[\p{L}\p{N}]/u.test(t))
        notes.push({ key: "spacesJoined", text: messages.emailSpacesJoined });
      t = t.replace(/\s+/g, "");
    }
  }

  // Wrapping punctuation that came along with the copy.
  t = t.replace(/^[<("'[{]+/, "").replace(/[>)"'\]},;:]+$/, "");

  // A comma after the "@" can only be a mistyped dot.
  const at = t.indexOf("@");
  if (at >= 0 && t.indexOf(",", at) > at) {
    t = t.slice(0, at + 1) + t.slice(at + 1).replace(/,/g, ".");
    notes.push({ key: "commaFixed", text: messages.emailCommaFixed });
  }
  return { raw: t, notes };
}

// ---------------------------------------------------------------------------
// Typing path
// ---------------------------------------------------------------------------

export type EmailRefusalKey =
  | "space"
  | "secondAt"
  | "badChar"
  | "commaLocal"
  | "dots"
  | "dotStart"
  | "dotEdge"
  | "noLocal"
  | "dotAfterAt"
  | "hyphenEdge"
  | "tooLong"
  | "localTooLong";

function refusal(
  key: EmailRefusalKey,
  glyph: string,
  at: number,
  m: EmailMessages,
): Refusal {
  const text: Record<EmailRefusalKey, string> = {
    space: m.emailSpace,
    secondAt: m.emailSecondAt,
    badChar: m.emailBadChar(glyph),
    commaLocal: m.emailCommaLocal,
    dots: m.emailDots,
    dotStart: m.emailDotStart,
    dotEdge: m.emailDotEdge,
    noLocal: m.emailNoLocal,
    dotAfterAt: m.emailDotAfterAt,
    hyphenEdge: m.emailHyphenEdge,
    tooLong: m.emailTooLong,
    localTooLong: m.emailLocalTooLong,
  };
  return {
    key: `email.${key}`,
    text: text[key],
    glyph: key === "space" ? SPACE_GLYPH : glyph,
    at,
  };
}

/** One typed character at `pos` of `cur`: what goes in, or why nothing does. */
function decide(
  cur: string,
  pos: number,
  chIn: string,
  m: EmailMessages,
): { insert: string; refused: Refusal | null; note: Note | null } {
  const ch = chIn.normalize("NFKC").replace(IDEOGRAPHIC_DOTS, ".");
  const no = (key: EmailRefusalKey, glyph = ch) => ({
    insert: "",
    refused: refusal(key, glyph, pos, m),
    note: null,
  });
  const prev = cur[pos - 1] ?? "";
  const next = cur[pos] ?? "";

  if (/^\s$/.test(ch)) {
    // At the very end a space is accepted for now (it may be the end of a
    // word the keyboard finished); anywhere else, or doubled, it is refused.
    if (pos < cur.length || /\s$/.test(cur)) return no("space");
    return { insert: " ", refused: null, note: null };
  }
  if (cur.length >= MAX_EMAIL_LENGTH) return no("tooLong");
  if (ch === "@") {
    if (cur.includes("@")) return no("secondAt");
    // An "@" with nothing before it, or right after a dot, can never be
    // right at that position: refused here, not shown later.
    if (pos === 0) return no("noLocal");
    if (prev === ".") return no("dotEdge");
    return { insert: ch, refused: null, note: null };
  }

  const inDomain = cur.slice(0, pos).includes("@");
  if (!inDomain) {
    if (ch === ",") return no("commaLocal");
    if (LOCAL_SPECIALS.has(ch) || isControl(ch))
      return no("badChar");
    if (ch === ".") {
      if (pos === 0) return no("dotStart");
      if (next === "@") return no("dotEdge");
      if (prev === "." || next === ".") return no("dots");
    }
    const localEnd = cur.includes("@") ? cur.indexOf("@") : cur.length;
    if (localEnd >= MAX_LOCAL_LENGTH) return no("localTooLong");
    return { insert: ch, refused: null, note: null };
  }

  // After the "@": a host name.
  let c = ch;
  let note: Note | null = null;
  if (c === ",") {
    c = ".";
    note = { key: "commaFixed", text: m.emailCommaFixed };
  }
  if (c === ".") {
    if (prev === "@") return no("dotAfterAt", ch);
    if (prev === "." || next === ".") return no("dots", ch);
    if (prev === "-") return no("hyphenEdge", ch);
    return { insert: c, refused: null, note };
  }
  if (c === "-") {
    if (prev === "@" || prev === "." || next === ".") return no("hyphenEdge");
    return { insert: c, refused: null, note: null };
  }
  if (isAscii(c)) {
    return DOMAIN_ASCII.test(c)
      ? { insert: c, refused: null, note: null }
      : no("badChar");
  }
  // Non-ASCII: letters, marks and digits of any script make an IDN.
  return /^[\p{L}\p{M}\p{N}]+$/u.test(c)
    ? { insert: c, refused: null, note: null }
    : no("badChar");
}

/**
 * What an insertion of `chars` at `at` of `raw` becomes (the foundation
 * `Mask.accept`). `raw` is the value with any selection already removed.
 *
 * Typing (`type`, and `native` — a composition or a keyboard's whole word):
 * character by character, refusing only the impossible and naming the first
 * refused one. A pending trailing space is removed WITH the refusal when a
 * character follows it ("max m" → "maxm" and the space line; never a silent
 * join), which is why the result may rewrite text before `at`.
 *
 * `paste` / `replace` arrive already normalised and go in as they are: a
 * second "@" from a paste is the one way to a `malformed` value, shown on
 * leave instead of being cut silently.
 */
export function acceptEmailInsert(
  raw: string,
  at: number,
  chars: string,
  kind: EditKind,
  messages: EmailMessages = emailMessagesEn,
): EmailAcceptance {
  if (kind === "paste" || kind === "replace")
    return { insert: chars, refused: null };
  let cur = raw;
  let pos = at;
  let refused: Refusal | null = null;
  const notes: Note[] = [];
  let rewrote = false;
  let typedJoin: TypedJoin | undefined;
  for (const g of graphemes(chars)) {
    let joinLeft: string | null = null;
    if (!/^\s$/.test(g) && pos === cur.length && /\s$/.test(cur)) {
      const trimmed = cur.replace(/\s+$/, "");
      refused ??= refusal("space", SPACE_GLYPH, trimmed.length, messages);
      pos = trimmed.length;
      cur = trimmed;
      rewrote = true;
      // A space between two words of the mailbox („max mustermann"): the
      // words are joined, which is a guess like a pasted „max muster@web.de".
      if (trimmed && !trimmed.includes("@")) joinLeft = trimmed;
    }
    const d = decide(cur, pos, g, messages);
    if (d.refused) {
      refused ??= d.refused;
      continue;
    }
    if (joinLeft !== null && d.insert && d.insert !== "@" && d.insert !== ".")
      typedJoin = { left: joinLeft, next: d.insert };
    if (d.note && !notes.some((n) => n.key === d.note!.key)) notes.push(d.note);
    cur = cur.slice(0, pos) + d.insert + cur.slice(pos);
    pos += d.insert.length;
  }
  const out: EmailAcceptance = { insert: "", refused };
  if (notes.length) out.notes = notes;
  if (rewrote) out.replace = { raw: cur, caret: pos };
  else out.insert = cur.slice(at, pos);
  if (typedJoin) out.typedJoin = typedJoin;
  return out;
}

/**
 * Where a typed space was taken out between two words of the mailbox: the
 * text before it and the character that followed. The guess stands while
 * the mailbox still joins those two at that point.
 */
export interface TypedJoin {
  left: string;
  next: string;
}

/** The email mask's acceptance: the foundation's, plus a typed join. */
export type EmailAcceptance = Acceptance & { typedJoin?: TypedJoin };

/** The typed join still stands in `raw`: the mailbox runs on from `left` with `next`. */
export function typedJoinStands(j: TypedJoin | null, raw: string): boolean {
  if (!j) return false;
  const at = raw.indexOf("@");
  const local = at < 0 ? raw : raw.slice(0, at);
  return local.startsWith(j.left) && local.slice(j.left.length).startsWith(j.next);
}

// ---------------------------------------------------------------------------
// Settle
// ---------------------------------------------------------------------------

/**
 * The canonical form on leave and before submit: trimmed, trailing dots of
 * the domain dropped, the domain lower-cased. The local part keeps its case.
 */
export function settleEmail(raw: string): string {
  const t = raw.trim();
  const parts = splitEmail(t);
  if (!parts) return t;
  const domain = parts.domain.replace(/\.+$/, "").toLowerCase();
  return `${parts.local}@${domain}`;
}

/** Somewhere a pause may reveal a problem: a dot in the domain and an ending of ≥ 2 letters. */
export function emailAtRest(raw: string): boolean {
  const t = raw.trim();
  // Two "@" (a paste) is complete-shaped and wrong: it rests and says so.
  if (t.indexOf("@") !== t.lastIndexOf("@")) return true;
  const parts = splitEmail(t);
  if (!parts) return false;
  const dot = parts.domain.lastIndexOf(".");
  return dot > 0 && /^\p{L}{2,}$/u.test(parts.domain.slice(dot + 1));
}

// ---------------------------------------------------------------------------
// Verdict
// ---------------------------------------------------------------------------

export type EmailVerdict =
  | "empty"
  | "partial"
  | "valid"
  | "unusual"
  | "invalid"
  | "malformed";

export type EmailProblem =
  | "noAt"
  | "noLocal"
  | "noDomain"
  | "noTld"
  | "secondAt"
  | "badChar"
  | "dots"
  | "dotStart"
  | "dotEdge"
  | "hyphenEdge"
  | "badDomain"
  | "unknownTld"
  | "idnTldBlocked"
  | "nonAsciiBlocked"
  | "tooLong"
  | "localTooLong";

export interface EmailSuggestion {
  /** The whole address the chip offers. */
  address: string;
  reason: SuggestionReason;
  /** Drives the soft stop (rules 2–5 only). */
  confident: boolean;
  /** The typed domain this answers; a dismissal is remembered under it. */
  forDomain: string;
}

export interface EmailAnalysis {
  verdict: EmailVerdict;
  /**
   * The one problem the line shows, or null. When a blocking verdict carries
   * a `suggestion` instead ("max@gma" on leave), the chip IS the explanation
   * and the problem stays null: the field does not scold where it can offer.
   */
  problem: EmailProblem | null;
  /** Argument for problems that name something (the refused character, the ending). */
  problemArg?: string;
  suggestion: EmailSuggestion | null;
  /** Valid syntax, but the ending is not a delegated TLD: a soft question, not a problem. */
  softLine: "unknownTld" | null;
  parts: EmailParts | null;
  /** What the form posts: local + "@" + ASCII domain; null unless valid or unusual. */
  canonical: string | null;
  /** Milestones .25 / .5 / .75 / 1 (never counts a ghost). */
  progress: number;
  atRest: boolean;
}

export interface EmailAnalyzeOptions {
  /** 'typing' while focused; 'leave' on leave and on submit (settled, definitive). */
  phase?: "typing" | "leave";
  /** The product's server accepts ASCII local parts and letter-only endings only. */
  asciiOnly?: boolean;
  /** Offer typo corrections. Default true. */
  suggest?: boolean;
  /** Offer the domain completion (and, on leave, turn a live ghost into the chip). Default true. */
  complete?: boolean;
  domains?: readonly ExtraDomain[];
  /** Typed domains whose suggestion the person already declined. */
  dismissed?: ReadonlySet<string>;
}

/**
 * Milestone progress: something before the
 * "@" .25, the "@" .5, a provider with a dot .75, valid without an open
 * suggestion 1. Honest: counts only what was typed, never a ghost.
 * (Monotonicity until a deletion is the foundation's job.)
 */
export function emailProgress(raw: string, verdict: EmailVerdict): number {
  const t = raw.trim();
  if (!t) return 0;
  if (verdict === "valid") return 1;
  const at = t.indexOf("@");
  if (at <= 0) return at === 0 ? 0 : 0.25;
  const domain = t.slice(at + 1);
  return domain.indexOf(".") > 0 ? 0.75 : 0.5;
}

/** Decide what an address is, and the one thing worth saying about it. */
export function analyzeEmail(
  raw: string,
  opts: EmailAnalyzeOptions = {},
): EmailAnalysis {
  const leave = opts.phase === "leave";
  const v = leave ? settleEmail(raw) : raw.trim();
  const base: EmailAnalysis = {
    verdict: "empty",
    problem: null,
    suggestion: null,
    softLine: null,
    parts: null,
    canonical: null,
    progress: 0,
    atRest: emailAtRest(v),
  };
  const done = (
    a: Partial<EmailAnalysis> & Pick<EmailAnalysis, "verdict">,
  ): EmailAnalysis => {
    const out = { ...base, ...a };
    out.progress = emailProgress(v, out.verdict);
    return out;
  };
  // Incomplete: partial while typing; on leave either the chip or the problem.
  const incomplete = (
    problem: EmailProblem,
    candidate: EmailSuggestion | null = null,
  ) =>
    !leave
      ? done({ verdict: "partial" })
      : candidate
        ? done({ verdict: "invalid", suggestion: candidate })
        : done({ verdict: "invalid", problem });

  if (!v) return done({ verdict: "empty" });
  const ats = v.split("@").length - 1;
  if (ats > 1)
    return done({ verdict: "malformed", problem: "secondAt" });
  if (v.length > MAX_EMAIL_LENGTH)
    return done({ verdict: "invalid", problem: "tooLong" });
  if (ats === 0) return incomplete("noAt");

  const at = v.indexOf("@");
  const local = v.slice(0, at);
  const domainTyped = v.slice(at + 1);
  const domain = domainTyped.toLowerCase();
  const dismissed = opts.dismissed ?? new Set<string>();
  const wantSuggest = opts.suggest !== false;
  const wantComplete = opts.complete !== false;

  // ---- the local part: definitive problems first
  // With an ending present the value is complete-shaped: said at rest too.
  if (!local)
    return base.atRest
      ? done({ verdict: "invalid", problem: "noLocal" })
      : incomplete("noLocal");
  const badLocal = [...local].find(
    (c) => LOCAL_SPECIALS.has(c) || c === "," || /\s/.test(c),
  );
  if (badLocal)
    return done({
      verdict: "invalid",
      problem: "badChar",
      problemArg: badLocal,
    });
  if (local.startsWith("."))
    return done({ verdict: "invalid", problem: "dotStart" });
  if (local.includes(".."))
    return done({ verdict: "invalid", problem: "dots" });
  // An "@" already follows, so the dot is final: shown at rest, not held back.
  if (local.endsWith(".")) return done({ verdict: "invalid", problem: "dotEdge" });
  if (local.length > MAX_LOCAL_LENGTH)
    return done({ verdict: "invalid", problem: "localTooLong" });

  // ---- the domain
  if (!domain) return incomplete("noDomain");

  const candidateFor = (d: string): EmailSuggestion | null => {
    if (dismissed.has(d)) return null;
    const s = wantSuggest ? suggestDomain(d, opts) : null;
    if (s) return toSuggestion(local, d, s);
    const full = wantComplete
      ? completeDomain(d, { domains: opts.domains, minTail: 1 })
      : null;
    return full
      ? {
          address: `${local}@${full}`,
          reason: "completion",
          confident: false,
          forDomain: d,
        }
      : null;
  };

  const dot = domain.lastIndexOf(".");
  const tldTyped = dot >= 0 ? domain.slice(dot + 1) : "";
  if (
    dot < 0 ||
    domain.endsWith(".") ||
    domain.endsWith("-") ||
    tldTyped.length < 2
  ) {
    // Still growing: no dot yet, a trailing dot or hyphen, a one-letter ending.
    const d = domain.replace(/[.-]+$/, "");
    return incomplete("noTld", d ? candidateFor(d) : null);
  }

  const ascii = domainToAscii(domain);
  const parts: EmailParts = { local, domain, ascii };
  if (!ascii) return done({ verdict: "invalid", problem: "badDomain", parts });
  const labels = ascii.split(".");
  if (labels.some((l) => !l))
    return done({ verdict: "invalid", problem: "dots", parts });
  if (labels.some((l) => l.startsWith("-") || l.endsWith("-")))
    return done({ verdict: "invalid", problem: "hyphenEdge", parts });
  if (labels.some((l) => l.length > 63) || labels.length < 2)
    return done({ verdict: "invalid", problem: "badDomain", parts });
  // A domain label is letters, digits and hyphens (RFC 5321): `sub_domain.de`
  // would show a check here and then be refused by the server's check.
  if (labels.some((l) => !/^[a-z0-9-]+$/.test(l)))
    return done({ verdict: "invalid", problem: "badDomain", parts });
  const tld = labels[labels.length - 1] ?? "";
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(tld)) {
    const cand = candidateFor(domain);
    return cand
      ? done({
          verdict: leave ? "invalid" : "partial",
          suggestion: leave ? cand : null,
          parts,
        })
      : done({
          verdict: leave ? "invalid" : "partial",
          problem: leave ? "noTld" : null,
          parts,
        });
  }
  if (opts.asciiOnly && tld.startsWith("xn--"))
    return done({ verdict: "invalid", problem: "idnTldBlocked", parts });

  // Syntax is complete from here on.
  const asciiLocal = LOCAL_ATEXT.test(local);
  const canonical = `${local}@${ascii}`;

  // The domain first: a typo there costs the whole mail. With `asciiOnly`
  // an umlaut before the "@" still blocks; its chip follows the domain's.
  const s =
    !dismissed.has(domain) && wantSuggest ? suggestDomain(domain, opts) : null;
  if (s) {
    const suggestion = toSuggestion(local, domain, s);
    return opts.asciiOnly && !asciiLocal
      ? done({ verdict: "invalid", suggestion, parts })
      : done({ verdict: "unusual", suggestion, parts, canonical });
  }

  if (!asciiLocal) {
    const plain = transliterateLocal(local);
    const key = `${local}@`;
    const translit: EmailSuggestion | null =
      plain && wantSuggest && !dismissed.has(key)
        ? {
            address: `${plain}@${domain}`,
            reason: "transliterate",
            confident: false,
            forDomain: key,
          }
        : null;
    if (opts.asciiOnly) {
      return translit
        ? done({ verdict: "invalid", suggestion: translit, parts })
        : done({ verdict: "invalid", problem: "nonAsciiBlocked", parts });
    }
    return done({ verdict: "unusual", suggestion: translit, parts, canonical });
  }

  // An ending we do not know is a soft question. Answering a TYPO question
  // about this domain („Nein, passt so" or Rückgängig on `gmial.con`) answers
  // the typo only: the unknown ending still asks, as it does for `web.zzq`
  // typed directly. The field settles the answered
  // question itself (EmailField's `confirmedTld`).
  if (!isIanaTld(tld))
    return done({
      verdict: "unusual",
      softLine: "unknownTld",
      parts,
      canonical,
    });
  return done({ verdict: "valid", parts, canonical });
}

function toSuggestion(
  local: string,
  typedDomain: string,
  s: DomainSuggestion,
): EmailSuggestion {
  return {
    address: `${local}@${s.domain}`,
    reason: s.reason,
    confident: s.confident,
    forDomain: typedDomain,
  };
}

/** The line text for a problem, in the given pack. */
export function emailProblemText(
  a: Pick<EmailAnalysis, "problem" | "problemArg" | "parts">,
  m: EmailMessages = emailMessagesEn,
): string {
  switch (a.problem) {
    case "noAt":
      return m.emailNoAt;
    case "noLocal":
      return m.emailNoLocal;
    case "noDomain":
      return m.emailNoDomain;
    case "noTld":
      return m.emailNoTld;
    case "secondAt":
      return m.emailSecondAt;
    case "badChar":
      return m.emailBadChar(a.problemArg ?? "");
    case "dots":
      return m.emailDots;
    case "dotStart":
      return m.emailDotStart;
    case "dotEdge":
      return m.emailDotEdge;
    case "hyphenEdge":
      return m.emailHyphenEdge;
    case "badDomain":
      return m.emailBadDomain;
    case "unknownTld":
      return m.emailUnknownTld(a.parts?.domain.split(".").pop() ?? "");
    case "idnTldBlocked":
      return m.emailIdnTldBlocked;
    case "nonAsciiBlocked":
      return m.emailNonAsciiBlocked;
    case "tooLong":
      return m.emailTooLong;
    case "localTooLong":
      return m.emailLocalTooLong;
    default:
      return "";
  }
}

// ---------------------------------------------------------------------------
// For the SmartField shell: one call per value
// ---------------------------------------------------------------------------

/** The shell's `Validation` for an address, plus the full suggestion the chip needs. */
export interface EmailValidation {
  validation: Validation<EmailParts>;
  suggestion: EmailSuggestion | null;
  analysis: EmailAnalysis;
}

/**
 * What the SmartField shell gets for a raw value. The shell only knows one
 * verdict per value and decides itself WHEN it shows (typing, rest, leave,
 * submit), so this merges the two phases: the verdict is the typing one (a
 * growing `max@gm` is `partial`, never wrong mid-typing), while the problem
 * sentence and the chip are what a leave would show. For `max@gma` that is
 * no sentence and the chip „max@gmail.com": on leave the shell shows the chip
 * as the explanation, and a submit still blocks (partial).
 */
export function emailValidation(
  raw: string,
  opts: Omit<EmailAnalyzeOptions, "phase"> = {},
  m: EmailMessages = emailMessagesEn,
): EmailValidation {
  const a = analyzeEmail(raw, { ...opts, phase: "typing" });
  const shown = a.verdict === "partial" ? analyzeEmail(raw, { ...opts, phase: "leave" }) : a;
  const tld = a.parts?.domain.split(".").pop() ?? "";
  const suggestion = shown.suggestion;
  return {
    analysis: a,
    suggestion,
    validation: {
      verdict: a.verdict,
      // `unusual` with nothing left to ask (the person dismissed the question,
      // or there never was one) is as far as the address goes: full.
      // An open address is never "full" on the ring: a valid value holds at
      // .75 (a dot in the domain) until the shell blooms the check, which
      // replaces the ring. Otherwise „julia@gmial.co" would fill it for one
      // key and drain on the next.
      progress:
        a.verdict === "unusual" && !a.suggestion && !a.softLine
          ? 1
          : a.verdict === "valid"
            ? Math.min(a.progress, 0.75)
            : a.progress,
      canonical: a.canonical ?? undefined,
      parsed: a.parts,
      problem: shown.problem ? emailProblemText(shown, m) : undefined,
      confirmation: a.softLine === "unknownTld" ? m.emailUnknownTld(tld) : undefined,
      suggestion: suggestion
        ? {
            kind: "chip",
            value: suggestion.address,
            confident: suggestion.confident,
            // With `asciiOnly` the transliteration is the only way forward: the
            // shell shows the problem (warn edge, aria-invalid) beside the chip.
            ...(opts.asciiOnly && suggestion.reason === "transliterate"
              ? { blocking: true }
              : {}),
          }
        : null,
    },
  };
}

// ---------------------------------------------------------------------------
// After a suggestion is taken: undo („Übernommen · Rückgängig")
// ---------------------------------------------------------------------------

export interface TakenSuggestion {
  before: string;
  after: string;
  /** The range the accept wrote (for `setRangeText`: one native undo step). */
  range: { start: number; end: number; text: string };
  reason: SuggestionReason;
  /** Remembered as declined when the person undoes it, so the chip does not come straight back. */
  forDomain: string;
}

/** Take a suggestion: what to write, and what undoing it needs. */
export function takeSuggestion(
  before: string,
  s: EmailSuggestion,
): TakenSuggestion {
  return {
    before,
    after: s.address,
    range: replacementRange(before, s.address),
    reason: s.reason,
    forDomain: s.forDomain,
  };
}

/**
 * Undo from the chip: the range that restores the typed value, or null once
 * the value has moved on (the chip is gone by then anyway).
 */
export function undoTaken(
  t: TakenSuggestion,
  current: string,
): { start: number; end: number; text: string } | null {
  if (current !== t.after) return null;
  const { start, end, text } = t.range;
  return { start, end: start + text.length, text: t.before.slice(start, end) };
}

// ---------------------------------------------------------------------------
// The foundation Mask
// ---------------------------------------------------------------------------

/** The EmailField's `Mask` for the smart-field edit engine (light binding). */
export function createEmailMask(
  opts: {
    messages?: EmailMessages;
    /** A paste had its spaces removed: the result is a guess until confirmed. */
    onSpacesJoined?: (raw: string) => void;
    /** A typed space between two words of the mailbox was taken out: also a guess. */
    onTypedJoin?: (join: TypedJoin) => void;
  } = {},
): Mask {
  const m = opts.messages ?? emailMessagesEn;
  return {
    mode: "light",
    normalize: (text) => {
      const n = normalizeEmail(text, m);
      if (n.notes.some((x) => x.key === "spacesJoined")) opts.onSpacesJoined?.(n.raw);
      return n;
    },
    accept: (raw, at, chars, kind) => {
      const a = acceptEmailInsert(raw, at, chars, kind, m);
      if (a.typedJoin) opts.onTypedJoin?.(a.typedJoin);
      return a;
    },
    display: identityDisplay,
    // A stored IDN address seeds the field as it is read, not as punycode.
    fromCanonical: emailToUnicode,
    limit: () => ({ max: MAX_EMAIL_LENGTH, reason: m.emailTooLong }),
    settle: settleEmail,
    atRest: emailAtRest,
    closure: () => "open",
  };
}
