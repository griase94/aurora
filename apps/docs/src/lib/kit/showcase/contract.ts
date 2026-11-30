// The authoring contract: one `<Name>.showcase.svelte` beside each component,
// exporting `entry` from its `<script module>`. Kept tiny on purpose.
import type { Snippet } from "svelte";
import type { GroupId } from "./groups";

/** A string in the chrome's source language, with an optional German overlay. */
export type Loc = { en: string; de?: string };

/**
 * A control that only acts in one state of another control (Skeleton's
 * `lines` only stacks a `line` block) stays visible but disabled, with the
 * reason, instead of moving nothing.
 */
export type ControlOnly = {
  only?: { key: string; is: string | boolean; why: Loc };
};

/**
 * A live control. `default` is the COMPONENT's default (what the snippet
 * omits); `initial` is where the stage starts when it differs, e.g. a Button
 * shown at size cta. The snippet never pretends the two are the same.
 */
export type Control = ControlOnly &
  (
    | {
        type: "select";
        options: string[];
        /** What each option reads as in the control, when the value is an id („uebersicht“ → „Übersicht“). */
        optionLabels?: Record<string, string>;
        default?: string;
        initial?: string;
        fromTv?: boolean;
        label?: Loc;
      }
    | { type: "text"; default?: string; label?: Loc }
    | { type: "boolean"; default?: boolean; label?: Loc }
    | {
        type: "number";
        default?: number;
        min?: number;
        max?: number;
        step?: number;
        label?: Loc;
      }
  );

export type Args = Record<string, string | number | boolean | undefined>;

export interface Demo {
  id: string;
  title: Loc;
  note?: Loc;
  render: Snippet;
}

export interface Rule {
  /** The right way, rendered with the real component. */
  good: Snippet;
  /** The wrong way, rendered with the real component. */
  bad: Snippet;
  goodWhy: Loc;
  badWhy: Loc;
}

export interface AnatomyPin {
  n: number;
  label: Loc;
  selector: string;
}

/**
 * Accessibility notes only the showcase states. The keyboard map and the dated
 * gaps come from kit:gen (the Handbuch page's parameters.kit) unless an entry
 * overrides them; `role` and `focus` are the showcase's own prose.
 */
export interface A11y {
  role?: string;
  keys?: { keys: string; effect: Loc }[];
  focus?: Loc;
  hit?: Loc;
  provedBy?: string[];
  /** Dated known gaps: honest, with the ticket that will close them. */
  gaps?: { date: string; what: Loc; ticket?: string }[];
}

export interface PropRow {
  name: string;
  type: string;
  default?: string;
  note?: Loc;
}

export interface MatrixSpec {
  /** The prop the rows enumerate (from tv() where there is one). */
  prop: string;
  rows: string[];
  /** Columns: states of the state grammar this component can take. */
  states: StateName[];
  cell: Snippet<[string, StateName]>;
  /** CSS selector, inside a cell, of the element a forced focus paints.
   *  Default: the selected tab or radio, else the first focusable element. */
  focusTarget?: string;
}

export type StateName =
  | "rest"
  | "hover"
  | "focus"
  | "pressed"
  | "busy"
  | "disabled"
  | "invalid"
  | "on";

/**
 * The strip under the stage: the same specimen once per value of one control,
 * each a door that sets it. The first tv() select is the default; an entry
 * names another prop, restricts the values, or turns the strip off.
 */
export type StripSpec =
  | false
  | {
      prop: string;
      values?: (string | boolean)[];
      /** The width a cell needs for its specimen to read whole (a CSS length, e.g. "13rem"); default 150 px. */
      minWidth?: string;
      /** The specimen's text may wrap inside its door (a timeline); by default every line stays one line and the door zooms it. */
      wrap?: boolean;
    };

