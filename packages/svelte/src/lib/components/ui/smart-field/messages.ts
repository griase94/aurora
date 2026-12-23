/**
 * Smart-field messages and the one mechanism every
 * smart field uses for its own strings.
 *
 * A FAMILY is a name in the message registry (`locales/types.ts`) plus its
 * English defaults. Other languages are packs an app provides through
 * AuroraContext (`provideAurora({ messages: de })`); a single component can
 * still override single keys through its own `messages` prop. Resolution,
 * last wins: English defaults -> packs in effect -> the component's prop.
 *
 *   export const ibanMessages = defineMessages("iban", ibanMessagesEn);
 *   // in the component, during init:
 *   const m = useMessages(ibanMessages, () => messagesProp);
 *
 * Strings are functions wherever word order or a count matters. Every
 * counting string goes through `plural()` (Intl.PluralRules). Country names
 * are never inflected (Intl.DisplayNames gives bare nominatives): use them
 * label-style or as an ISO code only.
 */
import { provideAurora, useAurora } from "../_shared/aurora-context.js";
import {
  assignDefined,
  defineFamily,
  type AuroraMessages,
  type MessageFamily,
  type MessageFamilyDef,
} from "../../../locales/types.js";

/**
 * @deprecated Use `plural` from
 * `@aurora/svelte/context` (or `locales/plural`), its one home.
 */
export { plural } from "../../../locales/plural.js";

/** A pack's language, BCP 47 (`en`, `de`, ...): announcements and `Intl` read it. */
export type Lang = string;

/** The packs of one family in effect where a component was initialised. */
export interface Provided<T> {
  /** The keys the packs in effect name, live: read it inside `$derived`. */
  readonly messages: Partial<T> | undefined;
}

export interface SmartMessageFamily<F extends MessageFamily> extends MessageFamilyDef<F> {
  /** The family's registry name (same as `family`). */
  readonly name: F;
  /**
   * Provide some keys of this family to every component below. Call during init.
   *
   * @deprecated Use `provideAurora({ messages: { [family]: messages } })`.
   */
  provide(messages: Partial<AuroraMessages[F]>): void;
  /**
   * The packs in effect here (live). Call during init.
   *
   * @deprecated Use `useMessages(family, () => own)`.
   */
  provided(): Provided<AuroraMessages[F]>;
  /**
   * English defaults, then the packs in effect, then the component's own keys.
   *
   * @deprecated Use `useMessages(family, () => own)`.
   */
  resolve(
    provided: Provided<AuroraMessages[F]> | null,
    own?: Partial<AuroraMessages[F]> | null,
  ): AuroraMessages[F];
}

export function defineMessages<F extends MessageFamily>(
  family: F,
  en: AuroraMessages[F],
): SmartMessageFamily<F> {
  return {
    ...defineFamily(family, en),
    name: family,
    provide(messages) {
      provideAurora({ messages: { [family]: messages } });
    },
    provided() {
      const ctx = useAurora();
      return {
        get messages() {
          return ctx.messages[family] as Partial<AuroraMessages[F]> | undefined;
        },
      };
    },
    resolve(provided, own) {
      const merged = assignDefined({ ...en } as Record<string, unknown>, provided?.messages);
      return assignDefined(merged, own) as unknown as AuroraMessages[F];
    },
  };
}

// ---------------------------------------------------------------------------
// The foundation's own strings
// ---------------------------------------------------------------------------

