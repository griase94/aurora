/**
 * `pnpm kit:gen` — the four JSON files the Kit-Handbuch reads instead of being told.
 *
 * Everything this script emits could have been typed into an MDX page by hand.
 * That is precisely why it exists: the design plate claimed "8 Varianten,
 * 12 Groessen" for a component that has eleven of each, and no reader could
 * have known. A generated number is either right or visibly absent.
 *
 * Output lands in `apps/docs/src/lib/kit/generated/` (gitignored) and is read through
 * `apps/docs/src/lib/kit/handbuch/generated.ts`, which tolerates the files not existing —
 * so a fresh clone still typechecks and still builds, it just says "noch nicht
 * erzeugt" where a number would be.
 *
 * USAGE SCAN: ported to TypeScript rather than shelling out to
 * docs/design/audit/2026-09-07-kit-pruefbericht/tools/inventory.py. Three
 * reasons, all of them measured: the Vercel image's python3 is unverified; that
 * script writes inventory.json + inventory.md back into docs/design/, so every
 * `kit:build` would dirty a tracked directory; and the site needs a
 * per-component caller LIST, which that script does not emit.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  FAMILY_ROOT,
  SVELTE_LIB,
  TOKENS_ROOT,
  entryFile,
  publicEntries,
} from "../../../scripts/aurora-entries.mjs";
import {
  createExportReader,
  resolveSpec,
} from "../../../scripts/codemods/aurora-exports.mjs";
import { currentCitations } from "./kit-citations.js";
import {
  chooseMissing,
  chooseRows,
  componentFacts,
  componentMd,
  componentRows,
  docPages,
  isPublicComponent,
  kitIndex,
  llmsFullTxt,
  llmsTxt,
  publicNames,
  pageMd,
  propsDataset,
  storyFacts,
  withoutStudioKnobs,
} from "./kit-index.js";
import { atlasPages } from "./atlas-pages.js";
import {
  catalogIndex,
  inCatalogue,
  readTables,
  tableProblems,
} from "./kit-catalog.js";
import { PLATE, expectedPlate } from "./kit-plate-tokens.js";
import {
  ladderRung,
  ladderStatus,
  STABLE_CALLERS,
} from "../src/lib/kit/status-ladder.js";
import { safelistCss } from "./kit-safelist.js";
import { partLevels } from "../src/lib/kit/showcase/plugins/kit-inventory.js";
// By path, not by the package specifier: Atlas's Vite config imports this
// file, Vite loads a config through Node, and Node externalises a package
// import and cannot map the package sources' .js endings back to .ts. A
// relative import is bundled with the config instead.
import { renderModeBlocks } from "../../../packages/tokens/src/lib/generate.js";
import {
  DEPRECATED_ALIASES,
  TOKENS,
} from "../../../packages/tokens/src/lib/tokens/index.js";
import { RULES as CHARTER_RULES } from "./kit-api.js";
import {
  REPO,
  adoptedByName,
  adoptionOf,
  appLib,
  appRoot,
  appSrc,
  appTestRoots,
  kitConfig,
  kitHelper,
  kitRootTests,
  kitRoots,
  requireAdoption,
  requireKitFiles,
  type AdoptionCount,
  type AdoptionSnapshot,
} from "./kit-roots.js";

// KIT_GEN_OUT: another folder (the public-mode test compares two runs).
const OUT =
  process.env["KIT_GEN_OUT"] ??
  join(REPO, "apps", "docs", "src", "lib", "kit", "generated");
const AURORA = join(REPO, TOKENS_ROOT, "aurora.css");
const UI = join(REPO, FAMILY_ROOT);
/**
 * The consuming app this run reads (KIT_APP_ROOT, see kit-roots.ts), or
 * null: then the kit is measured on its own trees and the adoption by apps
 * comes from apps/docs/data/adoption.json.
 */
const APP = appRoot();
/** The app's components (its src/lib), read only with an app root. */
const appComponents = (app: string | null): string | null => {
  const lib = appLib(app);
  return lib ? join(lib, "components") : null;
};
/** Where the caller scans read: the app's sources (with an app root) and Aurora's package sources. */
const sourceRoots = (app: string | null): string[] => [
  ...(appSrc(app) ? [appSrc(app)!] : []),
  join(REPO, SVELTE_LIB),
];

const rel = (p: string) => relative(REPO, p).split("\\").join("/");

// ── file walking ───────────────────────────────────────────────────────────

function walk(dir: string, match: (p: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, match));
    else if (match(full)) out.push(full);
  }
  return out;
}

// ── 1. tokens ──────────────────────────────────────────────────────────────

interface TokenRow {
  name: string;
  light: string;
  dark: string;
  note?: string;
  /** aurora.css line of the light declaration. */
  line: number;
  /** aurora.css line of the `.dark` override, when the dark block has one. */
  darkLine?: number;
}

/**
 * The text of a CSS comment as a Handbuch note, or undefined for a section
 * rule (a comment that opens with `──`, as in `── Brand ──`). `>=` prints as `≥` held to its number by a
 * no-break space, so "(≥ 3:1)" never breaks after the sign.
 */
function commentNote(comment: string): string | undefined {
  const text = comment
    .replace(/^\/\*+|\*+\/$/g, "")
    .replace(/(^|\s)\*(?=\s)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text === "" || text.startsWith("──")) return undefined;
  return (
    text
      // A letter-and-digit code with its option letter reads as one token, never split.
      .replace(/\b(D\d+) ([A-Z])\b/g, "$1\u00a0$2")
      .replace(/>=\s*/g, "\u2265\u00a0")
      .replace(/<=\s*/g, "\u2264\u00a0")
  );
}

/**
 * Parse aurora.css's light and dark declaration blocks.
 *
 * Values are recorded AS AUTHORED (var() chains and color-mix() included). The
 * site resolves them in the browser with two probe elements, which is the only
 * honest way to show a `color-mix(in oklab, …)` as a swatch — a parser would
 * have to re-implement the browser's colour maths to get the same answer.
 */
export function tokens(): TokenRow[] {
  // The stylesheet writes a colour once, as `light-dark(light, dark)`. A row
  // needs a value per mode, so it is read off the token list's two plain
  // mode blocks; the line stays the declaration's line in the real file.
  const lines = new Map<string, number[]>();
  readFileSync(AURORA, "utf8")
    .split("\n")
    .forEach((text, i) => {
      const m = /^\s*(--[a-z0-9-]+)\s*:/i.exec(text);
      if (m) lines.set(m[1]!, [...(lines.get(m[1]!) ?? []), i + 1]);
    });
  return parseTokens(renderModeBlocks(TOKENS))
    .map((row) => {
      // An old name cites the line of its --au-* token, where the value is
      // written, not the alias line that only points at it.
      const token = DEPRECATED_ALIASES[row.name.slice(2)];
      const at = (token && lines.get(`--${token}`)) ||
        lines.get(row.name) || [row.line];
      return {
        ...row,
        line: at[0]!,
        // A value that is no colour has its Dark declaration in the Dark
        // block; a colour's Dark half sits on the same line.
        ...(row.darkLine === undefined ? {} : { darkLine: at[1] ?? at[0]! }),
      };
    })
    .sort((a, b) => a.line - b.line);
}

/**
 * The note rule, in one place:
 * - a comment on the declaration's own line is its note;
 * - otherwise a comment (one line or a block) that ends on the line directly
 *   above the declaration is its note;
 * - a blank line, a selector or a brace in between makes the comment a family
 *   comment, which the Farbe page shows as a section, not per row;
 * - a section rule (`── Brand ──`) is never a note.
 */
