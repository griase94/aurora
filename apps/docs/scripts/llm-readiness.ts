/**
 * The rules `pnpm llm:check` applies (apps/docs/scripts/check-llm-readiness.ts)
 * and the unit test applies to a fresh in-process index
 * (tests/unit/kit-llm-readiness.test.ts): can a fresh agent, starting from
 * llms.txt, find a component, import it and use three of its props correctly?
 *
 * What an agent reads is the Markdown, so the rules read the Markdown: each
 * `c/<slug>.md` is parsed (its props tables, its example fence, every import
 * in every fence) and held against `kit.json`, not only checked for a string.
 *
 * Pure: the caller hands over the index, llms.txt, each page's Markdown and the
 * allowlist; nothing is read here.
 */
import { readFileSync, existsSync } from "node:fs";
import { VOICE } from "./public-voice.js";

export interface Prop {
  name: string;
  type: string;
  required: boolean;
  default?: string;
  bindable?: boolean;
  passthrough?: boolean;
  values?: string[];
  deprecatedValues?: Record<string, string>;
  description?: string;
}
interface Part {
  name: string;
  props: Prop[];
  propsType?: string;
  inherits?: string[];
  primitive?: { name: string; docs: string };
}
interface Component {
  name: string;
  layer: string;
  group: string;
  docsId: string | null;
  status: string;
  importLine?: string;
  props: Prop[];
  propsType?: string;
  inherits?: string[];
  parts?: Part[];
  deprecatedVariants?: Record<string, string>;
  deprecatedSizes?: Record<string, string>;
  examples?: { code: string }[];
  doDont?: { goodWhy: string; badWhy: string; good?: string; bad?: string }[];
}
export interface KitJson {
  package?: {
    name: string;
    alias: string;
    tokensAlias: string;
    version: string;
    entries: string[];
    cssEntry: string;
    themeAttr: string;
  };
  /** The Start and Foundations pages, each with a Markdown twin `p/<slug>.md`. */
  pages?: { title: string; slug: string }[];
  /** The API charter's checked rules, by stable id. */
  charter?: { rules: { id: string; title: string }[] };
  components: Component[];
}

export interface ReadinessInput {
  kit: KitJson;
  llms: string;
  /** A component page's Markdown, or null when it is not in the build. */
  md(slug: string): string | null;
  /** A Start or Foundations page's Markdown twin (`p/<slug>.md`), or null when it is not in the build. */
  page?(slug: string): string | null;
  /** `"<slug> <rule>"` → why it is still open. */
  allow: Map<string, string>;
  /**
   * Docs ids of the pages whose story file has a `<DoDont>`: a component in
   * this set with no `doDont` in the index lost its pair on the way.
   */
  storyDoDont?: ReadonlySet<string>;
  /**
   * The types the list-query knobs file exports (`TriggerTone`, `MatchMark`,
   * …): a public prop typed by one is a Studio exploration knob.
   */
  studioTypes?: ReadonlySet<string>;
  /** llms-full.txt: every public text is held to the same voice as the pages. */
  llmsFull?: string;
  /**
   * Per docs id, the props the component's source destructures with a default
   * or `$bindable()`, and which of them are Studio knobs: each one must be a
   * row of the props tables (a native `type` or `value` an agent needs to know).
   */
  destructured?: ReadonlyMap<string, { name: string; studio: boolean }[]>;
}

export interface ReadinessResult {
  problems: string[];
  stats: {
    components: number;
    withExample: number;
    withDoDont: number;
    props: number;
    /** Props with a sentence of their own (not an auto-built value list). */
    described: number;
    /** Props whose only note is the value list built from `values`. */
    valueListOnly: number;
    open: number;
  };
}

/** The allowlist file: one `<slug> <rule>: <reason>` per line, `#` for comments. */
export function loadAllowlist(file: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = /^(\S+)\s+([\w-]+):\s*(.+)$/.exec(line.trim());
    if (m) out.set(`${m[1]} ${m[2]}`, m[3]!);
  }
  return out;
}

// ── reading the Markdown an agent reads ───────────────────────────────────

