// virtual:showcase-index — the light half of every entry, read at build time.
//
// The index (sidebar, ⌘K, the wall's captions, #/all and #/status) needs an
// entry's id, title, group, summary and import line, but not its snippets.
// Reading those from the `<script module>` AST lets the page import each
// `*.showcase.svelte` lazily, only when its page or tile is on screen, so the
// first load carries the chrome and the index instead of the whole kit.
//
// Only literal fields are read here. The manifest pass loads every entry for
// real and fails the build if a runtime value disagrees with this index
// (plugins/kit-manifest.ts), so the two halves cannot drift apart.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "svelte/compiler";
import type { Plugin } from "vite";
import { sourceFacts } from "../../../../../scripts/kit-index";
import { calm } from "./calm";

export interface EntryMeta {
  /** Repo-relative path of the *.showcase.svelte file. */
  file: string;
  id: string;
  title: string;
  group: string;
  source: string;
  summary: { en: string; de?: string };
  /** One line for tiles and search results; fits, never truncated. */
  line: { en: string; de?: string };
  importFrom: string;
  importName: string;
  importDefault?: boolean;
  importNamespace?: boolean;
  keywords: string[];
  signature?: boolean;
  /** Register slugs shown as parts of this entry (SheetTile inside BottomSheet…). */
  parts: string[];
  stage?: { mode?: string; width?: string; height?: number; fit?: boolean };
  /** Wall tile shape: "wide" spans two columns, "tall" two rows, "hero" both. */
  tileShape?: string;
  tileWidth?: number;
  deprecated?: { use: string };
  /** The Handbook story id of the page that documents it, when the naming rule cannot find it. */
  handbook?: string;
}

export interface ShowcaseIndex {
  entries: EntryMeta[];
}

/**
 * What kit:gen states about a component, slimmed to what a page shows
 * (virtual:kit-facts, loaded with the first entry, never in the first load).
 * A specimen writes none of it; it may override a field with showcase text.
 */
export interface KitFacts {
  /** kit:gen's slug (the Atlas page id) and the component's name. */
  slug: string;
  name: string;
  purpose?: string;
  anatomy: { n: number; label: string; selector: string }[];
  keys: { keys: string; effect: string }[];
  /** Dated gaps only (kit:gen's notes are not gaps). */
  gaps: { date: string; what: string; where: string }[];
  tokens: string[];
  /** Slugs of the related components that kit:gen could resolve. */
  related: string[];
}

interface KitComponentRow {
  name: string;
  title: string | null;
  slug: string;
  source: string | null;
  purpose?: string;
  anatomy?: KitFacts["anatomy"];
  keyboard: KitFacts["keys"];
  knownIssues?: { date: string; what: string; where: string; kind: string }[];
  tokens?: string[];
  related: string[];
}

/** kit:gen's output folder in this repository (repo-relative). */
export const FACTS_DIR = "apps/docs/src/lib/kit/generated";

/**
 * Where kit:gen's facts come from: its output folder (absolute; default
 * FACTS_DIR in `repo`), and whether a missing file fails the build (this
 * repository) or reads as no facts.
 */
export interface FactsSource {
  dir?: string;
  required?: boolean;
}

function kitRows(repo: string, src: FactsSource = {}): KitComponentRow[] {
  const file = join(src.dir ?? join(repo, FACTS_DIR), "kit-components.json");
  if (!existsSync(file)) {
    if (src.required === false) return [];
    throw new Error(
      `${relative(repo, file)} is missing: run \`pnpm kit:gen\` first`,
    );
  }
  return JSON.parse(readFileSync(file, "utf8")) as KitComponentRow[];
}

/** Whether kit:gen's row documents a component of Aurora's package (COMPONENT_ROOTS). */
export function isKitComponentRow(r: { source: string | null }): boolean {
  return inComponentRoots(r, COMPONENT_ROOTS);
}

/** Whether kit:gen's row documents a component under one of `roots` (repo-relative). */
export function inComponentRoots(
  r: { source: string | null },
  roots: readonly string[],
): boolean {
  const source = r.source;
  return !!source && roots.some((root) => source.startsWith(`${root}/`));
}

/**
 * kit:gen's facts per component source file, for Aurora's components only.
 * kit:gen also documents the reference app's product parts (their stories
 * live in the app), and their names, paths and purposes must not reach the
 * Atlas bundle: a public visitor would read the app's catalogue. A related
 * name resolves among the same rows, so no fact points at an app part.
 */
