/**
 * The large Verein: a fabricated, seeded corpus for list search and filtering.
 *
 * Every name, address, phone number and amount is invented; nothing comes from
 * a database or a seed script (this folder feeds the public Kit-Handbuch). The
 * default size is the top of the range the list-query layer is built for:
 * 2,000 members, 1,500 Auslagen, 5,000 feed rows, 600 invoices, 1,200 files.
 * Stories take a slice (`largeVerein({ members: 200 })`), the benchmarks and
 * the DB-lane tests the whole thing, and all of them see the same rows for the
 * same seed.
 *
 * The names are chosen to stress the fold: umlauts and ß, „Müller“ beside
 * „Mueller“ beside „Muller“, „Weiß“ beside „Weiss“, digraph names that fold
 * too far („Manuel“, „Michael“), and long double names
 * („Maximiliane von Hohenzollern-Sigmaringen"). Zweckbindungen and
 * Bezeichnungen run long on purpose.
 *
 * Phone numbers come from the Bundesnetzagentur's drama ranges (089 99998,
 * 030 23125, 040 66969, 069 90009), so none of them rings anyone. Mail
 * addresses use the reserved `example.*` domains.
 *
 * Money is integer cents. Business IDs read
 * `KIND-YEAR-NUMBER` (`AUS-2026-014`). Dates are ISO; `submittedAt` and `uploadedAt` are
 * timestamps.
 */

import { createRng, type Rng } from "./prng.js";

export const LARGE_VEREIN_SEED = 20261027;
export const LARGE_VEREIN_YEAR = 2026;
/**
 * The fixture's today, the same day every screen's `ctx.today` names: no row
 * of the scope year is dated after it (Auslagen of 30.12.2026 opened a list on 28.10.2026).
 */
export const LARGE_VEREIN_TODAY = "2026-10-28";

export type LqMemberRole =
  | "vorstand"
  | "kassenwart"
  | "schriftfuehrer"
  | "mitglied"
  | "fördermitglied"
  | "helfer";

export type LqBeitragState = "offen" | "ueberfaellig" | "bezahlt" | "befreit";

export interface LqMember {
  id: string;
  vorname: string;
  nachname: string;
  /** `vorname nachname`, the one name a list shows and searches. */
  name: string;
  email: string | null;
  telefon: string | null;
  role: LqMemberRole;
  eintrittsDatum: string;
  austrittsDatum: string | null;
  /** Derived for the scope year: aktiv unless ausgetreten before it ends. */
  status: "aktiv" | "ausgetreten";
  beitragExempt: boolean;
  /** Beitrag state in the scope year. */
  beitrag: LqBeitragState;
  /** Open Beitrag in cents for the scope year (0 when bezahlt or befreit). */
  offenCents: number;
}

export type LqAuslageStatus = "offen" | "geprueft" | "abgelehnt";

export interface LqAuslage {
  id: string;
  businessId: string;
  /** ISO timestamp (UTC). */
  submittedAt: string;
  rechnungsdatum: string;
  bezeichnung: string;
  wofuer: string | null;
  betragCents: number;
  bezahltVonKind: "member" | "extern";
  bezahltVonMemberId: string | null;
  externName: string | null;
  bezahltVonDisplay: string;
  status: LqAuslageStatus;
  belegFehlt: boolean;
  kategorie: string;
  projekt: string | null;
}

export type LqFeedKind = "ausgabe" | "einnahme" | "spende";

export interface LqFeedRow {
  id: string;
  kind: LqFeedKind;
  businessId: string;
  datum: string;
  betragCents: number;
  bezeichnung: string;
  /** Who paid (Ausgabe), who sent it (Einnahme), the Spender (Spende). */
  payer: string;
  kategorie: string;
  sphere: "ideeller" | "vermoegen" | "zweckbetrieb" | "wirtschaftlich";
  /** Spenden only: the Zweckbindung, often long. */
  zweckbindung: string | null;
  belegFehlt: boolean;
}

