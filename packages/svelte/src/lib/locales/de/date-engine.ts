/**
 * The date engine's German sentences. Framework-free and server-safe (it
 * imports the engine only), so a server that reads German dates can pass it
 * without loading a component: `@aurora/svelte/locales/de-engines`.
 */
import {
  isoToDisplay,
  notUnderstoodQuote,
  type DateEngineMessages,
} from "../../engines/date/input.js";

/**
 * The date engine's German sentences: the field says them, and a server that
 * reads German dates passes this pack (`parseDateText(text, { messages })`),
 * so both say the same words. House voice: du, warm, factual.
 */
export const dateEngineMessagesDe: DateEngineMessages = {
  incomplete: "Tag.Monat.Jahr, z. B. 15.09.2026.",
  yearTooLong: (extra) =>
    extra === 1
      ? "Das Jahr hat eine Ziffer zu viel."
      : `Das Jahr hat ${extra} Ziffern zu viel.`,
  calendar: (display) => {
    const shown = display.trim();
    return shown ? `Den ${shown} gibt’s nicht.` : "Dieses Datum gibt’s nicht.";
  },
  // The signed-off wording of notUnderstood: the text is
  // quoted up to 12 characters, a longer one is not.
  notUnderstood: ({ text, quoteMax }) => {
    const quote = notUnderstoodQuote(text, quoteMax);
    return quote === null
      ? "Das verstehen wir nicht – probier 15.3."
      : `‚${quote}‘ verstehen wir nicht – probier 15.3.`;
  },
  min: (min) => `Geht erst ab dem ${isoToDisplay(min)}.`,
  // `max === today` is the common case (a Beleg, a payment): the shorter,
  // warmer sentence rather than today's date read back.
  max: ({ max, today }) =>
    max === today
      ? "Das liegt in der Zukunft. Spätestens heute."
      : `Spätestens der ${isoToDisplay(max)}.`,
  yearRange: ({ year, from, to }) =>
    `Das Jahr ${year} geht hier nicht – ${from} bis ${to}.`,
};
