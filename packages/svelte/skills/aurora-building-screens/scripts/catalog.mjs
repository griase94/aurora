#!/usr/bin/env node
/**
 * catalog: answers "which component for this?" from the installed Aurora's
 * `catalog.json`. Plain Node, no dependencies; it ships with the
 * aurora-building-screens skill and runs as two commands of the package's bin:
 *
 *   pnpm exec aurora-skills choose <words…> [--json]
 *   pnpm exec aurora-skills component <Name> [--json]
 *
 * `choose` prints the decision tables the words name (questions, then rows:
 * the first that fits wins) and the nearest components with when to use them,
 * whichever match better first. Words that name no table get the tables'
 * titles, never a guess.
 * `component` prints one component's card, the table rows that lead to it, and
 * from `kit.json` its import, its props with the values they take and one
 * example; the name may be a folder name (`segmented-control`), in any case.
 *
 * The catalogue is the app's (`node_modules/@aurora/svelte/catalog.json`
 * under the current directory), else the one of the package this script is in;
 * `kit.json` is the one beside it.
 * Exit codes: 0 done, 1 no such component or no catalogue, 2 a usage error or
 * a catalogue that cannot be read.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/** @typedef {string | string[] | { min?: number, max?: number }} Condition */
/** @typedef {{ when: Record<string, Condition>, use: string, props?: Record<string, unknown>, note?: string, why?: string }} Row */
/** @typedef {{ id: string, ask: string, answers?: Record<string, string>, kind?: string }} Question */
/** @typedef {{ id: string, title: string, job: string, words: string[], except?: string[], questions: Question[], rows: Row[] }} Cluster */
/** @typedef {{ name: string, entry: string, group: string, status: string, purpose: string, useWhen: string[], notFor: string[], instead: { when: string, use: string, targets: string[] }[], ask: { question: string, decides: string }[], alsoCalled: string[], clusters: string[], deprecated?: string, page?: string }} Component */
/** @typedef {{ schemaVersion: number, package: { name: string, version: string }, components: Component[], clusters: Cluster[] }} Catalog */
/** @typedef {{ name: string, type?: string, required?: boolean, bindable?: boolean, default?: string, values?: string[], description?: string }} Prop */
/** @typedef {{ name: string, props?: Prop[], inherits?: string[], propsType?: string, primitive?: { name: string, docs: string } }} Part */
/** @typedef {Omit<Part, "name"> & { importLine?: string, parts: Part[], example?: string }} Api */

const USAGE = `Usage: aurora-skills choose <words…> [--json]
       aurora-skills component <Name> [--json]

  choose      the decision tables and components that match the words
  component   one component: its import, when to use it, when not, the rows that
              lead to it, its props with their values, and an example
  --json      the same as JSON, every description in full`;

const MAX_CLUSTERS = 2;
const MAX_COMPONENTS = 5;
/**
 * The least a component must score to be offered. One word found only in its
 * sentences makes 3 at most, and half of a two-word name 2.5: neither says
 * the component is meant.
 */
const COMPONENT_FLOOR = 3.5;

/** Words that say nothing about the job; they would match every sentence. */
const STOP = new Set(
  "a an and are as at be by can do does for from has have how i in into is it its me my not of on one or our so some that the their them then there they this to use want we what when where which who with you your".split(
    " ",
  ),
);

// ── matching ────────────────────────────────────────────────────────────────