export interface LqInvoice {
  id: string;
  businessId: string;
  customerName: string;
  bezeichnung: string;
  bruttoCents: number;
  rechnungsdatum: string;
  faelligkeitsDatum: string;
  status: "offen" | "bezahlt" | "ueberfaellig";
}

export interface LqFile {
  id: string;
  originalFilename: string;
  mimeType: "application/pdf" | "image/jpeg" | "image/png";
  /** ISO timestamp (UTC). */
  uploadedAt: string;
  linkedKind: "ausgabe" | "einnahme" | "spende" | "auslage" | null;
  byteSize: number;
}

export interface LargeVerein {
  seed: number;
  year: number;
  members: LqMember[];
  auslagen: LqAuslage[];
  feed: LqFeedRow[];
  invoices: LqInvoice[];
  files: LqFile[];
}

export interface LargeVereinOptions {
  seed?: number;
  year?: number;
  members?: number;
  auslagen?: number;
  feed?: number;
  invoices?: number;
  files?: number;
  /**
   * First sequence number per prefix and year (default 1). A database that
   * already holds rows (the seed's `AUS-2026-901`) takes a corpus that starts
   * above them.
   */
  firstSeq?: number;
  /**
   * No date of the scope year after this day (ISO). Default: 28 October of
   * the scope year, {@link LARGE_VEREIN_TODAY} for 2026. Earlier years keep
   * their whole year.
   */
  today?: string;
}

const VORNAMEN = [
  "Anna",
  "Anton",
  "Barbara",
  "Benedikt",
  "Bärbel",
  "Björn",
  "Christine",
  "Christoph",
  "Dominik",
  "Elisabeth",
  "Emma",
  "Felix",
  "Franziska",
  "Georg",
  "Grete",
  "Günther",
  "Hannah",
  "Hans-Jürgen",
  "Ines",
  "Jörg",
  "Josef",
  "Jürgen",
  "Käthe",
  "Katharina",
  "Korbinian",
  "Lena",
  "Leonie",
  "Leyla",
  "Lukas",
  "Magdalena",
  "Manuel",
  "Maria",
  "Marie-Luise",
  "Markus",
  "Maximiliane",
  "Michael",
  "Moritz",
  "Noah",
  "Özlem",
  "Paula",
  "Rafael",
  "Raphael",
  "Renée",
  "Sebastian",
  "Sophie",
  "Sören",
  "Stefanie",
  "Theresa",
  "Tobias",
  "Ursula",
  "Valentin",
  "Vroni",
  "Wolfgang",
  "Xaver",
  "Zoë",
] as const;

const NACHNAMEN = [
  "Müller",
  "Mueller",
  "Muller",
  "Maier",
  "Meier",
  "Mayer",
  "Huber",
  "Schmid",
  "Schneider",
  "Fischer",
  "Weiß",
  "Weiss",
  "Groß",
  "Gross",
  "Strauß",
  "Schäfer",
  "Schaefer",
  "Böhm",
  "Boehm",
  "Hübner",
  "Huebner",
  "Öztürk",
  "Fuß",
  "Wagner",
  "Becker",
  "Hoffmann",
  "Obermeier",
  "Kaltenbrunner",
  "Wimmer-Grasegger",
  "Reindl",
  "Steinberger",
  "Brandstätter",
  "Lechner",
  "Pöschl",
  "Grünwald",
  "Eßer",
  "Dąbrowski",
  "Nørgaard",
  "Ångström",
  "Çelik",
  "Hohenzollern-Sigmaringen",
  "von Hohenzollern-Sigmaringen",
  "Freifrau von Thurn und Taxis-Lichtenstein",
] as const;

const ROLES: readonly LqMemberRole[] = [
  "mitglied",
  "mitglied",
  "mitglied",
  "mitglied",
  "mitglied",
  "mitglied",
  "mitglied",
  "fördermitglied",
  "fördermitglied",
  "helfer",
  "vorstand",
  "kassenwart",
  "schriftfuehrer",
];