export interface SmartFieldMessages {
  lang: Lang;
  /** Spoken (sr only) when the check appears; the default confirmation. */
  ok: string;
  /** Spoken when an async check starts (after the spinner delay). */
  checking: string;
  /** Required and empty on submit. */
  required: string;
  /** The same for a checkbox that has to be ticked; default `required`. */
  requiredCheck?: string;
  /** A pasted value contained bidi controls; they were left out. */
  bidiRemoved: string;
  /** Prompt before a correction chip: „Meintest du [max@gmail.com]?" */
  didYouMean: string;
  didYouMeanAfter: string;
  /** Accessible name of the correction chip. */
  acceptCorrection: (value: string) => string;
  /** Accessible name of a completion chip / starter. */
  acceptCompletion: (value: string) => string;
  /** The dismiss button of a correction chip (remembered for the value). */
  dismiss: string;
  /** After an accepted suggestion: the undo chip. */
  accepted: string;
  undo: string;
  /** The quiet answer to a question the field asks of a value it cannot check („.zzq‘ kennen wir nicht – stimmt’s?"). */
  confirmYes: string;
  /** Accessible names that say what the press does. */
  acceptStarter: (v: string) => string;
  undoName: string;
  /** A chip that appears after leaving names where it is. */
  suggestionBelow: (label: string) => string;
  /** Name of a starters row (role=group). */
  starters: string;
  /** The key hint after a ghost completion (fine pointers). */
  ghostKey: string;
  /** Soft stop (doctrine 7): the action's relabel after a first stop. */
  submitAnyway: string;
  /**
   * A blocked submit (or leave) whose field has no sentence and no chip of its
   * own: never refused silently. Fields should say something specific; this
   * is the floor.
   */
  notYet: string;
  /** Spoken once when a suggestion is taken; `undoBelow` when an undo chip shows. */
  taken: (value: string) => string;
  takenUndo: (value: string) => string;
  /** A paste lost refused characters: the first reason plus how many were left out. */
  refusedMore: (reason: string, count: number) => string;
  /** Said after the suggestion when a soft stop held the submit. */
  sendAgain: string;
  /**
   * Two refusals with the same reason for different characters, said as one
   * sentence ("“a” and “b” don’t fit here."), or null to say both. The
   * grammar is the pack's: build it with `foldRefusalsIn`.
   */
  foldRefusals: (a: string, b: string) => string | null;
}

/**
 * How a paste that lost characters says the count after its reason (row
 * refusedMore): `dash` chains it with a dash
 * („… passt nicht – 3 Zeichen weggelassen."), which doubles up after a reason
 * that has its own dash; `sentence` (recommended) makes it a second sentence;
 * `brackets` puts it in brackets. The one place the pick lands.
 */
export type RefusedMoreForm = "dash" | "sentence" | "brackets";
export const REFUSED_MORE_FORM: RefusedMoreForm = "sentence";

/**
 * The refusedMore sentence in one form, for every pack and every specimen row.
 * `leftOut` is the pack's count phrase ("3 characters left out").
 */
export function refusedMoreIn(
  form: RefusedMoreForm,
  leftOut: (n: number) => string,
): (reason: string, count: number) => string {
  return (reason, n) => {
    const bare = reason.replace(/[.!]$/, "");
    const left = leftOut(n);
    if (form === "dash") return `${bare} – ${left}.`;
    if (form === "brackets") return `${bare} (${left}).`;
    return `${bare}. ${left[0]!.toUpperCase()}${left.slice(1)}.`;
  };
}

/**
 * How one language quotes a refused character and lists several: what
 * `foldRefusalsIn` needs to fold two refusals into one sentence.
 */
export interface RefusalGrammar {
  /** One quoted character; group 1 is the character. */
  quote: RegExp;
  /** A list of quoted characters joined by commas and `and`; group 1 is the list. */
  list: RegExp;
  /** Verb pairs [singular, plural] that may follow the quote. */
  verbs: readonly (readonly [string, string])[];
  /** Text before the quote that forbids a fold (an article: "the ‘O’"). */
  blockBefore: RegExp;
  /** Text after the quote that forbids a fold (a singular noun: "is not a 0"). */
  blockAfter: RegExp;
  /** The word before the last item of a list. */
  and: string;
}

/**
 * Two refusals that give the same reason for different characters, said as
 * one sentence: "… – “a” doesn’t fit." and "… – “b” doesn’t fit." become
 * "… – “a” and “b” don’t fit." (a merged burst read the shared reason
 * twice). `a` may already be such a fold. Null when the two do not share
 * their words, or no known verb follows the quote: the caller then joins
 * them as two sentences.
 */