/** The words of a text, lower case, a plural `s` dropped. */
const words = (/** @type {string} */ text) =>
  (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map((w) =>
    w.length > 2 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w,
  );

/** The words to look for: without the stop words, unless nothing else is left. */
export function queryWords(/** @type {string} */ text) {
  const kept = (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (w) => !STOP.has(w),
  );
  return [...new Set(words(kept.length ? kept.join(" ") : text))];
}

/**
 * The words a request has for one table: without the phrases the table names
 * under `except`, where one of its words means something else ("tab" in "tab
 * bar"). The same word elsewhere in the request still counts.
 * @param {Cluster} t
 * @param {string} text
 */
export function tableQuery(t, text) {
  let left = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  for (const phrase of t.except ?? []) {
    const parts = words(phrase);
    for (let i = 0; i + parts.length <= left.length; i++)
      while (
        i + parts.length <= left.length &&
        parts.every((part, j) => words(left[i + j] ?? "")[0] === part)
      )
        left = [...left.slice(0, i), ...left.slice(i + parts.length)];
  }
  return queryWords(left.join(" "));
}

/** `SegmentedControl` as a person types it, in two words and in one. */
const nameTerms = (/** @type {string} */ name) => [
  name.replace(/([a-z0-9])([A-Z])/g, "$1 $2"),
  name,
];

/**
 * How well a word names one of the terms: 1 for a whole term, a half for one
 * of its two words, 0 for none. A term's stop words do not count.
 * @param {string} word
 * @param {string[]} terms
 */
const termHit = (word, terms) =>
  Math.max(
    0,
    ...terms.map((term) => {
      const parts = queryWords(term);
      return parts.includes(word) ? 1 / parts.length : 0;
    }),
  );

/** @param {string} word @param {string[]} texts */
const textHit = (word, texts) =>
  texts.some((t) => words(t).includes(word)) ? 1 : 0;

/** @param {Component} c @param {string[]} query */
export const scoreComponent = (c, query) =>
  query.reduce(
    (sum, w) =>
      sum +
      5 * termHit(w, nameTerms(c.name)) +
      4 * termHit(w, c.alsoCalled) +
      2 * textHit(w, [c.purpose]) +
      textHit(w, [...c.useWhen, ...c.instead.map((i) => i.when)]),
    0,
  );

/**
 * Whether the query has every word of a term, stop words aside: "ask before"
 * is in "ask before deleting", "ask" alone is not enough.
 * @param {string} term
 * @param {string[]} query
 */
const names = (term, query) =>
  queryWords(term).every((part) => query.includes(part));

/**
 * How well the query names a table: 4 for each of its `words` and for each
 * component a row uses, 2 for its title. A title is named by more than half
 * of its words; one alone ("page", "several") is in every other request. The
 * `job`, the questions and the answers do not count, for the same reason.
 * @param {Cluster} t
 * @param {string[]} query
 */
export function scoreCluster(t, query) {
  const title = queryWords(t.title);
  const inTitle = title.filter((w) => query.includes(w)).length;
  const uses = [...new Set(t.rows.map((r) => r.use))];
  return (
    4 * t.words.filter((term) => names(term, query)).length +
    4 *
      uses.filter((use) => nameTerms(use).some((term) => names(term, query)))
        .length +
    (inTitle * 2 > title.length ? 2 : 0)
  );
}

/**
 * The items that reach the floor, best first; the order they come in breaks a
 * tie.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => number} score
 * @param {number} floor
 */
const ranked = (items, score, floor) =>
  items
    .map((item) => ({ item, score: score(item) }))
    .filter((r) => r.score >= floor)
    .sort((a, b) => b.score - a.score);

/**
 * What the words lead to. `lead` says which part answers them, null when
 * neither does; next to leading components a table is only related. Without a
 * table, `titles` lists what there is to ask for.
 * @param {Catalog} catalog
 * @param {string} text
 */
export function choose(catalog, text) {
  const query = queryWords(text);
  const clusters = ranked(
    catalog.clusters,
    (t) => scoreCluster(t, tableQuery(t, text)),
    1,
  );
  const components = ranked(
    catalog.components,
    (c) => scoreComponent(c, query),
    COMPONENT_FLOOR,
  ).sort((a, b) => Number(!!a.item.deprecated) - Number(!!b.item.deprecated));
  const best = clusters[0]?.score ?? 0;
  const lead =
    (components[0]?.score ?? 0) > best
      ? "components"
      : clusters.length
        ? "clusters"
        : null;
  return {
    matched: lead !== null,
    lead,
    // A second table is only worth reading when it matches nearly as well.
    clusters: clusters
      .filter((r) => r.score * 2 >= best)
      .slice(0, MAX_CLUSTERS)
      .map((r) => r.item),
    components: components.slice(0, MAX_COMPONENTS).map((r) => r.item),
    titles: clusters.length ? [] : catalog.clusters.map((t) => t.title),
  };
}

const plain = (/** @type {string} */ s) =>
  s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const folderOf = (/** @type {Component} */ c) =>
  plain(c.entry.split("/").pop() ?? "");

/**
 * A component by its name or its folder's. A folder that holds several
 * components names none of them.
 * @param {Catalog} catalog
 * @param {string} name
 */
export function findComponent(catalog, name) {
  const key = plain(name.split("/").pop() ?? "");
  const byName = catalog.components.find((c) => plain(c.name) === key);
  if (byName) return byName;
  const inFolder = catalog.components.filter((c) => folderOf(c) === key);
  return inFolder.length === 1 ? inFolder[0] : undefined;
}

/** The words of a name: `SheetContent`, `Sheet.Content`, `sheet-content`. */
const nameWords = (/** @type {string} */ s) =>
  (s.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g) ?? []).map((w) =>
    w.toLowerCase(),
  );