/** Every fenced block of a page, with the heading it sits under. */
export function fences(
  md: string,
): { lang: string; code: string; under: string }[] {
  const out: { lang: string; code: string; under: string }[] = [];
  let under = "";
  const lines = md.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const h = /^#{1,6}\s+(.*)$/.exec(line);
    if (h) {
      under = h[1]!.trim();
      continue;
    }
    const open = /^```(\S*)\s*$/.exec(line);
    if (!open) continue;
    const body: string[] = [];
    for (i++; i < lines.length && !/^```\s*$/.test(lines[i]!); i++)
      body.push(lines[i]!);
    out.push({ lang: open[1]!, code: body.join("\n"), under });
  }
  return out;
}

/** The text of a `## heading` section (up to the next `## `), fences included. */
export function section(md: string, heading: string): string | null {
  const lines = md.split("\n");
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start < 0) return null;
  let inFence = false;
  const body: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i]!;
    if (/^```/.test(l)) inFence = !inFence;
    if (!inFence && /^## /.test(l)) break;
    body.push(l);
  }
  return body.join("\n");
}

/** The prop names of every table row (`| \`name\` | …`) in a text, in order. */
export function tableNames(text: string): string[] {
  return [...text.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)].map((m) => m[1]!);
}

/** One row of a props table, as the Markdown prints it. */
export interface TableRow {
  name: string;
  type: string;
  required: boolean;
  default: string;
}

/** A table cell as the emitter writes it: `|` escaped, one line, no backticks around a code cell. */
export const cellText = (s: string): string =>
  s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** The props table's rows (name, type, required, default) of a text, in order. */