export function parseTokens(source: string): TokenRow[] {
  const lines = source.split("\n");
  const light = new Map<
    string,
    { value: string; line: number; note?: string }
  >();
  const dark = new Map<string, { value: string; line: number }>();

  let inDark = false;
  let pendingNote: string | undefined;
  let block: string[] | undefined;

  // Prettier wraps a long color-mix() over several lines; join a declaration
  // back onto its first line so the row keeps its value (and its line).
  const joined: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]!;
    if (/^\s*--[a-z0-9-]+\s*:/i.test(line) && !line.includes(";")) {
      let j = i;
      let done = false;
      while (!done && j + 1 < lines.length) {
        j += 1;
        const next = lines[j]!;
        line += " " + next.trim();
        lines[j] = "";
        done = next.includes(";");
      }
      line = line.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
    }
    joined.push(line);
  }

  joined.forEach((raw, i) => {
    const line = raw.trim();

    if (block) {
      block.push(line);
      if (line.includes("*/")) {
        pendingNote = commentNote(block.join(" "));
        block = undefined;
      }
      return;
    }

    if (/^\[data-theme="aurora"\]\.dark\s*\{/.test(line)) inDark = true;

    const decl = line.match(/^(--[a-z0-9-]+)\s*:\s*([^;]+);/i);
    if (!decl) {
      if (line.startsWith("/*") && !line.includes("*/")) {
        block = [line];
      } else if (line.startsWith("/*")) {
        pendingNote = commentNote(line);
      } else {
        // A blank line, selector or brace: the comment above is a family's.
        pendingNote = undefined;
      }
      return;
    }
    const trailing = line.match(/;\s*\/\*\s*(.+?)\s*\*\/\s*$/);
    const name = decl[1]!;
    const value = decl[2]!;
    if (inDark) {
      if (!dark.has(name)) dark.set(name, { value: value.trim(), line: i + 1 });
    } else if (!light.has(name)) {
      const own = trailing ? commentNote(`/* ${trailing[1]} */`) : undefined;
      light.set(name, {
        value: value.trim(),
        line: i + 1,
        note: own ?? pendingNote,
      });
    }
    pendingNote = undefined;
  });

  return [...light.entries()]
    .map(([name, v]) => ({
      name,
      light: v.value,
      // A token the dark block does not override keeps its light value — that
      // is a fact about the palette, not a gap, and the page says so by showing
      // the same value twice.
      dark: dark.get(name)?.value ?? v.value,
      note: v.note,
      line: v.line,
      ...(dark.has(name) ? { darkLine: dark.get(name)!.line } : {}),
    }))
    .sort((a, b) => a.line - b.line);
}

// ── 2. usage ───────────────────────────────────────────────────────────────

interface UsageRow {
  component: string;
  /**
   * Without an app root: the apps' call sites of this name from the adoption
   * snapshot (counts only; the files are not known). Atlas adds them to the
   * caller list's length when it grades one component of a shared folder.
   */
  adopted?: number;
  /** App files that import it (see CALLER_RULE). */
  callers: string[];
  /** Other ui/ folders' files that import it — kit siblings, not app usage. */
  siblings: string[];
}

/**
 * The one counting rule, printed by `kit:gen` and on the Status board, so a
 * reader can check any number the site shows.
 */
export const CALLER_RULE =
  "callers = files under src/ that import the component (by @aurora entry, $lib or relative path), excluding tests, stories, Atlas specimens, the kit sites (apps/docs/src/lib/kit) and files inside the component's own folder; files in OTHER ui/ folders are counted separately as kit siblings";

/**
 * The counting rule of a run without an app: the package's own importers
 * (the one tree `sourceRoots(null)` scans) plus the call sites the adoption
 * snapshot records (CALLER_RULE, measured in the consuming app by
 * `pnpm kit:adoption`).
 */
export const SNAPSHOT_CALLER_RULE =
  "callers = the package's own files that import the component (packages/svelte/src/lib; excluding tests, stories and files inside the component's own folder) plus the consuming apps' call sites from apps/docs/data/adoption.json; files in OTHER ui/ folders are counted separately as kit siblings";

/** The counting rule of a run with neither an app nor a snapshot (KIT_NO_ADOPTION=1). */
export const KIT_ONLY_CALLER_RULE =
  "callers = the package's own files that import the component (packages/svelte/src/lib; excluding tests, stories and files inside the component's own folder); no app's call sites count; files in OTHER ui/ folders are counted separately as kit siblings";

/** The rule a run counts by: with an app root, with only the snapshot, or with neither. */
export function countingRule(
  app: string | null,
  snapshot: AdoptionSnapshot | null,
): string {
  if (app) return CALLER_RULE;
  return snapshot ? SNAPSHOT_CALLER_RULE : KIT_ONLY_CALLER_RULE;
}

/**
 * Every import form that can reach `ui/**`, including the one that used to be
 * invisible.
 *
 * `import * as Dialog from "$lib/components/ui/dialog/index.js"` matched
 * nothing under the old pattern, and the dialog family is written that way at
 * every callsite: it reported 0 callers against a real 10, sheet 0 against 7,
 * popover 0 against 6. A component the site calls a deletion candidate because
 * of a regex is worse than no number at all.
 */