export function foldRefusalsIn(g: RefusalGrammar, a: string, b: string): string | null {
  const glyphsOf = (s: string) =>
    [...s.matchAll(new RegExp(g.quote.source, "g"))].map((m) => m[1]!);
  const mb = g.quote.exec(b);
  const la = g.list.exec(a);
  if (!mb || !la) return null;
  const tplB = b.replace(g.quote, "\u0000");
  const after = tplB.slice(tplB.indexOf("\u0000") + 1);
  // A space or a no-break space after the verb (a glued verb folds too).
  const verb = g.verbs.find(([one]) => new RegExp(`^ ${one}[ \u00a0.]`).test(after));
  if (!verb) return null;
  // Only a sentence whose quote stands alone folds: an article before it or
  // a singular noun after the verb would read wrong, so those join as two
  // sentences.
  const before = tplB.slice(0, tplB.indexOf("\u0000"));
  if (g.blockBefore.test(before)) return null;
  if (g.blockAfter.test(after)) return null;
  const glyphsA = glyphsOf(la[1]!);
  // `a` in its singular form, so it compares with `b`'s words.
  let tplA = a.replace(g.list, "\u0000");
  if (glyphsA.length > 1) {
    const plural = g.verbs.find(([, many]) => tplA.includes(`\u0000 ${many}`));
    if (!plural) return null;
    tplA = tplA.replace(`\u0000 ${plural[1]}`, `\u0000 ${plural[0]}`);
  }
  if (tplA !== tplB) return null;
  const glyphs = [...new Set([...glyphsA, mb[1]!])];
  if (glyphs.length === 1) return b;
  const open = mb[0][0]!;
  const close = mb[0].at(-1)!;
  const named = glyphs.map((x) => `${open}${x}${close}`);
  const joined = `${named.slice(0, -1).join(", ")} ${g.and} ${named.at(-1)}`;
  return tplB.replace(`\u0000 ${verb[0]}`, `${joined} ${verb[1]}`);
}

/** English quoting and agreement for `foldRefusalsIn`. */
export const refusalGrammarEn: RefusalGrammar = {
  quote: /[‘“]([^’”]+)[’”]/,
  list: /((?:[‘“][^’”]+[’”](?:, | and ))*[‘“][^’”]+[’”])/,
  verbs: [
    ["doesn’t", "don’t"],
    ["doesn't", "don't"],
    ["isn’t", "aren’t"],
    ["isn't", "aren't"],
    ["is", "are"],
  ],
  blockBefore: /(?:^|\s)(?:the|an?)\s$/i,
  blockAfter: /^ (?:is|isn['’]t)(?: not)? (?:an?)[ \u00a0]/i,
  and: "and",
};

export const smartFieldMessagesEn: SmartFieldMessages = {
  lang: "en",
  ok: "Looks good.",
  checking: "Checking…",
  required: "Fill this in.",
  requiredCheck: "Tick this box to go on.",
  bidiRemoved: "Invisible control characters left out.",
  didYouMean: "Did you mean",
  didYouMeanAfter: "?",
  acceptCorrection: (v) => `Change to ${v}`,
  acceptCompletion: (v) => `Use ${v}`,
  dismiss: "No, keep it",
  accepted: "Applied",
  undo: "Undo",
  confirmYes: "Yes, that’s right",
  acceptStarter: (v) => `Use suggestion: ${v}`,
  undoName: "Undo: take back the applied suggestion",
  suggestionBelow: (label) => `Suggestion below the ${label} field`,
  starters: "Suggestions",
  ghostKey: "→",
  submitAnyway: "Send anyway",
  notYet: "This doesn't work yet.",
  taken: (v) => `Applied: ${v}.`,
  takenUndo: (v) => `Applied: ${v} – undo below the field.`,
  refusedMore: refusedMoreIn(REFUSED_MORE_FORM, (n) => `${n} characters left out`),
  sendAgain: "Send again to send what you typed.",
  foldRefusals: (a, b) => foldRefusalsIn(refusalGrammarEn, a, b),
};

/** @deprecated Use `smartFieldMessagesEn`. */
export const smartMessagesEn = smartFieldMessagesEn;

/** The smart-field family: its name and English defaults. */
export const smartFieldMessages = /* @__PURE__ */ defineMessages("smartField", smartFieldMessagesEn);