export interface ShowcaseEntry {
  id: string;
  title: string;
  group: GroupId;
  /** Repo-relative path of the component file. The meta join keys on it. */
  source: string;
  /**
   * Default: kit:gen's purpose for `source` (the Handbuch page's
   * parameters.kit.purpose). Write it only for a German overlay or when the
   * Handbuch states none. The same holds for anatomy, a11y.keys, a11y.gaps,
   * tokens and related below: kit:gen states them, the entry only overrides.
   */
  summary?: Loc;
  /** One line for tiles and search results (default: the summary's first sentence). It must fit; tiles never truncate. */
  line?: Loc;
  /** Register slugs this page shows as parts (SheetTile inside BottomSheet…). */
  parts?: string[];
  /** How a part relates to this page, when "{whole} is built on it" is not
   *  true (a live region, a provider, a tile in a grid). Keyed by part slug. */
  partNotes?: Record<string, Loc>;
  /** Wall tile shape: "hero" 2×2, "wide" 2×1, "tall" 1×2; default 1×1. */
  tileShape?: "hero" | "wide" | "tall" | "poster";
  /** Wall tile: lay the specimen out at this width (px) and scale it to fit, for pieces built for wide screens. */
  tileWidth?: number;
  strip?: StripSpec;
  /** Where the import line points. A barrel `index.js` when the folder has one. */
  importFrom: string;
  /** The binding the import brings in. */
  importName: string;
  /** Default import (a lone .svelte file) rather than a named barrel export. */
  importDefault?: boolean;
  /** Namespace import (`import * as Dialog`), for compound components. */
  importNamespace?: boolean;
  controls?: Record<string, Control>;
  playground: Snippet<[Args]>;
  /** Markup body of the usage snippet, when snippetFor cannot express it. */
  code?: (args: Args) => string;
  /** Extra `<script>` lines the usage snippet needs (data, handlers). */
  codeScript?: (args: Args) => string;
  keywords?: string[];
  demos?: Demo[];
  matrix?: MatrixSpec;
  rules?: Rule[];
  /**
   * Where each part (`parts`) sits on the stage, as a selector, when it is
   * not `[data-slot="<part id>"]`: a part's route scrolls the stage into
   * view and outlines the part for a moment.
   */
  partSelectors?: Record<string, string>;
  /**
   * The control values a part's route opens the stage with, when the part
   * is not drawn at the defaults (the phone sheet of a query row, the empty
   * result). Only keys the reader has not set in the URL are applied.
   */
  partArgs?: Record<string, Args>;
  anatomy?: AnatomyPin[];
  a11y?: A11y;
  props?: PropRow[];
  tokens?: string[];
  related?: string[];
  stage?: {
    mode: "inline" | "frame";
    height?: number;
    /**
     * Frame entries: size the frame to the specimen, `height` the most. For
     * a specimen that is a part of a page (a row), not a page or an overlay.
     */
    fit?: boolean;
    width?: "narrow" | "wide";
    /** Frame entries: the viewport the stage opens on (default 390). */
    vp?: "390" | "768";
    /** Upper bound for the stage's auto-fit zoom (default 1.6; 1 never magnifies). */
    maxZoom?: number;
  };
  /** A signature piece: a 2×2 tile on the wall. */
  signature?: boolean;
  /**
   * Deprecated: kept as an alias until the next major version removes it. `use` names what to
   * write instead. A deprecated component wears its own status rung (never
   * Stable), sits in the quiet row after the wall, and its page says so in
   * the header.
   */
  deprecated?: { use: string };
  /** Wall tile specimen (default: the playground at its defaults). */
  tile?: Snippet;
  /**
   * The dense wall variant, shown instead of `tile` when the tile would have
   * to scale its smallest text below the wall's 11 px floor.
   */
  poster?: Snippet;
  /** The Handbook story id, when the naming rule cannot find it. */
  handbook?: string;
}

type TvLike = {
  variants?: Record<string, Record<string, unknown>>;
  defaultVariants?: Record<string, unknown>;
};

/**
 * Controls from a tv() definition: enumerated, never typed. tv() exposes its
 * own definition at runtime, so the controls can only ever offer what the
 * component really has — the rule the Handbook's VariantMatrix follows.
 */
export function controlsFromTv(
  tvFn: TvLike,
  pick?: string[],
  initial: Record<string, string> = {},
): Record<string, Control> {
  const out: Record<string, Control> = {};
  const variants = tvFn.variants ?? {};
  for (const [prop, values] of Object.entries(variants)) {
    if (pick && !pick.includes(prop)) continue;
    const options = Object.keys(values);
    const def = tvFn.defaultVariants?.[prop];
    out[prop] = {
      type: "select",
      options,
      default: typeof def === "string" ? def : options[0],
      ...(initial[prop] ? { initial: initial[prop] } : {}),
      fromTv: true,
    };
  }
  return out;
}

/** The default value of every control. */
export function defaultArgs(entry: Pick<ShowcaseEntry, "controls">): Args {
  const a: Args = {};
  for (const [k, c] of Object.entries(entry.controls ?? {})) {
    const init = c.type === "select" ? (c.initial ?? c.default) : c.default;
    a[k] = c.type === "boolean" ? (c.default ?? false) : (init as Args[string]);
  }
  return a;
}

/** The component's own defaults (what a snippet may leave out). */
export function componentDefaults(
  entry: Pick<ShowcaseEntry, "controls">,
): Args {
  const a: Args = {};
  for (const [k, c] of Object.entries(entry.controls ?? {})) {
    a[k] =
      c.type === "boolean" ? (c.default ?? false) : (c.default as Args[string]);
  }
  return a;
}

/** Only the args that differ from the component's default. */
export function nonDefault(
  entry: Pick<ShowcaseEntry, "controls">,
  args: Args,
): Args {
  const d = componentDefaults(entry);
  const out: Args = {};
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === "") continue;
    if (d[k] === v) continue;
    if (d[k] === undefined && v === false) continue;
    out[k] = v;
  }
  return out;
}