const IMPORT_RE =
  /import\s+(?:type\s+)?(?:\*\s+as\s+([A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)\s*(?:,\s*)?)?\s*(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g;

/** One parsed import statement, in the four shapes that reach `ui/**`. */
export interface ParsedImport {
  /** `import * as Dialog from …` */
  namespace?: string;
  /** `import Foo from …` */
  default?: string;
  /** `import { A, B as C } from …` — the names as WRITTEN at the callsite. */
  named: string[];
  specifier: string;
}

/**
 * Every import in a file. Exported so a test can plant each shape as a string
 * rather than as a fixture tree — the namespace form is the one that was
 * invisible, and a regex is exactly the kind of thing that must be planted
 * against rather than read.
 */
export function parseImports(text: string): ParsedImport[] {
  const out: ParsedImport[] = [];
  for (const m of text.matchAll(IMPORT_RE)) {
    const [, namespaceName, defaultName, named, specifier] = m;
    if (!specifier) continue;
    out.push({
      ...(namespaceName ? { namespace: namespaceName } : {}),
      ...(defaultName ? { default: defaultName } : {}),
      named: (named ?? "")
        .split(",")
        .map(
          (part) =>
            part
              .split(/\s+as\s+/)[0]
              ?.replace(/\btype\b/g, "")
              .trim() ?? "",
        )
        .filter(Boolean),
      specifier,
    });
  }
  return out;
}

/** What a ui/ folder (or top-level file) exports, read from its own index.ts. */
export function exportsOf(target: string): string[] {
  const abs = join(REPO, target);
  const index = join(abs, "index.ts");
  if (!existsSync(index)) {
    // A top-level `ui/<Name>.svelte` exports itself under its file name.
    return [basename(target, ".svelte")];
  }
  const text = readFileSync(index, "utf8");
  const names = new Set<string>();
  for (const block of text.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of (block[1] ?? "").split(",")) {
      const cleaned = part.replace(/\btype\b/g, "").trim();
      if (!cleaned) continue;
      // `Root as Button` exports BUTTON; the local name is nobody's business.
      const exported = cleaned
        .split(/\s+as\s+/)
        .pop()
        ?.trim();
      if (exported && /^[A-Za-z_$][\w$]*$/.test(exported)) names.add(exported);
    }
  }
  for (const direct of text.matchAll(
    /export\s+(?:const|function|class)\s+([A-Za-z_$][\w$]*)/g,
  )) {
    names.add(direct[1]!);
  }
  return [...names];
}

/**
 * Which kit target a specifier or a repo path points at, or null: a
 * `$lib/components/…` specifier, or a repo-relative path (what a relative
 * import or an entry's re-export resolves to), in the app or in Aurora's
 * package.
 */
export function targetOf(
  specifier: string,
  app: string | null = APP,
): string | null {
  const m = /^\$lib\/components\/(.+)$/.exec(specifier);
  // `$lib/components/ui/…` is where Aurora lived before the move (app#659): a
  // test that still writes it names the same target (import forms quoted as
  // fixtures count, as they did).
  const named = m
    ? `src/lib/components/${m[1]!}`
    : /^(src|packages)\//.test(specifier)
      ? specifier
      : null;
  const legacy = "src/lib/components/ui/"; // aurora-workspace: keep
  const repoPath = named?.startsWith(legacy)
    ? `${FAMILY_ROOT}/${named.slice(legacy.length)}`
    : named;
  if (!repoPath) return null;
  const path = repoPath.replace(/\.js$/, "").replace(/\/index(?:\.ts)?$/, "");
  const known = targetSet(app);
  if (known.has(path)) return path;
  if (known.has(`${path}.svelte`)) return `${path}.svelte`;
  // A deep import (`ui/button/button.svelte`) belongs to its folder target.
  for (const t of known) {
    if (!t.endsWith(".svelte") && path.startsWith(`${t}/`)) return t;
  }
  return null;
}

let exportReader: ReturnType<typeof createExportReader> | null = null;

/** The files that define a public entry (scripts/aurora-entries.mjs). */
const ENTRY_FILES = new Set(
  publicEntries(REPO)
    .map((e) => e.file)
    .filter((f) => f.endsWith("/index.ts")),
);

/**
 * The kit targets an `@aurora/*` import reaches (app#646), each with the names
 * it brings in. A name is traced through its entry to the file that declares
 * it, so `import { ConfirmDialog } from "@aurora/svelte/confirm-dialog"`
 * counts for ui/ConfirmDialog.svelte exactly as the `$lib` path did; a
 * namespace import counts for the entry's own folder.
 */
export function auroraTargets(
  specifier: string,
  imported: string[],
  namespace: boolean,
  app: string | null = APP,
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const file = entryFile(specifier);
  if (!file) return out;
  const add = (target: string | null, name: string | null) => {
    if (!target) return;
    const list = out.get(target) ?? [];
    if (name && !list.includes(name)) list.push(name);
    out.set(target, list);
  };
  if (namespace || imported.length === 0) {
    add(targetOf(dirname(file), app), null);
    return out;
  }
  const reader = (exportReader ??= createExportReader(REPO));
  // The files the entry re-exports from: a name declared outside ui/ (Tone,
  // from styles/tone.ts through ui/_shared/tone.ts) counts for the ui/
  // file that hands it on.
  const hops = [
    ...readFileSync(join(REPO, file), "utf8").matchAll(
      /from\s+["']([^"']+)["']/g,
    ),
  ]
    .map((m) => resolveSpec(file, m[1]!))
    .filter((f): f is string => f !== null);
  for (const name of imported) {
    const origin = reader.originOf(file, name)?.origin.file ?? file;
    const hop = hops.find((h) => reader.exportsOf(h).has(name));
    add(targetOf(origin, app) ?? (hop ? targetOf(hop, app) : null), name);
  }
  return out;
}

const targetCache = new Map<string, Set<string>>();
function targetSet(app: string | null = APP): Set<string> {
  const key = app ?? "";
  if (!targetCache.has(key)) targetCache.set(key, new Set(kitTargets(app)));
  return targetCache.get(key)!;
}

/**
 * Who imports what from `ui/**`, by NAME and by TARGET.
 *
 * Two keys because two questions are asked. Chapter 12 asks "who uses Button",
 * which is a name. The status ladder asks "does this folder have three
 * callers", which is a FOLDER — and keying that by `pascal(folderName)` was
 * wrong three different ways at once: `hero-field` reported 0 because its
 * consumers import `AmountField` and `DateField`, `sonner` reported 0 because
 * it exports `Toaster`, and `date-field` reported 18 because `hero-field`
 * exports a `DateField` too and the two folders' callers were added together.
 *
 * Stories and the kit site are excluded — a component whose only caller is its
 * own story has zero app callers, and counting it would flatter every page.
 *
 * Tests are excluded too (blitz374): the scanner reads raw text, and
 * `tests/unit/kit-gen-attribution.test.ts` carries import forms as string
 * literals — the test written to prove attribution correct became a false
 * caller of dialog, sheet, button, date-field and hero-field. A test holds a
 * component in place; it does not use it. Tests are what `guardsByFolder`
 * counts.
 *
 * Files inside ui/ used to be skipped entirely. A file in ANOTHER ui/ folder
 * is a real consumer, just not an app one (CloseButton over Button,
 * LockBanner over Callout), so it is kept, in its own list.
 */
/** ui/<folder> (or ui/<File>.svelte) a file under ui/ belongs to, else null. */
function uiHome(from: string): string | null {
  if (!from.startsWith(`${FAMILY_ROOT}/`)) return null;
  const m = /^([^/]+)(\/)?/.exec(from.slice(FAMILY_ROOT.length + 1));
  if (!m) return null;
  return m[2] ? `${FAMILY_ROOT}/${m[1]}` : from;
}

/**
 * The repo path an import lands on, for the target lookup: relative paths
 * resolved from the importing file, `$lib/…` as the app's src/lib.
 */
function landing(file: string, raw: string): string {
  if (raw.startsWith(".")) return rel(resolve(dirname(file), raw));
  if (raw === "$lib" || raw.startsWith("$lib/"))
    return `src/lib${raw.slice("$lib".length)}`;
  return raw;
}

export function usage(app: string | null = APP): {
  byName: UsageRow[];
  byTarget: Map<string, Set<string>>;
  siblingsByTarget: Map<string, Set<string>>;
} {
  const sources = sourceRoots(app)
    .flatMap((root) => walk(root, (p) => /\.(svelte|ts)$/.test(p)))
    .filter((p) => !/\.(stories|showcase|test|spec)\./.test(p));

  const byComponent = new Map<string, Set<string>>();
  const siblingsByComponent = new Map<string, Set<string>>();
  const byTarget = new Map<string, Set<string>>();
  const siblingsByTarget = new Map<string, Set<string>>();

  for (const file of sources) {
    const from = rel(file);
    if (from.startsWith("apps/docs/src/lib/kit/")) continue;
    // A package entry that only hands a root-level file on (ui/confirm-dialog
    // for ConfirmDialog.svelte, app#646) is plumbing, like a family's own index.
    if (ENTRY_FILES.has(from)) continue;
    const home = uiHome(from);
    const text = readFileSync(file, "utf8");

    for (const m of text.matchAll(IMPORT_RE)) {
      const [, namespaceName, defaultName, named, raw] = m;
      if (!raw) continue;
      if (raw.startsWith("@aurora/")) {
        const written = (named ?? "")
          .split(",")
          .map(
            (part) =>
              part
                .split(/\s+as\s+/)[0]
                ?.replace(/\btype\b/g, "")
                .trim() ?? "",
          )
          .filter(Boolean);
        for (const [target, picked] of auroraTargets(
          raw,
          written,
          Boolean(namespaceName),
          app,
        )) {
          if (from === target || from.startsWith(`${target}/`)) continue;
          const tByTarget = home === null ? byTarget : siblingsByTarget;
          const tByComponent =
            home === null ? byComponent : siblingsByComponent;
          if (!tByTarget.has(target)) tByTarget.set(target, new Set());
          tByTarget.get(target)!.add(from);
          const names = namespaceName ? exportsOf(target) : picked;
          for (const name of names) {
            if (!tByComponent.has(name)) tByComponent.set(name, new Set());
            tByComponent.get(name)!.add(from);
          }
        }
        continue;
      }
      // admin/ and layout/ reach their neighbours by relative path
      // (`./BeitragCell.svelte`), and Aurora's own files reach theirs that
      // way since the move to packages/ (app#659): resolved to a repo path so
      // they count.
      const specifier = landing(file, raw);
      const target = targetOf(specifier, app);
      if (!target) continue;
      // Inside the target itself an import is plumbing, not usage at all.
      if (from === target || from.startsWith(`${target}/`)) continue;
      const tByTarget = home === null ? byTarget : siblingsByTarget;
      const tByComponent = home === null ? byComponent : siblingsByComponent;

      if (!tByTarget.has(target)) tByTarget.set(target, new Set());
      tByTarget.get(target)!.add(from);

      const names: string[] = [];
      if (defaultName) names.push(defaultName);
      for (const part of (named ?? "").split(",")) {
        const name = part
          .split(/\s+as\s+/)[0]
          ?.replace(/\btype\b/g, "")
          .trim();
        if (name) names.push(name);
      }
      if (namespaceName) {
        // `import * as Dialog` uses whatever the folder exports. Attributing it
        // to the alias would invent a component called "Dialog" that no page
        // documents; attributing it to every export is what actually happened.
        names.push(...exportsOf(target));
      }
      if (names.length === 0) {
        const stem = specifier
          .split("/")
          .pop()
          ?.replace(/\.svelte$/, "");
        if (stem) names.push(stem);
      }
      for (const name of names) {
        if (!tByComponent.has(name)) tByComponent.set(name, new Set());
        tByComponent.get(name)!.add(from);
      }
    }
  }

  const names = new Set([...byComponent.keys(), ...siblingsByComponent.keys()]);
  return {
    byName: [...names]
      .map((component) => ({
        component,
        callers: [...(byComponent.get(component) ?? [])].sort(),
        siblings: [...(siblingsByComponent.get(component) ?? [])].sort(),
      }))
      .sort((a, b) => b.callers.length - a.callers.length),
    byTarget,
    siblingsByTarget,
  };
}

// ── 3. changelog ───────────────────────────────────────────────────────────

interface ChangelogRow {
  folder: string;
  entries: { date: string; subject: string; sha: string }[];
  /** Changes before the kit era (KIT_ERA), counted, not listed. */
  earlier: number;
  /**
   * The checkout is shallow (a Vercel build clones a few commits): `git log`
   * would stop where the clone stops, so no history and no `earlier` count is
   * published, instead of truncated ones. The page says so.
   */
  unavailable?: true;
}

/** Whether `repo` is a shallow clone (`git rev-parse --is-shallow-repository`). */
export function isShallowRepo(repo: string = REPO): boolean {
  try {
    return (
      execFileSync("git", ["rev-parse", "--is-shallow-repository"], {
        cwd: repo,
        encoding: "utf8",
      }).trim() === "true"
    );
  } catch {
    return false;
  }
}

/**
 * The kit era: a component's page lists what changed since, and counts what
 * came before. Configuration (`era` in apps/docs/kit.config.json, `KIT_ERA`
 * over it), not a search over commit messages: a later revert or a body
 * citing the opening PR moved the era. A repo that imports
 * the kit without its history sets it to the import commit's day.
 */
export const KIT_ERA = kitConfig().era;

/**
 * Whether a commit belongs in a component's history. A work-in-progress
 * commit ("WIP …", squashed into its PR's title on merge) and a commit that
 * says `Kit-History: skip` (a campaign-wide sweep) are not a change a reader
 * of that component's page needs; nor is a merge commit.
 */
export function keepInHistory(subject: string, trailer = ""): boolean {
  return (
    !/^(?:WIP\b|fixup!|squash!|Merge (?:branch|remote-tracking branch|origin\/|pull request)\b)/i.test(
      subject.trim(),
    ) && !/\bskip\b/i.test(trailer)
  );
}

export function changelog(
  folders: string[],
  shallow: boolean = isShallowRepo(),
): ChangelogRow[] {
  const era = KIT_ERA;
  if (shallow)
    return folders.map((folder) => ({
      folder,
      entries: [],
      earlier: 0,
      unavailable: true,
    }));
  return folders.map((folder) => {
    const paths = [folder];
    const not = (glob: string) =>
      paths.map((p) => `:(exclude,glob)${p.replace(/\/$/, "")}/${glob}`);
    let raw: string;
    try {
      raw = execFileSync(
        "git",
        [
          // The whole history of the folder, so `earlier` counts every
          // change before the era (a 60-commit cap undercounted).
          "log",
          // A merge is no change of its own: "Merge origin/main into …" led
          // Button's history on a branch build (polish).
          "--no-merges",
          // One zone for every date on a page: Berlin, like the app and the
          // build stamp (an author's +0700 put history a day after the build).
          "--date=format-local:%Y-%m-%d",
          "--format=%ad\u0001%s\u0001%h\u0001%(trailers:key=Kit-History,valueonly,separator=%x2C)",
          "--",
          ...paths,
          // An Atlas specimen lives beside the component but is not a
          // change to it: commits that touch only specimens are not its
          // history (61 of 88 folders once led with an Atlas commit).
          ...not("**/*.showcase.svelte"),
          // Its Handbuch page, its tests and its docs are not the component
          // either: only a commit that changed the code counts (a CI
          // commit and an Atlas story edit led two histories).
          ...not("**/*.stories.svelte"),
          ...not("**/*.demo.svelte"),
          ...not("**/*.mdx"),
          ...not("**/*.test.*"),
          ...not("**/*.spec.*"),
        ],
        {
          cwd: REPO,
          encoding: "utf8",
          env: { ...process.env, TZ: "Europe/Berlin" },
        },
      );
    } catch {
      // A shallow clone or a path git has never seen: an empty list is the
      // honest answer, and the page prints it as such.
      raw = "";
    }
    const kept = raw
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split("\u0001"))
      .filter(([, subject, , trailer]) =>
        keepInHistory(subject ?? "", trailer ?? ""),
      );
    const inEra = kept.filter(([date]) => (date ?? "") >= era);
    return {
      folder,
      entries: inEra.slice(0, 8).map(([date, subject, sha]) => ({
        date: date ?? "",
        subject: subject ?? "",
        sha: sha ?? "",
      })),
      earlier: kept.length - Math.min(8, inEra.length),
    };
  });
}

