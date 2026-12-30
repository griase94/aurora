/**
 * `catalog.json`: what `aurora-skills choose` and `aurora-skills component`
 * read in an app. The hand-written decision tables (packages/svelte/choose)
 * beside a short record of every component a consumer can import: when to use
 * it, when not, what to use instead. No props and no examples; those stay in
 * `kit.json`.
 *
 * `tableProblems` is the guard packages/svelte/choose/README.md describes.
 * tests/unit/kit-choose.test.ts and `pnpm kit:gen` both run it.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  firstSentence,
  isPublicComponent,
  publicFacts,
  publicNames,
  type ComponentFacts,
  type EmitOptions,
} from "./kit-index.js";
import { packageFacts } from "./kit-package.js";
import { publicSentence } from "./public-voice.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

/** The folder of the decision tables. */
export const TABLES_DIR = join(REPO, "packages/svelte/choose");

/** The longest `note` or `why` of a row. */
export const SENTENCE_MAX = 200;

export interface CountRange {
  min?: number;
  max?: number;
}

/** What a row asks of one question: an answer key, any of several, or a count's range. */
export type Condition = string | string[] | CountRange;

export interface TableQuestion {
  id: string;
  ask: string;
  /** Answer key → what it means. A `count` question has none. */
  answers?: Record<string, string>;
  kind?: "count";
}

export interface TableRow {
  when: Record<string, Condition>;
  use: string;
  props?: Record<string, string | number | boolean>;
  note?: string;
  why?: string;
}

export interface DecisionTable {
  id: string;
  title: string;
  job: string;
  words: string[];
  /** Phrases in which one of the `words` means something else. */
  except?: string[];
  questions: TableQuestion[];
  rows: TableRow[];
}

/** Every decision table of a folder, by file name. */
export function readTables(dir: string = TABLES_DIR): DecisionTable[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
}

/** One answer per question: an answer key, or a number for a `count` question. */
type Case = Record<string, string | number>;

const isRange = (c: Condition): c is CountRange =>
  typeof c === "object" && !Array.isArray(c);

function fits(row: TableRow, answers: Case): boolean {
  return Object.entries(row.when).every(([id, want]) => {
    const got = answers[id];
    if (isRange(want))
      return (
        typeof got === "number" &&
        got >= (want.min ?? -Infinity) &&
        got <= (want.max ?? Infinity)
      );
    return (Array.isArray(want) ? want : [want]).includes(String(got));
  });
}

/**
 * The answers worth trying for a question. A count is cut at every `min` and
 * `max` the rows use; the first number of each interval stands for it.
 */
function domain(q: TableQuestion, rows: TableRow[]): (string | number)[] {
  if (q.kind !== "count") return Object.keys(q.answers ?? {});
  const starts = new Set([1]);
  for (const row of rows) {
    const want = row.when[q.id];
    if (want === undefined || !isRange(want)) continue;
    if (want.min !== undefined) starts.add(want.min);
    if (want.max !== undefined) starts.add(want.max + 1);
  }
  return [...starts].filter((n) => n >= 1).sort((a, b) => a - b);
}