/**
 * The board, by member index: seven Vorstand, one Kassenwart:in and one
 * Schriftführer:in, as a Verein of 2,000 has them. ROLES gave each board
 * role one slot in thirteen, about 150 Kassenwarte. A board
 * role the draw lands on elsewhere becomes „mitglied“; the draw stays.
 */
const BOARD: Readonly<Record<number, LqMemberRole>> = {
  0: "vorstand",
  7: "kassenwart",
  19: "schriftfuehrer",
  42: "vorstand",
  131: "vorstand",
  388: "vorstand",
  745: "vorstand",
  1203: "vorstand",
  1717: "vorstand",
};
const BOARD_ROLES: ReadonlySet<LqMemberRole> = new Set([
  "vorstand",
  "kassenwart",
  "schriftfuehrer",
]);

const MAIL_DOMAINS = ["example.org", "example.com", "example.net"] as const;

/** Bundesnetzagentur drama ranges: never a real subscriber. */
const DRAMA_RANGES = [
  "089 99998",
  "030 23125",
  "040 66969",
  "069 90009",
] as const;

/** Spend a draw without using it: the stream keeps its order. */
function keepDraw<T>(_drawn: unknown, value: T): T {
  return value;
}

/**
 * What each Auslage is and the Kategorie it books into, as a pair: a
 * Kategorie picked apart from the Bezeichnung showed „Gaffer-Tape“ and
 * „Hüpfburg-Miete“ under „Kategorie: Bewirtung“.
 */
const KATEGORIE_OF: Record<
  (typeof AUSLAGEN_BEZEICHNUNGEN)[number],
  (typeof KATEGORIEN_AUSGABE)[number]
> = {
  "Kaffee und Kuchen fürs Sommerfest": "Bewirtung",
  Druckerpatronen: "Bürobedarf",
  "Getränke Mitgliederversammlung": "Bewirtung",
  "Blumen für die Jubilarin": "Veranstaltungen",
  "Saalmiete Probenwochenende": "Raumkosten",
  "Porto Einladungen": "Porto",
  "Bastelmaterial Kinderferienprogramm": "Material",
  "Fahrtkosten Landesverbandstreffen": "Reisekosten",
  "Gaffer-Tape und Kabelbinder": "Material",
  "Brezn und Weißwürste für den Frühschoppen": "Bewirtung",
  "Ersatzschlüssel Vereinsheim": "Raumkosten",
  "Müllsäcke und Handschuhe Isar-Ramadama": "Material",
  "Notenständer (gebraucht)": "Material",
  "Hüpfburg-Miete Straßenfest": "Veranstaltungen",
  "Kopien Programmheft": "Bürobedarf",
  "Lebensmittel Grillfest": "Bewirtung",
  "Bargeld-Einzahlung Kassenautomat": "Bankgebühren",
  "Bühnenbeleuchtung Leihgebühr": "Veranstaltungen",
};

/**
 * The Projekt an Auslage belongs to, by what it is: a Projekt drawn apart
 * from the Bezeichnung put „Hüpfburg-Miete Straßenfest“ under
 * „Projekt: Kinderferienprogramm“. Most things belong to
 * no Projekt.
 */
const PROJEKT_OF: Record<
  (typeof AUSLAGEN_BEZEICHNUNGEN)[number],
  (typeof PROJEKTE)[number]
> = {
  "Kaffee und Kuchen fürs Sommerfest": "Sommerfest 2026",
  Druckerpatronen: null,
  "Getränke Mitgliederversammlung": null,
  "Blumen für die Jubilarin": null,
  "Saalmiete Probenwochenende": null,
  "Porto Einladungen": "Jubiläum 50 Jahre",
  "Bastelmaterial Kinderferienprogramm": "Kinderferienprogramm",
  "Fahrtkosten Landesverbandstreffen": null,
  "Gaffer-Tape und Kabelbinder": null,
  "Brezn und Weißwürste für den Frühschoppen": "Sommerfest 2026",
  "Ersatzschlüssel Vereinsheim": null,
  "Müllsäcke und Handschuhe Isar-Ramadama": "Isar-Ramadama",
  "Notenständer (gebraucht)": null,
  "Hüpfburg-Miete Straßenfest": null,
  "Kopien Programmheft": "Jubiläum 50 Jahre",
  "Lebensmittel Grillfest": "Sommerfest 2026",
  "Bargeld-Einzahlung Kassenautomat": null,
  "Bühnenbeleuchtung Leihgebühr": "Jubiläum 50 Jahre",
};