export function buildFacts(
  repo: string,
  roots: readonly string[] = COMPONENT_ROOTS,
  src: FactsSource = {},
): Record<string, KitFacts> {
  const rows = kitRows(repo, src).filter((r) => inComponentRoots(r, roots));
  const slugOf = (ref: string): string | undefined =>
    rows.find(
      (r) =>
        r.title === ref || r.name === ref || r.title?.split("/").pop() === ref,
    )?.slug;
  const out: Record<string, KitFacts> = {};
  for (const r of rows) {
    if (!r.source) continue;
    const f: KitFacts = {
      slug: r.slug,
      name: r.name,
      ...(r.purpose ? { purpose: calm(r.purpose) } : {}),
      anatomy: (r.anatomy ?? []).map((a) => ({ ...a, label: calm(a.label) })),
      keys: r.keyboard?.map((k) => ({ ...k, effect: calm(k.effect) })),
      gaps: (r.knownIssues ?? [])
        .filter((k) => k.kind !== "note")
        .map(({ date, what, where }) => ({ date, what: calm(what), where })),
      tokens: r.tokens ?? [],
      related: r.related
        .map(slugOf)
        .filter((s): s is string => !!s && s !== r.slug),
    };
    out[r.source] = f;
    // A second key by slug: where the Handbuch documents a compound by one
    // file and the register by another (dialog-content vs dialog, TimelineItem
    // vs Timeline), the specimen whose id is the kit slug still finds its facts.
    out[SLUG_KEY + r.slug] = f;
  }
  return out;
}

/** The public build keeps no dated gaps in the facts: they are the maintainers' list. */
export function factsForBuild(
  facts: Record<string, KitFacts>,
  isPublic: boolean,
): Record<string, KitFacts> {
  if (!isPublic) return facts;
  return Object.fromEntries(
    Object.entries(facts).map(([k, f]) => [k, { ...f, gaps: [] }]),
  );
}

/**
 * The public build keeps from each prop only its name and the plain first
 * words of its description (the stage's control hints read those). The props
 * reference itself is the Handbook's, and a description may
 * cite an owner decision or a ticket in parentheses.
 */
