/**
 * email-messages — the EmailField's own words, English by
 * default, resolved like every smart field's (`emailMessages.resolve`:
 * English defaults -> packs in effect -> the field's `messages` prop); the
 * German pack lives in `locales/de/email.ts`. Strings that take a value are
 * functions. The chip's frame ("Did you mean …?", "No, keep it", "Applied ·
 * Undo", "Send anyway") is the foundation's pack.
 *
 * Tone: warm, no exclamation marks, no "Oops". A chip is a question, never a
 * claim.
 */

import { defineMessages } from "../smart-field/messages.js";

export interface EmailMessages {
  /** Accessible name of the remembered-address chip. */
  emailRemembered: (addr: string) => string;
  /** The quiet words before the remembered address (`lead`). */
  emailRememberedLead: string;
  /** Screen reader and description while the starter chips show (touch, after a bare @). */
  emailStarters: (domains: string[]) => string;
  /** Accessible name of the undo button after a take: what it goes back to. */
  emailUndoName: (before: string) => string;
  emailNoAt: string;
  emailNoTld: string;
  emailNoDomain: string;
  emailNoLocal: string;
  emailSpace: string;
  emailSecondAt: string;
  emailBadChar: (c: string) => string;
  emailCommaLocal: string;
  /** Two dots in a row. */
  emailDots: string;
  /** A dot at the very start. */
  emailDotStart: string;
  /** A dot typed right after the "@": the provider comes first. */
  emailDotAfterAt: string;
  emailDotEdge: string;
  emailHyphenEdge: string;
  emailBadDomain: string;
  /** Chip frame for the transliteration (core): `[addr]` is where the button goes. Short: it shares one row with the chip. */
  emailUmlaut: string;
  /** Same chip when the product's server cannot send to it (`asciiOnly`). */
  emailUmlautBlocked: string;
  /** Screen reader, before the umlaut chip's question: why it asks (core). */
  emailUmlautWhy: string;
  /** Screen reader, before the umlaut chip's question (`asciiOnly`). */
  emailUmlautBlockedWhy: string;
  /** `asciiOnly`, a local part that cannot be spelled in ASCII at all. */
  /** The same four for a mark that is not an umlaut (é, ñ, ç): an accent. */
  emailAccent: string;
  emailAccentBlocked: string;
  emailAccentWhy: string;
  emailAccentBlockedWhy: string;
  emailNonAsciiBlocked: string;
  emailUnknownTld: (tld: string) => string;
  emailIdnTldBlocked: string;
  emailTooLong: string;
  emailLocalTooLong: string;
  emailListCut: (n: number) => string;
  emailCommaFixed: string;
  /** A space between two words of an address was removed (the words were joined). */
  emailSpacesJoined: string;
  /** Screen reader, once per transition to valid. */
  emailOk: string;
  /** The field's default placeholder: an example, never a label. */
  emailPlaceholder: string;
}

/*
 * Every sentence that shows in the line fits ONE line down to 320 px (the
 * line never grows while someone types or leaves): 38
 * characters at most, pinned in email.test.ts and measured in a real
 * browser. Screen-reader-only strings may be longer. The umlaut chip's frame
 * is the same short one in both packs' variants; whether it blocks is said
 * by the warn edge and the spoken reason, not by a longer prompt.
 */
export const emailMessagesEn: EmailMessages = {
  emailRemembered: (addr) => `Use your address: ${addr}`,
  emailRememberedLead: "Your address:",
  emailStarters: (d) => `Suggestions below the field: ${d.join(", ")}.`,
  emailUndoName: (b) => `Undo: back to ${b}`,
  emailNoAt: "Add the @, like name@example.com.",
  emailNoTld: "Add the ending, like .com.",
  emailNoDomain: "Add the provider after the @.",
  emailNoLocal: "Something is missing before the @.",
  emailSpace: "Addresses don’t contain spaces.",
  emailSecondAt: "An address has one @.",
  emailBadChar: (c) => `‘${c}’ can’t be in an address.`,
  emailCommaLocal: "No comma before the @. A dot?",
  emailDots: "No two dots in a row.",
  emailDotStart: "An address can’t start with a dot.",
  emailDotAfterAt: "The provider comes right after the @.",
  emailDotEdge: "No dot right before the @.",
  emailHyphenEdge: "No hyphen next to the @ or a dot.",
  emailBadDomain: "Check the part after the @.",
  emailUmlaut: "Without umlauts: [addr]?",
  emailUmlautBlocked: "No umlauts here: [addr]",
  emailUmlautWhy: "Umlauts before the @ don’t reach every inbox.",
  emailUmlautBlockedWhy: "Umlauts before the @ can’t receive mail yet.",
  emailAccent: "Without accents: [addr]?",
  emailAccentBlocked: "No accents here: [addr]",
  emailAccentWhy: "Accents before the @ don’t reach every inbox.",
  emailAccentBlockedWhy: "Accents before the @ can’t receive mail yet.",
  emailNonAsciiBlocked: "Before the @: letters without accents.",
  emailUnknownTld: (tld) => `Unknown ending ‘.${tld}’. Is it right?`,
  emailIdnTldBlocked: "This ending can’t receive mail yet.",
  emailTooLong: "That’s the maximum of 254 characters.",
  emailLocalTooLong: "Up to 64 characters fit before the @.",
  emailListCut: (n) => `Took the first of ${n} addresses.`,
  emailCommaFixed: "Comma changed to a dot.",
  emailSpacesJoined: "Spaces removed. Is that right?",
  emailOk: "Email address looks good.",
  emailPlaceholder: "name@example.com",
};

/** Split a chip template at its `[addr]` slot: text before, text after. */
export function chipTemplate(template: string): [string, string] {
  const i = template.indexOf("[addr]");
  if (i < 0) return [template, ""];
  return [template.slice(0, i), template.slice(i + "[addr]".length)];
}

/** The email family: its name and English defaults. */
export const emailMessages = /* @__PURE__ */ defineMessages("email", emailMessagesEn);
