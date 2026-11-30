/**
 * The date engine's German vocabulary: the words the parser reads (`heute`,
 * `letzten Freitag`, `vor 3 Tagen`, `15. März`). Pass it as `phrases` to
 * `readDateText`/`parseDateText` (a server that reads German dates), or get it
 * with the German date pack (`dateMessagesDe.phrases`).
 */
import {
  COMMON_PHRASE_SHAPES,
  phraseWord as w,
  type DatePhrasePack,
} from "../../engines/date/phrases.js";

/** German. Weekday values follow `Date#getDay` (0 = Sonntag). */
export const DATE_PHRASES_DE: DatePhrasePack = {
  locale: "de-DE",
  rel: [
    w(["heute"], 0),
    w(["gestern"], -1),
    w(["vorgestern"], -2),
    w(["morgen"], 1),
    w(["übermorgen"], 2),
  ],
  weekday: [
    w(["sonntag", "so"], 0),
    w(["montag", "mo"], 1),
    w(["dienstag", "di"], 2),
    w(["mittwoch", "mi"], 3),
    w(["donnerstag", "do"], 4),
    w(["freitag", "fr"], 5),
    w(["samstag", "sa"], 6),
  ],
  month: [
    w(["januar", "jan"], 1),
    w(["februar", "feb"], 2),
    w(["märz", "mär", "mrz"], 3),
    w(["april", "apr"], 4),
    w(["mai"], 5),
    w(["juni", "jun"], 6),
    w(["juli", "jul"], 7),
    w(["august", "aug"], 8),
    w(["september", "sep", "sept"], 9),
    w(["oktober", "okt"], 10),
    w(["november", "nov"], 11),
    w(["dezember", "dez"], 12),
  ],
  last: [
    w(["letzten", "letzter", "letzte", "letztes"], true),
    w(["vergangenen", "vergangener", "vergangene", "vergangenes"], true),
  ],
  next: [
    w(["nächsten", "nächster", "nächste", "nächstes"], true),
    w(["kommenden", "kommender", "kommende", "kommendes"], true),
  ],
  agoPre: [w(["vor"], true)],
  agoPost: [],
  aheadPre: [w(["in"], true)],
  unit: [
    w(["tag", "tage", "tagen"], "day", "tag", "tagen"),
    w(["woche", "wochen"], "week", "woche", "wochen"),
    w(["monat", "monate", "monaten"], "month", "monat", "monaten"),
  ],
  count: [
    w(["ein", "eine", "einem", "einen", "einer", "eins"], 1, "einem"),
    w(["zwei"], 2),
    w(["drei"], 3),
    w(["vier"], 4),
    w(["fünf"], 5),
    w(["sechs"], 6),
    w(["sieben"], 7),
    w(["acht"], 8),
    w(["neun"], 9),
    w(["zehn"], 10),
    w(["elf"], 11),
    w(["zwölf"], 12),
  ],
  shapes: [...COMMON_PHRASE_SHAPES, ["agoPre", "count", "unit"]],
  lead: ["am", "vom", "den"],
  capitalizeUnits: true,
};
