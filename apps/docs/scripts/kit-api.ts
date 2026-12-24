/**
 * kit-api: the API charter's checker (packages/svelte/CHARTER.md).
 *
 * Parses every public component of `@aurora/svelte` (the entry table in
 * scripts/aurora-entries.mjs: each family's `index.ts` and the `.svelte`
 * files it exports) with the Svelte compiler (template) and TypeScript
 * (scripts and prop types), extracts its `$props()` surface (names, types,
 * bindables, defaults, rest, snippets) and the facts of its root element,
 * and reports charter violations by stable rule id (`C-VALUE-1`, ...).
 *
 * No browser, no type checker program: one parse per file, a few seconds for
 * the whole kit. What a parse cannot decide (a keyboard model, whether a
 * variant is "visual only") is a review rule in CHARTER.md, not a check here.
 *
 *   pnpm kit:api                  compare with apps/docs/kit-api.exceptions.json;
 *                                 exit 1 on a new violation or a stale entry
 *   pnpm kit:api --json           the full report as JSON on stdout (exit 0)
 *   pnpm kit:api --all            the readable table of every violation (exit 0)
 *   pnpm kit:api --dataset        write the Handbook's dataset
 *                                 (apps/docs/src/lib/kit/generated/kit-api.json)
 *   pnpm kit:api --write-baseline record today's violations as the baseline
 *                                 (only to bootstrap; the baseline only shrinks)
 *
 *   pnpm kit:api --base <ref>     also fail when the baseline holds more than
 *                                 the one at <ref> (the growth guard)
 *
 * Inline waivers: a rule marked `waivable` below accepts a comment
 * `kit-api-allow C-RESP-1: <reason>`. It covers a violation on its own line
 * or the next line, never the whole file. The reason is required, and every
 * waiver is recorded in the baseline: an unrecorded one fails like a new
 * violation, so adding one is a reviewed baseline change.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseSvelte } from "svelte/compiler";
import ts from "typescript";
import {
  FAMILY_ROOT,
  publicEntries,
} from "../../../scripts/aurora-entries.mjs";
import { TONES } from "@aurora/svelte/tone/vocabulary";

export const REPO = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
export const BASELINE_PATH = "apps/docs/kit-api.exceptions.json";
export const CHARTER_PATH = "packages/svelte/CHARTER.md";
export const DATASET_PATH = "apps/docs/src/lib/kit/generated/kit-api.json";

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export interface Rule {
  id: string;
  /** The rule in a few words (CHARTER.md's heading says the same). */
  title: string;
  /** A waiver comment in the file is accepted for this rule. */
  waivable?: boolean;
}

/** Every rule the checker enforces. CHARTER.md has one section per id. */
export const RULES: readonly Rule[] = [
  {
    id: "C-VALUE-1",
    title: "A value changes through onValueChange, never an alias",
  },
  { id: "C-VALUE-2", title: "value is bindable and paired with onValueChange" },
  { id: "C-OPEN-1", title: "Open state is open + onOpenChange" },
  { id: "C-CHECKED-1", title: "Checked state is checked + onCheckedChange" },
  { id: "C-ROOT-1", title: "ref is bindable and bound to the root" },
  { id: "C-ROOT-2", title: "class is merged on the root" },
  { id: "C-ROOT-3", title: "Rest props are spread on the root" },
  { id: "C-ROOT-4", title: "ref and rest share the root; class wraps it" },
  { id: "C-TESTID-1", title: "Test ids come through rest as data-testid" },
  { id: "C-PART-1", title: "Inner parts take <part>Props, not <part>Class" },
  { id: "C-EXPORT-1", title: "The entry exports <Name>Props" },
  { id: "C-ARIA-1", title: "Native aria-* only, no camelCase aliases" },
  { id: "C-ID-1", title: "Ids come from $props.id(), never random" },
  { id: "C-SLOT-1", title: "The root carries data-slot" },
  { id: "C-SLOT-2", title: "data-slot values are kebab-case" },
  { id: "C-STATE-1", title: "data-state holds a state word, never a boolean" },
  {
    id: "C-STATE-2",
    title: "Tabs are active|inactive; on|off is for toggles",
  },
  { id: "C-SIZE-1", title: "size is sm | md | lg (xl for kiosk)" },
  { id: "C-TONE-1", title: "tone uses the Tone vocabulary" },
  { id: "C-TONE-2", title: "A tone is called tone, not intent or variant" },
  { id: "C-CALLBACK-1", title: "Custom callbacks are camelCase onXxx" },
  {
    id: "C-CALLBACK-2",
    title: "Named actions: onConfirm, onCommit, onDismiss",
  },
  { id: "C-SNIPPET-1", title: "Snippets use the shared names" },
  { id: "C-COLL-1", title: "Collections are generic over the item type" },
  { id: "C-COLL-2", title: "Collections take items with getKey and getLabel" },
  { id: "C-MSG-1", title: "No user-facing default strings in props" },
  { id: "C-I18N-1", title: "No literal locale in Intl or toLocaleString" },
  { id: "C-FORM-1", title: "A data-entry control takes part in forms" },
  { id: "C-DEP-1", title: "No dependency types in public props" },
  {
    id: "C-RESP-1",
    title: "Container queries, not viewport breakpoints",
    waivable: true,
  },
  { id: "C-RTL-1", title: "Logical direction, not left and right" },
  {
    id: "C-DENSITY-1",
    title: "Control heights come from the size tokens",
    waivable: true,
  },
  { id: "C-MOTION-1", title: "Durations come from the motion tokens" },
  { id: "C-SSR-1", title: "No browser globals at script top level" },
  {
    id: "C-DEPRECATED-1",
    title: "@deprecated names the replacement, never a version",
  },
  { id: "C-DOC-1", title: "Every declared prop has a description" },
];

const RULE_IDS = new Set(RULES.map((r) => r.id));

// ---------------------------------------------------------------------------
// Types of the report
// ---------------------------------------------------------------------------

export interface PropFact {
  name: string;
  /** The local name it is destructured to, when renamed (`class: className`). */
  local: string;
  bindable: boolean;
  /** The default's source text, when it has one. */
  default?: string;
  /** The declared type's source text, when declared in kit sources. */
  type?: string;
  /** Declared with a JSDoc description. Inherited props count as described. */
  documented: boolean;
  snippet: boolean;
}

export interface Violation {
  rule: string;
  message: string;
  /** The source line, when the finding has one (waivers match on it). */
  line?: number;
}

export interface ComponentReport {
  /** Path below packages/svelte/src/lib/components/ui: the stable key. */
  key: string;
  /** Its public name (the longest export alias). */
  name: string;
  /** The entry that exports it (`@aurora/svelte/dialog`). */
  entry: string;
  generic: boolean;
  props: PropFact[];
  rest: string | null;
  root: {
    /** The tag or component name of the root element, or null (renders no DOM of its own). */
    tag: string | null;
    ref: boolean;
    class: boolean;
    rest: boolean;
    slot: string | null;
  };
  violations: Violation[];
  waivers: { rule: string; reason: string; line: number }[];
}

export interface KitApiReport {
  rules: (Rule & { violations: number; components: number })[];
  components: ComponentReport[];
  totals: {
    components: number;
    compliant: number;
    violations: number;
  };
}

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

const SIZES = new Set(["sm", "md", "lg", "xl"]);

/** C-DENSITY-1: the elements a user operates, and the heights that pin one. */
const INTERACTIVE_TAGS = new Set([
  "button",
  "a",
  "input",
  "select",
  "textarea",
  "summary",
]);
const INTERACTIVE_ROLES =
  /^(?:button|link|option|menuitem(?:radio|checkbox)?|tab|checkbox|radio|switch|combobox|slider|spinbutton|treeitem)$/;
const INTERACTIVE_COMPONENT = /(?:Button|Trigger|Item|Link|Input|Option)$/;
const FIXED_HEIGHT = /^(?:h-(?:8|9|10|11)|min-h-11|size-11)$/;

/**
 * C-DENSITY-1 does not apply to these components yet: they predate the size
 * tokens and move onto them one by one. The list only shrinks: a component
 * leaves it when it moves, and no component joins it
 * (tests/unit/kit-api-charter.test.ts pins its size). A new component meets
 * the rule from its first commit.
 */
export const DENSITY_PENDING: ReadonlySet<string> = new Set<string>([
  "dropdown-menu/dropdown-menu-radio-item.svelte",
  "field-messages/ErrorSummary.svelte",
  "list-query/FacetMenu.svelte",
  "list-query/FilterSheet.svelte",
  "list-query/SearchField.svelte",
  "list-query/ViewTabs.svelte",
  "list-toolbar/ListHead.svelte",
  "list-toolbar/ListStateLine.svelte",
  "list-toolbar/SearchMode.svelte",
  "pagination/pagination.svelte",
  "selection-bar/SelectionBar.svelte",
  "stat-card/StatCardStrip.svelte",
]);
const TONE_SET = new Set<string>(TONES);

/** Value-change spellings the charter retired in favour of onValueChange. */
const VALUE_ALIASES = new Set([
  "onChange",
  "onSelect",
  "onUpdate",
  "onChanged",
  "onValueChanged",
  "onValue",
  "onPick",
]);
/** Open-state spellings retired in favour of open + onOpenChange. */
const OPEN_ALIASES = new Set([
  "isOpen",
  "opened",
  "expanded",
  "visible",
  "show",
  "shown",
]);
const OPEN_CALLBACK_ALIASES = new Set([
  "onClose",
  "onOpen",
  "onToggle",
  "onOpenChanged",
]);
const CHECKED_CALLBACK_ALIASES = new Set([
  "onCheck",
  "onCheckedChanged",
  "onToggle",
]);
/**
 * Second spellings of a state that already has its charter name: a selection
 * beside `value`, and an uncontrolled default beside any of the three (the
 * charter's plain `value` is the initial value).
 */
const VALUE_SECOND_SPELLINGS = new Set([
  "active",
  "selected",
  "current",
  "selectedValue",
  "selectedKey",
  "activeValue",
  "currentValue",
]);
const DEFAULT_SPELLINGS: Record<string, string> = {
  defaultValue: "C-VALUE-2",
  defaultOpen: "C-OPEN-1",
  defaultChecked: "C-CHECKED-1",
};
/** camelCase spellings of an aria relation, with the native attribute they stand for. */
const ARIA_ALIASES: Record<string, string> = {
  labelId: "aria-labelledby",
  labelledBy: "aria-labelledby",
  labeledBy: "aria-labelledby",
  labelledById: "aria-labelledby",
  describedBy: "aria-describedby",
  describedById: "aria-describedby",
  descriptionId: "aria-describedby",
  hintId: "aria-describedby",
  errorId: "aria-describedby",
  errorMessageId: "aria-errormessage",
  controlsId: "aria-controls",
  ownsId: "aria-owns",
  activeDescendant: "aria-activedescendant",
  activeDescendantId: "aria-activedescendant",
};
/**
 * The `data-slot` suffixes a native control inside a component's frame may
 * carry (C-SLOT-1): the editable input, a picker's trigger, the stand-in.
 */
const NATIVE_SLOT_SUFFIXES = ["input", "trigger", "stand-in"] as const;
/**
 * Bindable DOM properties of a native control: a wrapper whose rest lands on
 * the `<input>`, `<select>` or `<textarea>` passes them on like the element.
 */
const NATIVE_BINDABLES = new Set([
  "value",
  "checked",
  "files",
  "group",
  "indeterminate",
]);
/** Native attributes a native wrapper passes on: the platform documents them. */
const NATIVE_ATTRS = new Set(
  "type placeholder min max step pattern minlength maxlength autocomplete inputmode multiple accept size rows cols wrap list spellcheck autofocus autocapitalize enterkeyhint dirname capture files group indeterminate".split(
    " ",
  ),
);
/** Boolean presence attributes (C-STATE-1): written as "" or left out. */
const PRESENCE_ATTRS = new Set([
  "data-disabled",
  "data-invalid",
  "data-readonly",
  "data-required",
  "data-pending",
  "data-selected",
  "data-highlighted",
]);
/** Synonyms of the named actions. */
const ACTION_ALIASES: Record<string, string> = {
  onCancel: "onDismiss",
  onAbort: "onDismiss",
  onOk: "onConfirm",
  onAccept: "onConfirm",
  onYes: "onConfirm",
  onApply: "onCommit",
};
/** Snippet names with a shared spelling. */
const SNIPPET_ALIASES: Record<string, string> = {
  prefix: "leading",
  suffix: "trailing",
  start: "leading",
  end: "trailing",
  before: "leading",
  after: "trailing",
  footer: "actions",
  buttons: "actions",
  emptyState: "empty",
  emptyContent: "empty",
  noResults: "empty",
  renderItem: "item",
  itemSnippet: "item",
  row: "item",
  option: "item",
  content: "children",
  body: "children",
};
const COLLECTION_ALIASES = new Set([
  "options",
  "entries",
  "data",
  "list",
  "tabs",
  "steps",
  "choices",
]);
/** Shared snippet names that must not be reused for a non-snippet prop. */
const SNIPPET_ONLY = new Set(["leading", "trailing", "actions"]);
const ACCESSOR_ALIASES = new Set([
  "itemToString",
  "itemToId",
  "itemToKey",
  "getId",
  "getRowId",
  "getItemId",
  "getItemKey",
  "getItemLabel",
  "getOptionLabel",
  "getOptionValue",
  "keyOf",
  "labelOf",
  "isItemDisabled",
]);
/** A prop whose default is user-facing text. */
const TEXT_PROP =
  /(label|text|title|placeholder|message|hint|caption|description|heading)$/i;