const AUSLAGEN_BEZEICHNUNGEN = [
  "Kaffee und Kuchen fürs Sommerfest",
  "Druckerpatronen",
  "Getränke Mitgliederversammlung",
  "Blumen für die Jubilarin",
  "Saalmiete Probenwochenende",
  "Porto Einladungen",
  "Bastelmaterial Kinderferienprogramm",
  "Fahrtkosten Landesverbandstreffen",
  "Gaffer-Tape und Kabelbinder",
  "Brezn und Weißwürste für den Frühschoppen",
  "Ersatzschlüssel Vereinsheim",
  "Müllsäcke und Handschuhe Isar-Ramadama",
  "Notenständer (gebraucht)",
  "Hüpfburg-Miete Straßenfest",
  "Kopien Programmheft",
  "Lebensmittel Grillfest",
  // In place of „Streusalz Wintereinsatz“: one title books into
  // Bankgebühren, so every Ausgabe-Kategorie occurs and the inbox keeps
  // its eight (the enum's searchable form). Same slot, so
  // the draws stay.
  "Bargeld-Einzahlung Kassenautomat",
  "Bühnenbeleuchtung Leihgebühr",
] as const;

const WOFUER = [
  "Sommerfest",
  "Mitgliederversammlung",
  "Kinderferienprogramm",
  "Isar-Ramadama",
  "Probenwochenende",
  "Straßenfest Wolkenstein",
  "Weihnachtsmarkt-Stand",
  "Jubiläum 50 Jahre",
  null,
  null,
] as const;

const KATEGORIEN_AUSGABE = [
  "Bürobedarf",
  "Veranstaltungen",
  "Bewirtung",
  "Reisekosten",
  "Raumkosten",
  "Porto",
  "Material",
  "Bankgebühren",
] as const;

const KATEGORIEN_EINNAHME = [
  "Eintritt",
  "Getränkeverkauf",
  "Zuschuss Stadt",
  "Sponsoring",
  "Kursgebühren",
] as const;

const PROJEKTE = [
  "Sommerfest 2026",
  "Kinderferienprogramm",
  "Isar-Ramadama",
  "Jubiläum 50 Jahre",
  null,
] as const;

const EXTERNE = [
  "Getränke Huber GmbH",
  "Bäckerei Schmalzl",
  "Druckerei Weiß & Söhne",
  "Hausmeisterservice Öztürk",
  "Metzgerei Fuß",
  "Café Grünwald",
] as const;

const ZWECKBINDUNGEN = [
  "Für die Anschaffung eines neuen Lastenrads für den Gemeinschaftsgarten am Wolkensteiner Anger, einschließlich Regenplane und Schloss",
  "Zweckgebunden für das Kinderferienprogramm in den Sommerferien, insbesondere Eintrittsgelder und Brotzeit für die Ausflüge",
  "Für die Instandsetzung der Streuobstwiese hinter dem Vereinsheim (Baumschnitt, Nistkästen, Bänke)",
  "Für das Jubiläumsfest „50 Jahre Wolkenstein“ mit Blasmusik, Kinderprogramm und Ehrung langjähriger Mitglieder",
] as const;

const KUNDEN = [
  "Stadtwerke Wolkenstein",
  "Pfarrei St. Korbinian",
  "Gasthof Zur Post",
  "Grundschule am Anger",
  "Kulturreferat der Stadt",
  "Müller & Mueller Steuerberatung",
  "Bürgerstiftung Isartal",
  "Seniorenzentrum Sonnenhof",
] as const;