export function tableRows(text: string): TableRow[] {
  const out: TableRow[] = [];
  for (const line of text.split("\n")) {
    if (!/^\|\s*`/.test(line)) continue;
    const cells = line
      .replace(/^\|/, "")
      .replace(/\|\s*$/, "")
      .split(/(?<!\\)\|/)
      .map((c) => c.trim());
    if (cells.length < 4) continue;
    const code = (c: string) =>
      c.replace(/^`([\s\S]*)`$/, "$1").replace(/\\\|/g, "|");
    out.push({
      name: code(cells[0]!),
      type: code(cells[1]!),
      required: cells[2] === "yes",
      default: code(cells[3]!),
    });
  }
  return out;
}

/** The text of each `### part` under `## Parts`. */
function partSections(parts: string): Map<string, string> {
  const out = new Map<string, string>();
  const chunks = parts.split(/^### /m).slice(1);
  for (const c of chunks) {
    const nl = c.indexOf("\n");
    out.set(c.slice(0, nl).trim(), c.slice(nl + 1));
  }
  return out;
}

/** owner decision codes and maintainer vocabulary a public note must not carry. */
export const DECISION_CODE =
  /\bSI-[A-Za-z0-9]|\b[A-Z]{1,3}-?[A-Z]?\d+\s+[A-C]\b|\bdecided\b|\bstudio\b|\b[DWL]\d+ pick\b/i;
/** A constant's name: all caps, three characters or more (`CONTINUATION`, `BUTTON_DONE_MS`). */
const CONSTANT = /^[A-Z][A-Z0-9_]{2,}$/;
/** What a public file never says: the ladder's evidence and the repo's own paths. */
const MAINTAINER =
  /\bapp callers?\b|\bunverified\b|\(gap\b|, core\)|, product\)|Held in place by|^- Lineage:|\bkit-original\b|\bkit-modified\b|\$lib\/|\$kit\b|src\/routes\/|tests\/unit\/|\.test\.ts\b|\bci-classify\b/m;
/** MDX or JSX that leaked into a Markdown twin. */
const JSX_LEAK =
  /className=|\{\/\*|style=\{\{|<a\s+href|<\/?(?:code|span|div)\b/;
/** The page's text outside its fenced code: markup in an example is the example. */
const outsideFences = (md: string): string =>
  md.replace(/^```[\s\S]*?^```[ \t]*$/gm, "");
/** The text outside fences and inline code: a `<div>` named in a sentence is a name, not markup. */
const outsideCode = (md: string): string =>
  outsideFences(md).replace(/`[^`\n]*`/g, "");
/** What a Start or Foundations twin may not say: the ladder's evidence and repo-internal imports. */
const MAINTAINER_PAGE =
  /\bapp callers?\b|\(gap\b|, core\)|Held in place by|\$lib\//;

/** The line around a match, for a message. */
const snippet = (text: string, at: number): string =>
  text
    .slice(Math.max(0, at - 50), at + 70)
    .replace(/\s+/g, " ")
    .trim();

/** The props every component takes the same way: not a row of their own. */
const UNIVERSAL = new Set(["ref", "class", "children"]);

/** A bare tag or a bare "Deprecated.": a note that says nothing. */
const TAG_ONLY = /^(?:`?\$\w+`?|Deprecated)[.:]?$/;

type Fail = (slug: string, rule: string, what: string) => void;

export function checkReadiness(input: ReadinessInput): ReadinessResult {
  const { kit, llms, allow } = input;
  const pkg = kit.package;
  const problems: string[] = [];
  const open = allow; // "slug rule" → reason
  const seen = new Set<string>();

  /** Record a failure, unless the allowlist carries it (then it is recorded as seen). */
  const fail: Fail = (slug, rule, what) => {
    const key = `${slug} ${rule}`;
    seen.add(key);
    if (!open.has(key)) problems.push(`${slug}: ${rule}: ${what}`);
  };

  // ── 1. what llms.txt says before the first component ──────────────────────
  if (!pkg)
    problems.push(
      "kit.json has no `package` (name, alias, version, entries, css entry, theme attribute)",
    );
  else {
    // llmstxt.org keeps H2 sections for link lists: the install text is body,
    // opened by a bold line (llms-full.txt uses an H2).
    const install =
      /(?:^|\n)(?:## |\*\*)Install and set up(?:\*\*)?[\s\S]*?(?=\n## )/.exec(
        llms,
      )?.[0] ?? "";
    if (!install) problems.push("llms.txt has no `Install and set up` section");
    for (const [what, needle] of [
      ["the package alias", pkg.alias],
      ["the tokens alias", pkg.tokensAlias],
      ["the CSS entry", pkg.cssEntry],
      ["the theme attribute", pkg.themeAttr],
      ["the version", pkg.version],
    ] as const)
      if (install && !install.includes(needle))
        problems.push(
          `llms.txt's install section does not name ${what} (${needle})`,
        );
    if (pkg.entries.length < 10)
      problems.push(
        "kit.json package.entries is nearly empty: the entry map was not read",
      );
    if (pkg.entries.some((e) => /\.css$|\*/.test(e)))
      problems.push(
        "kit.json package.entries lists a stylesheet or a wildcard: only importable modules are entries",
      );
  }
  const entries = new Set(pkg?.entries ?? []);
  /** Can a consumer resolve this module specifier? */
  const resolves = (s: string) =>
    entries.has(s) ||
    s === pkg?.cssEntry ||
    (!!pkg && s === `${pkg.alias}/fonts.css`) ||
    s.startsWith("@lucide/") ||
    // The peers an app installs beside Aurora.
    s === "svelte" ||
    s.startsWith("svelte/") ||
    s === "svelte-sonner";

  // ── 1a. public files carry nothing the maintainers keep to themselves ──────
  {
    const m = MAINTAINER.exec(llms);
    if (m) problems.push(`llms.txt carries maintainer content (\`${m[0]}\`)`);
    if (/\(\s*(?:stable|gap|unverified)\b/.test(llms))
      problems.push(
        "llms.txt prints an internal status word: public status is Stable, Beta or Deprecated",
      );
    const v = VOICE.exec(llms);
    if (v)
      problems.push(`llms.txt speaks in the maintainers' voice (\`${v[0]}\`)`);
    for (const [what, text] of [
      ["llms-full.txt", input.llmsFull],
      ["kit.json", JSON.stringify(kit)],
    ] as const) {
      const hit = text ? VOICE.exec(outsideFences(text)) : null;
      if (hit)
        problems.push(
          `${what} speaks in the maintainers' voice (\`${hit[0]}\`): ${snippet(text!, hit.index)}`,
        );
    }
    for (const line of llms.split("\n"))
      if (/import .*from\s+["'](?:\.|\$)/.test(line))
        problems.push(
          `llms.txt prints an import a consumer cannot resolve: ${line.slice(0, 100)}`,
        );
  }

  // ── 1b. the pages that are not components: llms.txt links each, and it reads ─
  for (const p of kit.pages ?? []) {
    if (!llms.includes(`/p/${p.slug}.md`))
      problems.push(`${p.slug}: llms.txt has no link to its p/<slug>.md page`);
    const text = input.page?.(p.slug);
    if (text === null)
      problems.push(`${p.slug}: its p/<slug>.md page is not in the build`);
    else if (text !== undefined) {
      if (!/^# \S/.test(text))
        problems.push(`${p.slug}: p/<slug>.md does not open with a title`);
      else if (text.length < 200)
        problems.push(`${p.slug}: p/<slug>.md is nearly empty`);
      const leak = JSX_LEAK.exec(outsideCode(text));
      if (leak)
        problems.push(
          `${p.slug}: p/<slug>.md leaks MDX or JSX (\`${leak[0]}\`)`,
        );
      const bare = emptyHeading(text);
      if (bare)
        problems.push(
          `${p.slug}: p/<slug>.md has a heading with nothing under it (${bare})`,
        );
      const m = MAINTAINER_PAGE.exec(text);
      if (m)
        problems.push(
          `${p.slug}: p/<slug>.md carries maintainer content (\`${m[0]}\`)`,
        );
      const v = VOICE.exec(outsideFences(text));
      if (v)
        problems.push(
          `${p.slug}: p/<slug>.md speaks in the maintainers' voice (\`${v[0]}\`): ${snippet(text, v.index)}`,
        );
    }
  }

  // ── 1c. the charter's rules are readable where llms.txt sends an agent ────
  // They render from a story on the Handbook page; the twin and llms-full.txt
  // must carry their text, not just the page's prose around it.
  if (kit.charter) {
    const twin = input.page?.("start-api-charter");
    for (const [what, text] of [
      ["p/start-api-charter.md", twin],
      ["llms-full.txt", input.llmsFull],
    ] as const) {
      if (typeof text !== "string") continue;
      const missing = kit.charter.rules
        .map((r) => r.id)
        .filter((id) => !text.includes(`### ${id}:`));
      if (missing.length)
        problems.push(
          `${what} does not state the charter rule${missing.length === 1 ? "" : "s"} ${missing.join(", ")}: an agent cannot read what ${missing.length === 1 ? "it requires" : "they require"}`,
        );
    }
  }

  // ── 2. every component an agent can find, import and use ──────────────────
  const core = kit.components.filter((c) => c.layer === "core" && c.docsId);
  const slugOf = (c: Component) =>
    new RegExp(`\\[${c.name}\\]\\(([^)]*?/c/([\\w-]+)\\.md)\\)`).exec(
      llms,
    )?.[2];

  const IMPORT_FROM = /from\s+["']([^"']+)["']/g;
  let withExample = 0;
  let withDoDont = 0;
  let propsTotal = 0;
  let propsDescribed = 0;
  let valueListOnly = 0;

  for (const c of core) {
    const slug = slugOf(c);
    if (!slug) {
      problems.push(`${c.name}: llms.txt has no link to its c/<slug>.md page`);
      continue;
    }
    const md = input.md(slug);
    if (md === null) {
      problems.push(
        `${c.name}: llms.txt links c/${slug}.md, which is not in the build`,
      );
      continue;
    }

    // A pattern page composes components (a list page, a form); it has no
    // import of its own and its examples are the components'.
    const pattern = c.group === "Patterns";

    // Nothing of the maintainers' in the file an agent reads, and no JSX.
    {
      const m = MAINTAINER.exec(md);
      if (m)
        fail(
          slug,
          "public",
          `c/<slug>.md carries maintainer content (\`${m[0]}\`)`,
        );
      const j = JSX_LEAK.exec(outsideCode(md));
      if (j)
        fail(slug, "markdown", `c/<slug>.md leaks MDX or JSX (\`${j[0]}\`)`);
      const v = VOICE.exec(outsideFences(md));
      if (v)
        fail(
          slug,
          "voice",
          `c/<slug>.md speaks in the maintainers' voice (\`${v[0]}\`): ${snippet(md, v.index)}`,
        );
    }

    // The import line: one entry, and the package exports it.
    const spec = c.importLine
      ? [...c.importLine.matchAll(IMPORT_FROM)][0]?.[1]
      : undefined;
    if (!c.importLine) {
      if (!pattern) fail(slug, "import", "no import line");
    } else if (!spec || !entries.has(spec))
      fail(
        slug,
        "import",
        `\`${c.importLine}\` names an entry the package does not export`,
      );
    if (c.importLine && !md.includes(`\`${c.importLine}\``))
      fail(slug, "import", "c/<slug>.md does not carry the import line");

    // Every import in every fence of the page resolves for a consumer.
    for (const f of fences(md))
      for (const m of f.code.matchAll(IMPORT_FROM))
        if (!resolves(m[1]!))
          fail(
            slug,
            "example",
            `c/<slug>.md imports "${m[1]}" under "${f.under}", which a consumer cannot resolve`,
          );

    // The minimal example: package entries only, the component itself, and the
    // same code on the page an agent reads.
    const code = c.examples?.[0]?.code;
    if (!code) {
      if (!pattern) fail(slug, "example", "no minimal example");
    } else {
      withExample++;
      const base = c.name.split(".")[0]!;
      if (
        !new RegExp(`<${base}[\\s./>]`).test(code) &&
        !new RegExp(`\\b${base}\\b`).test(code)
      )
        fail(slug, "example", `the example never uses ${base}`);
      const shown = fences(md).find((f) => f.under === "Example");
      if (!shown)
        fail(slug, "example", "c/<slug>.md has no `## Example` fence");
      else if (shown.code !== code)
        fail(
          slug,
          "example",
          "c/<slug>.md's example is not the one kit.json carries",
        );
      for (const [prop, old] of deprecatedUses(c, code))
        fail(
          slug,
          "example",
          `the example passes the deprecated ${prop}="${old}"`,
        );
    }

    // Do and don't as text.
    if (c.doDont?.length) {
      withDoDont++;
      const sec = section(md, "Do and don't");
      if (!sec) fail(slug, "dodont", "c/<slug>.md drops its do/don't");
      else
        for (const d of c.doDont) {
          if (!sec.includes(d.goodWhy) || !sec.includes(d.badWhy))
            fail(slug, "dodont", "c/<slug>.md drops a do/don't sentence");
          for (const side of [d.good, d.bad])
            if (side) {
              for (const m of side.matchAll(IMPORT_FROM))
                if (!resolves(m[1]!))
                  fail(
                    slug,
                    "dodont",
                    `a do/don't side imports "${m[1]}", which a consumer cannot resolve`,
                  );
              if (/\bstorybook\b/.test(side))
                fail(
                  slug,
                  "dodont",
                  "a do/don't side leans on Storybook's test helpers",
                );
              for (const [prop, old] of deprecatedUses(c, side))
                fail(
                  slug,
                  "dodont",
                  `a do/don't side passes the deprecated ${prop}="${old}"`,
                );
            }
        }
    } else if (c.docsId && input.storyDoDont?.has(c.docsId))
      fail(
        slug,
        "dodont",
        "its story has a <DoDont> pair, but the index carries none",
      );
    else if (!pattern)
      fail(slug, "dodont", "no do/don't pair on a component page");

    // A component with neither props, parts nor a props type tells an agent nothing.
    if (!pattern && !c.props.length && !c.parts?.length && !c.propsType)
      fail(
        slug,
        "props",
        "no props extracted (no props, no parts, no props type)",
      );

    // The props an agent can use: what kit.json says, and what the page prints.
    const parts: { name: string; props: Prop[] }[] = [
      { name: c.name, props: c.props },
      ...(c.parts ?? []),
    ];
    for (const part of parts)
      for (const p of part.props) {
        propsTotal++;
        const where = part.name === c.name ? p.name : `${part.name}.${p.name}`;
        const note = p.description?.trim() ?? "";
        const listOnly = /^One of `[^`]+`(?:, `[^`]+`)*\.?$/.test(note);
        if (!note) fail(slug, "props", `\`${where}\` has no description`);
        else if (TAG_ONLY.test(note))
          fail(
            slug,
            "props",
            `\`${where}\` is described by a bare tag ("${note}")`,
          );
        else if (listOnly) {
          valueListOnly++;
          fail(
            slug,
            "props",
            `\`${where}\` says only which values it takes ("${note}"), not what each one does`,
          );
        } else propsDescribed++;
        // A quoted default is a string value; a bare all-caps name is a constant.
        if (p.default && CONSTANT.test(p.default))
          fail(
            slug,
            "defaults",
            `\`${where}\` prints the constant ${p.default}, not its value`,
          );
        if (p.default && /^'[^"]*'$/.test(p.default))
          fail(
            slug,
            "defaults",
            `\`${where}\` quotes its default with ' (use ")`,
          );
        const studioType = [...(input.studioTypes ?? [])].find((t) =>
          new RegExp(`\\b${t}\\b`).test(p.type),
        );
        if (
          DECISION_CODE.test(note) ||
          studioType ||
          /\b[A-Z]\w*Look\b/.test(p.type)
        )
          fail(
            slug,
            "studio",
            `\`${where}\` is a Studio exploration knob in the public props${studioType ? ` (typed ${studioType})` : ""}`,
          );
        if (p.values?.length && note) {
          const quoted = [...note.matchAll(/`([\w+-]+)`/g)].map((m) => m[1]!);
          const known = new Set(p.values);
          const listed = quoted.filter((q) => known.has(q));
          const old = new Set(Object.keys(p.deprecatedValues ?? {}));
          const missing = p.values.filter(
            (v) => !note.includes(v) && !old.has(v),
          );
          // A description that lists values must list them all: a partial list is a stale one.
          if (listed.length >= 2 && missing.length)
            fail(
              slug,
              "values",
              `\`${where}\` describes ${listed.length} of ${p.values.length} values (${missing.join(", ")} missing)`,
            );
        }
      }

    // The Markdown prints exactly the props kit.json holds, and marks the bindable ones.
    if (c.parts?.length) {
      const sec = section(md, "Parts");
      const subs = sec ? partSections(sec) : new Map<string, string>();
      if (!sec) fail(slug, "parts", "c/<slug>.md has no `## Parts` section");
      for (const part of c.parts) {
        const text = subs.get(part.name);
        if (text === undefined)
          fail(slug, "parts", `c/<slug>.md has no section for ${part.name}`);
        else if (part.props.length) {
          sameNames(slug, part.name, tableRows(text), part.props, fail);
          bindableMarked(slug, part.name, text, part.props, fail);
        } else if (part.primitive && !text.includes(part.primitive.docs))
          fail(
            slug,
            "parts",
            `${part.name} does not link its primitive's docs`,
          );
      }
    } else if (c.props.length) {
      const sec = section(md, "Props");
      if (!sec) fail(slug, "props", "c/<slug>.md has no `## Props` table");
      else {
        sameNames(slug, c.name, tableRows(sec), c.props, fail);
        bindableMarked(slug, c.name, sec, c.props, fail);
        if (c.inherits?.length && !sec.includes("Also takes every"))
          fail(
            slug,
            "props",
            `c/<slug>.md does not say it also takes every <${c.inherits.join(">, <")}> attribute`,
          );
      }
    }

    // A prop the source destructures with a default or `$bindable()` is a
    // prop an agent may pass: it is a row, unless it is a Studio knob.
    const destructured = c.docsId
      ? input.destructured?.get(c.docsId)
      : undefined;
    if (destructured) {
      const rows = new Set(
        parts.flatMap((part) => part.props.map((p) => p.name)),
      );
      for (const d of destructured)
        if (!d.studio && !UNIVERSAL.has(d.name) && !rows.has(d.name))
          fail(
            slug,
            "destructured",
            `\`${d.name}\` has a default or is bindable in the source, but is no row of the props`,
          );
    }
  }

  // ── 3. a family documents every part ──────────────────────────────────────
  // A component whose page is a compound (Dialog.Root, Tabs.List, …) names its
  // parts in the index. The page's meta lists them as `subcomponents`; kit-gen
  // reads the same list into `parts`.
  for (const c of core) {
    const slug = slugOf(c);
    if (!slug) continue;
    const compound =
      /\bimport \* as\b/.test(c.examples?.[0]?.code ?? "") ||
      /\b[A-Z]\w+\.[A-Z]\w+/.test(c.examples?.[0]?.code ?? "");
    if (compound && !(c.parts?.length ?? 0))
      fail(
        slug,
        "parts",
        "the example uses parts of a family, but the index lists no `parts`",
      );
  }

  // ── allowlist hygiene ─────────────────────────────────────────────────────
  for (const [key, reason] of open)
    if (!seen.has(key))
      problems.push(
        `allowlist: "${key}" now passes: delete its line (${reason})`,
      );

  return {
    problems,
    stats: {
      components: core.length,
      withExample,
      withDoDont,
      props: propsTotal,
      described: propsDescribed,
      valueListOnly,
      open: open.size,
    },
  };
}

/** The deprecated `prop="value"` pairs a snippet of code uses (a variant or size alias, a deprecated prop value). */
function deprecatedUses(c: Component, code: string): [string, string][] {
  const axes: [string, string[]][] = [
    ["variant", Object.keys(c.deprecatedVariants ?? {})],
    ["size", Object.keys(c.deprecatedSizes ?? {})],
    ...c.props
      .filter((p) => p.deprecatedValues)
      .map((p): [string, string[]] => [
        p.name,
        Object.keys(p.deprecatedValues!),
      ]),
  ];
  const out: [string, string][] = [];
  // Only the component's own tag counts: `<Button variant="outline">` in Toaster's example is Button's.
  for (const [prop, olds] of axes)
    for (const old of olds)
      if (
        new RegExp(`<${c.name.split(".")[0]}\\b[^>]*\\b${prop}="${old}"`).test(
          code,
        )
      )
        out.push([prop, old]);
  return out;
}

/**
 * The rows a table prints equal the props the index holds: every name, and for
 * each its type, whether it is required and its default (a stale `"md"` or a
 * `boolean` that became `string` is what an agent would copy).
 */
function sameNames(
  slug: string,
  where: string,
  printed: TableRow[],
  props: Prop[],
  fail: Fail,
) {
  const names = printed.map((r) => r.name);
  const want = props.map((p) => p.name);
  const missing = want.filter((n) => !names.includes(n));
  const extra = names.filter((n) => !want.includes(n));
  if (missing.length || extra.length)
    fail(
      slug,
      "props",
      `c/<slug>.md's ${where} table differs from kit.json (${[
        missing.length ? `missing ${missing.join(", ")}` : "",
        extra.length ? `extra ${extra.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("; ")})`,
    );
  const flat = (s: string) => s.replace(/\n/g, " ");
  for (const p of props) {
    const row = printed.find((r) => r.name === p.name);
    if (!row) continue;
    const diffs = [
      row.type !== flat(p.type) ? `type \`${row.type}\` for \`${p.type}\`` : "",
      row.required !== p.required
        ? `required ${row.required} for ${p.required}`
        : "",
      row.default !== flat(p.default ?? "")
        ? `default \`${row.default}\` for \`${p.default ?? ""}\``
        : "",
    ].filter(Boolean);
    if (diffs.length)
      fail(
        slug,
        "props",
        `c/<slug>.md's ${where}.${p.name} row differs from kit.json (${diffs.join("; ")})`,
      );
  }
}

/** A bindable prop's row says `bind:`: Svelte 5 callers need it to use a value prop. */
function bindableMarked(
  slug: string,
  where: string,
  text: string,
  props: Prop[],
  fail: Fail,
) {
  for (const p of props.filter((x) => x.bindable)) {
    const row = text.split("\n").find((l) => l.startsWith(`| \`${p.name}\` |`));
    if (row && !row.includes(`bind:${p.name}`))
      fail(
        slug,
        "bindable",
        `${where}.${p.name} is bindable, but its row does not say bind:${p.name}`,
      );
  }
}

/** The first heading with no text under it before the next heading of its level or higher. */
export function emptyHeading(md: string): string | null {
  const lines = md.split("\n");
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i]!)) inFence = !inFence;
    const h = !inFence ? /^(#{2,6}) /.exec(lines[i]!) : null;
    if (!h) continue;
    let j = i + 1;
    while (j < lines.length && lines[j]!.trim() === "") j++;
    const next = j < lines.length ? /^(#{1,6}) /.exec(lines[j]!) : null;
    if (j >= lines.length || (next && next[1]!.length <= h[1]!.length))
      return lines[i]!;
  }
  return null;
}
