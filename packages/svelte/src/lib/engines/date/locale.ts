/**
 * What a locale says about the calendar: the first day of its week and the
 * names of its months. Intl is the source, so a new locale needs no
 * table of words here.
 */

/** ISO weekday: 1 = Monday … 7 = Sunday (the numbering of Intl's `weekInfo`). */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

// CLDR `weekData/firstDay` (supplemental data, v48, as ICU 78 ships it) for the regions whose week
// does not start on Monday. Only read where the runtime has no
// `Intl.Locale#getWeekInfo` (Firefox before 145); tests/unit/engines/date-locale
// checks the table against Node's Intl, so it cannot drift silently.
const FIRST_DAY: Readonly<Record<string, IsoWeekday>> = (() => {
  const t: Record<string, IsoWeekday> = {};
  const sunday =
    "AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW";
  const saturday = "AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY";
  for (const r of sunday.split(" ")) t[r] = 7;
  for (const r of saturday.split(" ")) t[r] = 6;
  t["MV"] = 5;
  return t;
})();

// CLDR `weekData/weekendStart`/`weekendEnd` (same data) for the regions whose
// weekend is not Saturday and Sunday, and `weekData/minDays` for the regions
// whose first week of the year needs four days (ISO 8601) instead of one.
// Intl's week info carries the weekend but no longer the minimal days, so the
// minimal days always come from here; the weekend only without week info.
const WEEKEND: Readonly<Record<string, readonly IsoWeekday[]>> = (() => {
  const t: Record<string, readonly IsoWeekday[]> = {};
  const friSat = "BH DZ EG IL IQ JO KW LY OM QA SA SD SY YE";
  for (const r of friSat.split(" ")) t[r] = [5, 6];
  t["AF"] = [4, 5];
  t["IR"] = [5];
  t["IN"] = [7];
  t["UG"] = [7];
  return t;
})();

const MIN_DAYS_4 = new Set(
  "AD AN AT AX BE BG CH CZ DE DK EE ES FI FJ FO FR GB GF GG GI GP GR HU IE IM IS IT JE LI LT LU MC MQ NL NO PL RE RU SE SJ SK SM VA".split(
    " ",
  ),
);

/** How a locale counts weeks: the day they start on, how many days of a new year its first week needs, the weekend. */
export interface WeekRules {
  firstDay: IsoWeekday;
  /** 4: ISO 8601 (the week with the year's first Thursday); 1: the week that holds 1 January (US). */
  minimalDays: number;
  weekend: IsoWeekday[];
}

interface WeekInfo {
  firstDay: number;
  weekend?: number[];
  minimalDays?: number;
}
type LocaleWithWeekInfo = Intl.Locale & {
  getWeekInfo?: () => WeekInfo;
  weekInfo?: WeekInfo;
};

/** ISO 8601: Monday, four days, Saturday and Sunday. */
const ISO_RULES: WeekRules = Object.freeze({
  firstDay: 1,
  minimalDays: 4,
  weekend: Object.freeze([6, 7]) as IsoWeekday[],
}) as WeekRules;

const weekRules = new Map<string, WeekRules>();

/**
 * The week rules of `locale`: de-DE Monday, 4 days, Sat–Sun (ISO 8601);
 * en-US Sunday, 1 day; ar-EG Saturday, 1 day, Fri–Sat. Intl's week info
 * first (`getWeekInfo`, else the older `weekInfo`), CLDR's tables where the
 * runtime has none. An unknown or invalid locale counts ISO weeks.
 */
export function weekRulesOf(locale: string): WeekRules {
  const known = weekRules.get(locale);
  if (known) return known;
  const rules = readWeekRules(locale);
  weekRules.set(locale, rules);
  return rules;
}

const isWeekday = (n: unknown): n is IsoWeekday =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 7;

function readWeekRules(locale: string): WeekRules {
  let l: LocaleWithWeekInfo;
  try {
    l = new Intl.Locale(locale) as LocaleWithWeekInfo;
  } catch {
    return ISO_RULES;
  }
  const info = (l.getWeekInfo?.() ?? l.weekInfo) as WeekInfo | undefined;
  let region: string | undefined;
  try {
    region = l.maximize().region;
  } catch {
    region = undefined;
  }
  if (!region && !info) return ISO_RULES;
  const firstDay = isWeekday(info?.firstDay)
    ? info.firstDay
    : (region && FIRST_DAY[region]) || 1;
  const weekend =
    info?.weekend && info.weekend.length > 0 && info.weekend.every(isWeekday)
      ? [...info.weekend]
      : [...((region && WEEKEND[region]) || [6, 7])];
  const minimalDays =
    typeof info?.minimalDays === "number" &&
    info.minimalDays >= 1 &&
    info.minimalDays <= 7
      ? info.minimalDays
      : region
        ? MIN_DAYS_4.has(region)
          ? 4
          : 1
        : 4;
  return Object.freeze({
    firstDay,
    minimalDays,
    weekend: Object.freeze(weekend) as IsoWeekday[],
  }) as WeekRules;
}

/**
 * The first day of the week in `locale`, as an ISO weekday: de-DE and en-GB
 * 1 (Monday), en-US 7 (Sunday), ar-EG 6 (Saturday). Unknown or invalid
 * locales start on Monday, the ISO 8601 week.
 */
export function weekStartOf(locale: string): IsoWeekday {
  return weekRulesOf(locale).firstDay;
}

export type MonthNameWidth = "long" | "short" | "narrow";

const monthNameCache = new Map<string, readonly string[]>();

/**
 * The twelve month names of `locale`, January first, in the STANDALONE form a
 * label or a chip uses (de-DE long „Januar", short „Jan", „Mär"), not the
 * form inside a written date („15. Jan."). Read from Intl, so a new locale
 * needs no word list here.
 */
export function monthNames(
  locale: string,
  width: MonthNameWidth = "long",
): readonly string[] {
  const key = `${locale}|${width}`;
  const known = monthNameCache.get(key);
  if (known) return known;
  const fmt = new Intl.DateTimeFormat(locale, {
    month: width,
    timeZone: "UTC",
  });
  const names = Object.freeze(
    Array.from({ length: 12 }, (_, i) =>
      fmt.format(new Date(Date.UTC(2000, i, 1))),
    ),
  );
  monthNameCache.set(key, names);
  return names;
}
