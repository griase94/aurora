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

interface WeekInfo {
  firstDay: number;
}
type LocaleWithWeekInfo = Intl.Locale & {
  getWeekInfo?: () => WeekInfo;
  weekInfo?: WeekInfo;
};

const weekStarts = new Map<string, IsoWeekday>();

/**
 * The first day of the week in `locale`, as an ISO weekday: de-DE and en-GB
 * 1 (Monday), en-US 7 (Sunday), ar-EG 6 (Saturday). Unknown or invalid
 * locales start on Monday, the ISO 8601 week.
 */
export function weekStartOf(locale: string): IsoWeekday {
  const known = weekStarts.get(locale);
  if (known) return known;
  const first = readWeekStart(locale);
  weekStarts.set(locale, first);
  return first;
}

function readWeekStart(locale: string): IsoWeekday {
  let l: LocaleWithWeekInfo;
  try {
    l = new Intl.Locale(locale) as LocaleWithWeekInfo;
  } catch {
    return 1;
  }
  const info = l.getWeekInfo?.() ?? l.weekInfo;
  if (info && info.firstDay >= 1 && info.firstDay <= 7)
    return info.firstDay as IsoWeekday;
  const region = l.maximize().region;
  return (region && FIRST_DAY[region]) || 1;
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
