/**
 * German pack of the postcode family. A country after a
 * preposition comes from a phrase the pack holds („in der Schweiz").
 */
import { plural } from "../plural.js";
import {
  endWith,
  spoken,
  type PostcodeMessages,
} from "../../components/ui/postcode-city/messages.js";
import type {
  PostcodeCountry,
  PrefixCountry,
} from "../../components/ui/postcode-city/postcode.js";

const IN_LAND_DE: Record<PostcodeCountry, string> = {
  DE: "In Deutschland",
  AT: "In Österreich",
  CH: "In der Schweiz",
};
const FOR_LAND_DE: Record<PostcodeCountry, string> = {
  DE: "Deutschland",
  AT: "Österreich",
  CH: "die Schweiz",
};

const PLZ_START_DE: Record<PostcodeCountry, string> = {
  DE: "Deutsche PLZ fangen nicht mit 00 an.",
  AT: "Österreichische PLZ fangen nicht mit 0 an.",
  CH: "Schweizer PLZ fangen nicht mit 0 an.",
};

const FROM_LAND_DE: Record<PrefixCountry, string> = {
  DE: "aus Deutschland",
  AT: "aus Österreich",
  CH: "aus der Schweiz",
  LI: "aus Liechtenstein",
};
const orDe = new Intl.ListFormat("de", { type: "disjunction" });

export const postcodeMessagesDe: PostcodeMessages = {
  labelPostcode: "PLZ",
  labelCity: "Ort",
  cityList: (code) => `Orte zur PLZ ${code}`,
  plzDigits: (country) => `${IN_LAND_DE[country]} hat die PLZ nur Ziffern.`,
  plzTooLong: (n) => `${n} Ziffern – mehr hat keine PLZ.`,
  plzLeadingZero: (country) => PLZ_START_DE[country],
  plzCountrySwitch: (country) =>
    `PLZ für ${FOR_LAND_DE[country]} neu eintragen.`,
  plzShort: (left, n) =>
    plural("de", left, {
      one: `Noch eine Ziffer – eine PLZ hat ${n}.`,
      other: `Noch ${left} Ziffern – eine PLZ hat ${n}.`,
    }),
  plzShortTight: (left) =>
    plural("de", left, {
      one: "Noch eine Ziffer.",
      other: `Noch ${left} Ziffern.`,
    }),
  plzUnknown: "Die PLZ kennen wir (noch) nicht – trag den Ort ein.",
  plzUnknownFilled: "Die PLZ kennen wir (noch) nicht – prüf sie kurz.",
  plzUnknownShort: "Die PLZ kennen wir (noch) nicht.",
  plzOtherCountry: (from) => `Das ist eine PLZ ${FROM_LAND_DE[from]}.`,
  plzConfusable: (letter, digit) =>
    `Aus „${letter}“ haben wir eine ${digit} gemacht.`,
  citySource: "aus der PLZ",
  cityPick: "Welcher Ort gehört dazu?",
  cityPickShort: "Welcher Ort?",
  cityPickSay: (towns) =>
    `Welcher Ort gehört dazu? ${spoken(towns, orDe, (n) => `einer von ${n} weiteren`)}.`,
  cityMore: "weitere …",
  cityMoreName: (n) =>
    plural("de", n, {
      one: "weitere: einen Ort zeigen",
      other: `weitere ${n} Orte zeigen`,
    }),
  cityShowAll: (n) =>
    plural("de", n, { one: "Ort zeigen", other: `${n} Orte zeigen` }),
  cityMismatchLead: () => "Meintest du",
  cityMismatchShort: "Meintest du",
  cityMismatch: (code, towns) =>
    `Meintest du ${spoken(towns, orDe, (n) => `einer von ${n} weiteren`)}?`,
  cityMismatchAsk: (town) => `Meintest du ${town}?`,
  cityMismatchAskShort: (town) => `${town}?`,
  cityMismatchDismiss: "Nein, passt so",
  cityKept: (town) => `Ort bleibt: ${town}.`,
  cityOffer: (town) => `Neue PLZ – ${town} übernehmen?`,
  citySuggest: (town) => `${town} übernehmen?`,
  citySuggestShort: (town) => `${town}?`,
  cityOfferShort: (town) => `Neue PLZ – ${town}?`,
  cityFilled: (town) => endWith(`Ort ergänzt: ${town}`, "."),
};
