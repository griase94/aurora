/**
 * PostcodeCity messages: every string the PLZ + Ort pair shows or announces,
 * as a smart-field message family.
 *
 * English is the default (English defaults -> packs in effect -> the
 * component's `messages` prop); the German pack lives in
 * `locales/de/postcode.ts`. Functions, not templates: counts go through
 * `plural()`, lists through `Intl.ListFormat`, and a country after a
 * preposition comes from a phrase the pack holds ("in Switzerland"), because
 * `Intl.DisplayNames` only returns bare nominatives.
 *
 * The shared strings (the bidi note, "We still need this.", the chip names)
 * come from the foundation's `smartFieldMessages`.
 *
 *   const provided = postcodeMessages.provided();          // during init
 *   const m = $derived(postcodeMessages.resolve(provided, messages));
 */
import { defineMessages, plural } from "../smart-field/messages.js";
import type { PostcodeCountry, PrefixCountry } from "./postcode.js";

export interface PostcodeMessages {
  /** Default label of the postcode half. */
  labelPostcode: string;
  /** Default label of the town half. */
  labelCity: string;
  /** Accessible name of the Ort's list of towns. */
  cityList: (code: string) => string;
  /** Refusal: a non-digit typed into the PLZ. */
  plzDigits: (country: PostcodeCountry) => string;
  /** Refusal / paste note: more digits than a postcode of this country has. */
  plzTooLong: (n: number) => string;
  /** Refusal / problem: a start no postcode of this country has (AT/CH „0", DE „00"). */
  plzLeadingZero: (country: PostcodeCountry) => string;
  /** Note after a country switch took the PLZ away because it does not fit the new one. */
  plzCountrySwitch: (country: PostcodeCountry) => string;
  /** Problem on leave: the PLZ is incomplete. */
  plzShort: (left: number, n: number) => string;
  /**
   * The same in the PLZ's own narrow column, when the Ort's sentence stands
   * beside it (both halves red): no tower of four lines. An empty
   * required PLZ says it too („Noch 5 Ziffern."), in the PLZ's own digits
   * grammar („Fehlt noch." stood beside „Das brauchen wir noch.").
   */
  plzShortTight: (left: number) => string;
  /**
   * Soft line under the PLZ: the data positively does not know this code. „(noch)":
   * a real code can be newer than the data, or a Postfach code the tables leave out,
   * so the sentence never calls it wrong. One row at 320 px (it arrives while the
   * person is still in the PLZ).
   */
  plzUnknown: string;
  /** The same, when the Ort already stands: nothing to do there, only a look at the code. */
  plzUnknownFilled: string;
  /** Either of the two where it would take a second row (a 320 px phone). */
  plzUnknownShort: string;
  /**
   * Refused paste: the code carries ANOTHER country's prefix („A-1010" into a
   * German field). Nothing is taken; the value that stood there stays.
   */
  plzOtherCountry: (from: PrefixCountry, country: PostcodeCountry) => string;
  /** Paste note: a letter that can only have meant a digit was read as one („8O331"). */
  plzConfusable: (letter: string, digit: string) => string;
  /** Quiet line under a derived Ort. Text only, never a button. */
  citySource: string;
  /** Lead-in of the chips when a PLZ has several towns. */
  cityPick: string;
  /** The same lead-in where the long one would cost a town its chip. */
  cityPickShort: string;
  /** What is announced with the town chips (a few names, the rest counted). */
  cityPickSay: (towns: readonly string[]) => string;
  /** The chip that opens the Ort list with the remaining towns. */
  cityMore: string;
  /** The accessible name of the „weitere …" chip: it starts with the visible word (Label in Name). */
  cityMoreName: (count: number) => string;
  /** The same chip when no town fits beside the lead-in: it opens the list of all of them. */
  cityShowAll: (count: number) => string;
  /**
   * Lead-in of the town chips under a hand-typed Ort the data does not name
   * for this PLZ. Never an assertion: the German table holds municipalities,
   * so a correct Ortsteil („Westerland" for 25980) lands here too. It is an
   * offer at most, and the Ort posts as typed.
   */
  cityMismatchLead: (code: string, count: number) => string;
  /** The same lead-in where the long one does not fit in one line. */
  cityMismatchShort: string;
  /** What is announced for a mismatch (a few names, the rest counted). */
  cityMismatch: (code: string, towns: readonly string[]) => string;
  /** One town offered under an Ort the data does not know for this PLZ, with a „no" beside it. */
  cityMismatchAsk: (town: string) => string;
  /** `cityMismatchAsk` where the sentence would take a second row. */
  cityMismatchAskShort: (town: string) => string;
  /** The × beside that offer: the Ort is right as typed. */
  cityMismatchDismiss: string;
  /** Said after „Nein, passt so": the town that stays (proposed wording, the owner's copy list). */
  cityKept: (town: string) => string;
  /** Offer after a PLZ change when the Ort is the person's own. */
  cityOffer: (town: string) => string;
  /** One town as a chip, waiting for a tap (the Ort in use, another spelling, a pasted town). */
  citySuggest: (town: string) => string;
  /** The same where the sentence would take a second row (320 px, a long town). */
  citySuggestShort: (town: string) => string;
  /** `cityOffer` where it would take a second row. */
  cityOfferShort: (town: string) => string;
  /** Screen-reader announcement when the Ort was filled (polite, once per fill). */
  cityFilled: (town: string) => string;
}