/**
 * The component a name may be a part of: `SheetContent` and `Sheet.Content`
 * begin with the word `Sheet`, `Tablet` does not begin with the word `Table`.
 * The catalogue lists components, not their parts; the longest name that fits
 * wins.
 * @param {Catalog} catalog
 * @param {string} name
 */
export function partOf(catalog, name) {
  const asked = nameWords(name.split("/").pop() ?? "");
  return catalog.components
    .filter((c) => {
      const whole = nameWords(c.name);
      return (
        asked.length > whole.length && whole.every((w, i) => w === asked[i])
      );
    })
    .sort((a, b) => b.name.length - a.name.length)[0];
}

/** The edits that turn one word into the other. */
function distance(/** @type {string} */ a, /** @type {string} */ b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next.push(
        Math.min(
          (row[j] ?? 0) + 1,
          (next[j - 1] ?? 0) + 1,
          (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
        ),
      );
    row = next;
  }
  return row[b.length] ?? 0;
}

/**
 * The three names nearest to one that does not exist: by spelling, by what
 * else people call the component, or by its folder.
 * @param {Catalog} catalog
 * @param {string} name
 */
export function nearestNames(catalog, name) {
  const key = plain(name.split("/").pop() ?? "");
  return catalog.components
    .map((c) => ({
      name: c.name,
      far: Math.min(
        ...[c.name, ...c.alsoCalled].map((n) => distance(key, plain(n))),
        folderOf(c) === key ? 0 : Infinity,
      ),
    }))
    .sort((a, b) => a.far - b.far || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((r) => r.name);
}

// ── printing ────────────────────────────────────────────────────────────────

/** @param {string} id @param {Condition} want */
function condition(id, want) {
  if (typeof want === "string") return `${id} = ${want}`;
  if (Array.isArray(want)) return `${id} = ${want.join(" or ")}`;
  const { min, max } = want;
  if (min === undefined) return `${id} at most ${max}`;
  if (max === undefined) return `${id} at least ${min}`;
  return min === max ? `${id} = ${min}` : `${id} ${min} to ${max}`;
}

/** @param {Row} row @param {number} number */
function rowLines(row, number) {
  const when =
    Object.entries(row.when)
      .map(([id, want]) => condition(id, want))
      .join(", ") || "anything else";
  const props = Object.entries(row.props ?? {})
    .map(([k, v]) => (typeof v === "string" ? ` ${k}="${v}"` : ` ${k}={${v}}`))
    .join("");
  return [
    `  ${number}. ${when} → ${row.use}${props}`,
    ...(row.note ? [`     Note: ${row.note}`] : []),
    ...(row.why ? [`     Why: ${row.why}`] : []),
  ];
}

/** @param {Cluster} t */
const clusterLines = (t) => [
  `## ${t.title}`,
  t.job,
  "Answer the questions, then take the first row that fits. Ask the person what the task does not tell you.",
  "",
  "Questions",
  ...t.questions.flatMap((q) => [
    `  ${q.id}: ${q.ask}${q.kind === "count" ? " (a number)" : ""}`,
    ...Object.entries(q.answers ?? {}).map(
      ([key, says]) => `    ${key}: ${says}`,
    ),
  ]),
  "",
  "Rows",
  ...t.rows.flatMap((row, i) => rowLines(row, i + 1)),
  "",
];

/** @param {string} title @param {string[]} items */
const section = (title, items) =>
  items.length ? [`${title}:`, ...items.map((i) => `  - ${i}`)] : [];

/** @param {Component} c */
const headLines = (c) => [
  `${c.name} (${c.status}) from ${c.entry || "no public entry"}`,
  ...(c.purpose ? [c.purpose] : []),
  ...(c.deprecated ? [`Deprecated, use instead: ${c.deprecated}`] : []),
];

/**
 * What every answer ends on. The catalogue holds parts to import; what a
 * screen does with them (what stays pinned, the room in a form, how a dialog
 * closes) is a rule of the skill, and words for a rule find no part.
 */
export const NEXT =
  "Next: aurora-skills component <Name>. A rule of a screen (what stays pinned, the room in a form, how a dialog closes) is no component: 'The screen rules' in the skill aurora-building-screens. Nothing here does the job? Then build nothing yet: 'When the library falls short' in that skill comes first.";

/** What to do when nothing matched: the way out comes first. */
export const NOTHING =
  "Still nothing? Then the library may lack the part: before you build one, read 'When the library falls short' in the skill aurora-building-screens. A rule of a screen (what stays pinned, the room in a form, how a dialog closes) is no component: 'The screen rules' there.";

/** @param {ReturnType<typeof choose>} found @param {string} text */
function chooseLines(found, text) {
  const tables = found.clusters.flatMap(clusterLines);
  const components = found.components.length
    ? [
        "## Components",
        ...found.components.flatMap((c) => [
          ...headLines(c),
          ...section("Use when", c.useWhen.slice(0, 2)),
          ...section("Not for", c.notFor.slice(0, 2)),
          "",
        ]),
      ]
    : [];
  const none = `No ${found.matched ? "" : "component and no "}decision table matches "${text}". Ask once more in other words, or in those of a table's title:`;
  return [
    ...(found.lead === "components"
      ? [
          ...components,
          ...(tables.length
            ? [
                "Related tables: the components above match the words better. Where one of them has a row, the table says when it is the right one.",
                "",
                ...tables,
              ]
            : []),
        ]
      : [...tables, ...components]),
    ...(found.titles.length
      ? [none, ...found.titles.map((t) => `  - ${t}`), ""]
      : []),
    found.titles.length && !found.components.length ? NOTHING : NEXT,
  ];
}

/** The rows of each table that lead to a component, with their numbers. */
function rowsTo(/** @type {Catalog} */ catalog, /** @type {Component} */ c) {
  return catalog.clusters
    .map((t) => ({
      id: t.id,
      title: t.title,
      job: t.job,
      rows: t.rows
        .map((row, i) => ({ number: i + 1, ...row }))
        .filter((row) => row.use === c.name),
    }))
    .filter((t) => t.rows.length);
}

/** How long a prop's description gets on the card, whole sentences only. */
const BRIEF = 160;

/** The first sentence, and the ones after it while they fit. */
export function brief(/** @type {string} */ text) {
  const sentences =
    text.replace(/\s+/g, " ").match(/.+?[.!?](?= [A-Z`]| ?$)|.+$/g) ?? [];
  let kept = sentences[0] ?? "";
  for (const next of sentences.slice(1)) {
    if (kept.length + next.length > BRIEF) break;
    kept += next;
  }
  return kept.trim();
}

const OLD = /^deprecated\b[.:]?\s*/i;
const isOld = (/** @type {Prop} */ p) => OLD.test(p.description ?? "");

/** `loading (use \`pending\`)`: the name, and what the page says to do instead. */
function oldProp(/** @type {Prop} */ p) {
  const instead = brief((p.description ?? "").replace(OLD, ""));
  return instead ? `${p.name} (${instead.replace(/\.$/, "")})` : p.name;
}

/**
 * `size: "sm" | "md" = "md". What it does.` A prop with named values keeps
 * its whole description: that is where one of them is called an old name.
 */
function propLine(/** @type {Prop} */ p) {
  const marks = [p.required && "required", p.bindable && "bindable"].filter(
    Boolean,
  );
  const named = p.values?.length ? p.values : null;
  const takes = named
    ? named.map((v) => `"${v}"`).join(" | ")
    : (p.type ?? "unknown");
  const said = (p.description ?? "").replace(/\s+/g, " ").trim();
  return [
    `  - ${p.name}${marks.length ? ` (${marks.join(", ")})` : ""}: ${takes}`,
    p.default === undefined ? "" : ` = ${p.default}`,
    said ? `. ${named ? said : brief(said)}` : "",
  ].join("");
}

/**
 * What a component or a part takes besides the props listed: the attributes
 * of its element, the props of the bits-ui part it wraps, or a type declared
 * elsewhere.
 * @param {Omit<Part, "name">} of
 */
function passesOn({ inherits = [], primitive, propsType, props = [] }) {
  const takes = [
    ...(primitive
      ? [`the props of ${primitive.name} (${primitive.docs})`]
      : []),
    ...(inherits.length
      ? [
          `the attributes of a native ${inherits.map((tag) => `<${tag}>`).join(" or ")}`,
        ]
      : []),
  ];
  if (!takes.length && !props.length && propsType)
    takes.push(`the props of the type ${propsType}`);
  return takes.join(" and ");
}

/**
 * The props of a component or of one of its parts, the required ones first,
 * the deprecated ones in one line with what replaces them.
 * @param {string} title
 * @param {Omit<Part, "name">} of
 */
function propLines(title, of) {
  const props = of.props ?? [];
  const old = props.filter(isOld);
  const now = props.filter((p) => !isOld(p));
  const more = passesOn(of);
  return [
    now.length
      ? `${title}${more ? `, besides ${more}` : ""}:`
      : `${title}: ${more || "no props of its own"}`,
    ...[...now]
      .sort((a, b) => Number(!!b.required) - Number(!!a.required))
      .map(propLine),
    ...(old.length
      ? [`  Deprecated, not for new code: ${old.map(oldProp).join("; ")}`]
      : []),
  ];
}

/** A type given by its name alone, its values not listed: `HeadingLevel`. */
const TYPE_NAME = /^[A-Z][A-Za-z]+$/;
/** Types of Svelte and the platform: nothing of Aurora's to look up. */
const KNOWN_TYPES =
  /^(?:Snippet|Component|Date|File|URL|Element|(?:HTML|SVG)\w*Element)$/;

/**
 * Where to look the named types up, once per card that has some.
 * @param {{ props?: Prop[] }[]} of
 */
function typeLines(of) {
  const types = of
    .flatMap((part) => part.props ?? [])
    .filter((p) => !p.values?.length && !isOld(p))
    .map((p) => p.type ?? "")
    .filter((t) => TYPE_NAME.test(t) && !KNOWN_TYPES.test(t));
  return types.length
    ? [
        `Types given by name alone: ${[...new Set(types)].join(", ")}. They are declared in ${TYPES}; look a value up there, do not guess it.`,
      ]
    : [];
}

/** @param {Api} api */
const apiLines = (api) => [
  "",
  ...(api.parts.length
    ? [
        "The parts, each with its own props:",
        ...api.parts.flatMap((part) => propLines(part.name, part)),
      ]
    : propLines("Props", api)),
  ...typeLines(api.parts.length ? api.parts : [api]),
  ...(api.example
    ? [
        "",
        "Example:",
        ...api.example.split("\n").map((l) => `  ${l}`.trimEnd()),
      ]
    : []),
];

/**
 * @param {Component} c
 * @param {ReturnType<typeof rowsTo>} clusters
 * @param {Api | null} api
 */
const cardLines = (c, clusters, api) => [
  ...headLines(c),
  ...(api?.importLine ? [`Import: ${api.importLine}`] : []),
  "",
  ...section("Use when", c.useWhen),
  ...section("Not for", c.notFor),
  ...section(
    "Instead",
    c.instead.map((i) => `${i.when} → ${i.use}`),
  ),
  ...section(
    "Ask first",
    c.ask.map((a) => `${a.question} ${a.decides}`.trim()),
  ),
  ...(c.alsoCalled.length ? [`Also called: ${c.alsoCalled.join(", ")}`] : []),
  ...clusters.flatMap((t) => [
    "",
    `In the table "${t.title}" (an earlier row that fits wins; aurora-skills choose prints them all):`,
    ...t.rows.flatMap((row) => rowLines(row, row.number)),
  ]),
  ...(api ? apiLines(api) : ["", NO_API]),
];

const TYPES = "node_modules/@aurora/svelte/dist/**/*.d.ts";

/** What the card says instead of the props when `kit.json` has none of them. */
const NO_API = `Props: not in the kit.json beside the catalogue; read the types in ${TYPES}.`;

// ── the commands ────────────────────────────────────────────────────────────

/** The lists each entry must have: the commands read them without asking. */
const LISTS = {
  components: ["useWhen", "notFor", "instead", "ask", "alsoCalled"],
  clusters: ["words", "questions", "rows"],
};
/** The texts each entry must have. */
const TEXTS = {
  components: ["name", "entry", "status"],
  clusters: ["id", "title", "job"],
};

/**
 * The first thing a parsed `catalog.json` lacks, in words; undefined when it
 * has all the commands read.
 * @param {any} data
 */
function catalogProblem(data) {
  for (const part of /** @type {const} */ (["components", "clusters"])) {
    if (!Array.isArray(data?.[part])) return `it has no "${part}" list`;
    for (const [i, entry] of data[part].entries()) {
      const text = TEXTS[part].find((key) => typeof entry?.[key] !== "string");
      if (text) return `${part}[${i}] has no "${text}"`;
      const list = LISTS[part].find((key) => !Array.isArray(entry[key]));
      if (list) return `${part}[${i}] has no "${list}" list`;
    }
  }
  for (const t of data.clusters) {
    const row = t.rows.findIndex(
      (/** @type {any} */ r) =>
        typeof r?.use !== "string" || !r.when || typeof r.when !== "object",
    );
    if (row >= 0) return `row ${row + 1} of "${t.id}" has no "use" or "when"`;
  }
  return undefined;
}

/**
 * The folder of the Aurora the app installed, else of the package the script
 * is in: the first that has a catalogue, null without one.
 * @param {string} cwd
 * @param {string} here the folder of this script
 */
const packageFolder = (cwd, here) =>
  [
    join(cwd, "node_modules", "@aurora", "svelte"),
    resolve(here, "..", "..", ".."),
  ].find((dir) => existsSync(join(dir, "catalog.json"))) ?? null;

/**
 * What `kit.json` says of a component's use in code; null when the file is
 * missing, cannot be read or does not have the component. The card is then
 * still worth printing, so this is no error.
 * @param {string} dir
 * @param {string} name
 * @returns {Api | null}
 */
function readApi(dir, name) {
  let kit;
  try {
    kit = JSON.parse(readFileSync(join(dir, "kit.json"), "utf8"));
  } catch {
    return null;
  }
  const c = Array.isArray(kit?.components)
    ? kit.components.find((/** @type {any} */ k) => k?.name === name)
    : undefined;
  if (!Array.isArray(c?.props)) return null;
  const takes = (/** @type {Omit<Part, "name">} */ p) => ({
    props: p.props,
    inherits: p.inherits,
    propsType: p.propsType,
    primitive: p.primitive,
  });
  return {
    importLine: c.importLine,
    ...takes(c),
    parts: (Array.isArray(c.parts) ? c.parts : []).map(
      (/** @type {Part} */ p) => ({ name: p.name, ...takes(p) }),
    ),
    example: c.examples?.[0]?.code,
  };
}

/**
 * The catalogue in a package's folder. Throws, with the file's name, on one
 * that is no catalogue.
 * @param {string} dir
 * @returns {Catalog}
 */
function readCatalog(dir) {
  const file = join(dir, "catalog.json");
  let data;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    // The parser quotes the file, line breaks included.
    const why = /** @type {Error} */ (e).message.replace(/\s+/g, " ");
    throw new Error(`cannot read ${file}: ${why}`, { cause: e });
  }
  const problem = catalogProblem(data);
  if (problem) throw new Error(`${file} is not a catalogue: ${problem}`);
  return data;
}

/**
 * @param {string[]} argv the command's name, then its arguments
 * @param {string} [cwd]
 * @param {string} [here]
 */
export function main(argv, cwd = process.cwd(), here = HERE) {
  const [command, ...rest] = argv;
  if ([command, ...rest].some((a) => a === "-h" || a === "--help")) {
    console.log(USAGE);
    return 0;
  }
  const json = rest.includes("--json");
  const args = rest.filter((a) => a !== "--json");
  const text = args.join(" ").trim();
  const unknown = args.find((a) => a.startsWith("-"));
  if (command !== "choose" && command !== "component") {
    console.error(
      `aurora-skills: choose or component, not ${command}\n\n${USAGE}`,
    );
    return 2;
  }
  if (unknown || !text || (command === "component" && args.length > 1)) {
    const why = unknown
      ? `unknown option ${unknown}`
      : command === "choose"
        ? "say in a few words what the person does"
        : "takes one component name";
    console.error(`aurora-skills ${command}: ${why}\n\n${USAGE}`);
    return 2;
  }
  const dir = packageFolder(cwd, here);
  if (!dir) {
    console.error(
      `aurora-skills ${command}: this Aurora version has no catalog.json; read kit.json instead`,
    );
    return 1;
  }
  let catalog;
  try {
    catalog = readCatalog(dir);
  } catch (e) {
    console.error(
      `aurora-skills ${command}: ${/** @type {Error} */ (e).message}`,
    );
    return 2;
  }
  if (command === "choose") {
    const found = choose(catalog, text);
    console.log(
      json
        ? JSON.stringify({ query: text, ...found }, null, 2)
        : chooseLines(found, text).join("\n"),
    );
    return 0;
  }
  const c = findComponent(catalog, text);
  if (!c) {
    const whole = partOf(catalog, text);
    const part = whole
      ? `the catalogue lists components, so if this is a part of ${whole.name}, read aurora-skills component ${whole.name}; `
      : "";
    console.error(
      `aurora-skills component: no component ${text}; ${part}the nearest are ${nearestNames(catalog, text).join(", ")}. Search by the job: aurora-skills choose "<what the person does>"`,
    );
    return 1;
  }
  const clusters = rowsTo(catalog, c);
  const api = readApi(dir, c.name);
  console.log(
    json
      ? JSON.stringify({ component: c, clusters, api }, null, 2)
      : cardLines(c, clusters, api).join("\n"),
  );
  return 0;
}

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(realpathSync(invoked)).href)
  process.exitCode = main(process.argv.slice(2));
