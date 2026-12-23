/**
 * German packs of the date field: its chrome (calendar, sheet, quick chips,
 * and the date engine's sentences, `./date-engine.ts`) and the smart date
 * field's sentences. The parser's German vocabulary is `DATE_PHRASES_DE`
 * (`./date-phrases.ts`).
 */
import type { DateChromeMessages } from "../../components/ui/date-field/date-chrome.js";
import {
  echoFormatter,
  weekdayNamer,
  type DateMessages,
} from "../../components/ui/date-field/smart-date.js";
import { weekdayOf } from "../../engines/date/calendar.js";
import { isoToDisplay } from "../../engines/date/input.js";
import { DATE_PHRASES_DE } from "./date-phrases.js";
import { dateEngineMessagesDe } from "./date-engine.js";

export const dateChromeMessagesDe: DateChromeMessages = {
  ...dateEngineMessagesDe,
  locale: "de-DE",
  pickerLabel: "Datum",
  digitsHint: "Tag, Monat, Jahr – Ziffern reichen, die Punkte setzt das Feld.",
  // Unset: the field builds it from the letters in the locale's order.
  placeholder: undefined,
  placeholderLetters: { day: "TT", month: "MM", year: "JJJJ" },
  quickLabel: (key) =>
    ({ today: "Heute", yesterday: "Gestern", tomorrow: "Morgen" })[key],
  quickGroup: "Schnellauswahl",
  openCalendar: "Kalender öffnen",
  prevMonth: "Vorheriger Monat",
  nextMonth: "Nächster Monat",
  monthSelect: "Monat",
  yearSelect: "Jahr",
  clearDate: "Leeren",
  chooseDay: (label) => `${label} wählen`,
  selectable: (min, max, today) => {
    const parts: string[] = [];
    if (min) parts.push(`frühestens ${isoToDisplay(min)}`);
    if (max)
      parts.push(
        max === today ? "spätestens heute" : `spätestens ${isoToDisplay(max)}`,
      );
    return parts.length ? `Wählbar: ${parts.join(", ")}.` : undefined;
  },
};

/** @deprecated Use `dateChromeMessagesDe`. */
export const dateChromeDe = dateChromeMessagesDe;

const echoDe = echoFormatter("de-DE");
const weekdayDe = weekdayNamer("de-DE");
/** „Sa": the two letters on a German calendar, without Intl's dot. */
const weekdayShortDe = (wd: number) => weekdayDe(wd).slice(0, 2);

/** German pack of the smart date field. Sentences the server also says come from the date engine (`engines/date/input.ts`). */
export const dateMessagesDe: DateMessages = {
  ...dateChromeMessagesDe,
  phrases: DATE_PHRASES_DE,
  echo: echoDe,
  echoRelative: (phrase, iso) => `${phrase} · ${echoDe(iso)}`,
  echoShort: (iso) => `${weekdayShortDe(weekdayOf(iso))}, ${isoToDisplay(iso)}`,
  notUnderstoodShort: "Unklar – probier 15.3.",
  phraseTail: (example) => `Da fehlt noch was – z. B. ‚${example}‘.`,
  farPast: (from) =>
    from
      ? `Das liegt vor dem ${isoToDisplay(from)} – stimmt das Jahr?`
      : "Das ist über ein Jahr her – stimmt das Jahr?",
  farFuture: (to) =>
    to
      ? `Das liegt nach dem ${isoToDisplay(to)} – stimmt das Jahr?`
      : "Das ist noch über ein Jahr hin – stimmt das Jahr?",
  farShort: "Stimmt das Jahr?",
  inFuture: "Das liegt in der Zukunft – stimmt das?",
  inPast: "Das liegt in der Vergangenheit – stimmt das?",
  sideShort: "Stimmt das?",
  dayOnly: "Welcher Monat? Tipp ihn noch dazu.",
  yearNeeded: "Mit Jahr bitte – z. B. 15.03.1989.",
  // One line at 390 px, even for „Donnerstag … Mittwoch".
  weekdayMismatch: (iso, stated) =>
    `Der ${isoToDisplay(iso).slice(0, 6)} ist ein ${weekdayDe(weekdayOf(iso))} – nicht ${weekdayDe(stated)}?`,
  yearNote: (year, thisYear) =>
    year === thisYear - 1
      ? "letztes Jahr"
      : year === thisYear + 1
        ? "nächstes Jahr"
        : null,
  choosePrompt: "Meintest du",
  taken: (echo) => `Übernommen: ${echo}.`,
  dayChip: (iso) =>
    `${weekdayShortDe(weekdayOf(iso))} ${isoToDisplay(iso).slice(0, 6)}`,
  pasteLabels: [
    "Rechnungsdatum",
    "Belegdatum",
    "Leistungsdatum",
    "Zahlungsdatum",
    "Datum",
  ],
  refused: (r) => {
    switch (r.reason) {
      case "letters":
        return "Hier gehen nur Ziffern – die Punkte setzt das Feld.";
      case "full":
        return "Das Datum ist schon komplett.";
      case "day":
        return Number(r.chars) === 0
          ? "Einen Tag 0 gibt’s nicht – ab 1."
          : `Den ${Number(r.chars)}. gibt’s nicht – bis 31.`;
      case "month":
        return Number(r.chars) === 0
          ? "Einen Monat 0 gibt’s nicht – ab 1."
          : `Einen Monat ${Number(r.chars)} gibt’s nicht – bis 12.`;
      case "calendar":
        return `Den ${r.chars} gibt’s nicht.`;
      case "yearLong":
        return dateEngineMessagesDe.yearTooLong(r.chars.length);
      case "yearShort":
        return "Das Jahr hat vier Ziffern, z. B. 2026.";
      case "parts":
        return "Ein Teil zu viel – nur Tag.Monat.Jahr.";
      case "leap":
        return `${r.chars} hat keinen 29. Februar.`;
      default:
        return `‚${r.chars}‘ gehört nicht in ein Datum.`;
    }
  },
  wall: (bound, iso, today) =>
    bound === "max"
      ? `Weiter geht’s nicht – spätestens ${iso === today ? "heute" : isoToDisplay(iso)}.`
      : `Weiter zurück geht’s nicht – frühestens ${iso === today ? "heute" : isoToDisplay(iso)}.`,
  formatHint: "Wörter wie ‚gestern‘ gehen auch.",
  cutTail: (tail) => `„${tail}“ haben wir weggelassen.`,
  lettersKey: "Abc – Wörter tippen",
};