// ── 4. status ──────────────────────────────────────────────────────────────

interface StatusRow {
  folder: string;
  status: "stable" | "gap" | "unverified";
  hasStory: boolean;
  hasDoc: boolean;
  /** A `*.test.ts` next to the component. */
  hasLocalTest: boolean;
  /** Test files elsewhere that import this folder. Button has two, and none of them is local. */
  guards: string[];
  /**
   * App files importing this folder (CALLER_RULE): scanned with an app root,
   * else the kit's own plus the adoption snapshot's call sites.
   */
  callers: number;
  /**
   * Without an app root: what the adoption snapshot adds, summed over its
   * consumers (call sites are in `callers` already; `tests` count as guards).
   */
  adopted?: AdoptionCount;
  /** The apps' tests that hold it, from the snapshot (`adopted.tests`); 0 with an app root, whose tests are in `guards`. */
  consumerTests: number;
  /** Files in other ui/ folders importing it. Not part of the ladder. */
  siblings: number;
  /** Dated known gaps on the page (notes excluded): the `gap` rung counts them. */
  gaps: number;
  reason: string;
}

/**
 * Apply the ladder written in Workshop/Status board.
 *
 * The mechanical half — story, doc, test, callers — decides between
 * `unverified` and `stable`. A component that clears it but whose page lists
 * a DATED known gap (`parameters.kit.knownIssues`) is `gap`: the gap itself is
 * a human judgement, but reading whether one is recorded is not, and a page
 * that honestly records a gap must not be shown as disputing the site.
 */
