/** Invented jobs of a repair workshop, by month, newest first. */
export type DemoLang = "en" | "de";

export interface DemoJob {
  id: string;
  name: string;
  facts: string[];
  cents: number;
  open?: boolean;
}

export interface DemoMonth {
  key: string;
  title: string;
  count: string;
  cents: number;
  jobs: DemoJob[];
}

/** [English, German], the facts the same way, and the amount in cents. */
type Line = [[string, string], [string, string], number, boolean?];

const LINES: Line[][] = [
  [
    [["Gearbox for the cargo bike", "Getriebe am Lastenrad"], ["Workshop", "Werkstatt"], 24050, true],
    [["Spokes and rims, spring order", "Speichen und Felgen, Frühjahrsbestellung"], ["Supplies", "Material"], -118620],
    [["Service for the school's twelve bikes", "Wartung der zwölf Schulräder"], ["Contract", "Vertrag"], 64000],
    [["Brake pads", "Bremsbeläge"], ["Supplies", "Material"], -8990],
    [["Child seat, fitted", "Kindersitz mit Montage"], ["Shop", "Laden"], 13900],
    [["Rent of the hall", "Miete der Halle"], ["Fixed costs", "Fixkosten"], -98000],
    [["Wheel truing", "Laufrad zentrieren"], ["Workshop", "Werkstatt"], 3500, true],
    [["Bike lights, ten sets", "Fahrradlichter, zehn Sets"], ["Shop", "Laden"], 27900],
  ],
  [
    [["Frame repair after a fall", "Rahmenreparatur nach Sturz"], ["Workshop", "Werkstatt"], 31200],
    [["Insurance, second half", "Versicherung, zweites Halbjahr"], ["Fixed costs", "Fixkosten"], -41275],
    [["Tyres for the rental fleet", "Reifen für die Mietflotte"], ["Supplies", "Material"], -52940],
    [["Rental, three weekends", "Verleih an drei Wochenenden"], ["Rental", "Verleih"], 86500],
    [["Chain and cassette", "Kette und Kassette"], ["Workshop", "Werkstatt"], 11800],
    [["Rent of the hall", "Miete der Halle"], ["Fixed costs", "Fixkosten"], -98000],
    [["Course: mend your own bike", "Kurs: Rad selbst reparieren"], ["Courses", "Kurse"], 42000],
  ],
  [
    [["Summer check, first round", "Sommercheck, erste Runde"], ["Workshop", "Werkstatt"], 148000],
    [["Electricity", "Strom"], ["Fixed costs", "Fixkosten"], -21480],
    [["Bell and basket", "Klingel und Korb"], ["Shop", "Laden"], 4790],
    [["Rent of the hall", "Miete der Halle"], ["Fixed costs", "Fixkosten"], -98000],
    [["Rental, city festival", "Verleih zum Stadtfest"], ["Rental", "Verleih"], 117500],
    [["Hub gear, warranty", "Nabenschaltung, Garantie"], ["Workshop", "Werkstatt"], 0],
    [["Paint for two frames", "Lack für zwei Rahmen"], ["Supplies", "Material"], -6420],
    [["Old wheels sold", "Alte Laufräder verkauft"], ["Shop", "Laden"], 9000],
    [["Lock, fitted", "Schloss mit Montage"], ["Shop", "Laden"], 7450],
  ],
  [
    [["Tandem, full overhaul", "Tandem, Generalüberholung"], ["Workshop", "Werkstatt"], 58900],
    [["Rent of the hall", "Miete der Halle"], ["Fixed costs", "Fixkosten"], -98000],
    [["Tools", "Werkzeug"], ["Supplies", "Material"], -34700],
    [["Service for the school's twelve bikes", "Wartung der zwölf Schulräder"], ["Contract", "Vertrag"], 64000],
    [["Trailer, rented for a week", "Anhänger, eine Woche verliehen"], ["Rental", "Verleih"], 9800],
    [["Handlebar tape", "Lenkerband"], ["Shop", "Laden"], 2400],
  ],
];

/** `rows`: how many rows a month shows, the newest first; its count and sum follow. */
export function demoMonths(lang: DemoLang, rows: number[] = []): DemoMonth[] {
  const at = lang === "de" ? 1 : 0;
  const month = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" });
  const day = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone: "UTC" });
  return LINES.map((all, m) => {
    const lines = all.slice(0, rows[m]);
    const key = `2026-0${9 - m}`;
    return {
      key,
      title: month.format(new Date(`${key}-01T00:00:00Z`)),
      count: lang === "de" ? `${lines.length} ${lines.length === 1 ? "Buchung" : "Buchungen"}` : `${lines.length} ${lines.length === 1 ? "booking" : "bookings"}`,
      cents: lines.reduce((sum, l) => sum + l[2], 0),
      jobs: lines.map((l, i) => ({
        id: `${key}-${i}`,
        name: l[0][at]!,
        facts: [day.format(new Date(`${key}-${String(28 - i * 3).padStart(2, "0")}T00:00:00Z`)), l[1][at]!],
        cents: l[2],
        open: l[3],
      })),
    };
  });
}

/** An amount with its sign, as the figures of the groups and the rows write it. */
export function demoMoney(lang: DemoLang): (cents: number) => string {
  const format = new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-IE", {
    style: "currency",
    currency: "EUR",
    signDisplay: "exceptZero",
  });
  return (cents) => format.format(cents / 100).replace("-", "\u2212");
}