/** Boolean words that belong in their own presence attribute. */
const BOOLEAN_STATE_WORDS = new Set([
  "true",
  "false",
  "yes",
  "no",
  "disabled",
  "invalid",
  "readonly",
  "pending",
  "selected",
  "highlighted",
  "focused",
  "hover",
]);
/** DOM event names a component may forward in lowercase. */
const DOM_EVENTS = new Set(
  "abort animationend animationiteration animationstart auxclick beforeinput blur cancel canplay change click close contextmenu copy cut dblclick drag dragend dragenter dragleave dragover dragstart drop durationchange ended error focus focusin focusout fullscreenchange input invalid keydown keypress keyup load loadeddata loadedmetadata mousedown mouseenter mouseleave mousemove mouseout mouseover mouseup paste pause play playing pointercancel pointerdown pointerenter pointerleave pointermove pointerout pointerover pointerup progress reset resize scroll scrollend search select submit toggle touchcancel touchend touchmove touchstart transitionend wheel beforetoggle".split(
    " ",
  ),
);
/** Modules whose types a public prop may name. */
const TYPE_MODULES_ALLOWED = new Set([
  "svelte",
  "svelte/elements",
  "svelte/attachments",
  "svelte/transition",
  "svelte/motion",
]);
/** Browser globals that crash a server render when read at the top level. */
const BROWSER_GLOBALS = new Set([
  "window",
  "document",
  "navigator",
  "localStorage",
  "sessionStorage",
  "matchMedia",
  "location",
  "history",
  "requestAnimationFrame",
  "getComputedStyle",
  "customElements",
  "innerWidth",
  "innerHeight",
  "visualViewport",
  "screen",
  "scrollX",
  "scrollY",
  "devicePixelRatio",
  "ResizeObserver",
  "IntersectionObserver",
  "MutationObserver",
]);
/** Props the charter itself defines: they need no description of their own. */
const STANDARD_PROPS =
  /^(ref|class|children|id|style|name|form|value|open|checked|disabled|required|readonly|invalid|onValueChange|onOpenChange|onCheckedChange|data-slot|data-testid|aria-.+)$/;
/** Components that render no element of their own (a bits-ui Root, a portal, a provider). */
const NO_DOM_COMPONENT = /(^|\.)(Root|Portal)$|Provider$/;
/** Type wrappers whose first argument holds the props. */
const PASS_THROUGH_WRAPPERS = new Set([
  "WithElementRef",
  "WithoutChildren",
  "WithoutChild",
  "WithoutChildrenOrChild",
  "Omit",
  "Partial",
  "Required",
  "Readonly",
  "Pick",
]);

// ---------------------------------------------------------------------------
// TypeScript helpers
// ---------------------------------------------------------------------------

interface TsModule {
  file: string;
  sf: ts.SourceFile;
  /** local name → module specifier, for every import. */
  imports: Map<string, { from: string; imported: string }>;
  /** type alias and interface declarations by name. */
  types: Map<string, ts.TypeAliasDeclaration | ts.InterfaceDeclaration>;
}

function tsModule(file: string, text: string): TsModule {
  const sf = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const imports = new Map<string, { from: string; imported: string }>();
  const types = new Map<
    string,
    ts.TypeAliasDeclaration | ts.InterfaceDeclaration
  >();
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
      const from = st.moduleSpecifier.text;
      const clause = st.importClause;
      if (clause?.name)
        imports.set(clause.name.text, { from, imported: "default" });
      const nb = clause?.namedBindings;
      if (nb && ts.isNamespaceImport(nb))
        imports.set(nb.name.text, { from, imported: "*" });
      if (nb && ts.isNamedImports(nb))
        for (const el of nb.elements)
          imports.set(el.name.text, {
            from,
            imported: (el.propertyName ?? el.name).text,
          });
    }
    if (ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st))
      types.set(st.name.text, st);
    if (ts.isExportDeclaration(st) || ts.isModuleDeclaration(st)) continue;
  }
  return { file, sf, imports, types };
}

/**
 * Whether a node carries a `/** … *\/` comment with a description (text, or a
 * tag other than `@deprecated`). Read from the node's own leading trivia rather
 * than the parser's `jsDoc`, which TypeScript attaches only in some positions
 * (and `getLeadingCommentRanges`, which skips a comment on the line of the
 * previous token).
 */
function docDescribed(node: ts.Node): boolean {
  const trivia = node
    .getSourceFile()
    .getFullText()
    .slice(node.getFullStart(), node.getStart());
  return [...trivia.matchAll(/\/\*\*([\s\S]*?)\*\//g)].some((m) => {
    const body = m[1]!
      .split("\n")
      .map((l) => l.replace(/^\s*\*?\s?/, ""))
      .join("\n")
      .replace(/@deprecated[^\n]*/g, "")
      .trim();
    return body.length > 0;
  });
}

function nameOf(
  n: ts.PropertyName | ts.BindingName | undefined,
): string | null {
  if (!n) return null;
  if (ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isPrivateIdentifier(n))
    return n.text;
  if (ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  return null;
}

/** Literal string members of a union type node (resolving local aliases). */
function literalUnion(
  node: ts.TypeNode | undefined,
  mods: ModuleResolver,
  mod: TsModule,
): string[] | null {
  if (!node) return null;
  if (ts.isParenthesizedTypeNode(node))
    return literalUnion(node.type, mods, mod);
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal))
    return [node.literal.text];
  if (ts.isUnionTypeNode(node)) {
    const out: string[] = [];
    for (const t of node.types) {
      if (
        t.kind === ts.SyntaxKind.UndefinedKeyword ||
        t.kind === ts.SyntaxKind.NullKeyword
      )
        continue;
      const sub = literalUnion(t, mods, mod);
      if (!sub) return null;
      out.push(...sub);
    }
    return out;
  }
  if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) {
    const found = mods.lookup(mod, node.typeName.text);
    if (found && ts.isTypeAliasDeclaration(found.decl))
      return literalUnion(found.decl.type, mods, found.mod);
  }
  return null;
}

interface Member {
  name: string;
  type?: ts.TypeNode;
  typeText?: string;
  documented: boolean;
  mod: TsModule;
}

/** Resolves type names to declarations in the file or in relative imports. */
class ModuleResolver {
  private cache = new Map<string, TsModule | null>();

  constructor(private readonly svelteScripts: Map<string, TsModule[]>) {}

  load(file: string): TsModule | null {
    if (this.cache.has(file)) return this.cache.get(file)!;
    let mod: TsModule | null = null;
    try {
      if (file.endsWith(".svelte")) {
        const scripts = this.svelteScripts.get(file);
        if (scripts) mod = mergeModules(file, scripts);
        else {
          const parsed = svelteScriptsOf(file, readFileSync(file, "utf8"));
          this.svelteScripts.set(file, parsed);
          mod = mergeModules(file, parsed);
        }
      } else if (existsSync(file))
        mod = tsModule(file, readFileSync(file, "utf8"));
    } catch {
      mod = null;
    }
    this.cache.set(file, mod);
    return mod;
  }

  /** The declaration of `name` as seen from `mod`, following relative imports. */
  lookup(
    mod: TsModule,
    name: string,
    depth = 0,
  ): {
    decl: ts.TypeAliasDeclaration | ts.InterfaceDeclaration;
    mod: TsModule;
  } | null {
    const local = mod.types.get(name);
    if (local) return { decl: local, mod };
    const imp = mod.imports.get(name);
    if (!imp || depth > 4) return null;
    const target = imp.from.startsWith(".")
      ? resolveRelative(mod.file, imp.from)
      : imp.from.startsWith("$lib/")
        ? resolveRelative(
            join(libRootOf(mod.file), "index.ts"),
            `./${imp.from.slice(5)}`,
          )
        : null;
    if (!target) return null;
    const next = this.load(target);
    if (!next) return null;
    return this.lookup(
      next,
      imp.imported === "default" ? name : imp.imported,
      depth + 1,
    );
  }
}

/** The `src/lib` a file sits in (`$lib`), or the package's own for a virtual file. */
function libRootOf(file: string): string {
  const at = file.lastIndexOf("/src/lib/");
  return at >= 0
    ? file.slice(0, at + "/src/lib".length)
    : join(REPO, "packages/svelte/src/lib");
}

function resolveRelative(from: string, spec: string): string | null {
  const base = resolve(dirname(from), spec);
  const candidates = [
    base,
    base.replace(/\.js$/, ".ts"),
    `${base}.ts`,
    join(base, "index.ts"),
  ];
  for (const c of candidates)
    if (existsSync(c) && !c.endsWith("/")) {
      try {
        if (readFileSync(c)) return c;
      } catch {
        /* a directory */
      }
    }
  return null;
}

function mergeModules(file: string, scripts: TsModule[]): TsModule {
  const imports = new Map<string, { from: string; imported: string }>();
  const types = new Map<
    string,
    ts.TypeAliasDeclaration | ts.InterfaceDeclaration
  >();
  for (const s of scripts) {
    for (const [k, v] of s.imports) imports.set(k, v);
    for (const [k, v] of s.types) types.set(k, v);
  }
  return {
    file,
    sf: scripts[0]?.sf ?? ts.createSourceFile(file, "", ts.ScriptTarget.Latest),
    imports,
    types,
  };
}

/** The members of a props type, plus every type reference it names. */
function collectMembers(
  node: ts.TypeNode | undefined,
  mod: TsModule,
  mods: ModuleResolver,
  out: {
    members: Member[];
    refs: { name: string; mod: TsModule }[];
    omitted: Set<string>;
  },
  depth = 0,
): void {
  if (!node || depth > 8) return;
  if (ts.isParenthesizedTypeNode(node))
    return collectMembers(node.type, mod, mods, out, depth + 1);
  if (ts.isTypeLiteralNode(node)) {
    for (const m of node.members) membersOf(m, mod, mods, out);
    return;
  }
  if (ts.isIntersectionTypeNode(node) || ts.isUnionTypeNode(node)) {
    for (const t of node.types) collectMembers(t, mod, mods, out, depth + 1);
    return;
  }
  if (ts.isTypeReferenceNode(node)) {
    const tn = node.typeName;
    const head = ts.isIdentifier(tn) ? tn.text : leftmost(tn);
    if (
      ts.isIdentifier(tn) &&
      PASS_THROUGH_WRAPPERS.has(tn.text) &&
      node.typeArguments?.length
    ) {
      if (tn.text === "Omit" && node.typeArguments[1]) {
        for (const k of literalUnion(node.typeArguments[1], mods, mod) ?? [])
          out.omitted.add(k);
      }
      collectMembers(node.typeArguments[0], mod, mods, out, depth + 1);
      for (const extra of node.typeArguments.slice(
        tn.text === "WithElementRef" ? 1 : 2,
      ))
        collectRefs(extra, mod, out);
      return;
    }
    const found = ts.isIdentifier(tn) ? mods.lookup(mod, tn.text) : null;
    if (found) {
      if (ts.isInterfaceDeclaration(found.decl)) {
        for (const m of found.decl.members) membersOf(m, found.mod, mods, out);
        for (const h of found.decl.heritageClauses ?? [])
          for (const t of h.types) {
            const expr = t.expression;
            if (ts.isIdentifier(expr)) {
              const ref = ts.factory.createTypeReferenceNode(
                expr.text,
                t.typeArguments,
              );
              // A synthetic node has no source position: resolve by name.
              collectHeritage(
                ref,
                expr.text,
                t.typeArguments,
                found.mod,
                mods,
                out,
                depth + 1,
              );
            } else out.refs.push({ name: leftmostExpr(expr), mod: found.mod });
          }
      } else collectMembers(found.decl.type, found.mod, mods, out, depth + 1);
      return;
    }
    out.refs.push({ name: head, mod });
    for (const a of node.typeArguments ?? []) collectRefs(a, mod, out);
    return;
  }
  collectRefs(node, mod, out);
}

function collectHeritage(
  _ref: ts.TypeReferenceNode,
  name: string,
  args: ts.NodeArray<ts.TypeNode> | undefined,
  mod: TsModule,
  mods: ModuleResolver,
  out: {
    members: Member[];
    refs: { name: string; mod: TsModule }[];
    omitted: Set<string>;
  },
  depth: number,
): void {
  if (PASS_THROUGH_WRAPPERS.has(name) && args?.length) {
    if (name === "Omit" && args[1])
      for (const k of literalUnion(args[1], mods, mod) ?? [])
        out.omitted.add(k);
    collectMembers(args[0], mod, mods, out, depth);
    return;
  }
  const found = mods.lookup(mod, name);
  if (found) {
    if (ts.isInterfaceDeclaration(found.decl))
      for (const m of found.decl.members) membersOf(m, found.mod, mods, out);
    else collectMembers(found.decl.type, found.mod, mods, out, depth);
    return;
  }
  out.refs.push({ name, mod });
  for (const a of args ?? []) collectRefs(a, mod, out);
}