/** The words of a term, lower case, a plural `s` dropped, as `choose` reads them. */
const wordsOf = (term: string): string[] =>
  (term.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map((w) =>
    w.replace(/(?<=..)(?<!s)s$/, ""),
  );

/** A case in words, for a problem line: `does=value, count=13 or more`. */
function caseText(c: Case, domains: Map<string, (string | number)[]>): string {
  const parts = Object.entries(c).map(([id, v]) => {
    if (typeof v === "string") return `${id}=${v}`;
    const starts = domains.get(id) ?? [];
    const next = starts[starts.indexOf(v) + 1];
    if (next === undefined) return `${id}=${v} or more`;
    return next === Number(v) + 1
      ? `${id}=${v}`
      : `${id}=${v} to ${Number(next) - 1}`;
  });
  return parts.length ? parts.join(", ") : "every case";
}

/**
 * Whether a count's condition is one: `min`, `max` or both, whole numbers in
 * order. Any other key would be ignored, and the row would fit every count.
 */
function soundRange(range: CountRange | null): boolean {
  const entries = Object.entries(range ?? {});
  return (
    entries.length > 0 &&
    entries.every(
      ([key, n]) => (key === "min" || key === "max") && Number.isInteger(n),
    ) &&
    (range?.min ?? -Infinity) <= (range?.max ?? Infinity)
  );
}

/** The ids that come more than once, each named once. */
const repeated = (ids: string[]) => [
  ...new Set(ids.filter((id, i) => ids.indexOf(id) !== i)),
];

/** The rows and answers that name something the table does not define. */
function referenceProblems(table: DecisionTable): string[] {
  const out = repeated(table.questions.map((q) => q.id)).map(
    (id) => `${table.id}: the question "${id}" is defined more than once`,
  );
  const questions = new Map(table.questions.map((q) => [q.id, q]));
  const used = new Set<string>();
  table.rows.forEach((row, i) => {
    const at = `${table.id} row ${i + 1} (${row.use})`;
    for (const [id, want] of Object.entries(row.when)) {
      const q = questions.get(id);
      if (!q) {
        out.push(`${at}: question "${id}" is not defined`);
        continue;
      }
      used.add(id);
      if (q.kind === "count") {
        if (!isRange(want))
          out.push(`${at}: "${id}" is a count and takes { min, max }`);
        else if (!soundRange(want))
          out.push(
            `${at}: "${id}" takes min, max or both, whole numbers with min <= max, not ${JSON.stringify(want)}`,
          );
        continue;
      }
      const keys = isRange(want)
        ? [JSON.stringify(want)]
        : Array.isArray(want)
          ? want
          : [want];
      for (const key of keys)
        if (!Object.hasOwn(q.answers ?? {}, key))
          out.push(`${at}: "${id}" has no answer "${key}"`);
    }
  });
  for (const q of table.questions)
    if (!used.has(q.id)) out.push(`${table.id}: no row uses "${q.id}"`);
  return out;
}

/** Rows no case reaches, and cases that reach no row. */
function coverageProblems(table: DecisionTable): string[] {
  const domains = new Map(
    table.questions.map((q) => [q.id, domain(q, table.rows)]),
  );
  let cases: Case[] = [{}];
  for (const [id, answers] of domains)
    cases = cases.flatMap((c) => answers.map((a) => ({ ...c, [id]: a })));

  const reached = new Set<number>();
  const holes: Case[] = [];
  for (const c of cases) {
    const hit = table.rows.findIndex((row) => fits(row, c));
    if (hit < 0) holes.push(c);
    else reached.add(hit);
  }

  const out = table.rows.flatMap((row, i) =>
    reached.has(i)
      ? []
      : [
          `${table.id} row ${i + 1} (${row.use}): never reached, no case is left for it`,
        ],
  );

  // One line per gap, not per case: a question is left out of the line when
  // every answer to it falls into the same gap.
  const covers = (part: Case, c: Case) =>
    Object.entries(part).every(([id, v]) => c[id] === v);
  const size = (part: Case) =>
    [...domains].reduce(
      (n, [id, answers]) => (id in part ? n : n * answers.length),
      1,
    );
  const gaps: Case[] = [];
  for (const hole of holes) {
    if (gaps.some((g) => covers(g, hole))) continue;
    let gap = hole;
    for (const id of domains.keys()) {
      const { [id]: _dropped, ...wider } = gap;
      if (holes.filter((h) => covers(wider, h)).length === size(wider))
        gap = wider;
    }
    gaps.push(gap);
  }
  for (const gap of gaps)
    out.push(`${table.id}: no row fits ${caseText(gap, domains)}`);
  return out;
}

/**
 * Why a prop, or the value it is given, is not for new code; undefined when it
 * is. A prop's `@deprecated` tag reaches the facts as the opening of its
 * description (`deprecatedNote` in kit-index.ts).
 */
function deprecation(
  prop: ComponentFacts["props"][number],
  value?: string,
): string | undefined {
  if (/^Deprecated[.:]/.test(prop.description ?? ""))
    return `the prop "${prop.name}" is deprecated`;
  const instead =
    value === undefined ? undefined : prop.deprecatedValues?.[value];
  return instead === undefined
    ? undefined
    : `${prop.name}="${value}" is deprecated, use "${instead}"`;
}

/**
 * The deprecated props and values a row's note names in code (`name` or
 * `name="value"`). Code that is no prop of the component is left alone.
 */
function noteProblems(row: TableRow, at: string, c: ComponentFacts): string[] {
  return [...(row.note ?? "").matchAll(/`([\w-]+)(?:="([^"`]*)")?`/g)].flatMap(
    ([, name, value]) => {
      const prop = c.props.find((p) => p.name === name);
      const old = prop && deprecation(prop, value);
      return old ? [`${at}: in the note, ${old}`] : [];
    },
  );
}