/** How many towns an announcement names before it counts the rest. */
export const SPOKEN_TOWNS = 3;

const COUNTRY_EN: Record<PrefixCountry, string> = {
  DE: "Germany",
  AT: "Austria",
  CH: "Switzerland",
  LI: "Liechtenstein",
};

const orEn = new Intl.ListFormat("en", { type: "disjunction" });

/**
 * A spoken list of towns: all of them up to four, beyond that three names and
 * the rest counted (counting ONE rest saves nothing and reads wrong).
 */
export function spoken(
  towns: readonly string[],
  list: Intl.ListFormat,
  rest: (n: number) => string,
): string {
  if (towns.length <= SPOKEN_TOWNS + 1) return list.format(towns);
  return list.format([
    ...towns.slice(0, SPOKEN_TOWNS),
    rest(towns.length - SPOKEN_TOWNS),
  ]);
}

/** A sentence ends with one period, also after „Neustadt i. H.". */
export const endWith = (text: string, mark: string) =>
  text.endsWith(mark) ? text : `${text}${mark}`;

export const postcodeMessagesEn: PostcodeMessages = {
  labelPostcode: "Postcode",
  labelCity: "Town",
  cityList: (code) => `Towns for postcode ${code}`,
  plzDigits: (country) =>
    `Postcodes in ${COUNTRY_EN[country]} are digits only.`,
  plzTooLong: (n) => `${n} digits is the maximum.`,
  plzLeadingZero: (country) =>
    country === "DE"
      ? "German postcodes don't start with 00."
      : country === "AT"
        ? "Austrian postcodes don't start with 0."
        : "Swiss postcodes don't start with 0.",
  plzCountrySwitch: (country) =>
    `Enter the postcode for ${COUNTRY_EN[country]} again.`,
  plzShort: (left, n) =>
    plural("en", left, {
      one: `1 more digit; postcodes have ${n}.`,
      other: `${left} more digits; postcodes have ${n}.`,
    }),
  plzShortTight: (left) =>
    plural("en", left, { one: "1 more digit.", other: `${left} more digits.` }),
  plzUnknown: "This postcode isn't in the list yet; type the town.",
  plzUnknownFilled: "This postcode isn't in the list yet; check the town.",
  plzUnknownShort: "This postcode isn't in the list yet.",
  plzOtherCountry: (from) => `That's a postcode from ${COUNTRY_EN[from]}.`,
  plzConfusable: (letter, digit) => `Read “${letter}” as ${digit}.`,
  citySource: "from the postcode",
  cityPick: "Which town?",
  cityPickShort: "Which town?",
  cityPickSay: (towns) =>
    `Which town? ${spoken(towns, orEn, (n) => `one of ${n} more`)}.`,
  cityMore: "more…",
  cityMoreName: (n) => plural("en", n, { one: "more: show one town", other: `more: show ${n} towns` }),
  cityShowAll: (n) =>
    plural("en", n, { one: "Show the town", other: `Show ${n} towns` }),
  cityMismatchLead: () => "Did you mean",
  cityMismatchShort: "Did you mean",
  cityMismatch: (code, towns) =>
    `Did you mean ${spoken(towns, orEn, (n) => `one of ${n} more`)}?`,
  cityMismatchAsk: (town) => `Did you mean ${town}?`,
  cityMismatchAskShort: (town) => `${town}?`,
  cityMismatchDismiss: "No, keep it",
  cityKept: (town) => `Town stays: ${town}.`,
  cityOffer: (town) => `New postcode: use ${town}?`,
  citySuggest: (town) => `Use ${town}?`,
  citySuggestShort: (town) => `${town}?`,
  cityOfferShort: (town) => `New postcode: ${town}?`,
  cityFilled: (town) => endWith(`Town filled in: ${town}`, "."),
};

/** The postcode family: its name and English defaults. */
export const postcodeMessages = /* @__PURE__ */ defineMessages("postcode", postcodeMessagesEn);