function membersOf(
  m: ts.TypeElement,
  mod: TsModule,
  _mods: ModuleResolver,
  out: {
    members: Member[];
    refs: { name: string; mod: TsModule }[];
    omitted: Set<string>;
  },
): void {
  if (!(ts.isPropertySignature(m) || ts.isMethodSignature(m))) return;
  const name = nameOf(m.name);
  if (!name) return;
  const type = ts.isPropertySignature(m) ? m.type : undefined;
  out.members.push({
    name,
    type,
    typeText: ts.isMethodSignature(m) ? m.getText() : type?.getText(),
    documented: docDescribed(m),
    mod,
  });
  if (type) collectRefs(type, mod, out);
  if (ts.isMethodSignature(m)) {
    for (const p of m.parameters) if (p.type) collectRefs(p.type, mod, out);
    if (m.type) collectRefs(m.type, mod, out);
  }
}

/** Every type name a type node mentions (for the dependency check). */
function collectRefs(
  node: ts.Node,
  mod: TsModule,
  out: { refs: { name: string; mod: TsModule }[] },
): void {
  const visit = (n: ts.Node): void => {
    if (ts.isTypeReferenceNode(n))
      out.refs.push({ name: leftmost(n.typeName), mod });
    else if (ts.isTypeQueryNode(n))
      out.refs.push({ name: leftmost(n.exprName), mod });
    else if (
      ts.isImportTypeNode(n) &&
      ts.isLiteralTypeNode(n.argument) &&
      ts.isStringLiteral(n.argument.literal)
    )
      out.refs.push({ name: `import:${n.argument.literal.text}`, mod });
    ts.forEachChild(n, visit);
  };
  visit(node);
}

function leftmost(n: ts.EntityName): string {
  return ts.isIdentifier(n) ? n.text : leftmost(n.left);
}
function leftmostExpr(n: ts.Expression): string {
  if (ts.isIdentifier(n)) return n.text;
  if (ts.isPropertyAccessExpression(n)) return leftmostExpr(n.expression);
  return n.getText();
}

// ---------------------------------------------------------------------------
// Svelte helpers
// ---------------------------------------------------------------------------

interface SvelteNode {
  type: string;
  name?: string;
  start: number;
  end: number;
  [k: string]: unknown;
}

/** The module and instance scripts of a component as TypeScript modules. */
function svelteScriptsOf(file: string, source: string): TsModule[] {
  const out: TsModule[] = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
  for (const m of source.matchAll(re)) {
    // Keep offsets: pad with blank lines so positions map to the file.
    const before = source
      .slice(0, m.index! + m[0].indexOf(">") + 1)
      .replace(/[^\n]/g, " ");
    out.push(tsModule(file, before + m[2]));
  }
  return out;
}

function walk(
  node: unknown,
  visit: (n: SvelteNode, parents: SvelteNode[]) => void | false,
  parents: SvelteNode[] = [],
): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const n of node) walk(n, visit, parents);
    return;
  }
  const n = node as SvelteNode;
  if (typeof n.type === "string") {
    if (visit(n, parents) === false) return;
  }
  const next = typeof n.type === "string" ? [...parents, n] : parents;
  for (const [k, v] of Object.entries(n)) {
    if (k === "parent" || k === "metadata" || k === "loc") continue;
    if (v && typeof v === "object") walk(v, visit, next);
  }
}

const ELEMENT_TYPES = new Set([
  "RegularElement",
  "Component",
  "SvelteElement",
  "SvelteComponent",
  "SvelteSelf",
]);

interface Attr {
  type: string;
  name: string;
  value: unknown;
  expression?: SvelteNode;
  start: number;
  end: number;
}

function attrsOf(el: SvelteNode): Attr[] {
  return (el["attributes"] as Attr[]) ?? [];
}

/** The identifiers an attribute value or expression mentions. */
function idsIn(node: unknown): Set<string> {
  const ids = new Set<string>();
  walk(node, (n) => {
    if (n.type === "Identifier") ids.add(n.name as string);
  });
  return ids;
}

/** The string literal values inside an attribute value. */
function stringsIn(node: unknown): string[] {
  const out: string[] = [];
  walk(node, (n) => {
    if (n.type === "Text") out.push(String(n["data"] ?? ""));
    if (n.type === "Literal" && typeof n["value"] === "string")
      out.push(n["value"] as string);
    if (n.type === "TemplateElement")
      out.push(String((n["value"] as { raw: string }).raw));
  });
  return out;
}

function attrNamed(el: SvelteNode, name: string): Attr | undefined {
  return attrsOf(el).find((a) => a.type === "Attribute" && a.name === name);
}

// ---------------------------------------------------------------------------
// The analysis of one component
// ---------------------------------------------------------------------------

export interface AnalyzeInput {
  /** The component's source. */
  source: string;
  /** Absolute path (used to resolve relative type imports). */
  file: string;
  key?: string;
  name?: string;
  entry?: string;
  /** Every name the entry exports it as (C-SLOT-1 accepts each, kebab-cased). */
  aliases?: string[];
  /** The type names its entry exports (C-EXPORT-1); unchecked when absent. */
  exportedTypes?: Set<string>;
}

/** `DialogContent` → `dialog-content`, `IDChip` → `id-chip`. */
export function kebab(name: string): string {
  return name
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[_\s]+/g, "-")
    .toLowerCase();
}

/**
 * A class token split at its top-level colons: `dark:md:flex` →
 * `["dark", "md", "flex"]`; a colon inside `[…]` or `(…)` stays put.
 */