const RECHNUNG_BEZEICHNUNGEN = [
  "Standgebühr Weihnachtsmarkt",
  "Workshop Upcycling",
  "Saalvermietung",
  "Catering Sommerempfang",
  "Leihgebühr Bühne",
  "Kursgebühr Yoga im Park",
] as const;

const FILE_STEMS = [
  "Beleg",
  "Rechnung",
  "Quittung",
  "Kassenbon",
  "Kontoauszug",
  "Spendenquittung",
  "Scan",
  "IMG",
] as const;

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const DAY_MS = 86_400_000;

/**
 * A day of `year`. In the year of `until` it never passes `until`: the
 * drawn day of the year is mapped proportionally into [1 Jan, until], so
 * the draws (month, then day) stay as they were and every later value of
 * the fixture is unchanged.
 */
function randomDate(rng: Rng, year: number, until?: string): string {
  const m = rng.int(1, 12);
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const d = rng.int(1, days);
  if (!until || Number(until.slice(0, 4)) !== year) return iso(year, m, d);
  const start = Date.UTC(year, 0, 1);
  const yearDays = (Date.UTC(year + 1, 0, 1) - start) / DAY_MS;
  const drawn = (Date.UTC(year, m - 1, d) - start) / DAY_MS;
  const last = (Date.parse(`${until}T00:00:00Z`) - start) / DAY_MS;
  const mapped = Math.floor((drawn * (last + 1)) / yearDays);
  return new Date(start + mapped * DAY_MS).toISOString().slice(0, 10);
}

/**
 * A UTC timestamp on `date`, between 06:00 and 21:59 UTC: the same day in
 * Berlin too (22:00 UTC is already tomorrow there in winter), so a row
 * submitted „today“ never reads as tomorrow (29.10.2026 beside a today of 28.10.2026). The drawn hour (6 to 23) is mapped into 6 to 21,
 * so the draws stay.
 */
function randomTimestamp(rng: Rng, date: string): string {
  const h = String(6 + Math.floor(((rng.int(6, 23) - 6) * 16) / 18)).padStart(
    2,
    "0",
  );
  const min = String(rng.int(0, 59)).padStart(2, "0");
  return `${date}T${h}:${min}:00.000Z`;
}

/** Plausible receipt amounts: mostly small, some round, a few large. */
function randomCents(rng: Rng, max = 48_000): number {
  if (rng.chance(0.15)) return rng.int(1, 40) * 500;
  if (rng.chance(0.1)) return rng.int(1, Math.floor(max / 100)) * 100;
  return rng.int(150, max);
}