export function apiForBuild(api: ShowcaseApi, isPublic: boolean): ShowcaseApi {
  if (!isPublic) return api;
  const plain = (d: string) =>
    d.replace(/\s*\([^)]*(?:Studio|decision|#\d+|ADR|\bKIT-)[^)]*\)/g, "");
  return Object.fromEntries(
    Object.entries(api).map(([src, a]) => [
      src,
      {
        forwards: a.forwards,
        props: a.props.map((p) => ({
          name: p.name,
          type: "",
          optional: p.optional,
          ...(p.description ? { description: plain(p.description) } : {}),
        })),
      },
    ]),
  );
}

/** Prefix of the by-slug keys in the facts record. */
export const SLUG_KEY = "slug:";

/** kit:gen's facts for an entry: by its source file, else by its id as a kit slug. */
export function factsFor(
  facts: Record<string, KitFacts>,
  source: string,
  id: string,
): KitFacts | undefined {
  return facts[source] ?? facts[SLUG_KEY + id];
}

/** One prop of a component, as kit:gen reads it from the `$props()` type. */
export interface ApiProp {
  name: string;
  type: string;
  optional: boolean;
  default?: string;
  /** Declared with $bindable(): the caller may bind: it. */
  bindable?: boolean;
  /** A literal union's values, for a note the source did not write. */
  values?: string[];
  description?: string;
}

/**
 * Props from each component's $props() type, per entry source
 * (virtual:showcase-api), read by kit:gen's parser (apps/docs/scripts/kit-index.ts
 * sourceFacts), the one the Handbuch's props table and kit.json use.
 * `forwards`: the component spreads the rest of its props onto its element,
 * so every other attribute of that element passes through.
 */
export type ShowcaseApi = Record<
  string,
  { props: ApiProp[]; forwards: boolean; propsType?: string }
>;

type Node = { type: string; [k: string]: unknown };

/** A literal (string, number, boolean, array or object of literals); undefined otherwise. */
function lit(n: Node | undefined): unknown {
  if (!n) return undefined;
  switch (n.type) {
    case "Literal":
      return n["value"];
    case "TemplateLiteral": {
      const q = n["quasis"] as { value: { cooked: string } }[];
      return (n["expressions"] as unknown[]).length
        ? undefined
        : q.map((x) => x.value.cooked).join("");
    }
    case "ArrayExpression": {
      const out: unknown[] = [];
      for (const el of n["elements"] as Node[]) {
        const v = lit(el);
        if (v === undefined) return undefined;
        out.push(v);
      }
      return out;
    }
    case "ObjectExpression": {
      const out: Record<string, unknown> = {};
      for (const p of n["properties"] as Node[]) {
        if (p.type !== "Property") continue;
        const k = (p["key"] as Node)["name"] ?? (p["key"] as Node)["value"];
        const v = lit(p["value"] as Node);
        if (v !== undefined) out[String(k)] = v;
      }
      return out;
    }
    case "TSAsExpression":
    case "TSSatisfiesExpression":
      return lit(n["expression"] as Node);
    case "UnaryExpression":
      return n["operator"] === "-"
        ? -(lit(n["argument"] as Node) as number)
        : undefined;
    default:
      return undefined;
  }
}

function findEntry(program: Node): Node | undefined {
  for (const s of program["body"] as Node[]) {
    if (s.type !== "ExportNamedDeclaration") continue;
    const d = s["declaration"] as Node | null;
    if (!d || d.type !== "VariableDeclaration") continue;
    for (const v of d["declarations"] as Node[]) {
      if ((v["id"] as Node)["name"] !== "entry") continue;
      let init = v["init"] as Node;
      while (
        init &&
        (init.type === "TSAsExpression" ||
          init.type === "TSSatisfiesExpression")
      )
        init = init["expression"] as Node;
      return init;
    }
  }
  return undefined;
}

function firstSentence(s: string): string {
  const m = /^(.+?[.!?])(\s|$)/.exec(s);
  return (m ? m[1]! : s).trim();
}

export function readEntry(
  repo: string,
  file: string,
  purposeOf: (source: string, id: string) => string | undefined = () =>
    undefined,
  /** Facts are optional: an entry with neither a summary nor kit:gen's purpose gets an empty one. */
  factsOptional = false,
): EntryMeta {
  const src = readFileSync(join(repo, file), "utf8");
  const ast = parse(src, { modern: true }) as unknown as {
    module?: { content: Node };
  };
  if (!ast.module) throw new Error(`${file}: no <script module>`);
  const obj = findEntry(ast.module.content);
  if (!obj || obj.type !== "ObjectExpression")
    throw new Error(`${file}: no \`export const entry = { … }\``);
  const e = lit(obj) as Record<string, unknown>;
  for (const k of [
    "id",
    "title",
    "group",
    "source",
    "importFrom",
    "importName",
  ]) {
    if (typeof e[k] !== "string")
      throw new Error(
        `${file}: entry.${k} must be a string literal (the index reads it at build time)`,
      );
  }
  // The summary is kit:gen's purpose unless the specimen overrides it.
  const purpose = purposeOf(e["source"] as string, e["id"] as string);
  const own = e["summary"] as { en: string; de?: string } | undefined;
  const summary = own
    ? { ...own, en: calm(own.en) }
    : purpose
      ? { en: purpose }
      : factsOptional
        ? { en: "" }
        : undefined;
  if (!summary || (!summary.en && !factsOptional))
    throw new Error(
      `${file}: no summary: kit:gen states no purpose for ${String(e["source"])}, so entry.summary.en must be a string literal`,
    );
  const line = (e["line"] as { en: string; de?: string } | undefined) ?? {
    en: firstSentence(summary.en),
    ...(summary.de ? { de: firstSentence(summary.de) } : {}),
  };
  return {
    file,
    id: e["id"] as string,
    title: e["title"] as string,
    group: e["group"] as string,
    source: e["source"] as string,
    summary,
    line,
    importFrom: e["importFrom"] as string,
    importName: e["importName"] as string,
    ...(e["importDefault"] ? { importDefault: true } : {}),
    ...(e["importNamespace"] ? { importNamespace: true } : {}),
    keywords: (e["keywords"] as string[] | undefined) ?? [],
    ...(e["signature"] ? { signature: true } : {}),
    parts: (e["parts"] as string[] | undefined) ?? [],
    ...(typeof e["handbook"] === "string" ? { handbook: e["handbook"] } : {}),
    ...(e["stage"] ? { stage: e["stage"] as EntryMeta["stage"] } : {}),
    ...(typeof e["tileShape"] === "string"
      ? { tileShape: e["tileShape"] as string }
      : {}),
    ...(typeof e["tileWidth"] === "number"
      ? { tileWidth: e["tileWidth"] as number }
      : {}),
    ...(e["deprecated"] &&
    typeof (e["deprecated"] as { use?: unknown }).use === "string"
      ? { deprecated: { use: (e["deprecated"] as { use: string }).use } }
      : {}),
  };
}

/**
 * Where the Atlas's components live: Aurora's package, and nothing
 * of an application's (an application shows its own specimens in its own workshop).
 */
export const COMPONENT_ROOTS = ["packages/svelte/src/lib/components"] as const;

export function listEntryFiles(
  repo: string,
  roots: readonly string[] = COMPONENT_ROOTS,
): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir).sort()) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      // `_`-prefixed files are fence posts (the CSS-fence sentinel), not entries.
      else if (f.endsWith(".showcase.svelte") && !f.startsWith("_"))
        out.push(relative(repo, p));
    }
  };
  for (const root of roots)
    if (existsSync(join(repo, root))) walk(join(repo, root));
  return out;
}