/** What is wrong with the component and props a row names. */
function useProblems(
  row: TableRow,
  at: string,
  byName: Map<string, ComponentFacts>,
): string[] {
  const c = byName.get(row.use);
  if (!c) return [`${at}: ${row.use} is not in the index`];
  if (c.deprecated || c.status === "deprecated")
    return [`${at}: ${row.use} is deprecated`];
  const props = Object.entries(row.props ?? {}).flatMap(([name, value]) => {
    const prop = c.props.find((p) => p.name === name);
    if (!prop) return [`${at}: ${row.use} has no prop "${name}"`];
    const old = deprecation(prop, String(value));
    if (old) return [`${at}: ${old}`];
    if (prop.values?.length && !prop.values.includes(String(value)))
      return [
        `${at}: ${name}="${value}" is not one of ${prop.values.join(", ")}`,
      ];
    return [];
  });
  return [...props, ...noteProblems(row, at, c)];
}

/** The specifier app code imports a component from; a pattern page has none. */
export const entryOf = (c: { importLine?: string }): string | undefined =>
  /from\s+["']([^"']+)["']/.exec(c.importLine ?? "")?.[1];

/** What the catalogue lists: public and importable. A row leads nowhere else. */
export const inCatalogue = (c: ComponentFacts): boolean =>
  isPublicComponent(c) && !!entryOf(c);

/**
 * Everything wrong with the tables, one line per problem. `components` is the
 * index a consumer gets (`inCatalogue`): a row must not lead to a component it
 * cannot import.
 */
export function tableProblems(
  tables: DecisionTable[],
  components: ComponentFacts[],
): string[] {
  const byName = new Map(components.map((c) => [c.name, c]));
  const claimed = new Map<string, string>();
  const twice = repeated(tables.map((t) => t.id)).map(
    (id) => `${id}: more than one table has this id`,
  );
  const perTable = tables.flatMap((table) => {
    const out: string[] = [];
    for (const word of table.words) {
      const key = word.toLowerCase();
      const owner = claimed.get(key);
      if (owner === undefined) claimed.set(key, table.id);
      else if (owner !== table.id)
        out.push(`${table.id}: the word "${word}" belongs to ${owner} already`);
    }
    const own = table.words.map(wordsOf);
    for (const phrase of table.except ?? []) {
      const parts = wordsOf(phrase);
      // Longer than a word of the table, with that word whole inside it.
      const around = own.some(
        (word) =>
          parts.length > word.length && word.every((w) => parts.includes(w)),
      );
      if (!around || own.some((word) => word.join(" ") === parts.join(" ")))
        out.push(
          `${table.id}: "${phrase}" under except is no phrase around one of the table's words`,
        );
    }
    table.rows.forEach((row, i) => {
      const at = `${table.id} row ${i + 1} (${row.use})`;
      out.push(...useProblems(row, at, byName));
      if (!row.why?.trim()) out.push(`${at}: has no why`);
      for (const field of ["note", "why"] as const)
        if ((row[field]?.length ?? 0) > SENTENCE_MAX)
          out.push(`${at}: ${field} is longer than ${SENTENCE_MAX} characters`);
    });
    // A row with an undefined question or answer never fits, so what it leaves
    // uncovered says nothing until the reference is right.
    const references = referenceProblems(table);
    return [
      ...out,
      ...references,
      ...(references.some((p) => !p.includes(": no row uses "))
        ? []
        : coverageProblems(table)),
    ];
  });
  return [...twice, ...perTable];
}