function mailLocal(s: string): string {
  return s
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

function businessIdFactory(firstSeq: number) {
  const counters = new Map<string, number>();
  return (prefix: string, year: number) => {
    const key = `${prefix}-${year}`;
    const n = (counters.get(key) ?? firstSeq - 1) + 1;
    counters.set(key, n);
    return `${prefix}-${year}-${String(n).padStart(3, "0")}`;
  };
}

/** The scope year and the two before it: where the year offers point. */
function yearOf(rng: Rng, year: number): number {
  const r = rng.next();
  return r < 0.6 ? year : r < 0.85 ? year - 1 : year - 2;
}

export function largeVerein(options: LargeVereinOptions = {}): LargeVerein {
  const seed = options.seed ?? LARGE_VEREIN_SEED;
  const year = options.year ?? LARGE_VEREIN_YEAR;
  const rng = createRng(seed);
  const today = options.today ?? `${year}${LARGE_VEREIN_TODAY.slice(4)}`;
  const nextId = businessIdFactory(options.firstSeq ?? 1);
  const phones = new Set<string>();

  const members: LqMember[] = [];
  for (let i = 0; i < (options.members ?? 2000); i++) {
    const vorname = rng.pick(VORNAMEN);
    const nachname = rng.pick(NACHNAMEN);
    const eintrittsJahr = rng.int(year - 30, year);
    const eintrittsDatum = randomDate(rng, eintrittsJahr, today);
    const board = BOARD[i];
    // A board member has not left; the draws stay either way.
    const drawnAusgetreten = rng.chance(0.12) && eintrittsJahr < year;
    const drawnAustritt = drawnAusgetreten
      ? randomDate(rng, rng.int(eintrittsJahr + 1, year), today)
      : null;
    const austrittsDatum = board ? null : drawnAustritt;
    const status: LqMember["status"] =
      austrittsDatum !== null && austrittsDatum < `${year}-12-31`
        ? "ausgetreten"
        : "aktiv";
    const beitragExempt = rng.chance(0.06);
    const beitrag: LqBeitragState = beitragExempt
      ? "befreit"
      : rng.pick([
          "bezahlt",
          "bezahlt",
          "bezahlt",
          "offen",
          "ueberfaellig",
        ] as const);
    let telefon: string | null = null;
    if (rng.chance(0.7)) {
      do {
        telefon = `${rng.pick(DRAMA_RANGES)} ${String(rng.int(0, 999)).padStart(3, "0")}`;
      } while (phones.has(telefon) && phones.size < DRAMA_RANGES.length * 1000);
      phones.add(telefon);
    }
    members.push({
      id: rng.uuid(),
      vorname,
      nachname,
      name: `${vorname} ${nachname}`,
      email: rng.chance(0.85)
        ? `${mailLocal(vorname)}.${mailLocal(nachname)}${rng.chance(0.3) ? rng.int(1, 99) : ""}@${rng.pick(MAIL_DOMAINS)}`
        : null,
      telefon,
      role: ((drawn: LqMemberRole) =>
        board ?? (BOARD_ROLES.has(drawn) ? "mitglied" : drawn))(
        rng.pick(ROLES),
      ),
      eintrittsDatum,
      austrittsDatum,
      status,
      beitragExempt,
      beitrag,
      offenCents: beitrag === "offen" || beitrag === "ueberfaellig" ? 6_900 : 0,
    });
  }

  const auslagen: LqAuslage[] = [];
  for (let i = 0; i < (options.auslagen ?? 1500); i++) {
    const y = yearOf(rng, year);
    const rechnungsdatum = randomDate(rng, y, today);
    const byMember = members.length > 0 && rng.chance(0.85);
    const member = byMember ? rng.pick(members) : null;
    const externName = member ? null : rng.pick(EXTERNE);
    // Assigned where it is drawn, so the rng order (and every other value)
    // stays as it was.
    let bezeichnung: (typeof AUSLAGEN_BEZEICHNUNGEN)[number];
    auslagen.push({
      id: rng.uuid(),
      businessId: nextId("AUS", y),
      submittedAt: randomTimestamp(rng, rechnungsdatum),
      rechnungsdatum,
      bezeichnung: (bezeichnung = rng.pick(AUSLAGEN_BEZEICHNUNGEN)),
      wofuer: rng.pick(WOFUER),
      betragCents: randomCents(rng),
      bezahltVonKind: member ? "member" : "extern",
      bezahltVonMemberId: member?.id ?? null,
      externName,
      bezahltVonDisplay: member ? member.name : externName!,
      status: rng.pick(["offen", "offen", "geprueft", "abgelehnt"] as const),
      belegFehlt: rng.chance(0.12),
      // The Kategorie follows the Bezeichnung; the draw stays, so every
      // later value of the fixture is unchanged.
      kategorie: keepDraw(
        rng.pick(KATEGORIEN_AUSGABE),
        KATEGORIE_OF[bezeichnung],
      ),
      // The Projekt follows the Bezeichnung too; the draw stays.
      projekt: keepDraw(rng.pick(PROJEKTE), PROJEKT_OF[bezeichnung]),
    });
  }

  const feed: LqFeedRow[] = [];
  for (let i = 0; i < (options.feed ?? 5000); i++) {
    const y = yearOf(rng, year);
    const kind = rng.pick([
      "ausgabe",
      "ausgabe",
      "einnahme",
      "spende",
    ] as const);
    const datum = randomDate(rng, y, today);
    const prefix = kind === "ausgabe" ? "A" : kind === "einnahme" ? "E" : "S";
    const person = members.length > 0 ? rng.pick(members) : null;
    const spende = kind === "spende";
    let titel: string;
    feed.push({
      id: rng.uuid(),
      kind,
      businessId: nextId(prefix, y),
      datum,
      betragCents: spende ? rng.int(1, 40) * 1_000 : randomCents(rng, 250_000),
      bezeichnung: (titel =
        kind === "ausgabe"
          ? rng.pick(AUSLAGEN_BEZEICHNUNGEN)
          : kind === "einnahme"
            ? rng.pick(KATEGORIEN_EINNAHME)
            : "Spende"),
      payer:
        kind === "einnahme"
          ? rng.pick(KUNDEN)
          : person && rng.chance(0.8)
            ? person.name
            : rng.pick(EXTERNE),
      // An Ausgabe books into its title's Kategorie, an Einnahme's title IS
      // its Kategorie; the draws stay, as above.
      kategorie: spende
        ? "Spenden"
        : kind === "ausgabe"
          ? keepDraw(
              rng.pick(KATEGORIEN_AUSGABE),
              KATEGORIE_OF[titel as (typeof AUSLAGEN_BEZEICHNUNGEN)[number]],
            )
          : keepDraw(rng.pick(KATEGORIEN_EINNAHME), titel),
      sphere: rng.pick([
        "ideeller",
        "ideeller",
        "zweckbetrieb",
        "vermoegen",
        "wirtschaftlich",
      ] as const),
      zweckbindung: spende && rng.chance(0.4) ? rng.pick(ZWECKBINDUNGEN) : null,
      // A Spende has no Beleg-Status (its proof is the Zuwendungsbestätigung):
      // never „Beleg fehlt“, so the feed's honesty hint is true.
      belegFehlt: rng.chance(0.08) && !spende,
    });
  }

  const invoices: LqInvoice[] = [];
  for (let i = 0; i < (options.invoices ?? 600); i++) {
    const y = yearOf(rng, year);
    const rechnungsdatum = randomDate(rng, y, today);
    const due = new Date(`${rechnungsdatum}T12:00:00Z`);
    due.setUTCDate(due.getUTCDate() + 14);
    invoices.push({
      id: rng.uuid(),
      businessId: nextId("RE", y),
      customerName: rng.pick(KUNDEN),
      bezeichnung: rng.pick(RECHNUNG_BEZEICHNUNGEN),
      bruttoCents: randomCents(rng, 400_000),
      rechnungsdatum,
      faelligkeitsDatum: due.toISOString().slice(0, 10),
      status: rng.pick([
        "bezahlt",
        "bezahlt",
        "offen",
        "ueberfaellig",
      ] as const),
    });
  }

  const files: LqFile[] = [];
  for (let i = 0; i < (options.files ?? 1200); i++) {
    const date = randomDate(rng, yearOf(rng, year), today);
    const image = rng.chance(0.35);
    const stem = rng.pick(FILE_STEMS);
    files.push({
      id: rng.uuid(),
      originalFilename: image
        ? `${stem}_${date.replaceAll("-", "")}_${rng.int(1000, 9999)}.${rng.chance(0.7) ? "jpg" : "png"}`
        : `${stem} ${rng.pick(AUSLAGEN_BEZEICHNUNGEN)} ${date.slice(0, 7)}.pdf`,
      mimeType: image
        ? rng.chance(0.7)
          ? "image/jpeg"
          : "image/png"
        : "application/pdf",
      uploadedAt: randomTimestamp(rng, date),
      linkedKind: rng.pick([
        "ausgabe",
        "ausgabe",
        "einnahme",
        "spende",
        "auslage",
        null,
      ] as const),
      byteSize: rng.int(40_000, 4_000_000),
    });
  }

  return { seed, year, members, auslagen, feed, invoices, files };
}