export function buildIndex(
  repo: string,
  roots: readonly string[] = COMPONENT_ROOTS,
  src: FactsSource = {},
): ShowcaseIndex {
  const facts = buildFacts(repo, roots, src);
  return {
    entries: listEntryFiles(repo, roots).map((f) =>
      readEntry(
        repo,
        f,
        (s, id) => factsFor(facts, s, id)?.purpose,
        src.required === false,
      ),
    ),
  };
}

export function buildApi(repo: string, entries: EntryMeta[]): ShowcaseApi {
  const api: ShowcaseApi = {};
  // A compound's parts (dialog.svelte → dialog-content.svelte, …): its root
  // only forwards the primitive's props, so the page lists each part's own.
  const sources = new Set(entries.map((e) => e.source));
  for (const source of [...sources]) {
    const m = /^(.*\/)([a-z0-9-]+)\.svelte$/.exec(source);
    if (!m) continue;
    const dir = join(repo, m[1]!);
    for (const f of readdirSync(dir))
      if (
        f.startsWith(`${m[2]}-`) &&
        f.endsWith(".svelte") &&
        !/\.(stories|showcase|test)\.svelte$/.test(f)
      )
        sources.add(`${m[1]}${f}`);
  }
  for (const source of sources) {
    const file = join(repo, source);
    const facts = sourceFacts(file);
    api[source] = {
      props: facts.props.map((p) => ({
        name: p.name,
        type: p.type,
        optional: !p.required,
        ...(p.default ? { default: p.default } : {}),
        ...(p.bindable ? { bindable: true } : {}),
        ...(p.values?.length ? { values: p.values } : {}),
        ...(p.description ? { description: calm(p.description) } : {}),
      })),
      forwards:
        !!facts.propsType ||
        /\.\.\.\s*(rest|restProps|attrs|others)\b/.test(
          readFileSync(file, "utf8"),
        ),
      ...(facts.propsType ? { propsType: facts.propsType } : {}),
    };
  }
  return api;
}

/**
 * Two virtual modules: the index (light, in the first load) and the API
 * (props from kit:gen's parser, loaded with the component page that shows them).
 */
export function showcaseIndex(opts: {
  repo: string;
  /** The public build: the facts carry no dated gaps (the maintainers' list). */
  public?: boolean;
  /** Repo-relative component folders; default COMPONENT_ROOTS. */
  componentRoots?: readonly string[];
  /** kit:gen's output folder and whether it must exist (FactsSource). */
  facts?: FactsSource;
}): Plugin {
  const IDX = "virtual:showcase-index";
  const API = "virtual:showcase-api";
  const FACTS = "virtual:kit-facts";
  let index: ShowcaseIndex | null = null;
  let api: ShowcaseApi | null = null;
  return {
    name: "showcase-index",
    resolveId(id) {
      return id === IDX || id === API || id === FACTS ? "\0" + id : null;
    },
    load(id) {
      if (id === "\0" + IDX) {
        index ??= buildIndex(opts.repo, opts.componentRoots, opts.facts);
        return `export default ${JSON.stringify(index)};`;
      }
      if (id === "\0" + FACTS)
        return `export default ${JSON.stringify(factsForBuild(buildFacts(opts.repo, opts.componentRoots, opts.facts), !!opts.public))};`;
      if (id === "\0" + API) {
        index ??= buildIndex(opts.repo, opts.componentRoots, opts.facts);
        api ??= buildApi(opts.repo, index.entries);
        return `export default ${JSON.stringify(apiForBuild(api, !!opts.public))};`;
      }
      return null;
    },
    handleHotUpdate(ctx) {
      if (!ctx.file.endsWith(".svelte")) return;
      index = null;
      api = null;
      for (const id of [IDX, API, FACTS]) {
        const mod = ctx.server.moduleGraph.getModuleById("\0" + id);
        if (mod) ctx.server.moduleGraph.invalidateModule(mod);
      }
    },
  };
}