/** The import line, in the form the component really exposes. */
export function importLine(
  entry: Pick<
    ShowcaseEntry,
    "importFrom" | "importName" | "importDefault" | "importNamespace"
  >,
): string {
  if (entry.importNamespace)
    return `import * as ${entry.importName} from "${entry.importFrom}";`;
  return entry.importDefault
    ? `import ${entry.importName} from "${entry.importFrom}";`
    : `import { ${entry.importName} } from "${entry.importFrom}";`;
}

/** An attribute list from args: strings quoted, true bare, numbers braced. */
export function attrs(args: Args, skip: string[] = []): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(args)) {
    if (skip.includes(k) || v === undefined || v === false || v === "")
      continue;
    if (v === true) parts.push(k);
    else if (typeof v === "number") parts.push(`${k}={${v}}`);
    else parts.push(`${k}="${String(v).replace(/"/g, "&quot;")}"`);
  }
  return parts.length ? " " + parts.join(" ") : "";
}

/**
 * The Svelte 5 usage snippet that follows the stage: only non-default props,
 * the correct import form. An entry with `code()` supplies the markup body.
 */
export function snippetFor(entry: ShowcaseEntry, args: Args): string {
  const nd = nonDefault(entry, args);
  let body: string;
  if (entry.code) {
    body = entry.code(nd).trim();
  } else {
    const label =
      typeof nd["label"] === "string"
        ? (nd["label"] as string)
        : typeof args["label"] === "string"
          ? (args["label"] as string)
          : "";
    const a = attrs(nd, ["label"]);
    body = label
      ? `<${entry.importName}${a}>${label}</${entry.importName}>`
      : `<${entry.importName}${a} />`;
  }
  const extra = entry.codeScript ? entry.codeScript(nd).trim() : "";
  const script = mergeImports([
    importLine(entry),
    ...(extra ? extra.split("\n") : []),
  ])
    .map((l) => (l ? "  " + l : l))
    .join("\n");
  return `<script lang="ts">\n${script}\n</script>\n\n${breakLongTags(body)}\n`;
}

/**
 * Puts each attribute of an opening tag on its own line when the tag's line
 * runs past `max` characters, the way Prettier prints Svelte (AmountField's 150-character line ran off the code box at 1440). Quoted values and brace
 * expressions stay whole; lines that are not a tag are left alone.
 */
export function breakLongTags(code: string, max = 80): string {
  return code
    .split("\n")
    .map((line) => {
      if (line.length <= max) return line;
      const m = /^(\s*)<([A-Za-z][\w.:-]*)/.exec(line);
      if (!m) return line;
      const indent = m[1]!;
      let i = m[0].length;
      const attrs: string[] = [];
      let cur = "";
      let depth = 0;
      let quote = "";
      for (; i < line.length; i++) {
        const ch = line[i]!;
        if (quote) {
          cur += ch;
          if (ch === quote) quote = "";
          continue;
        }
        if (ch === '"' || ch === "'") {
          quote = ch;
          cur += ch;
          continue;
        }
        if (ch === "{") depth++;
        if (ch === "}") depth--;
        if (depth === 0 && (ch === ">" || (ch === "/" && line[i + 1] === ">")))
          break;
        if (depth === 0 && /\s/.test(ch)) {
          if (cur) attrs.push(cur);
          cur = "";
          continue;
        }
        cur += ch;
      }
      if (cur) attrs.push(cur);
      if (i >= line.length || attrs.length < 2) return line;
      const close = line[i] === "/" ? "/>" : ">";
      const rest = line.slice(i + close.length);
      const head = `${indent}<${m[2]}`;
      const lines = [head, ...attrs.map((a) => `${indent}  ${a}`)];
      if (close === "/>")
        return [...lines, `${indent}/>`, ...(rest ? [indent + rest] : [])].join(
          "\n",
        );
      return [
        ...lines,
        `${indent}>${rest ? "\n" + indent + "  " + rest.replace(/^(.*?)(<\/[\w.:-]+>)$/, "$1\n" + indent + "$2") : ""}`,
      ].join("\n");
    })
    .join("\n");
}

/**
 * Named imports from one module become one line, in first-seen order (seven snippets imported twice from the same index.js). Default and
 * namespace imports, and every other line, stay as they are.
 */
export function mergeImports(lines: string[]): string[] {
  const NAMED = /^import\s+\{([^}]*)\}\s+from\s+(["'])([^"']+)\2;?$/;
  const seen = new Map<string, { at: number; names: string[] }>();
  const out: string[] = [];
  for (const l of lines) {
    const m = NAMED.exec(l.trim());
    if (!m) {
      out.push(l);
      continue;
    }
    const names = m[1]!
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const hit = seen.get(m[3]!);
    if (hit) {
      for (const n of names) if (!hit.names.includes(n)) hit.names.push(n);
      out[hit.at] = `import { ${hit.names.join(", ")} } from "${m[3]}";`;
    } else {
      seen.set(m[3]!, { at: out.length, names });
      out.push(`import { ${names.join(", ")} } from "${m[3]}";`);
    }
  }
  return out;
}