export function variantsOf(token: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of token) {
    if (ch === "[" || ch === "(") depth++;
    else if ((ch === "]" || ch === ")") && depth > 0) depth--;
    if (ch === ":" && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const lineOf = (source: string, index: number): number =>
  source.slice(0, index).split("\n").length;

export function analyzeComponent(
  input: AnalyzeInput,
  mods?: ModuleResolver,
): ComponentReport {
  const { source, file } = input;
  const scripts = svelteScriptsOf(file, source);
  const resolver = mods ?? new ModuleResolver(new Map([[file, scripts]]));
  const merged = mergeModules(file, scripts);
  const ast = parseSvelte(source, { modern: true }) as unknown as {
    instance?: { attributes: Attr[] };
    module?: { content: SvelteNode };
    fragment: SvelteNode;
    css?: { content: { styles: string; start: number } };
  };
  const violations: Violation[] = [];
  const add = (rule: string, message: string, line?: number) =>
    violations.push(
      line === undefined ? { rule, message } : { rule, message, line },
    );

  const generic = !!ast.instance?.attributes.some((a) => a.name === "generics");

  // ---- $props() --------------------------------------------------------
  let pattern: ts.ObjectBindingPattern | null = null;
  let propsCalled = false;
  let typeNode: ts.TypeNode | undefined;
  let propsMod: TsModule = merged;
  for (const s of scripts) {
    const visit = (n: ts.Node): void => {
      if (
        ts.isVariableDeclaration(n) &&
        n.initializer &&
        ts.isCallExpression(n.initializer) &&
        n.initializer.expression.getText() === "$props"
      ) {
        if (ts.isObjectBindingPattern(n.name)) pattern = n.name;
        propsCalled = true;
        typeNode = n.type;
        propsMod = s;
      }
      ts.forEachChild(n, visit);
    };
    visit(s.sf);
  }
  // Type declarations may sit in the other script: look them up in the merge.
  propsMod = { ...propsMod, types: merged.types, imports: merged.imports };

  const out = {
    members: [] as Member[],
    refs: [] as { name: string; mod: TsModule }[],
    omitted: new Set<string>(),
  };
  collectMembers(typeNode, propsMod, resolver, out);
  const members = new Map<string, Member>();
  for (const m of out.members) if (!members.has(m.name)) members.set(m.name, m);

  /** Whether a prop type is a Snippet, following local type aliases. */
  const isSnippet = (m: Member | undefined, depth = 0): boolean => {
    if (!m?.typeText) return false;
    if (/\bSnippet\b/.test(m.typeText)) return true;
    if (depth > 3 || !m.type) return false;
    let found = false;
    const visit = (n: ts.Node): void => {
      if (found) return;
      if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName)) {
        const decl = resolver.lookup(m.mod, n.typeName.text);
        if (decl && ts.isTypeAliasDeclaration(decl.decl))
          found = isSnippet(
            {
              ...m,
              type: decl.decl.type,
              typeText: decl.decl.type.getText(),
              mod: decl.mod,
            },
            depth + 1,
          );
      }
      if (!found) ts.forEachChild(n, visit);
    };
    visit(m.type);
    return found;
  };

  const props: PropFact[] = [];
  let rest: string | null = null;
  const bp = pattern as ts.ObjectBindingPattern | null;
  for (const el of bp?.elements ?? []) {
    if (el.dotDotDotToken) {
      rest = nameOf(el.name);
      continue;
    }
    const name = nameOf(el.propertyName) ?? nameOf(el.name);
    if (!name) continue;
    const local = nameOf(el.name) ?? name;
    const init = el.initializer;
    const bindable =
      !!init &&
      ts.isCallExpression(init) &&
      init.expression.getText() === "$bindable";
    const def = bindable ? (init as ts.CallExpression).arguments[0] : init;
    const m = members.get(name);
    props.push({
      name,
      local,
      bindable,
      default: def?.getText(),
      type: m?.typeText,
      documented: m ? m.documented : true,
      snippet: isSnippet(m),
    });
  }
  // Declared but not destructured (taken through rest) still counts.
  for (const [name, m] of members)
    if (!props.some((p) => p.name === name) && !out.omitted.has(name))
      props.push({
        name,
        local: name,
        bindable: false,
        type: m.typeText,
        documented: m.documented,
        snippet: isSnippet(m),
      });
  const prop = (n: string) => props.find((p) => p.name === n);
  const declared = (n: string) => members.get(n);

  // ---- template facts ---------------------------------------------------
  const elements: SvelteNode[] = [];
  /** Elements outside snippet definitions, in document order: root candidates. */
  const outer: SvelteNode[] = [];
  const ancestors = new Map<SvelteNode, SvelteNode[]>();
  walk(ast.fragment, (n, parents) => {
    if (!ELEMENT_TYPES.has(n.type)) return;
    elements.push(n);
    ancestors.set(n, parents);
    if (!parents.some((p) => p.type === "SnippetBlock")) outer.push(n);
  });
  const refLocal = prop("ref")?.local;
  const classLocal = prop("class")?.local;
  // Rest may be forwarded through one alias (`const forwarded = $derived(rest)`,
  // `const attrs = { ...rest, role }`).
  const restNames = new Set<string>(rest ? [rest] : []);
  if (rest)
    for (const s of scripts)
      for (const st of s.sf.statements) {
        if (!ts.isVariableStatement(st)) continue;
        for (const d of st.declarationList.declarations) {
          if (!ts.isIdentifier(d.name) || !d.initializer) continue;
          let init: ts.Expression = d.initializer;
          if (
            ts.isCallExpression(init) &&
            /^\$derived(\.by)?$/.test(init.expression.getText()) &&
            init.arguments[0]
          )
            init = init.arguments[0];
          while (
            ts.isAsExpression(init) ||
            ts.isSatisfiesExpression(init) ||
            ts.isParenthesizedExpression(init) ||
            ts.isNonNullExpression(init)
          )
            init = init.expression;
          const direct =
            (ts.isIdentifier(init) && init.text === rest) ||
            (ts.isObjectLiteralExpression(init) &&
              init.properties.some(
                (p) =>
                  ts.isSpreadAssignment(p) &&
                  ts.isIdentifier(p.expression) &&
                  p.expression.text === rest,
              ));
          if (direct) restNames.add(d.name.text);
        }
      }
  const binds = (el: SvelteNode, local: string | undefined) =>
    !!local &&
    attrsOf(el).some(
      (a) =>
        a.type === "BindDirective" &&
        (a.name === "this" || a.name === "ref") &&
        idsIn(a.expression).has(local),
    );
  const spreads = (el: SvelteNode) =>
    restNames.size > 0 &&
    attrsOf(el).some(
      (a) =>
        a.type === "SpreadAttribute" &&
        [...idsIn(a.expression)].some((id) => restNames.has(id)),
    );
  const classes = (el: SvelteNode, local: string | undefined) => {
    if (!local) return false;
    const a = attrNamed(el, "class");
    return !!a && idsIn(a.value).has(local);
  };
  const isDomLess = (e: SvelteNode) =>
    e.type === "Component" && NO_DOM_COMPONENT.test(e.name ?? "");
  const domLess = elements.every(isDomLess);

  const restEl = elements.find((e) => spreads(e));
  const refEl = elements.find((e) => binds(e, refLocal));
  // A pass-through wrapper takes `class` through rest: its root has no class
  // of its own for rest's class to lose against.
  const classThroughRest =
    !classLocal &&
    !!restEl &&
    !attrsOf(restEl).some(
      (a) =>
        (a.type === "Attribute" || a.type === "ClassDirective") &&
        a.name === "class",
    );
  const classEl =
    elements.find((e) => classes(e, classLocal)) ??
    (classThroughRest ? restEl : undefined);
  // A bits-ui Root or a portal renders nothing: the root is its first DOM child.
  const firstTop =
    outer.find((e) => !isDomLess(e)) ?? elements.find((e) => !isDomLess(e));
  const rootEl = restEl ?? refEl ?? classEl ?? firstTop ?? null;
  // The frame: where class lands when it wraps the rest element (C-ROOT-4).
  // The frame: where class lands when it wraps the rest element (C-ROOT-4),
  // or the top-level element around a native control that takes rest.
  const nativeRest =
    restEl?.type === "RegularElement" &&
    ["input", "select", "textarea"].includes(restEl.name ?? "");
  const topAround = nativeRest
    ? outer.find(
        (e) => e !== restEl && (ancestors.get(restEl!) ?? []).includes(e),
      )
    : undefined;
  const frameEl =
    classEl &&
    restEl &&
    classEl !== restEl &&
    (ancestors.get(restEl) ?? []).includes(classEl)
      ? classEl
      : (topAround ?? rootEl);
  const slotOf = (el: SvelteNode | null | undefined) => {
    const a = el ? attrNamed(el, "data-slot") : undefined;
    return a ? stringsIn(a.value).join("") || "{expr}" : null;
  };
  const slotValue = slotOf(frameEl);
  const slotNames = new Set(
    [
      input.name ?? "",
      ...(input.aliases ?? []),
      file
        .split("/")
        .pop()!
        .replace(/\.svelte$/, ""),
    ]
      .filter((n) => n && n !== "Root")
      .map(kebab),
  );

  if (!domLess && propsCalled && !pattern) {
    add(
      "C-ROOT-3",
      "`$props()` is not destructured: take `ref`, `class` and `...rest` out of it",
    );
  } else if (!domLess) {
    if (!prop("ref") || !prop("ref")!.bindable)
      add("C-ROOT-1", "no `ref = $bindable(null)` prop");
    else if (!refEl)
      add("C-ROOT-1", "`ref` is declared but bound to no element");
    if (!prop("class") && !classThroughRest) add("C-ROOT-2", "no `class` prop");
    else if (!classEl)
      add("C-ROOT-2", "`class` is declared but merged on no element");
    if (!rest) add("C-ROOT-3", "no rest props (`...rest`)");
    else if (!restEl) add("C-ROOT-3", `\`...${rest}\` is spread on no element`);
    // ref and rest on one element; class on it or on a wrapper around it
    // (a form control whose native control sits inside a wrapper).
    if (refEl && restEl && refEl !== restEl)
      add("C-ROOT-4", "ref and rest land on different elements");
    if (
      classEl &&
      restEl &&
      classEl !== restEl &&
      !(ancestors.get(restEl) ?? []).includes(classEl)
    )
      add(
        "C-ROOT-4",
        "class lands on an element that does not contain the rest element",
      );
  }
  if (!domLess && frameEl) {
    if (!slotValue)
      add("C-SLOT-1", `the root <${frameEl.name}> has no data-slot`);
    else if (
      slotValue !== "{expr}" &&
      !slotValue.includes("{") &&
      !slotNames.has(slotValue.trim())
    )
      add(
        "C-SLOT-1",
        `the root's data-slot "${slotValue.trim()}" is not the component's name ("${[...slotNames][0]}")`,
      );
    // A form control's native element inside the frame is "<name>-input"
    // (the editable input), "<name>-trigger" (a picker's button-like
    // control) or "<name>-stand-in" (the hidden native control that submits).
    if (frameEl !== restEl && restEl && nativeRest) {
      const inner = slotOf(restEl);
      if (
        !inner ||
        (inner !== "{expr}" &&
          !inner.includes("{") &&
          ![...slotNames].some((n) =>
            NATIVE_SLOT_SUFFIXES.some((s) => inner.trim() === `${n}-${s}`),
          ))
      )
        add(
          "C-SLOT-1",
          `the native <${restEl.name}> inside the frame needs data-slot "${[...slotNames][0]}-input" (or "-trigger", "-stand-in")`,
        );
    }
  }
  // data-slot values: kebab-case everywhere.
  // A `data-slot` prop default counts too (`"data-slot": dataSlot = "input"`).
  const slotValues: string[] = [];
  for (const e of elements) {
    const a = attrNamed(e, "data-slot");
    if (a) slotValues.push(...stringsIn(a.value).filter((s) => s.trim()));
  }
  const dsProp = prop("data-slot");
  if (dsProp?.default)
    slotValues.push(dsProp.default.replace(/^["'`]|["'`]$/g, ""));
  for (const v of new Set(slotValues))
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(v.trim()))
      add("C-SLOT-2", `data-slot "${v}" is not kebab-case`);

  // data-state vocabulary.
  for (const e of elements) {
    const a = attrNamed(e, "data-state");
    if (!a) continue;
    const vals = stringsIn(a.value)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const v of vals) {
      if (BOOLEAN_STATE_WORDS.has(v))
        add(
          "C-STATE-1",
          `data-state="${v}": a boolean belongs in its own data-* attribute`,
        );
      else if (!/^[a-z][a-z-]*$/.test(v))
        add("C-STATE-1", `data-state "${v}" is not a lowercase state word`);
    }
    const role = attrNamed(e, "role");
    const roleVals = role ? stringsIn(role.value) : [];
    if (
      roleVals.some((r) =>
        ["tab", "option", "menuitemradio", "radio"].includes(r),
      ) &&
      vals.some((v) => v === "on" || v === "off")
    )
      add(
        "C-STATE-2",
        `role="${roleVals.filter((r) => r.trim()).join("|")}" with data-state on|off`,
      );
  }

  // Presence attributes: `data-disabled={disabled}` renders "false", which
  // `[data-disabled]` still matches. A bare boolean (a name, a negation, a
  // comparison) is the mistake; `x ? "" : undefined` and `x || undefined` keep it.
  for (const e of elements)
    for (const a of attrsOf(e)) {
      if (a.type !== "Attribute" || !PRESENCE_ATTRS.has(a.name)) continue;
      const tag = (Array.isArray(a.value) ? a.value : [a.value]) as (
        | SvelteNode
        | undefined
      )[];
      if (tag.length !== 1 || tag[0]?.type !== "ExpressionTag") continue;
      const x = tag[0]["expression"] as SvelteNode;
      const bare =
        x.type === "Identifier" ||
        x.type === "MemberExpression" ||
        (x.type === "UnaryExpression" && x["operator"] === "!") ||
        (x.type === "BinaryExpression" &&
          ["===", "!==", "==", "!=", "<", ">", "<=", ">="].includes(
            x["operator"] as string,
          )) ||
        (x.type === "Literal" && typeof x["value"] === "boolean");
      if (bare) {
        const line = lineOf(source, a.start);
        add(
          "C-STATE-1",
          `\`${a.name}={${source.slice(x.start, x.end)}}\` (line ${line}) renders "false": write \`… ? "" : undefined\``,
          line,
        );
      }
    }

  // ---- names --------------------------------------------------------------
  const isEventTyped = (p: PropFact) =>
    !!p.type && /Event\b|EventHandler/.test(p.type);
  const isFunctionTyped = (p: PropFact) =>
    !!p.type && /=>|\bFunction\b|^\w+\s*\(/.test(p.type);
  for (const p of props) {
    const n = p.name;
    if (VALUE_ALIASES.has(n))
      add("C-VALUE-1", `\`${n}\`: a value change is \`onValueChange\``);
    if (
      /^on[a-z]/.test(n) &&
      declared(n) &&
      isFunctionTyped(p) &&
      !isEventTyped(p)
    ) {
      const ev = n.slice(2);
      if (["change", "select", "input"].includes(ev))
        add("C-VALUE-1", `\`${n}\` carries a value: \`onValueChange\``);
      else if (ev === "close")
        add(
          "C-OPEN-1",
          `\`${n}\`: open state changes through \`onOpenChange\` (or \`onDismiss\`)`,
        );
      else if (!DOM_EVENTS.has(ev))
        add(
          "C-CALLBACK-1",
          `\`${n}\`: a custom callback is camelCase (\`on${ev[0]!.toUpperCase()}${ev.slice(1)}\`)`,
        );
    }
    if (OPEN_ALIASES.has(n))
      add("C-OPEN-1", `\`${n}\`: open state is \`open\` + \`onOpenChange\``);
    if (OPEN_CALLBACK_ALIASES.has(n) && (prop("open") || n !== "onToggle"))
      add("C-OPEN-1", `\`${n}\`: open state changes through \`onOpenChange\``);
    if (prop("checked") && CHECKED_CALLBACK_ALIASES.has(n))
      add(
        "C-CHECKED-1",
        `\`${n}\`: checked state changes through \`onCheckedChange\``,
      );
    if (ACTION_ALIASES[n])
      add(
        "C-CALLBACK-2",
        `\`${n}\`: the named action is \`${ACTION_ALIASES[n]}\``,
      );
    if (/^aria[A-Z]/.test(n))
      add(
        "C-ARIA-1",
        `\`${n}\`: use the native \`aria-${n.slice(4).toLowerCase()}\``,
      );
    else if (ARIA_ALIASES[n])
      add(
        "C-ARIA-1",
        `\`${n}\`: use the native \`${ARIA_ALIASES[n]}\` (a FieldGroup provides its ids through the Field context)`,
      );
    // A snippet's arguments are API too: `children({ describedBy })` hands the
    // caller an alias to spread.
    if (p.snippet && p.type)
      for (const m of p.type.matchAll(/\b([A-Za-z]+)\??\s*:/g))
        if (ARIA_ALIASES[m[1]!])
          add(
            "C-ARIA-1",
            `snippet \`${n}\` hands out \`${m[1]}\`: name it \`"${ARIA_ALIASES[m[1]!]}"\` so the caller spreads it`,
          );
    if (DEFAULT_SPELLINGS[n]) {
      const state = n.slice(7).toLowerCase();
      add(
        DEFAULT_SPELLINGS[n],
        `\`${n}\`: a plain \`${state}\` is the initial ${state}; there is no second spelling`,
      );
    }
    if (VALUE_SECOND_SPELLINGS.has(n) && prop("value"))
      add(
        "C-VALUE-2",
        `\`${n}\` beside \`value\`: one state, one spelling (\`value\`)`,
      );
    if (
      /^(test-?id|testId|dataTestid|dataTestId)$/i.test(n) ||
      /[a-z](TestId|Testid|testid)$/.test(n)
    )
      add(
        "C-TESTID-1",
        `\`${n}\`: test ids come through rest as \`data-testid\``,
      );
    if (n === "data-testid" && !rest)
      add(
        "C-TESTID-1",
        "`data-testid` is taken explicitly instead of through rest",
      );
    if (/^[a-z][A-Za-z]*Class$/.test(n) && n !== "class")
      add(
        "C-PART-1",
        `\`${n}\`: a part takes \`${n.slice(0, -5)}Props\` (with its own class)`,
      );
    if (p.snippet && SNIPPET_ALIASES[n])
      add(
        "C-SNIPPET-1",
        `snippet \`${n}\`: the shared name is \`${SNIPPET_ALIASES[n]}\``,
      );
    if (SNIPPET_ONLY.has(n) && declared(n) && !p.snippet)
      add(
        "C-SNIPPET-1",
        `\`${n}\` is a shared snippet name: a mode or a value gets its own prop`,
      );
    if (n === "icon" && p.snippet)
      add(
        "C-SNIPPET-1",
        "snippet `icon`: an icon is `icon?: Component`; a custom render is the `leading` snippet",
      );
    if (
      p.bindable &&
      !["ref", "value", "open", "checked"].includes(n) &&
      !(nativeRest && NATIVE_BINDABLES.has(n)) &&
      !/Element\b/.test(p.type ?? "") &&
      !prop(`on${n[0]!.toUpperCase()}${n.slice(1)}Change`)
    )
      add(
        "C-CALLBACK-1",
        `bindable \`${n}\` has no \`on${n[0]!.toUpperCase()}${n.slice(1)}Change\``,
      );
    if (ACCESSOR_ALIASES.has(n))
      add(
        "C-COLL-2",
        `\`${n}\`: collections use \`getKey\` / \`getLabel\` / \`getDisabled\``,
      );
    if (COLLECTION_ALIASES.has(n) && p.type && /\[\]|Array</.test(p.type))
      add(
        "C-COLL-2",
        `\`${n}\`: a collection prop is \`items\` (\`rows\` for tables)`,
      );
    if (
      !p.documented &&
      declared(n) &&
      !STANDARD_PROPS.test(n) &&
      !(nativeRest && NATIVE_ATTRS.has(n))
    )
      add("C-DOC-1", `\`${n}\` has no description`);
    if (
      p.default &&
      /^["'`]/.test(p.default) &&
      TEXT_PROP.test(n) &&
      /\p{L}/u.test(p.default)
    )
      add(
        "C-MSG-1",
        `\`${n}\` defaults to ${p.default}: user-facing text comes from the messages`,
      );
  }

  // value / open / checked pairs
  const value = prop("value");
  const nativeRoot =
    !!restEl &&
    restEl.type === "RegularElement" &&
    ["input", "select", "textarea"].includes(restEl.name ?? "");
  if (nativeRoot) {
    // A native wrapper is the element: bind:value plus the native events.
  } else if (value && (value.bindable || prop("onValueChange"))) {
    if (!value.bindable) add("C-VALUE-2", "`value` is not `$bindable`");
    if (!prop("onValueChange"))
      add("C-VALUE-2", "`value` has no `onValueChange`");
  } else if (!value && prop("onValueChange"))
    add("C-VALUE-2", "`onValueChange` without a `value` prop");
  const open = prop("open");
  if (open && !open.bindable && declared("open"))
    add("C-OPEN-1", "`open` is not `$bindable`");
  if (open && declared("open") && !prop("onOpenChange"))
    add("C-OPEN-1", "`open` has no `onOpenChange`");
  const checked = prop("checked");
  if (checked && declared("checked") && !checked.bindable)
    add("C-CHECKED-1", "`checked` is not `$bindable`");
  if (checked && declared("checked") && !prop("onCheckedChange"))
    add("C-CHECKED-1", "`checked` has no `onCheckedChange`");

  // A change callback fires from the handler that made the change, never from
  // an $effect that watches the state (it would report the caller's own writes).
  const CHANGE_RULE: Record<string, string> = {
    Value: "C-VALUE-2",
    Open: "C-OPEN-1",
    Checked: "C-CHECKED-1",
  };
  for (const s of scripts) {
    const inEffect = (n: ts.Node, inside: boolean): void => {
      // A function inside the effect (a listener it registers) is a handler.
      const effect =
        inside &&
        !(
          ts.isFunctionLike(n) &&
          !(
            ts.isCallExpression(n.parent) &&
            /^\$effect(?:\.pre)?$/.test(n.parent.expression.getText())
          )
        );
      const callee = ts.isCallExpression(n) ? n.expression.getText() : "";
      const kind = effect
        ? /(?:^|\.)on(Value|Open|Checked)Change\??\.?$/.exec(callee)?.[1]
        : undefined;
      if (kind) {
        const line = lineOf(source, n.getStart());
        add(
          CHANGE_RULE[kind]!,
          `\`on${kind}Change\` called from an \`$effect\` (line ${line}): fire it from the handler that made the change`,
          line,
        );
      }
      const starts = /^\$effect(?:\.pre)?$/.test(callee);
      ts.forEachChild(n, (c) => inEffect(c, effect || starts));
    };
    inEffect(s.sf, false);
  }

  // size and tone
  for (const [pname, rule] of [
    ["size", "C-SIZE-1"],
    ["tone", "C-TONE-1"],
  ] as const) {
    const m = declared(pname);
    if (!m) continue;
    const lits = literalUnion(m.type, resolver, m.mod);
    if (!lits) {
      // A number (pixels) or an open string is no scale: a pixel size is a
      // custom property or a prop of its own.
      if (pname === "size" && /\b(?:number|string)\b/.test(m.typeText ?? ""))
        add(
          rule,
          `\`size\` is typed \`${m.typeText}\`: the scale is "sm" | "md" | "lg"; a pixel size is a custom property or its own prop`,
        );
      continue;
    }
    const allowed = pname === "size" ? SIZES : TONE_SET;
    const bad = lits.filter((l) => !allowed.has(l));
    if (bad.length)
      add(rule, `\`${pname}\` allows ${bad.map((b) => `"${b}"`).join(", ")}`);
  }
  for (const [name, m] of members) {
    if (name === "tone" || /Tone$/.test(name)) continue;
    const lits = literalUnion(m.type, resolver, m.mod);
    if (
      lits &&
      lits.filter((l) => TONE_SET.has(l) && l !== "neutral").length >= 2
    )
      add(
        "C-TONE-2",
        `\`${name}\` holds tone words (${lits.filter((l) => TONE_SET.has(l)).join(", ")}): call it \`tone\``,
      );
  }

  // collections
  const coll = props.find(
    (p) =>
      ["items", "rows", ...COLLECTION_ALIASES].includes(p.name) &&
      p.type &&
      /\[\]|Array</.test(p.type),
  );
  const selects = !!(
    prop("value") ||
    prop("onValueChange") ||
    prop("selected") ||
    props.some((p) => p.name === "item" && p.snippet)
  );
  if (coll && selects && !generic)
    add("C-COLL-1", `\`${coll.name}\` is not generic: add \`generics="T"\``);

  // forms: a data-entry control submits natively. A tab list, the steps of a
  // course and a set of page links are navigation (view state), not data
  // entry. `aria-current="date"` is a calendar's, and a calendar enters data.
  const valueish =
    (value && (value.bindable || prop("onValueChange"))) ||
    (checked && checked.bindable);
  const navigation = elements.some((e) => {
    const only = (attr: string, words: string[]) => {
      const a = attrNamed(e, attr);
      const vals = a ? stringsIn(a.value).filter((v) => v.trim()) : [];
      return vals.length > 0 && vals.every((v) => words.includes(v));
    };
    return (
      only("role", ["tablist", "tab"]) || only("aria-current", ["step", "page"])
    );
  });
  const native = elements.filter(
    (e) =>
      e.type === "RegularElement" &&
      ["input", "select", "textarea"].includes(e.name!),
  );
  const named = (e: SvelteNode) => !!attrNamed(e, "name") || spreads(e);
  const delegated = elements.some(
    (e) => e.type === "Component" && (attrNamed(e, "name") || spreads(e)),
  );
  if (valueish && !navigation && !native.some(named) && !delegated)
    add(
      "C-FORM-1",
      "a data-entry control without form participation: take `name` and render a native input (a tab list and the steps of a course are exempt)",
    );
  if ((valueish || declared("name")) && declared("required")) {
    const typed = native.filter(named);
    const hiddenOnly =
      typed.length > 0 &&
      typed.every((e) => {
        const t = attrNamed(e, "type");
        return !!t && stringsIn(t.value).join("") === "hidden";
      });
    if (hiddenOnly && !delegated)
      add(
        "C-FORM-1",
        '`required` on a control whose only native input is `type="hidden"`: the browser skips its validation',
      );
  }

  // dependency types
  const deps = new Set<string>();
  for (const r of out.refs) {
    if (r.name.startsWith("import:")) {
      const spec = r.name.slice(7);
      if (!spec.startsWith(".") && !TYPE_MODULES_ALLOWED.has(spec))
        deps.add(spec);
      continue;
    }
    const imp = r.mod.imports.get(r.name);
    if (
      imp &&
      !imp.from.startsWith(".") &&
      // `$lib/` is the package itself; any other alias (`$app/…`) is not.
      !imp.from.startsWith("$lib/") &&
      !TYPE_MODULES_ALLOWED.has(imp.from)
    )
      deps.add(imp.from);
  }
  for (const d of [...deps].sort())
    add("C-DEP-1", `public props name types from \`${d}\``);

  // ---- text-level checks ---------------------------------------------------
  const literals: { text: string; at: number }[] = [];
  walk(ast, (n) => {
    if (n.type === "Literal" && typeof n["value"] === "string")
      literals.push({ text: n["value"] as string, at: n.start + 1 });
    if (n.type === "TemplateElement")
      literals.push({ text: (n["value"] as { raw: string }).raw, at: n.start });
    if (n.type === "Attribute" && Array.isArray(n["value"]))
      for (const t of n["value"] as SvelteNode[])
        if (t.type === "Text")
          literals.push({ text: String(t["data"]), at: t.start });
    // `class:md:hidden={x}`: the directive's name is a class token too.
    if (n.type === "ClassDirective")
      literals.push({ text: String(n.name), at: n.start + "class:".length });
  });
  /** Every match of `re` (global) in the string literals, with its line. */
  const literalHits = (re: RegExp) =>
    literals.flatMap((l) =>
      [...l.text.matchAll(re)].map((m) => ({
        text: m[0].trim(),
        line: lineOf(source, l.at + m.index!),
      })),
    );
  /** CSS the component writes: its <style> block, style attributes and style: directives. */
  const cssSources: { text: string; at: number; where: string }[] = [];
  if (ast.css)
    cssSources.push({
      text: ast.css.content.styles,
      at: ast.css.content.start,
      where: "in <style>",
    });
  walk(ast.fragment, (n) => {
    if (n.type === "Attribute" && n.name === "style")
      cssSources.push({
        text: stringsIn(n["value"]).join(""),
        at: n.start,
        where: "in a style attribute",
      });
    if (n.type === "StyleDirective")
      cssSources.push({
        text: `${n.name}: ${stringsIn(n["value"]).join("")};`,
        at: n.start,
        where: "in a style attribute",
      });
  });
  const cssHits = (re: RegExp) =>
    cssSources.flatMap((s) =>
      [...s.text.matchAll(re)].map((m) => ({
        text: m[0].trim(),
        line: lineOf(source, s.at + m.index!),
        where: s.where,
      })),
    );
  /** ESTree nodes of the whole component (both scripts and the markup). */
  const estree: SvelteNode[] = [];
  walk(ast, (n) => {
    if (
      n.type === "CallExpression" ||
      n.type === "NewExpression" ||
      n.type === "UpdateExpression" ||
      n.type === "AssignmentExpression"
    )
      estree.push(n);
  });
  const member = (n: unknown): { object?: string; property?: string } => {
    const m = n as SvelteNode | undefined;
    if (m?.type !== "MemberExpression") return {};
    const o = m["object"] as SvelteNode;
    const p = m["property"] as SvelteNode;
    return {
      object: o?.type === "Identifier" ? (o.name as string) : undefined,
      property: p?.type === "Identifier" ? (p.name as string) : undefined,
    };
  };
  const stringArg = (n: unknown): string | null => {
    const a = n as SvelteNode | undefined;
    if (a?.type === "Literal" && typeof a["value"] === "string")
      return a["value"] as string;
    if (a?.type === "TemplateLiteral")
      return ((a["quasis"] as SvelteNode[]) ?? [])
        .map((q) => (q["value"] as { raw: string }).raw)
        .join("${}");
    if (a?.type === "ArrayExpression") {
      const els = (a["elements"] as SvelteNode[]).map(stringArg);
      return els.length && els.every((e) => e !== null) ? els.join(",") : null;
    }
    return null;
  };

  // C-RESP-1: viewport variants in classes, viewport @media, JS media queries.
  // Each class token is split into its variants (`dark:md:flex` has two), and
  // the whole token is reported, once per token and line.
  const VIEWPORT_VARIANT =
    /^(?:max-)?(?:sm|md|lg|xl|2xl)$|^(?:min|max)-\[[^\]\s]+\]$/;
  for (const l of literals)
    for (const m of l.text.matchAll(/[^\s"'`]+/g)) {
      const parts = variantsOf(m[0]);
      if (
        parts.length < 2 ||
        !/^!?-?[a-z[(@]/.test(parts.at(-1)!) ||
        !parts.slice(0, -1).some((v) => VIEWPORT_VARIANT.test(v))
      )
        continue;
      const line = lineOf(source, l.at + m.index!);
      add(
        "C-RESP-1",
        `viewport breakpoint \`${m[0]}\` in a class (line ${line}): use a container query`,
        line,
      );
    }
  for (const h of cssHits(
    /@media[^{]*(?:\b(?:min-|max-)?(?:width|height)\b|\b(?:width|height)\s*[<>])/g,
  ))
    add(
      "C-RESP-1",
      `a viewport @media query in <style> (line ${h.line})`,
      h.line,
    );
  for (const n of estree) {
    const callee = n["callee"] as SvelteNode | undefined;
    const isMatchMedia =
      n.type === "CallExpression" &&
      ((callee?.type === "Identifier" && callee.name === "matchMedia") ||
        member(callee).property === "matchMedia");
    const isMediaQuery =
      n.type === "NewExpression" &&
      callee?.type === "Identifier" &&
      callee.name === "MediaQuery";
    if (!isMatchMedia && !isMediaQuery) continue;
    const q = stringArg((n["arguments"] as unknown[])[0]);
    if (
      q &&
      /\b(?:min-|max-)?(?:width|height)\b|\b(?:width|height)\s*[<>]/.test(q)
    ) {
      const line = lineOf(source, n.start);
      add(
        "C-RESP-1",
        `a viewport query \`${q}\` in script (line ${line}): use a container query`,
        line,
      );
    }
  }

  // C-MOTION-1: literal durations in classes, transitions and <style>.
  for (const h of literalHits(
    /(?:^|\s)(?:[^\s:]+:)*(?:duration|delay)-(?:[1-9]|\[(?!var\(--))/g,
  ))
    add(
      "C-MOTION-1",
      `literal duration \`${h.text}\` in a class (line ${h.line}): use a --dur-* token`,
      h.line,
    );
  /** Top-level `const NAME = <number>` of either script: a literal time by another name. */
  const numericConsts = new Map<string, number>();
  for (const body of [
    (ast.module?.content["body"] as SvelteNode[]) ?? [],
    ((ast as { instance?: { content: SvelteNode } }).instance?.content[
      "body"
    ] as SvelteNode[]) ?? [],
  ])
    for (const st of body)
      if (st.type === "VariableDeclaration" && st["kind"] === "const")
        for (const d of st["declarations"] as SvelteNode[]) {
          const id = d["id"] as SvelteNode;
          let init = d["init"] as SvelteNode | null;
          while (init && /^TS(?:As|Satisfies)Expression$/.test(init.type))
            init = init["expression"] as SvelteNode;
          if (
            id?.type === "Identifier" &&
            init?.type === "Literal" &&
            typeof init["value"] === "number"
          )
            numericConsts.set(id.name as string, init["value"] as number);
        }
  /**
   * A literal, non-zero number in a value: through ternaries, `||` / `??`,
   * a call's arguments (`dur(140)`) and top-level numeric constants.
   */
  const literalMs = (v: SvelteNode | undefined): boolean => {
    if (!v) return false;
    if (v.type === "Literal")
      return typeof v["value"] === "number" && v["value"] !== 0;
    if (v.type === "Identifier")
      return (numericConsts.get(v.name as string) ?? 0) !== 0;
    if (v.type === "ConditionalExpression")
      return (
        literalMs(v["consequent"] as SvelteNode) ||
        literalMs(v["alternate"] as SvelteNode)
      );
    if (v.type === "LogicalExpression")
      return (
        literalMs(v["left"] as SvelteNode) ||
        literalMs(v["right"] as SvelteNode)
      );
    if (v.type === "CallExpression")
      return ((v["arguments"] as SvelteNode[]) ?? []).some(literalMs);
    return false;
  };
  /** Local names of Svelte's own transitions and animations (they default to 400 ms). */
  const builtInMotion = new Set(
    [...merged.imports]
      .filter(([, i]) => /^svelte\/(?:transition|animate)$/.test(i.from))
      .map(([k]) => k),
  );
  walk(ast.fragment, (n) => {
    if (n.type === "TransitionDirective" || n.type === "AnimateDirective") {
      let hit = false;
      const x = n["expression"] as SvelteNode | null;
      walk(x, (p) => {
        if (
          p.type === "Property" &&
          ["duration", "delay"].includes(
            ((p["key"] as SvelteNode)?.name as string) ?? "",
          ) &&
          literalMs(p["value"] as SvelteNode)
        )
          hit = true;
      });
      // A built-in with no duration runs its own default, a literal time.
      const defaulted =
        builtInMotion.has(n.name ?? "") &&
        (!x ||
          (x.type === "ObjectExpression" &&
            !((x["properties"] as SvelteNode[]) ?? []).some(
              (p) =>
                p.type === "SpreadElement" ||
                ((p["key"] as SvelteNode)?.name as string) === "duration",
            )));
      if (hit || defaulted) {
        const line = lineOf(source, n.start);
        const kind = n.type === "AnimateDirective" ? "animate" : "transition";
        add(
          "C-MOTION-1",
          hit
            ? `${kind}:${n.name} with a literal duration (line ${line})`
            : `${kind}:${n.name} without a duration runs Svelte's default (line ${line}): pass a token's duration`,
          line,
        );
      }
    }
  });
  const literalTime = /(?<![\w.-])(?:\d*\.)?\d+m?s\b/;
  for (const h of cssHits(
    /(?:^|[;{\s])(?:transition|animation)(?:-duration|-delay)?\s*:[^;}]*|(?:^|[;{\s])--[\w-]*(?:dur|duration|delay)[\w-]*\s*:[^;}]*/g,
  )) {
    const times = (
      h.text
        .split(":")
        .slice(1)
        .join(":")
        .match(new RegExp(literalTime.source, "g")) ?? []
    ).filter((t) => {
      // Zero and the reduced-motion idiom (0.01ms, 1ms) are not durations.
      const ms = parseFloat(t) * (t.endsWith("ms") ? 1 : 1000);
      return ms >= 10;
    });
    if (times.length)
      add(
        "C-MOTION-1",
        `literal duration ${times[0]} ${h.where} (line ${h.line}): use a --dur-* token`,
        h.line,
      );
  }

  // C-SSR-1: browser globals at the top level of either script.
  /**
   * What a condition guards: everything for `BROWSER` / `browser` or a typeof
   * test of `window` or `document` (the general browser test); for a typeof
   * test of another global, that global alone.
   */
  const guardedBy = (text: string): Set<string> | true | null => {
    if (/\bBROWSER\b|\bbrowser\b/.test(text)) return true;
    const names = [...text.matchAll(/typeof\s+(?:globalThis\s*\.\s*)?(\w+)/g)]
      .map((m) => m[1]!)
      .filter((n) => BROWSER_GLOBALS.has(n));
    if (!names.length) return null;
    if (names.includes("window") || names.includes("document")) return true;
    return new Set(names);
  };
  const guards = (
    g: Set<string> | true,
    text: string,
  ): Set<string> | true | null => {
    const by = guardedBy(text);
    if (!by) return null;
    return by === true || g === true ? true : new Set([...g, ...by]);
  };
  /** Names the component declares itself at the top of a script (props included). */
  const ownNames = new Set<string>();
  const bindNames = (n: ts.BindingName): void => {
    if (ts.isIdentifier(n)) ownNames.add(n.text);
    else
      for (const el of n.elements)
        if (!ts.isOmittedExpression(el)) bindNames(el.name);
  };
  for (const s of scripts) {
    for (const [k] of s.imports) ownNames.add(k);
    for (const st of s.sf.statements) {
      if (ts.isVariableStatement(st))
        for (const d of st.declarationList.declarations) bindNames(d.name);
      if (
        (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) &&
        st.name
      )
        ownNames.add(st.name.text);
    }
  }
  for (const s of scripts) {
    const visit = (n: ts.Node, g: Set<string> | true): void => {
      if (g === true) return;
      if (ts.isFunctionLike(n) || ts.isClassDeclaration(n)) return;
      if (
        ts.isTypeNode(n) ||
        ts.isTypeAliasDeclaration(n) ||
        ts.isInterfaceDeclaration(n) ||
        ts.isImportDeclaration(n)
      )
        return;
      if (ts.isTypeOfExpression(n)) return;
      const cond =
        ts.isIfStatement(n) || ts.isConditionalExpression(n)
          ? n.getChildAt(ts.isIfStatement(n) ? 2 : 0).getText()
          : ts.isBinaryExpression(n) &&
              n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
            ? n.left.getText()
            : null;
      const inner = cond === null ? null : guards(g, cond);
      if (inner) {
        ts.forEachChild(n, (c) => visit(c, inner));
        return;
      }
      if (
        ts.isPropertyAccessExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.expression.text === "globalThis" &&
        BROWSER_GLOBALS.has(n.name.text)
      ) {
        if (!g.has(n.name.text))
          add(
            "C-SSR-1",
            `\`globalThis.${n.name.text}\` at the top level of a script (line ${lineOf(source, n.getStart())})`,
          );
        return;
      }
      if (
        ts.isIdentifier(n) &&
        BROWSER_GLOBALS.has(n.text) &&
        !ownNames.has(n.text) &&
        !g.has(n.text)
      ) {
        const parent = n.parent;
        const isProp =
          parent && ts.isPropertyAccessExpression(parent) && parent.name === n;
        const isKey =
          parent &&
          (ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent)) &&
          parent.name === n;
        if (!isProp && !isKey) {
          add(
            "C-SSR-1",
            `\`${n.text}\` at the top level of a script (line ${lineOf(source, n.getStart())})`,
          );
          return;
        }
      }
      ts.forEachChild(n, (c) => visit(c, g));
    };
    for (const st of s.sf.statements) visit(st, new Set());
  }

  // C-ID-1: ids from $props.id(), never random or a module counter.
  const counters = new Set<string>();
  for (const st of (ast.module?.content["body"] as SvelteNode[]) ?? [])
    if (st.type === "VariableDeclaration" && st["kind"] === "let")
      for (const d of st["declarations"] as SvelteNode[]) {
        const id = d["id"] as SvelteNode;
        const init = d["init"] as SvelteNode | null;
        if (
          id?.type === "Identifier" &&
          init?.type === "Literal" &&
          typeof init["value"] === "number"
        )
          counters.add(id.name as string);
      }
  for (const n of estree) {
    const m = member(n["callee"]);
    if (
      n.type === "CallExpression" &&
      ((m.object === "Math" && m.property === "random") ||
        (m.object === "crypto" && m.property === "randomUUID"))
    ) {
      const line = lineOf(source, n.start);
      add(
        "C-ID-1",
        `\`${m.object}.${m.property}()\` (line ${line}): an id comes from \`$props.id()\``,
        line,
      );
    }
    const target = (n["argument"] ?? n["left"]) as SvelteNode | undefined;
    if (
      (n.type === "UpdateExpression" ||
        (n.type === "AssignmentExpression" && n["operator"] === "+=")) &&
      target?.type === "Identifier" &&
      counters.has(target.name as string)
    ) {
      const line = lineOf(source, n.start);
      add(
        "C-ID-1",
        `module counter \`${target.name}\` (line ${line}): an id comes from \`$props.id()\``,
        line,
      );
    }
  }

  // C-I18N-1: no literal locale handed to Intl or toLocale*String, or set as
  // a `locale:` option.
  const LOCALE = /^[a-z]{2,3}(?:-[A-Za-z0-9]+)*(?:,|$)/;
  walk(ast, (n) => {
    if (n.type !== "Property") return;
    const k = n["key"] as SvelteNode | undefined;
    const name = k?.type === "Identifier" ? k.name : k?.["value"];
    const v = stringArg(n["value"]);
    if (name === "locale" && v !== null && LOCALE.test(v)) {
      const line = lineOf(source, n.start);
      add(
        "C-I18N-1",
        `literal locale "${v}" (line ${line}): format with the context's locale`,
        line,
      );
    }
  });
  for (const n of estree) {
    if (n.type !== "CallExpression" && n.type !== "NewExpression") continue;
    const callee = member(n["callee"]);
    const args = (n["arguments"] as unknown[]) ?? [];
    let locale: string | null = null;
    if (callee.object === "Intl") locale = stringArg(args[0]);
    else if (
      n.type === "CallExpression" &&
      ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"].includes(
        callee.property ?? "",
      )
    )
      locale = stringArg(args[0]);
    else if (n.type === "CallExpression" && callee.property === "localeCompare")
      locale = stringArg(args[1]);
    if (locale !== null && LOCALE.test(locale)) {
      const line = lineOf(source, n.start);
      add(
        "C-I18N-1",
        `literal locale "${locale}" (line ${line}): format with the context's locale`,
        line,
      );
    }
  }

  // C-RTL-1: physical left/right utilities and declarations. A safe-area
  // inset (`env(safe-area-inset-left)`) names the screen's geometry, not the
  // writing direction: a value that reads it, swapped under `:dir(rtl)` and
  // applied through a logical property, is not a finding.
  const physical =
    /^(?:-?(?:m[lr]|p[lr]|scroll-m[lr]|scroll-p[lr]|left|right)-(?!1\/2\b)[a-z0-9[(]|border-[lr](?:-[a-z0-9[(]|$)|rounded-(?:[lr]|[tb][lr])(?:-[a-z0-9[(]|$)|(?:text|float|clear)-(?:left|right)$)/;
  for (const l of literals)
    for (const m of l.text.matchAll(/\S+/g)) {
      const token = m[0].replace(/^.*:/, "").replace(/^!/, "");
      if (!physical.test(token)) continue;
      const line = lineOf(source, l.at + m.index!);
      add(
        "C-RTL-1",
        `physical \`${token}\` (line ${line}): use the logical start/end utility`,
        line,
      );
    }
  for (const h of cssHits(
    /(?:margin|padding|border)-(?:left|right)\s*:|text-align\s*:\s*(?:left|right)\b/g,
  ))
    add(
      "C-RTL-1",
      `physical \`${h.text}\` ${h.where} (line ${h.line}): use the logical property`,
      h.line,
    );

  // C-DENSITY-1: a fixed control height on an interactive element. The
  // height of a control is a size token (`h-control-md`, `min-h-option`,
  // `size-hit`), so a coarse pointer, a density scope and the row scope
  // reach it; `h-8` to `h-11`, `min-h-11` and `size-11` pin it. Read from
  // the class attribute of an element a user operates: a native control, an
  // element with an interactive role or a click handler, or a component
  // whose name says it is one (`…Button`, `…Trigger`, `…Item`).
  if (!DENSITY_PENDING.has(input.key ?? relative(REPO, file)))
    walk(ast, (n) => {
      if (
        n.type !== "RegularElement" &&
        n.type !== "SvelteElement" &&
        n.type !== "Component"
      )
        return;
      const attrs = (n["attributes"] as SvelteNode[] | undefined) ?? [];
      const named = (name: string) =>
        attrs.find((a) => a.type === "Attribute" && a.name === name);
      const roleText = (() => {
        const v = named("role")?.["value"];
        return Array.isArray(v)
          ? (v as SvelteNode[]).map((t) => String(t["data"] ?? "")).join("")
          : "";
      })();
      const interactive =
        (n.type === "RegularElement" && INTERACTIVE_TAGS.has(String(n.name))) ||
        INTERACTIVE_ROLES.test(roleText) ||
        named("onclick") !== undefined ||
        (n.type === "Component" && INTERACTIVE_COMPONENT.test(String(n.name)));
      if (!interactive) return;
      const cls = named("class");
      if (!cls) return;
      walk(cls, (t) => {
        const text =
          t.type === "Literal" && typeof t["value"] === "string"
            ? (t["value"] as string)
            : t.type === "TemplateElement"
              ? (t["value"] as { raw: string }).raw
              : t.type === "Text"
                ? String(t["data"])
                : null;
        if (text === null) return;
        const at = t.type === "Literal" ? t.start + 1 : t.start;
        for (const m of text.matchAll(/[^\s"'`]+/g)) {
          if (!FIXED_HEIGHT.test(m[0].replace(/^.*:/, "").replace(/^!/, "")))
            continue;
          const line = lineOf(source, at + m.index!);
          add(
            "C-DENSITY-1",
            `fixed height \`${m[0]}\` on an interactive <${String(n.name)}> (line ${line}): use a size token (h-control-md, min-h-option, size-hit)`,
            line,
          );
        }
      });
    });

  // C-EXPORT-1: the entry exports the props type.
  if (input.exportedTypes) {
    const wanted = [
      ...new Set([input.name ?? "", ...(input.aliases ?? [])]),
    ].filter((n) => n && n !== "Root");
    if (
      wanted.length &&
      !wanted.some((n) => input.exportedTypes!.has(`${n}Props`))
    )
      add(
        "C-EXPORT-1",
        `${input.entry || "its entry"} exports no \`${wanted[0]}Props\` type`,
      );
  }

  // @deprecated names its replacement and carries no version and no removal
  // promise. The tag's text runs from the tag (or, when the tag ends its line,
  // the next non-empty line) to the comment's end or the next tag.
  for (const m of source.matchAll(/@deprecated\b/g)) {
    const rest = source.slice(m.index! + m[0].length);
    const body = rest.split(/\*\/|-->/)[0] ?? "";
    const lines: string[] = [];
    for (const raw of body.split("\n")) {
      const l = raw.replace(/^\s*\*?\s*/, "").trim();
      if (l.startsWith("@")) break;
      if (l || lines.length) lines.push(l);
    }
    const text = lines.join(" ").trim();
    // A code span (`gap-1.5`, `"until"`) is a name, not a version or a promise.
    const prose = text.replace(/`[^`]*`/g, "``");
    const line = lineOf(source, m.index!);
    if (!/^[A-Z`]/.test(text))
      add(
        "C-DEPRECATED-1",
        `@deprecated without its replacement ("@deprecated Use <replacement>.") (line ${line})`,
        line,
      );
    else if (/\b\d+\.\d+\b/.test(prose))
      add(
        "C-DEPRECATED-1",
        `@deprecated with a version (line ${line}): the tag names the replacement only; release notes and cleanup releases carry the versions`,
        line,
      );
    // Only a promise about the name's future counts, not every "until" or
    // "remove" in a description ("stays until closed", "removes the border").
    else if (
      /\b(remov\w*\s+(in|by|with|at|from)\b|removes it\b|(is|are|be|gets?) removed\b|next (major|minor)\b|until (the |a )?(next|cleanup|v?\d))/i.test(
        prose,
      )
    )
      add(
        "C-DEPRECATED-1",
        `@deprecated promises a removal (line ${line}): the tag names the replacement only; a cleanup release removes it`,
        line,
      );
  }

  // ---- waivers and dedupe -------------------------------------------------
  // A waiver covers its own line and the next one, for a waivable rule.
  const waivers: { rule: string; reason: string; line: number }[] = [];
  for (const m of source.matchAll(
    /kit-api-allow\s+(C-[A-Z0-9]+-\d+):\s*([^\n*]+?)(?:\s*(?:-->|\*\/))?$/gm,
  )) {
    const rule = RULES.find((r) => r.id === m[1]);
    const line = lineOf(source, m.index!);
    if (!rule)
      // A typo (C-RESP-01) would otherwise waive nothing and say nothing.
      add(
        m[1]!,
        `kit-api-allow ${m[1]} (line ${line}): no rule has that id; the waivable rules are ${RULES.filter(
          (r) => r.waivable,
        )
          .map((r) => r.id)
          .join(", ")}`,
        line,
      );
    else if (!rule.waivable)
      // A waiver the rule does not take is a finding, never dropped: the
      // code under it still counts, and the comment claims a pass it has not.
      add(
        rule.id,
        `kit-api-allow ${rule.id} (line ${line}): ${rule.id} cannot be waived; fix the code or record an exception`,
        line,
      );
    else if (m[2]!.trim())
      waivers.push({ rule: rule.id, reason: m[2]!.trim(), line });
  }
  const waivedBy = (v: Violation) =>
    v.line !== undefined &&
    waivers.some(
      (w) => w.rule === v.rule && (v.line === w.line || v.line === w.line + 1),
    );
  const seen = new Set<string>();
  const kept = violations.filter((v) => {
    if (waivedBy(v)) return false;
    const k = `${v.rule}\u0000${v.line ?? ""}\u0000${v.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return {
    key: input.key ?? relative(REPO, file),
    name:
      input.name ??
      file
        .split("/")
        .pop()!
        .replace(/\.svelte$/, ""),
    entry: input.entry ?? "",
    generic,
    props: props.sort((a, b) => a.name.localeCompare(b.name)),
    rest,
    root: {
      tag: domLess ? null : (rootEl?.name ?? null),
      ref: !!refEl,
      class: !!classEl,
      rest: !!restEl,
      slot: slotValue,
    },
    violations: kept.sort(
      (a, b) =>
        a.rule.localeCompare(b.rule) || a.message.localeCompare(b.message),
    ),
    waivers,
  };
}

// ---------------------------------------------------------------------------
// The kit
// ---------------------------------------------------------------------------

/** Every public component: the `.svelte` files the public entries export. */
export interface PublicComponent {
  file: string;
  key: string;
  name: string;
  entry: string;
  aliases: string[];
  exportedTypes: Set<string>;
}

/** The names a module exports, following `export *` from relative modules. */
function exportedNames(file: string, depth = 0): Set<string> {
  const out = new Set<string>();
  if (depth > 3 || !existsSync(file)) return out;
  const mod = tsModule(file, readFileSync(file, "utf8"));
  const exported = (n: ts.Node) =>
    ts.canHaveModifiers(n) &&
    (ts.getModifiers(n) ?? []).some(
      (m) => m.kind === ts.SyntaxKind.ExportKeyword,
    );
  for (const st of mod.sf.statements) {
    if (ts.isExportDeclaration(st)) {
      if (st.exportClause && ts.isNamedExports(st.exportClause))
        for (const el of st.exportClause.elements) out.add(el.name.text);
      else if (
        !st.exportClause &&
        st.moduleSpecifier &&
        ts.isStringLiteral(st.moduleSpecifier) &&
        st.moduleSpecifier.text.startsWith(".")
      ) {
        const target = resolveRelative(file, st.moduleSpecifier.text);
        if (target)
          for (const n of exportedNames(target, depth + 1)) out.add(n);
      }
    } else if (
      (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) &&
      exported(st)
    )
      out.add(st.name.text);
  }
  return out;
}

export function publicComponents(repo = REPO): PublicComponent[] {
  const byFile = new Map<string, PublicComponent>();
  const uiRoot = join(repo, FAMILY_ROOT);
  for (const e of publicEntries(repo)) {
    if (!e.file.startsWith(`${FAMILY_ROOT}/`) || !e.file.endsWith("/index.ts"))
      continue;
    const index = join(repo, e.file);
    const mod = tsModule(index, readFileSync(index, "utf8"));
    const exportedTypes = exportedNames(index);
    // local default-import name → file
    const local = new Map<string, string>();
    const names = new Map<string, string[]>();
    for (const st of mod.sf.statements) {
      if (
        ts.isImportDeclaration(st) &&
        ts.isStringLiteral(st.moduleSpecifier) &&
        st.moduleSpecifier.text.endsWith(".svelte")
      ) {
        const target = resolve(dirname(index), st.moduleSpecifier.text);
        if (st.importClause?.name) local.set(st.importClause.name.text, target);
      }
    }
    for (const st of mod.sf.statements) {
      if (!ts.isExportDeclaration(st) || st.isTypeOnly) continue;
      const from =
        st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)
          ? st.moduleSpecifier.text
          : null;
      if (st.exportClause && ts.isNamedExports(st.exportClause))
        for (const el of st.exportClause.elements) {
          if (el.isTypeOnly) continue;
          const src = (el.propertyName ?? el.name).text;
          const target = from?.endsWith(".svelte")
            ? src === "default"
              ? resolve(dirname(index), from)
              : null
            : from
              ? null
              : local.get(src);
          if (!target) continue;
          names.set(target, [...(names.get(target) ?? []), el.name.text]);
        }
    }
    for (const [target, aliases] of names) {
      if (byFile.has(target) || !existsSync(target)) continue;
      const name =
        aliases
          .filter((a) => a !== "Root")
          .sort((a, b) => b.length - a.length || a.localeCompare(b))[0] ??
        aliases[0]!;
      byFile.set(target, {
        file: target,
        key: relative(uiRoot, target),
        name,
        entry: e.specifier,
        aliases,
        exportedTypes,
      });
    }
  }
  return [...byFile.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function checkKit(repo = REPO): KitApiReport {
  const resolver = new ModuleResolver(new Map());
  const components = publicComponents(repo).map((c) =>
    analyzeComponent(
      {
        source: readFileSync(c.file, "utf8"),
        file: c.file,
        key: c.key,
        name: c.name,
        entry: c.entry,
        aliases: c.aliases,
        exportedTypes: c.exportedTypes,
      },
      resolver,
    ),
  );
  return buildReport(components);
}

export function buildReport(components: ComponentReport[]): KitApiReport {
  const rules = RULES.map((r) => {
    const hits = components.filter((c) =>
      c.violations.some((v) => v.rule === r.id),
    );
    return {
      ...r,
      violations: components.reduce(
        (n, c) => n + c.violations.filter((v) => v.rule === r.id).length,
        0,
      ),
      components: hits.length,
    };
  });
  return {
    rules,
    components,
    totals: {
      components: components.length,
      compliant: components.filter((c) => c.violations.length === 0).length,
      violations: components.reduce((n, c) => n + c.violations.length, 0),
    },
  };
}

// ---------------------------------------------------------------------------
// The baseline (shrink-only)
// ---------------------------------------------------------------------------

export interface Baseline {
  /** Every public component that existed when the baseline was recorded. */
  population: string[];
  /** component key → rule id → how many violations of it the component still has. */
  exceptions: Record<string, Record<string, number>>;
  /** component key → rule id → how many inline waivers it carries. */
  waivers: Record<string, Record<string, number>>;
  /**
   * Old key → new key, for a component moved or renamed in this change: the
   * growth guard compares the new key's entries with the old key's at the
   * base. Delete an entry once the base carries the new key.
   */
  renamed: Record<string, string>;
}

export function parseBaseline(text: string): Baseline {
  const raw = JSON.parse(text) as Partial<Baseline> & Record<string, unknown>;
  return {
    population: raw.population ?? [],
    exceptions: raw.exceptions ?? {},
    waivers: raw.waivers ?? {},
    renamed: raw.renamed ?? {},
  };
}

export function readBaseline(repo = REPO): Baseline {
  return parseBaseline(readFileSync(join(repo, BASELINE_PATH), "utf8"));
}

/** The baseline at a git ref, or null when the ref has no baseline file. */
export function baselineAt(ref: string, repo = REPO): Baseline | null {
  let text: string;
  try {
    text = execFileSync("git", ["show", `${ref}:${BASELINE_PATH}`], {
      cwd: repo,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return null;
  }
  return parseBaseline(text);
}

/** component key → rule id → count, for findings that match `pick`. */
function countBy(
  report: KitApiReport,
  list: (c: ComponentReport) => { rule: string }[],
): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const c of report.components) {
    const counts: Record<string, number> = {};
    for (const v of list(c)) counts[v.rule] = (counts[v.rule] ?? 0) + 1;
    if (Object.keys(counts).length)
      out[c.key] = Object.fromEntries(
        Object.entries(counts).sort(([x], [y]) => (x < y ? -1 : 1)),
      );
  }
  return out;
}

/** component key → rule id → how many violations of it the component has today. */
export function ruleCounts(
  report: KitApiReport,
): Record<string, Record<string, number>> {
  return countBy(report, (c) => c.violations);
}

/** component key → rule id → how many waivers it carries today. */
export function waiverCounts(
  report: KitApiReport,
): Record<string, Record<string, number>> {
  return countBy(report, (c) => c.waivers);
}

export interface BaselineDiff {
  /** (a) violations beyond what the baseline holds for that component and rule. */
  added: {
    key: string;
    rule: string;
    count: number;
    allowed: number;
    messages: string[];
  }[];
  /** (b) baseline counts above today's: lower them (the ratchet). */
  stale: { key: string; rule: string; count: number; recorded: number }[];
  /** (c) components outside the recorded population that carry an exception. */
  newWithExceptions: string[];
  /** population entries that are no public component any more: delete them. */
  gone: string[];
  /** baseline rule ids that are no rule. */
  unknownRules: { key: string; rule: string }[];
  /** waivers in the source that the baseline does not record, or records more of. */
  waivers: { key: string; rule: string; count: number; recorded: number }[];
}

export function compareBaseline(
  report: KitApiReport,
  baseline: Baseline,
): BaselineDiff {
  const now = ruleCounts(report);
  const keys = new Set(report.components.map((c) => c.key));
  const population = new Set(baseline.population);
  const added: BaselineDiff["added"] = [];
  const stale: BaselineDiff["stale"] = [];
  const unknownRules: BaselineDiff["unknownRules"] = [];
  for (const c of report.components) {
    const allowed = baseline.exceptions[c.key] ?? {};
    for (const [rule, count] of Object.entries(now[c.key] ?? {}))
      if (count > (allowed[rule] ?? 0))
        added.push({
          key: c.key,
          rule,
          count,
          allowed: allowed[rule] ?? 0,
          messages: c.violations
            .filter((v) => v.rule === rule)
            .map((v) => v.message),
        });
  }
  for (const [key, rules] of Object.entries(baseline.exceptions))
    for (const [rule, recorded] of Object.entries(rules)) {
      if (!RULE_IDS.has(rule)) unknownRules.push({ key, rule });
      else {
        const count = now[key]?.[rule] ?? 0;
        if (count < recorded) stale.push({ key, rule, count, recorded });
      }
    }
  const newWithExceptions = Object.keys(baseline.exceptions).filter(
    (k) => !population.has(k),
  );
  const gone = baseline.population.filter((k) => !keys.has(k));
  const wNow = waiverCounts(report);
  const waivers: BaselineDiff["waivers"] = [];
  for (const key of new Set([
    ...Object.keys(wNow),
    ...Object.keys(baseline.waivers),
  ]))
    for (const rule of new Set([
      ...Object.keys(wNow[key] ?? {}),
      ...Object.keys(baseline.waivers[key] ?? {}),
    ])) {
      const count = wNow[key]?.[rule] ?? 0;
      const recorded = baseline.waivers[key]?.[rule] ?? 0;
      if (count !== recorded) waivers.push({ key, rule, count, recorded });
    }
  return { added, stale, newWithExceptions, gone, unknownRules, waivers };
}

/**
 * The growth guard: the baseline compared with the one it replaces (the
 * pull request's base). It fails on any exception count that rose, any
 * (component, rule) pair that is new, and any component added to the
 * population. Waivers may be added, as reviewed baseline lines: a waiver is a
 * decision with a reason, an exception is debt.
 */
export function baselineGrowth(current: Baseline, base: Baseline): string[] {
  const out: string[] = [];
  const pop = new Set(base.population);
  // new key → old key, for a move the base still knows under its old key.
  // Honoured only for a real move: the old key is gone from the current
  // population (else a NEW component would inherit a living one's
  // allowance) and no other old key names the same new one.
  const now = new Set(current.population);
  const targets = new Map<string, number>();
  for (const n of Object.values(current.renamed))
    targets.set(n, (targets.get(n) ?? 0) + 1);
  const from = new Map(
    Object.entries(current.renamed)
      .filter(
        ([old, next]) =>
          pop.has(old) &&
          !pop.has(next) &&
          !now.has(old) &&
          targets.get(next) === 1,
      )
      .map(([old, next]) => [next, old] as const),
  );
  const baseKey = (k: string) => from.get(k) ?? k;
  for (const k of current.population)
    if (!pop.has(baseKey(k)))
      out.push(
        `GROWN    population: ${k} was added; a new component gets no exception`,
      );
  for (const [key, rules] of Object.entries(current.exceptions))
    for (const [rule, n] of Object.entries(rules)) {
      const was = base.exceptions[baseKey(key)]?.[rule] ?? 0;
      if (n > was)
        out.push(
          `GROWN    ${key} ${rule}: ${was} → ${n}; the baseline only shrinks`,
        );
    }
  return out;
}

export function diffProblems(d: BaselineDiff): string[] {
  return [
    ...d.added.map(
      (a) =>
        `NEW      ${a.key} ${a.rule} (${a.count}, baseline ${a.allowed}): ${a.messages.join("; ")}`,
    ),
    ...d.stale.map((s) =>
      s.count === 0
        ? `FIXED    ${s.key} ${s.rule}: delete it from ${BASELINE_PATH} (the baseline only shrinks)`
        : `FIXED    ${s.key} ${s.rule}: lower it from ${s.recorded} to ${s.count} in ${BASELINE_PATH} (the baseline only shrinks)`,
    ),
    ...d.newWithExceptions.map(
      (k) =>
        `NEW-COMP ${k}: a component added after the baseline gets no exception; fix it instead`,
    ),
    ...d.gone.map(
      (k) =>
        `GONE     ${k}: no public component any more; delete it from the population`,
    ),
    ...d.unknownRules.map((u) => `UNKNOWN  ${u.key} ${u.rule}: no such rule`),
    ...d.waivers.map(
      (w) =>
        `WAIVER   ${w.key} ${w.rule}: ${w.count} in the source, ${w.recorded} in ${BASELINE_PATH}; record every waiver there`,
    ),
  ];
}

/** Writes the baseline of today's report (population kept when given). */
export function baselineOf(
  report: KitApiReport,
  population?: string[],
  renamed: Record<string, string> = {},
) {
  const sortKeys = <T>(o: Record<string, T>) =>
    Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  return {
    $comment:
      "Shrink-only. Per public component, how many violations of each charter rule (CHARTER.md) it still has, and the inline waivers it carries. Fix a violation, then lower its count here (delete it at 0); never raise one. `population` is the set of components that existed when this was recorded: a component outside it gets no exception. The growth guard compares this file with the pull request's base.",
    population: population ?? report.components.map((c) => c.key).sort(),
    exceptions: sortKeys(ruleCounts(report)),
    waivers: sortKeys(waiverCounts(report)),
    ...(Object.keys(renamed).length ? { renamed: sortKeys(renamed) } : {}),
  };
}

// ---------------------------------------------------------------------------
// The charter text (for the Handbook dataset)
// ---------------------------------------------------------------------------

export interface CharterSection {
  id: string;
  title: string;
  /** The rule's prose (Markdown inline syntax, paragraphs joined by blank lines). */
  text: string;
  /** The Do code; several blocks are joined by a blank line. */
  do?: string;
  /** The Do code's fence language (`svelte`, `ts`, `css`). */
  doLang?: string;
  dont?: string;
  dontLang?: string;
  checked: boolean;
}

/** A fenced code block: ```lang … ``` */
const FENCE = /^```([a-z]*)\n([\s\S]*?)\n```[ \t]*$/gm;

/**
 * The code blocks that follow `label:` (`Do`, `Don't`) in a section body, up
 * to the next prose line: one example may be a component and its caller.
 */
function labelled(
  body: string,
  label: string,
): { code: string; lang: string } | undefined {
  const at = new RegExp(`^${label}:[ \\t]*$`, "m").exec(body);
  if (!at) return undefined;
  const blocks: { lang: string; code: string }[] = [];
  let rest = body.slice(at.index + at[0].length);
  for (;;) {
    const m = /^\s*```([a-z]*)\n([\s\S]*?)\n```[ \t]*(?:\n|$)/.exec(rest);
    if (!m) break;
    blocks.push({ lang: m[1] || "text", code: m[2]! });
    rest = rest.slice(m[0].length);
  }
  if (!blocks.length) return undefined;
  return {
    code: blocks.map((b) => b.code).join("\n\n"),
    lang: blocks[0]!.lang,
  };
}

/** CHARTER.md's rule sections: `### C-XXX-1: Title`, prose, then `Do:` / `Don't:` code. */
export function charterSections(markdown: string): CharterSection[] {
  const out: CharterSection[] = [];
  const parts = markdown.split(/^### /m).slice(1);
  for (const part of parts) {
    const head = /^((?:C|R)-[A-Z0-9]+-\d+):\s*(.+)$/m.exec(
      part.split("\n")[0]!,
    );
    if (!head) continue;
    const body = part.split("\n").slice(1).join("\n").split(/^## /m)[0]!;
    const good = labelled(body, "Do");
    const bad = labelled(body, "Don't");
    const text = body
      .replace(
        /^(?:Do|Don't):[ \t]*\n(?:\s*```[a-z]*\n[\s\S]*?\n```[ \t]*(?:\n|$))+/gm,
        "",
      )
      .trim()
      .replace(/\n{3,}/g, "\n\n");
    out.push({
      id: head[1]!,
      title: head[2]!.trim(),
      text,
      ...(good ? { do: good.code, doLang: good.lang } : {}),
      ...(bad ? { dont: bad.code, dontLang: bad.lang } : {}),
      checked: RULE_IDS.has(head[1]!),
    });
  }
  return out;
}

/**
 * The code blocks of CHARTER.md's "Reference component" section: the
 * component that keeps every C- rule, then its caller.
 */
export function charterReference(
  markdown: string,
): { lang: string; code: string }[] {
  const at = markdown.indexOf("\n## Reference component\n");
  if (at < 0) return [];
  const section = markdown.slice(at + 1).split(/^## (?!Reference)/m)[0]!;
  return [...section.matchAll(FENCE)].map((m) => ({
    lang: m[1] || "text",
    code: m[2]!,
  }));
}

/**
 * The Handbook's dataset: the charter and the rules' numbers. Per-component
 * detail stays in `--json`: the page does not show it, and every byte here is
 * a byte of the page's chunk.
 */
export function dataset(report: KitApiReport, charter: string) {
  return {
    totals: report.totals,
    sections: charterSections(charter),
    reference: charterReference(charter),
    rules: report.rules.map((r) => ({
      id: r.id,
      title: r.title,
      violations: r.violations,
      components: r.components,
    })),
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function table(report: KitApiReport): string {
  const lines: string[] = [];
  for (const c of report.components) {
    if (!c.violations.length) continue;
    lines.push(`${c.name}  (${c.key})`);
    for (const v of c.violations)
      lines.push(`  ${v.rule.padEnd(15)} ${v.message}`);
  }
  lines.push("");
  lines.push("rule            components  violations  title");
  for (const r of report.rules)
    lines.push(
      `${r.id.padEnd(15)} ${String(r.components).padStart(10)}  ${String(r.violations).padStart(10)}  ${r.title}`,
    );
  lines.push("");
  lines.push(
    `${report.totals.components} public components, ${report.totals.compliant} fully compliant, ${report.totals.violations} violations.`,
  );
  return lines.join("\n");
}

function main(argv: string[]): number {
  const started = performance.now();
  const report = checkKit();
  if (argv.includes("--json")) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return 0;
  }
  if (argv.includes("--dataset")) {
    const charter = readFileSync(join(REPO, CHARTER_PATH), "utf8");
    const target = join(REPO, DATASET_PATH);
    mkdirSync(dirname(target), { recursive: true });
    const text = `${JSON.stringify(dataset(report, charter))}\n`;
    // A second run writes nothing (a dev server reloads only on a change).
    if (!existsSync(target) || readFileSync(target, "utf8") !== text) {
      writeFileSync(target, text);
      console.log(`kit-api: wrote ${DATASET_PATH}`);
    } else console.log(`kit-api: ${DATASET_PATH} is current`);
    return 0;
  }
  if (argv.includes("--write-baseline")) {
    let renamed: Record<string, string> = {};
    try {
      renamed = readBaseline().renamed;
    } catch {
      /* the first recording */
    }
    const baseline = baselineOf(report, undefined, renamed);
    writeFileSync(
      join(REPO, BASELINE_PATH),
      `${JSON.stringify(baseline, null, 2)}\n`,
    );
    console.log(
      `kit-api: recorded ${Object.keys(baseline.exceptions).length} components with exceptions`,
    );
    return 0;
  }
  if (argv.includes("--all")) {
    process.stdout.write(`${table(report)}\n`);
    return 0;
  }
  const current = readBaseline();
  const problems = diffProblems(compareBaseline(report, current));
  const baseRef = argv[argv.indexOf("--base") + 1];
  if (argv.includes("--base") && baseRef) {
    const base = baselineAt(baseRef);
    if (base) problems.push(...baselineGrowth(current, base));
    else
      console.log(
        `kit-api: ${baseRef} has no ${BASELINE_PATH}; the growth guard has nothing to compare`,
      );
  }
  const ms = Math.round(performance.now() - started);
  if (problems.length) {
    process.stdout.write(
      `${problems.join("\n")}\n\nkit-api: ${problems.length} problem(s) against ${BASELINE_PATH} (${ms} ms). See ${CHARTER_PATH}.\n`,
    );
    return 1;
  }
  console.log(
    `kit-api: ${report.totals.components} public components match the charter baseline; ${report.totals.compliant} fully compliant, ${report.totals.violations} recorded violations (${ms} ms).`,
  );
  return 0;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  // exitCode, not exit(): a pipe on stdout is asynchronous, and exit() would
  // cut a long report (--json) off at the pipe's buffer.
  process.exitCode = main(process.argv.slice(2));
}
