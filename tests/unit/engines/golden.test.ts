// de-DE output is byte-identical before and after the engines.
//
// `__golden__/de-DE.json` was written by this same walk before any module moved: every money
// string `formatMoney` printed, every date the parsers read, every sentence
// they said, and the booking year and Berlin day of each quarter hour around
// New Year and both DST switches for 2024 to 2028. The walk now runs on the
// engines and must give the same bytes. The file is never regenerated from
// the new code: a difference is a behaviour change to explain, not a
// snapshot to update.
//
// The application's booking-year walk over the same instants is a golden file
// of its own (`de-DE-year.json`), read by golden-year.app.test.ts, which stays
// with the application.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { formatMoney, moneyBooked } from "@aurora/svelte/money-display";
import {
  isoToDisplay,
  displayToIso,
  parseDateInput,
  expandTwoDigitYear,
  formatDateTyping,
  readDateText,
  parseDateText,
} from "@aurora/svelte/date";
// main spoke German by default; the walk passes the German packs explicitly.
import {
  DATE_PHRASES_DE,
  dateEngineMessagesDe,
} from "@aurora/svelte/locales/de";
import { quickPickIso } from "../../../packages/svelte/src/lib/components/ui/date-field/quick-picks.js";
import { formatDateRange } from "@aurora/svelte/list-query";
import { DE } from "../list-query/de-format.js";

it("prints, reads and counts exactly what main did", () => {
  const VALUES = [
    0, -0, 1, -1, 49, -49, 50, -50, 99, 100, -100, 1250, -1250, 123456, -123456,
    100000000, -99999999999, 0.4, -0.4, 12345.6, -12345.5, 999999999,
  ];
  const money: Record<string, string> = {};
  for (const v of VALUES)
    for (const s of ["auto", "always", "never"] as const) {
      money[`${v}|${s}`] = formatMoney(v, s);
      money[`${v}|${s}|ausgabe`] = formatMoney(moneyBooked(v, "ausgabe"), s);
    }

  const TODAYS = ["2026-01-01", "2026-06-15", "2026-12-31", "2024-02-29"];
  const TEXTS = [
    "15.3.",
    "1503",
    "15.03.26",
    "2026-03-15",
    "15.03.2026",
    "31.02.2026",
    "gestern",
    "heute",
    "morgen",
    "letzten Fr",
    "vor 3 Tagen",
    "15. März",
    "Sa, 03.10.2026",
    "am 5. Mai",
    "29.2.",
    "12.5",
    "ges",
    "yesterday",
    "",
    "xyz",
    "01.01.1890",
  ];
  const date: Record<string, unknown> = {};
  for (const today of TODAYS) {
    for (const t of TEXTS)
      for (const direction of ["past", "future", "nearest"] as const) {
        date[`read|${today}|${direction}|${t}`] = readDateText(t, {
          today,
          direction,
          phrases: DATE_PHRASES_DE,
        });
        date[`parse|${today}|${direction}|${t}`] = parseDateText(t, {
          today,
          direction,
          phrases: DATE_PHRASES_DE,
          messages: dateEngineMessagesDe,
          min: "2020-01-01",
          max: today,
        });
      }
    for (const t of TEXTS) {
      date[`input|${today}|${t}`] = parseDateInput(t, {
        today,
        messages: dateEngineMessagesDe,
        min: "2020-01-01",
        max: today,
      });
      date[`display|${today}|${t}`] = displayToIso(t, today);
      date[`typing|${t}`] = formatDateTyping(t);
    }
    for (const yy of [0, 5, 26, 27, 28, 99])
      date[`yy|${today}|${yy}`] = expandTwoDigitYear(yy, today);
    date[`max|${today}`] = dateEngineMessagesDe.max({
      max: "2026-08-31",
      today,
    });
    date[`maxToday|${today}`] = dateEngineMessagesDe.max({ max: today, today });
    date[`quick|${today}`] = [
      quickPickIso("heute", today),
      quickPickIso("gestern", today),
    ];
  }
  date["min"] = dateEngineMessagesDe.min("2026-01-15");
  for (const iso of ["2026-03-15", "", null, "1999-12-31"])
    date[`iso|${iso}`] = isoToDisplay(iso as string);
  date["ranges"] = [
    formatDateRange("2026-10-01", "2026-10-31", DE),
    formatDateRange("2026-01-01", "2026-12-31", DE),
    formatDateRange("2026-02-01", "2026-02-28", DE),
    formatDateRange("2026-07-01", "2026-09-30", DE),
    formatDateRange("2026-10-01", undefined, DE),
  ];

  const golden = JSON.parse(
    readFileSync("tests/unit/engines/__golden__/de-DE.json", "utf-8"),
  ) as { money: unknown; date: unknown };
  // Through JSON, as the golden file was written: `undefined` fields drop out
  // on both sides alike.
  const now = JSON.parse(JSON.stringify({ money, date })) as typeof golden;
  expect(Object.keys(now.money as object)).toHaveLength(
    Object.keys(golden.money as object).length,
  );
  expect(now.money).toEqual(golden.money);
  expect(now.date).toEqual(golden.date);
});