/**
 * What a deprecated component's own source says to use: the first two
 * sentences of the `@deprecated` note that opens its script.
 */
export function deprecationNote(source: string | null): string {
  const file = source ? join(REPO, source) : "";
  if (!file.endsWith(".svelte") || !existsSync(file)) return "";
  const note =
    /<script\b[^>]*>\s*\/\*\*(?:(?!\*\/)[\s\S])*?@deprecated\b((?:(?!\*\/)[\s\S])*)\*\//.exec(
      readFileSync(file, "utf8"),
    )?.[1];
  if (!note) return "";
  const text = note
    .replace(/^\s*\*\s?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  const first = firstSentence(text);
  const second = firstSentence(text.slice(first.length).trim());
  return publicSentence(`${first} ${second}`.trim());
}

export interface CatalogComponent {
  name: string;
  /** The specifier app code imports it from (`@aurora/svelte/tabs`). */
  entry: string;
  group: string;
  status: string;
  purpose: string;
  useWhen: string[];
  notFor: string[];
  instead: { when: string; use: string; targets: string[] }[];
  ask: { question: string; decides: string }[];
  alsoCalled: string[];
  /** The tables with a row that leads to it. */
  clusters: string[];
  /** Set on a deprecated component: what to use instead. */
  deprecated?: string;
  /** The docs id of its page, as kit.json's `docsId`. */
  page?: string;
}

export interface CatalogIndex {
  schemaVersion: 1;
  package: { name: string; version: string };
  components: CatalogComponent[];
  clusters: DecisionTable[];
}

/** A link to a component's Markdown page reads as its name: a terminal has no link. */
const unlinked = (s: string) =>
  s.replace(/\[([A-Z]\w*)\]\([^)]*\/c\/[\w-]+\.md\)/g, "`$1`");

/**
 * The catalogue. It is a consumer's file in every build, so it always lists
 * what the public `kit.json` lists, in the same words (`publicFacts`), but for
 * what has no entry: a pattern is a page to read, not a part to import.
 */
export function catalogIndex(
  components: ComponentFacts[],
  tables: DecisionTable[],
  opts: EmitOptions = {},
): CatalogIndex {
  const emit: EmitOptions = {
    ...opts,
    known: opts.known ?? publicNames(components),
  };
  const { name, version } = packageFacts();
  return {
    schemaVersion: 1,
    package: { name, version },
    components: components.filter(isPublicComponent).flatMap((raw) => {
      const c = publicFacts(raw, emit);
      const entry = entryOf(c);
      if (!entry) return [];
      return {
        name: c.name,
        entry,
        group: c.group,
        status: c.status,
        purpose: unlinked(c.purpose ?? ""),
        useWhen: c.whenToUse.map(unlinked),
        notFor: c.whenNot.map(unlinked),
        instead: c.instead.map((i) => ({
          when: unlinked(i.when),
          use: unlinked(i.use),
          targets: i.targets,
        })),
        ask: c.ask.map((a) => ({
          question: unlinked(a.question),
          decides: unlinked(a.decides),
        })),
        alsoCalled: c.alsoCalled,
        clusters: tables
          .filter((t) => t.rows.some((r) => r.use === c.name))
          .map((t) => t.id),
        ...(c.status === "Deprecated"
          ? {
              deprecated:
                deprecationNote(raw.source) || "Do not use it in new code.",
            }
          : {}),
        ...(c.inHandbook && c.docsId ? { page: c.docsId } : {}),
      };
    }),
    clusters: tables,
  };
}