/**
 * How many dated GAPS the target's page lists under `knownIssues`. Read as
 * text (the literal lives in a Svelte module script): the array after
 * `knownIssues:` is brace-balanced, and each dated entry in it counts — unless
 * it says `kind: "note"`, which is a remark on record, not a defect.
 */
/** The top-level `{ … }` objects of an array literal's body, brace-balanced. */
function entries(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = -1;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] === "{") {
      if (depth === 0) from = i;
      depth += 1;
    } else if (body[i] === "}") {
      depth -= 1;
      if (depth === 0 && from >= 0) out.push(body.slice(from, i + 1));
    }
  }
  return out;
}

function datedGaps(dir: string, files: string[]): number {
  let n = 0;
  for (const f of files.filter((x) => x.endsWith(".stories.svelte"))) {
    const text = readFileSync(join(dir, f), "utf8");
    const at = text.search(/knownIssues\s*:\s*\[/);
    if (at < 0) continue;
    const start = text.indexOf("[", at);
    let depth = 0;
    for (let i = start; i < text.length; i += 1) {
      if (text[i] === "[") depth += 1;
      else if (text[i] === "]") {
        depth -= 1;
        if (depth === 0) {
          n += entries(text.slice(start + 1, i)).filter(
            (entry) =>
              // Keys bare (`date:`) or quoted (`"date":`, a JSON-style
              // story): DropdownMenu's quoted entry counted 0 and read Stable.
              /\bdate["']?\s*:\s*["'`]\d{4}-\d{2}-\d{2}/.test(entry) &&
              !/\bkind["']?\s*:\s*["'`]note["'`]/.test(entry),
          ).length;
          break;
        }
      }
    }
  }
  return n;
}

export function status(
  byTarget: Map<string, Set<string>>,
  siblingsByTarget: Map<string, Set<string>>,
  app: string | null = APP,
  snapshot: AdoptionSnapshot | null = app ? null : requireAdoption(),
): StatusRow[] {
  const guardsBy = guardsByFolder(app);
  const out: StatusRow[] = [];

  for (const folder of kitTargets(app)) {
    const abs = join(REPO, folder);
    const isFile = folder.endsWith(".svelte");
    const dir = isFile ? dirname(abs) : abs;
    const stem = isFile ? basename(folder, ".svelte") : null;
    const files = readdirSync(dir).filter(
      // A top-level `ui/<Name>.svelte` shares its directory with ten siblings,
      // so its own pages and test have to be matched by stem or every one of
      // them would inherit every other one's story.
      (f) => !stem || f.startsWith(`${stem}.`),
    );
    const hasStory = files.some((f) => f.endsWith(".stories.svelte"));
    const hasDoc = files.some((f) => f.endsWith(".mdx"));
    const hasLocalTest = files.some((f) =>
      /\.(test|spec)\.(ts|svelte)$/.test(f),
    );
    const guards = guardsBy.get(folder) ?? [];
    // Counted per TARGET, never by guessing a component name out of the folder
    // name. `hero-field` exports AmountField and DateField, `sonner` exports
    // Toaster, and two different folders both export a `DateField` — all three
    // were 0 or double-counted while this looked up `pascal(folderName)`.
    // Without an app root the apps' use is the snapshot's (adoption.json):
    // its call sites join the kit's own callers, its tests the guards.
    const adopted = app ? null : adoptionOf(snapshot, folder);
    const callers =
      (byTarget.get(folder) ?? new Set()).size + (adopted?.callSites ?? 0);
    const siblings = (siblingsByTarget.get(folder) ?? new Set()).size;

    // DEVIATION from the brief's ladder, on purpose. The brief says "co-located
    // test"; taken literally, Button — 69 callers, held in place by
    // control-height-canon.test.ts and responsive-visibility.test.ts — is
    // "unverified", while a component with a one-line local smoke test outranks
    // it. What the rung is asking is whether a test holds the component's
    // behaviour in place, and a test under tests/ that imports this folder does
    // exactly that. Both kinds are recorded separately, so the Status-Tafel can
    // still say WHICH cover a component has.
    const gaps = datedGaps(dir, files);
    const callerWords = `${callers} app caller${callers === 1 ? "" : "s"}`;
    // One ladder for kit:gen and Atlas (apps/docs/src/lib/kit/status-ladder.ts).
    const consumerTests = adopted?.tests ?? 0;
    const rung = ladderRung({
      hasStory,
      hasLocalTest,
      guards,
      consumerTests,
      callers,
      gaps,
    });
    const s: StatusRow["status"] = ladderStatus(rung);
    const short = STABLE_CALLERS - callers;
    // The Callers column already shows the count: the reason says what is
    // missing ("needs 2 more app callers"), not "1 of 3" beside a 1.
    const reason =
      rung === "noStory"
        ? "no story"
        : rung === "noTest"
          ? "no test"
          : rung === "fewCallers"
            ? `needs ${short} more app caller${short === 1 ? "" : "s"}`
            : rung === "gaps"
              ? `${gaps} dated known gap${gaps === 1 ? "" : "s"} on the page`
              : rung === "local"
                ? `story, a test beside it and ${callerWords}`
                : `story, ${guards.length + consumerTests} guard${guards.length + consumerTests === 1 ? "" : "s"} and ${callerWords}`;
    out.push({
      folder,
      status: s,
      hasStory,
      hasDoc,
      hasLocalTest,
      guards,
      callers,
      ...(adopted ? { adopted } : {}),
      consumerTests,
      siblings,
      gaps,
      reason,
    });
  }
  return out.sort((a, b) => a.folder.localeCompare(b.folder));
}

/**
 * Test files (under tests/ or beside the code) that import a given kit target.
 *
 * Matched on the resolved import specifier, not on the
 * component's NAME: a test that merely mentions "Button" in a sentence is not a
 * guard, and a guard that imports the class constant rather than the component
 * still is one.
 */
export function guardsByFolder(
  app: string | null = APP,
  roots: string[] = [...appTestRoots(app), ...kitRoots()],
  rootTests: string[] = kitRootTests(),
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  // Tests in the kit's trees (status-kit.test.ts in ui/ holds Callout,
  // CountBadge and LockChip) and, with an app root, the app's tests/ and the
  // tests beside its sources, read by their imports ($lib or relative)
  // rather than by a substring, so `ui/callout` cannot match a test that only
  // mentions the word.
  // The kit's root tests (kit.config.json `rootTests`) are the kit's guards
  // with or without an app.
  const tests = [
    ...new Set([
      ...roots.flatMap((root) =>
        walk(root, (p) => /\.(test|spec)\.(ts|svelte)$/.test(p)),
      ),
      ...rootTests.filter((p) => /\.(test|spec)\.(ts|svelte)$/.test(p)),
    ]),
  ];
  for (const file of tests) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(IMPORT_RE)) {
      const raw = m[4];
      if (!raw) continue;
      if (raw.startsWith("@aurora/")) {
        const written = (m[3] ?? "")
          .split(",")
          .map(
            (part) =>
              part
                .split(/\s+as\s+/)[0]
                ?.replace(/\btype\b/g, "")
                .trim() ?? "",
          )
          .filter(Boolean);
        for (const target of auroraTargets(
          raw,
          written,
          Boolean(m[1]),
          app,
        ).keys()) {
          if (!map.has(target)) map.set(target, []);
          const list = map.get(target)!;
          if (!list.includes(rel(file))) list.push(rel(file));
        }
        continue;
      }
      const target = targetOf(landing(file, raw), app);
      if (!target) continue;
      if (!map.has(target)) map.set(target, []);
      const list = map.get(target)!;
      if (!list.includes(rel(file))) list.push(rel(file));
    }
  }
  for (const list of map.values()) list.sort();
  return map;
}

/** Every folder under ui/ that holds at least one .svelte file. */
function kitFolders(): string[] {
  if (!existsSync(UI)) return [];
  return readdirSync(UI)
    .filter((entry) => {
      const full = join(UI, entry);
      return (
        statSync(full).isDirectory() &&
        readdirSync(full).some(
          (f) => f.endsWith(".svelte") && !f.endsWith(".showcase.svelte"),
        )
      );
    })
    .map((entry) => rel(join(UI, entry)));
}

/**
 * Everything the Status-Tafel has a row for: the folders, PLUS the eleven
 * top-level `ui/*.svelte` components.
 *
 * Those eleven — AuslageStatusChip, ConfirmDialog, FormFooter, LockBanner,
 * LockChip, MoneyStrip, MonthGroup, ProblemFlag, StatusMedallion, TaskRow,
 * TransactionRow — never grew a folder, and enumerating directories skipped
 * every one of them. The coverage guard demands pages for them, so a
 * Status-Tafel that cannot see them disagrees with the guard about what the kit
 * even contains.
 */
/**
 * The admin/files components the Handbuch documents, by hand — the same list
 * tests/unit/kit-story-coverage.test.ts carries, for the same reason: admin/
 * is full of screens, and a screen is not a kit component.
 */
const NAMED_TARGETS = [
  "admin/YearMenu.svelte",
  "admin/inbox/DecisionBand.svelte",
  "admin/members/BeitragCell.svelte",
  "admin/members/BeitragCellDialog.svelte",
  "admin/members/CellPopover.svelte",
  "admin/members/MemberMatrixRows.svelte",
  "files/BelegViewer.svelte",
];

// An Atlas specimen (`<Name>.showcase.svelte`) is a page beside the
// component, like a story: never a component of its own. Neither is a story
// demo (`<Name>.demo.svelte`): a page's stills and sheets, imported by its
// stories alone (the `*.demo.svelte` fence in src/app.css).
const isComponentFile = (f: string) =>
  f.endsWith(".svelte") &&
  !f.endsWith(".test.svelte") &&
  !f.endsWith(".stories.svelte") &&
  !f.endsWith(".showcase.svelte") &&
  !f.endsWith(".demo.svelte");

/**
 * Every kit target, in the scope the coverage guard uses: ui/ folders and
 * top-level ui/*.svelte, layout/*.svelte, charts/<folder> (not `_shared`),
 * and the named admin/files components. A page's `folder=` is one of these
 * keys, written out in full.
 */
export function kitTargets(app: string | null = APP): string[] {
  const COMPONENTS = appComponents(app);
  const files = (dir: string) =>
    existsSync(dir)
      ? readdirSync(dir)
          .filter(isComponentFile)
          .map((f) => rel(join(dir, f)))
      : [];
  const folders = (dir: string) =>
    existsSync(dir)
      ? readdirSync(dir)
          .filter((entry) => !entry.startsWith("_"))
          .map((entry) => join(dir, entry))
          .filter(
            (full) =>
              statSync(full).isDirectory() &&
              readdirSync(full).some(isComponentFile),
          )
          .map(rel)
      : [];
  return [
    ...kitFolders(),
    ...files(UI),
    // The app's own targets, read only with an app root (KIT_APP_ROOT).
    // app#656: the product components that left core keep their targets.
    ...(COMPONENTS
      ? [
          ...folders(join(COMPONENTS, "product")),
          ...files(join(COMPONENTS, "product")),
          ...files(join(COMPONENTS, "layout")),
          ...folders(join(COMPONENTS, "charts")),
          ...NAMED_TARGETS.map((t) => rel(join(COMPONENTS, t))).filter((t) =>
            existsSync(join(REPO, t)),
          ),
        ]
      : []),
  ];
}

// ── 5. contrast ────────────────────────────────────────────────────────────

/**
 * The guarded contrast pairs, measured — the same list the gate blocks on.
 *
 * Imported from `tests/unit/helpers/aurora-contrast-pairs.ts` rather than
 * re-typed, which is the entire point of that file existing: Foundations/Color
 * shows a human the numbers `aurora-theme-contrast.test.ts` enforces, so the
 * page cannot drift into flattering the palette. A script reaching into tests/
 * is unusual; two copies of a contrast table would be worse.
 */
async function contrast() {
  const why = "the contrast pairs the theme gate enforces";
  // The pairs module imports the other two: check all three first, so any
  // missing one gets the same message.
  requireKitFiles(
    [
      "tests/unit/helpers/aurora-contrast-pairs.ts",
      "tests/unit/helpers/aurora-tokens.ts",
      "tests/unit/helpers/color.ts",
    ],
    why,
  );
  const { build } = await kitHelper<
    typeof import("../../../tests/unit/helpers/aurora-contrast-pairs.js")
  >("tests/unit/helpers/aurora-contrast-pairs.ts", why);
  const { MODES } = await kitHelper<
    typeof import("../../../tests/unit/helpers/aurora-tokens.js")
  >("tests/unit/helpers/aurora-tokens.ts", why);
  const { wcag, lc } = await kitHelper<
    typeof import("../../../tests/unit/helpers/color.js")
  >("tests/unit/helpers/color.ts", why);

  const out: {
    name: string;
    role: string;
    mode: string;
    fg: string;
    bg: string;
    floor: number;
    measured: number;
    lcPin: number;
    lcMeasured: number;
  }[] = [];

  const ROLE_FLOOR: Record<string, number> = {
    body: 4.5,
    nonbody: 4.5,
    ui: 3.0,
  };

  for (const [mode, tokens, dark] of MODES) {
    const i = dark ? 1 : 0;
    for (const pair of build(tokens)) {
      out.push({
        name: pair.name,
        role: pair.role,
        mode,
        fg: pair.fg,
        bg: pair.bg,
        floor: pair.wcagFloor?.[i] ?? ROLE_FLOOR[pair.role]!,
        measured: Number(wcag(pair.fg, pair.bg).toFixed(2)),
        lcPin: pair.lcPin[i]!,
        lcMeasured: Math.round(lc(pair.fg, pair.bg)),
      });
    }
  }
  return out;
}

// ── 6. icons ───────────────────────────────────────────────────────────────

/**
 * The lucide subset the app actually imports.
 *
 * The barrel is banned (eslint.config.js:22-28) precisely so this list can be
 * short and knowable; the Foundations/Icons page shows what "short" means today
 * rather than asserting a policy nobody has counted.
 */
function icons(): { name: string; callers: number }[] {
  const counts = new Map<string, number>();
  // Atlas's chrome and specimens are a site about the kit, not a use
  // of it: their icons would put showcase-only glyphs on the Icons page.
  const counted = (p: string) =>
    /\.(svelte|ts)$/.test(p) &&
    !p.endsWith(".showcase.svelte") &&
    !rel(p).startsWith("apps/docs/src/lib/kit/showcase/");
  // The Handbuch's own pages draw icons too, as they did from src/lib/kit
  // before the docs app (app#663): the list counts every glyph Aurora ships.
  const roots = [...sourceRoots(APP), join(REPO, "apps", "docs", "src")];
  for (const file of roots.flatMap((root) => walk(root, counted))) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/@lucide\/svelte\/icons\/([a-z0-9-]+)/g)) {
      const icon = m[1]!;
      counts.set(icon, (counts.get(icon) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, callers]) => ({ name, callers }))
    .sort((a, b) => b.callers - a.callers || a.name.localeCompare(b.name));
}

// ── main ───────────────────────────────────────────────────────────────────

/**
 * KIT_PUBLIC=1 (the deployed Aurora Atlas, `pnpm site:atlas`): the private
 * app's route files do not leave the repo. A caller list names a route file
 * "app route 1", "app route 2" (the count is untouched: the status ladder and
 * every "N callers" read the same numbers); a route path in generated prose
 * reads "an app route".
 */
const KIT_PUBLIC = process.env["KIT_PUBLIC"] === "1";
export function publicCallers(files: string[]): string[] {
  // One entry per file, so every count stays what it is.
  let n = 0;
  return files.map((f) =>
    f.startsWith("src/routes/") ? `app route ${++n}` : f,
  );
}
export function publicProse(text: string): string {
  return text.replace(/src\/routes\/[^\s`;,)"']+/g, "an app route");
}

/**
 * The rows a page can ask for: components, and the functions a story names with
 * `usage: "undoToast"`. The other functions and the message packs have no page,
 * and were over a third of what the site loads.
 */
export function rowsWithAPage(rows: UsageRow[]): UsageRow[] {
  const asked = new Set(
    [UI, join(REPO, "apps", "docs", "src")]
      .flatMap((root) => walk(root, (p) => p.endsWith(".stories.svelte")))
      .flatMap((p) => [
        ...readFileSync(p, "utf8").matchAll(
          /["']?usage["']?:\s*["'](\w+)["']/g,
        ),
      ])
      .map((m) => m[1]!),
  );
  return rows.filter(
    (r) => /^[A-Z]/.test(r.component) || asked.has(r.component),
  );
}

/**
 * Without an app root, each usage row carries the snapshot's call sites of
 * its name, and a name only apps import gets a row of its own.
 */
export function withAdoptedNames(
  rows: UsageRow[],
  snapshot: AdoptionSnapshot | null,
): UsageRow[] {
  if (!snapshot?.names) return rows;
  const have = new Set(rows.map((r) => r.component));
  for (const name of Object.keys(snapshot.names))
    if (!have.has(name))
      rows.push({ component: name, callers: [], siblings: [] });
  for (const r of rows) {
    const n = adoptedByName(snapshot, r.component);
    if (n) r.adopted = n;
  }
  rows.sort(
    (a, b) =>
      b.callers.length +
      (b.adopted ?? 0) -
      (a.callers.length + (a.adopted ?? 0)),
  );
  return rows;
}

/**
 * The status rows a public build carries (maintainer content ships in
 * internal builds only): each kit target's public level,
 * Stable or Beta, in the ladder's words ("stable", "unverified"). No caller
 * count, no test path, no reason, no app target. Atlas and the Handbook read
 * `folder` and `status`; Deprecated comes from the page, not from here.
 */
export function publicStatusRows(
  rows: { folder: string; status: StatusRow["status"] }[],
  parts: Map<string, Record<string, "stable" | "unverified">> = new Map(),
): {
  folder: string;
  status: "stable" | "unverified";
  parts?: Record<string, "stable" | "unverified">;
}[] {
  return rows
    .filter((r) => !r.folder.startsWith("src/"))
    .map((r) => ({
      folder: r.folder,
      status: r.status === "stable" ? "stable" : "unverified",
      // A folder of several components: each one's level (Atlas grades them
      // one by one), never the evidence behind it.
      ...(parts.has(r.folder) ? { parts: parts.get(r.folder) } : {}),
    }));
}

/**
 * Writes `text` unless the file already holds it, so a second run writes
 * nothing (a dev server watching the folder reloads only on a real change).
 */
function put(file: string, text: string) {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  writeFileSync(file, text);
}

/**
 * Writes a folder's files and removes the files in it that this run did not
 * write (a removed component leaves no stale page), touching nothing else.
 */
function putFolder(dir: string, files: Map<string, string>) {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir))
    if (!files.has(name)) rmSync(join(dir, name), { recursive: true });
  for (const [name, text] of files) put(join(dir, name), text);
}

function write(name: string, data: unknown) {
  put(join(OUT, `${name}.json`), JSON.stringify(data, null, 2) + "\n");
}

/**
 * Only generate when RUN, never when imported.
 *
 * `tests/unit/kit-gen-attribution.test.ts` imports the attribution helpers to
 * plant against them, and a module that writes five files on import would have
 * that test quietly regenerate the site's data as a side effect of asking it a
 * question.
 */
async function main() {
  mkdirSync(OUT, { recursive: true });
  const { byName: usageRows, byTarget, siblingsByTarget } = usage();
  // Read once, before anything is written: a run without an app and without
  // a snapshot stops here (requireAdoption says how to go on).
  const snapshot = APP ? null : requireAdoption();
  if (!APP) withAdoptedNames(usageRows, snapshot);
  const contrastRows = await contrast();
  write("kit-tokens", tokens());
  if (KIT_PUBLIC)
    for (const r of usageRows) r.callers = publicCallers(r.callers);
  write("kit-usage", rowsWithAPage(usageRows));
  const changelogRows = changelog(kitTargets());
  write("kit-changelog", changelogRows);
  const statusRows = status(byTarget, siblingsByTarget, APP, snapshot);
  write(
    "kit-status",
    KIT_PUBLIC
      ? publicStatusRows(
          statusRows,
          partLevels(REPO, {
            usage: new Map(usageRows.map((r) => [r.component, r])),
            status: statusRows,
          }),
        )
      : statusRows,
  );
  // The files behind each target's caller count, so a page's "N callers" and
  // its "Called from" list read one list (Atlas's header once said 13
  // while its list said none). Its own file: the status board is in
  // Atlas's first load, these lists are not.
  write(
    "kit-callers",
    Object.fromEntries(
      kitTargets().map((t) => [
        t,
        (KIT_PUBLIC ? publicCallers : (x: string[]) => x)(
          [...(byTarget.get(t) ?? new Set<string>())].sort(),
        ),
      ]),
    ),
  );
  write("kit-icons", icons());
  write("kit-contrast", contrastRows);
  // Moved citations, as written → where those lines are now; the site renders
  // through it (generated.ts currentCitation), see apps/docs/scripts/kit-citations.ts.
  write("kit-citations", currentCitations());

  // The agent index. kit.json, llms.txt and llms-full.txt are PUBLIC
  // files of the built site: they land in generated/public/, which
  // apps/docs/.storybook/main.ts serves at the site root. KIT_SITE_URL makes the
  // links absolute; without it they are root-relative.
  const allComponents = componentFacts(kitTargets(), statusRows);
  const components = allComponents.map((c) =>
    KIT_PUBLIC ? withoutStudioKnobs(c) : c,
  );
  const choose = chooseRows(components);
  write("kit-choose", choose);
  // What the API chapter needs beyond the docgen, by source file (see
  // `propsDataset`): the props each source declares itself, the Studio knobs
  // the public build hides, and a family's parts.
  write("kit-props", propsDataset(allComponents, components, KIT_PUBLIC));
  write("kit-choose-missing", chooseMissing(components, choose));
  write(
    "kit-titles",
    storyFacts().map((s) => ({
      title: s.title,
      file: s.file,
      docsId: s.mdx ? s.docsId : null,
    })),
  );
  const PUBLIC = join(OUT, "public");
  mkdirSync(PUBLIC, { recursive: true });
  const base = (process.env["KIT_SITE_URL"] ?? "").replace(/\/$/, "");
  const publish = (text: string) => (KIT_PUBLIC ? publicProse(text) : text);
  // Without an app the index lists what a consumer can import: the public
  // set (documented core components), as the public build always did. The
  // maintainer's extras (repo rules, Workshop pages, Studio knobs) are
  // KIT_PUBLIC's to drop, a separate question.
  const indexed =
    APP || KIT_PUBLIC ? components : components.filter(isPublicComponent);
  const emit = {
    publicBuild: KIT_PUBLIC,
    base,
    known: publicNames(components),
  };
  put(
    join(PUBLIC, "kit.json"),
    publish(
      JSON.stringify(
        {
          ...kitIndex(indexed, emit),
          // The charter's checked rules, by stable id (the R- rules are review
          // rules and live in CHARTER.md only).
          charter: {
            source: "CHARTER.md in the @aurora/svelte package",
            rules: CHARTER_RULES.map(({ id, title }) => ({ id, title })),
          },
        },
        null,
        2,
      ) + "\n",
    ),
  );
  // The small index `aurora-skills choose` reads. A table that leads to a
  // component that is gone must not ship, so the run stops on a problem.
  const tables = readTables();
  const wrong = tableProblems(tables, components.filter(inCatalogue));
  if (wrong.length)
    throw new Error(
      `kit:gen needs sound decision tables (packages/svelte/choose):\n  ${wrong.join("\n  ")}`,
    );
  put(
    join(PUBLIC, "catalog.json"),
    publish(
      JSON.stringify(catalogIndex(components, tables, emit), null, 2) + "\n",
    ),
  );
  put(join(PUBLIC, "llms.txt"), publish(llmsTxt(indexed, base, emit)));
  put(join(PUBLIC, "llms-full.txt"), publish(llmsFullTxt(base, emit)));

  // One record per component with every join done (facts, slug, status rung,
  // guards, callers, history): Atlas reads it instead of measuring the
  // kit a second time. And one public c/<slug>.md per component, for an agent
  // that wants a single page. The folder is rebuilt, so a removed component
  // leaves no stale page behind.
  const rows = componentRows(components, {
    status: statusRows,
    usage: usageRows,
    changelog: changelogRows,
  });
  // Atlas reads this file in its first load; the examples, do/don't pairs and
  // family parts are for the agent files (kit.json, c/<slug>.md), so they stay out of it.
  write(
    "kit-components",
    rows.map(({ examples: _e, doDont: _d, parts: _p, ...rest }) => rest),
  );
  // Which Handbook pages have an Atlas page (the header and toolbar link only
  // those). Public too: the manager fetches it for the story view's link.
  const atlas = atlasPages(REPO, rows);
  write("kit-atlas", atlas);
  put(join(PUBLIC, "kit-atlas.json"), JSON.stringify(atlas.pages) + "\n");
  const pages = new Map<string, string>();
  for (const row of rows) {
    // A public build writes a page only for what the public index lists.
    if ((KIT_PUBLIC || !APP) && !isPublicComponent(row)) continue;
    pages.set(`${row.slug}.md`, publish(componentMd(row, base, emit)));
  }
  putFolder(join(PUBLIC, "c"), pages);

  // The Start and Foundations pages have no props to list, so their twin is the
  // page's own prose: `p/<slug>.md`, linked from llms.txt.
  const prose = new Map<string, string>();
  for (const page of docPages())
    prose.set(
      `${page.slug}.md`,
      publish(
        pageMd(page, base, {
          ...emit,
          // The chooser lists what the public index lists, and no other row.
          choose:
            KIT_PUBLIC || !APP
              ? choose.filter((r) =>
                  allComponents.some(
                    (c) => c.name === r.component && isPublicComponent(c),
                  ),
                )
              : choose,
          icons: icons(),
        }),
      ),
    );
  putFolder(join(PUBLIC, "p"), prose);

  // The Handbuch's own utilities, as an inline Tailwind source (see
  // apps/docs/scripts/kit-safelist.ts for why a path @source no longer works).
  put(join(OUT, "kit-safelist.css"), await safelistCss(REPO));

  // The plate kit's token blocks follow the app theme (drift test:
  // tests/unit/kit-plate-tokens.test.ts).
  // The plates are the app's (docs/design stays in the app): written only
  // when kit:gen reads an app that has them.
  if (APP && existsSync(join(APP, PLATE))) {
    const plate = expectedPlate(APP);
    if (readFileSync(join(APP, PLATE), "utf8") !== plate) {
      writeFileSync(join(APP, PLATE), plate);
      console.log(`kit:gen -> ${PLATE} token blocks regenerated`);
    }
  }

  console.log(
    `kit:gen -> ${rel(OUT)}  tokens=${tokens().length} components=${usageRows.length} ` +
      `folders=${kitTargets().length} icons=${icons().length} contrast-pairs=${contrastRows.length} ` +
      `index=${components.length}`,
  );
  console.log(`kit:gen counting rule: ${countingRule(APP, snapshot)}`);
  console.log(
    APP
      ? `kit:gen read the app at ${rel(APP) || "."} (KIT_APP_ROOT)`
      : snapshot
        ? `kit:gen read the kit's own trees; adoption by apps from apps/docs/data/adoption.json (generated ${snapshot.generated})`
        : "kit:gen read the kit's own trees; no adoption snapshot (KIT_NO_ADOPTION=1): no app's callers or tests count",
  );
}

if (
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    await main();
  } catch (e) {
    // What is missing (the snapshot, a test helper) and how to go on, as one
    // line; any other failure keeps its stack.
    if (e instanceof Error && /^(no |kit:gen needs )/.test(e.message)) {
      console.error(`kit:gen: ${e.message}`);
      process.exit(1);
    }
    throw e;
  }
}

// Fence sentinel for tests/unit/kit-app-css-leak.test.ts (the by-name
// "./kit-gen.ts" fence in src/app.css). This file is its only writer
// and the app's CSS must never contain it: rotate-[29deg]
