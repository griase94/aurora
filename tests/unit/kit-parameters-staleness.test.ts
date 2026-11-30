// @vitest-environment node
/**
 * `parameters.kit` says things about a component. This asks the component.
 *
 * Every page on the Kit-Handbuch reads its tables out of `parameters.kit`
 * instead of having them typed into MDX, and that only buys anything if the
 * object cannot quietly stop being true. A token the class chain no longer
 * uses, an anatomy selector for a `data-slot` that was renamed, a "Bewiesen
 * durch" pointing at a story somebody deleted — all three render perfectly.
 * They just say nothing.
 *
 * WHAT IT READS, AND WHY THAT WAY. The `kit` object lives in a Svelte module
 * script, so there is nothing to import from a node test. It is therefore
 * extracted as TEXT — but anchored on the CONSTRUCT that declares it
 * (`const kit: KitParameters = {`, balanced to its closing brace), never on the
 * bare word. Comments are stripped before matching, so a `selector:` inside an
 * explanation cannot satisfy or trip the guard (anchoring fixes one instance, stripping comments fixes the class).
 */
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { entryFile } from "../../scripts/aurora-entries.mjs";
import { codeOnly } from "./helpers/kit-source";
import {
  reachedByTable,
  reachedByUtility,
  repoTokenRoutes,
  tokenRoutes,
  tokenTables,
} from "./helpers/theme-utilities";
import { ifApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");
const SRC = join(REPO, "src");
/** Aurora's components since the move to packages/: `ui/` lives here. */
const KIT_COMPONENTS = join(REPO, "packages/svelte/src/lib/components");
/** The folder `$lib/components/<area>` meant: ui/ is Aurora's package now. */
const componentsDir = (area: string) =>
  area === "ui" ? KIT_COMPONENTS : join(SRC, "lib", "components");

/**
 * A source file's text with its relative imports of a component written as
 * the hops below read them (`$lib/components/…`). Aurora's own files reach
 * their siblings by relative path; the hop is the same one.
 */
function readCanon(file: string): string {
  return readFileSync(file, "utf8").replace(
    /(from\s+["'])(\.{1,2}\/[^"']+)(["'])/g,
    (whole, open: string, spec: string, close: string) => {
      const abs = resolve(dirname(file), spec);
      for (const root of [KIT_COMPONENTS, join(SRC, "lib", "components")])
        if (abs.startsWith(root + "/"))
          return `${open}$lib/components/${abs.slice(root.length + 1)}${close}`;
      return whole;
    },
  );
}

const rel = (p: string) => relative(REPO, p).split("\\").join("/");

function walk(dir: string, match: (p: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, match));
    else if (match(full)) out.push(full);
  }
  return out;
}

export { codeOnly };

/** The `const kit: KitParameters = { … }` literal, brace-balanced. */
export function kitLiteral(source: string): string | null {
  const code = codeOnly(source);
  const anchor = code.match(/const\s+kit\s*:\s*KitParameters\s*=\s*\{/);
  if (!anchor || anchor.index === undefined) return null;
  let depth = 0;
  const start = anchor.index + anchor[0].length - 1;
  for (let i = start; i < code.length; i += 1) {
    if (code[i] === "{") depth += 1;
    else if (code[i] === "}") {
      depth -= 1;
      if (depth === 0) return code.slice(start, i + 1);
    }
  }
  return null;
}

/** The values of one array-of-strings field inside the kit literal. */
function stringArrayField(literal: string, field: string): string[] {
  const m = literal.match(new RegExp(`${field}\\s*:\\s*\\[([^\\]]*)\\]`));
  if (!m?.[1]) return [];
  return [...m[1].matchAll(/["'`]([^"'`]+)["'`]/g)].map((x) => x[1] ?? "");
}

/**
 * Every value of one scalar field, wherever it appears in the literal.
 *
 * The delimiter is captured and back-referenced rather than being "any quote".
 * A naive `["'`]([^"'`]+)` stops at the FIRST quote of any kind, so the real
 * values on this site — `selector: '[data-slot="button"]'`, single-quoted
 * around a double-quoted attribute — came back as the fragment `[data-slot=`,
 * which is present in every component's source and therefore always passed.
 * Found by planting a selector the component does not emit and watching this
 * guard stay green.
 */
function scalarField(literal: string, field: string): string[] {
  const re = new RegExp(`${field}\\s*:\\s*(["'\`])((?:(?!\\1).)*)\\1`, "g");
  return [...literal.matchAll(re)].map((m) => m[2] ?? "");
}

/** Export names a stories file actually declares. */
export function exportedStories(source: string): string[] {
  const code = codeOnly(source);
  const explicit = [...code.matchAll(/exportName=["']([^"']+)["']/g)].map(
    (m) => m[1] ?? "",
  );
  // A <Story name="…"> without exportName gets a PascalCase export derived from
  // the name, which is why a story may be referenced by either spelling.
  const derived = [...code.matchAll(/<Story[^>]*\sname=["']([^"']+)["']/g)].map(
    (m) =>
      (m[1] ?? "")
        .replace(/[^\p{L}\p{N}]+(.)?/gu, (_, c: string | undefined) =>
          c ? c.toUpperCase() : "",
        )
        .replace(/^(.)/, (c) => c.toUpperCase()),
  );
  return [...new Set([...explicit, ...derived])];
}

/**
 * The parts of a selector the component does not appear to produce.
 *
 * Split by attribute chunk rather than matched whole: a real selector is
 * `[data-testid="filter-chip-alle"] span`, and the component builds that testid
 * at runtime (`${testIdPrefix}-${value || "alle"}`), so demanding the literal
 * string would fail a perfectly correct pin.
 *
 * ANY attribute selector counts, not only `data-slot`. Measured across the 47
 * primitives: 29 emit a `data-slot`, 14 only a `data-testid`, four emit
 * neither. Insisting on `data-slot` would have forced an attribute into a
 * shipped component for the site's benefit, which the kit forbids — so the rule is
 * "attribute AND value occur in the source", which is just as strict against an
 * invented selector and honest about what the kit actually emits.
 *
 * Tag names, combinators and classes are not checked. A pin that only says
 * `span` is weak documentation, not a falsehood.
 */
function unresolved(selector: string, source: string): string[] {
  const bad: string[] = [];
  for (const chunk of selector.matchAll(
    /\[([a-z-]+)(?:=["']?([^"'\]]*)["']?)?\]/gi,
  )) {
    const attr = chunk[1] ?? "";
    const value = chunk[2];
    if (value) {
      if (!source.includes(`${attr}="${value}"`))
        bad.push(`${attr}="${value}"`);
    } else if (!source.includes(attr)) {
      bad.push(attr);
    }
  }
  return bad;
}

/**
 * Every source file the component folder owns, plus ONE hop through what it
 * imports from `$lib/components/ui`.
 *
 * The hop is not convenience, it is correctness. Ten of the 47 primitives are
 * wrappers — CloseButton over Button, LockBanner over Callout, LockChip over
 * StatusPill, ConfirmDialog over Dialog, Pagination over Button, and so on —
 * and their RENDERED dom carries the base's `data-slot` while their own file
 * never mentions it. A guard that reads only the component's own file calls all
 * ten anatomies stale and teaches everyone to distrust it.
 *
 * One hop, statically, and no further: still impossible to satisfy with an
 * invented selector, and it does not turn into a whole-repo grep.
 */
/**
 * What a Patterns page imports from `$lib/components/` outside ui/ (which the
 * folder hop above covers): a `.svelte` file, or a folder via its index.
 * Exported for the self-test below — the first version of this regex had no
 * `.` in its character class, so every `.svelte` import was silently skipped
 * and a true `[data-page-shell]` pin read as stale.
 */
export function compositionImports(text: string): string[] {
  return [
    ...text.matchAll(
      /from\s+["']\$lib\/components\/((?!ui\/)[\w/.-]+?)(?:\/index\.(?:js|ts))?["']/g,
    ),
  ].map((m) => m[1] ?? "");
}

/**
 * The component file a page documents, when the page sits in a SHARED
 * directory — or null when the directory is the component.
 *
 * A dedicated folder (`ui/<name>/`, `charts/<name>/` with one page in it) is
 * the component: its parts, recipes and helpers all count. A directory that
 * several pages share (`ui/`, `layout/`, `admin/members/`, `ui/entity-row/`),
 * or that sits outside ui/ and charts/ altogether, is not: reading all of it
 * let BeitragCell's page pass on tokens only its siblings wrote. There the
 * page's own `<Stem>.svelte` is the component.
 */
export function fileTarget(storiesFile: string): string | null {
  const dir = dirname(storiesFile);
  const stem =
    storiesFile
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.stories\.svelte$/, "") ?? "";
  const own = readdirSync(dir).find(
    (f) => f.toLowerCase() === `${stem.toLowerCase()}.svelte`,
  );
  if (!own) return null;
  const pages = readdirSync(dir).filter((f) => f.endsWith(".stories.svelte"));
  const dedicated =
    /^(src|packages\/svelte\/src)\/lib\/components\/(ui|charts)\/[^/]+$/.test(
      rel(dir),
    );
  return dedicated && pages.length === 1 ? null : join(dir, own);
}

/**
 * A component file plus what it imports, ONE hop: relative modules (`./x`,
 * `../x`) and `$lib/domain/*` — where a cell keeps its tone table
 * (a cell's tone function in the app's own domain folder). The
 * `$lib/components/ui` hops below still apply on top.
 */
function ownFileAndItsImports(file: string): string[] {
  const text = readCanon(file);
  const out = [text];
  for (const m of text.matchAll(
    /from\s+["']((?:\.{1,2}\/|\$lib\/domain\/)[^"']+)["']/g,
  )) {
    const spec = m[1] ?? "";
    const base = spec.startsWith("$lib/")
      ? join(SRC, "lib", spec.slice("$lib/".length))
      : join(dirname(file), spec);
    const candidates = [
      base,
      base.replace(/\.js$/, ".ts"),
      `${base}.ts`,
      `${base}.svelte`,
      join(base, "index.ts"),
    ];
    const hit = candidates.find(
      (c) => existsSync(c) && !c.endsWith("/") && /\.(svelte|ts)$/.test(c),
    );
    if (!hit) continue;
    // `./callout/index.js` names a component FOLDER through its barrel; the
    // barrel only re-exports, so the folder is what is read (as the
    // `$lib/components/ui/<folder>` hop does).
    if (/(^|\/)index\.ts$/.test(hit)) {
      const folder = dirname(hit);
      for (const f of readdirSync(folder)) {
        if (
          /\.(svelte|ts)$/.test(f) &&
          !f.includes(".test.") &&
          !f.includes(".stories.")
        ) {
          out.push(readCanon(join(folder, f)));
        }
      }
    } else out.push(readCanon(hit));
  }
  return out;
}

function componentText(storiesFile: string): string {
  const dir = dirname(storiesFile);
  const own = rel(storiesFile).startsWith("apps/docs/src/lib/kit/")
    ? // A Patterns page documents a COMPOSITION, and the composition is the
      // page's own markup: there is no component folder beside it. So its own
      // text is the stories file — minus the kit literal, or every token the
      // page lists would be found in the list itself — and the hop below runs
      // over every component that markup imports.
      [
        readCanon(storiesFile).replace(
          kitLiteral(readFileSync(storiesFile, "utf8")) ?? "",
          " ",
        ),
      ]
    : fileTarget(storiesFile)
      ? ownFileAndItsImports(fileTarget(storiesFile) as string)
      : readdirSync(dir)
          // A folder's own stylesheet counts (smart-field.css paints the
          // shell every smart field shares; its tokens are the page's own).
          .filter(
            (f) =>
              /\.(svelte|ts|css)$/.test(f) &&
              !f.includes(".stories.") &&
              !f.includes(".test."),
          )
          .map((f) => readCanon(join(dir, f)));

  const imported: string[] = [];
  for (const text of own) {
    for (const m of text.matchAll(
      /from\s+["']\$lib\/components\/(ui|product)\/([a-z0-9-]+)/gi,
    )) {
      // ui/ and product/ (the components that left core).
      const sibling = join(componentsDir(m[1]!), m[1]!, m[2] ?? "");
      if (!existsSync(sibling)) continue;
      for (const f of readdirSync(sibling)) {
        if (/\.(svelte|ts|css)$/.test(f) && !f.includes(".test.")) {
          imported.push(readFileSync(join(sibling, f), "utf8"));
        }
      }
    }
    // The same hop through Aurora's package entries: an app file
    // imports `@aurora/svelte/<family>`, which is the family's folder, plus
    // the files its index hands on (ui/confirm-dialog → ConfirmDialog.svelte).
    for (const m of text.matchAll(
      /from\s+["'](@aurora\/svelte\/[a-z0-9/-]+)["']/gi,
    )) {
      const entry = entryFile(m[1]!);
      if (!entry) continue;
      const dir = join(REPO, dirname(entry));
      const files = new Set(
        readdirSync(dir)
          .filter((f) => /\.(svelte|ts|css)$/.test(f) && !f.includes(".test."))
          .map((f) => join(dir, f)),
      );
      const index = readFileSync(join(REPO, entry), "utf8");
      for (const hop of index.matchAll(/from\s+["'](\.\.\/[^"']+)["']/g)) {
        const target = resolve(dir, hop[1]!.replace(/\.js$/, ".ts"));
        if (existsSync(target)) files.add(target);
      }
      for (const f of files) imported.push(readFileSync(f, "utf8"));
    }
    // A Patterns page composes from layout/ and admin/ as well, not only ui/.
    // Still ONE hop: the imported file itself (or its folder), nothing further.
    if (rel(storiesFile).startsWith("apps/docs/src/lib/kit/")) {
      for (const spec of compositionImports(text)) {
        const target = join(SRC, "lib", "components", spec);
        if (existsSync(target) && target.endsWith(".svelte")) {
          imported.push(readFileSync(target, "utf8"));
        } else if (existsSync(target)) {
          for (const f of readdirSync(target)) {
            if (/\.(svelte|ts)$/.test(f) && !f.includes(".test.")) {
              imported.push(readFileSync(join(target, f), "utf8"));
            }
          }
        }
      }
    }
    // ... or a top-level class-recipe module, `ui/<name>.ts` (pill-class,
    // card-class, list-status-track). TogglePill paints entirely through
    // PILL_ON/PILL_OFF/PILL_CAP from pill-class.ts, so without this hop its
    // true token list read as stale. Same single hop: that module is read,
    // what it imports is not.
    for (const m of text.matchAll(
      /from\s+["']\$lib\/components\/(ui|product)\/([a-z0-9-]+)\.(?:js|ts)["']/g,
    )) {
      const file = join(componentsDir(m[1]!), m[1]!, `${m[2]}.ts`);
      if (existsSync(file)) imported.push(readFileSync(file, "utf8"));
    }
    // A wrapper may also import a top-level `ui/<Name>.svelte` (or a
    // `product/<Name>.svelte`).
    for (const m of text.matchAll(
      /from\s+["']\$lib\/components\/(ui|product)\/([A-Z][A-Za-z0-9]*)\.svelte["']/g,
    )) {
      const file = join(componentsDir(m[1]!), m[1]!, `${m[2]}.svelte`);
      if (existsSync(file)) imported.push(readFileSync(file, "utf8"));
    }
  }
  return [...own, ...imported].join("\n");
}

/**
 * Token tables the component folder imports by relative path (the charts'
 * `../_shared/tokens.js`). One hop, like componentText: the table module is
 * read, what IT imports is not.
 */
function importedTables(storiesFile: string) {
  const dir = dirname(storiesFile);
  const tables = new Map<string, Map<string, string[]>>();
  for (const f of readdirSync(dir)) {
    if (
      !/\.(svelte|ts)$/.test(f) ||
      f.includes(".stories.") ||
      f.includes(".test.")
    )
      continue;
    const text = readFileSync(join(dir, f), "utf8");
    for (const m of text.matchAll(/from\s+["'](\.\.?\/[^"']+)["']/g)) {
      const target = resolve(dir, (m[1] ?? "").replace(/\.js$/, ".ts"));
      if (!target.endsWith(".ts") || !existsSync(target)) continue;
      for (const [name, entries] of tokenTables(readFileSync(target, "utf8"))) {
        tables.set(name, entries);
      }
    }
  }
  return tables;
}

const storyFiles = [...ifApp(() => [SRC]), join(REPO, "packages/svelte/src")]
  .flatMap((root) => walk(root, (p) => p.endsWith(".stories.svelte")))
  .filter((p) => kitLiteral(readFileSync(p, "utf8")) !== null);

/**
 * Tokens reached through a utility. Built from `@theme inline` in src/app.css
 * (see helpers/theme-utilities.ts): `--color-ink-900: var(--ink-900)` means a
 * component writing `text-ink-900` reaches `--ink-900` without ever spelling it.
 */
const ROUTES = repoTokenRoutes(REPO);

describe("the utility → token map is read, not assumed", () => {
  it("finds the routes this repo actually has", () => {
    // A map that parsed nothing would make every utility-only token stale
    // again — or, worse, a broken parser that returned everything would make
    // every token green. Anchor on known lines of src/app.css both ways.
    expect(ROUTES.get("--ink-900")?.map((r) => r.themeVar)).toContain(
      "--color-ink-900",
    );
    expect(ROUTES.get("--radius-stage")?.map((r) => r.themeVar)).toContain(
      "--radius-stage",
    );
    // A self-reference in app.css resolves through aurora.css.
    expect(ROUTES.get("--sev-critical")?.map((r) => r.themeVar)).toContain(
      "--color-severity-critical",
    );
    // A token no utility namespace or @utility block names has no route.
    expect(ROUTES.get("--c-duo-shift")).toBeUndefined();
  });

  it("accepts a utility that resolves to the token, and nothing looser", () => {
    const routes = tokenRoutes(
      "@theme inline {\n  --color-ink-900: var(--ink-900);\n  --color-danger: var(--color-danger);\n}",
      "[data-theme] { --color-danger: var(--sev-critical); --sphere-a: var(--series-1); }",
    );
    const reached = (src: string, token: string) =>
      reachedByUtility(src, token, routes);
    // green: every legal way a class can spell it
    expect(reached('<p class="text-ink-900">', "--ink-900")).toBe(true);
    expect(reached('<p class="md:hover:border-ink-900/40">', "--ink-900")).toBe(
      true,
    );
    expect(reached("cn('!bg-ink-900', x)", "--ink-900")).toBe(true);
    expect(
      reached(
        "color-mix(in oklab, var(--color-ink-900) 40%, white)",
        "--ink-900",
      ),
    ).toBe(true);
    expect(reached('<p class="bg-danger">', "--sev-critical")).toBe(true);
    // red: a longer name, a different namespace word, or no route at all
    expect(reached('<p class="text-ink-9000">', "--ink-900")).toBe(false);
    expect(reached('<p class="text-ink-900x">', "--ink-900")).toBe(false);
    expect(reached('<p class="size-ink-900">', "--ink-900")).toBe(false);
    expect(reached('<p class="text-ink-900">', "--ink-90")).toBe(false);
    expect(reached('<p class="text-ink-900">', "--gradient-brand")).toBe(false);
  });

  it("a hand-written @utility is a route to the var in its body", () => {
    const routes = tokenRoutes(
      "@utility bg-wash {\n  background: var(--bg-wash);\n}",
      "",
    );
    expect(
      reachedByUtility('<main class="bg-wash">', "--bg-wash", routes),
    ).toBe(true);
    expect(
      reachedByUtility('<main class="md:bg-wash">', "--bg-wash", routes),
    ).toBe(true);
    expect(
      reachedByUtility('<main class="bg-washed">', "--bg-wash", routes),
    ).toBe(false);
    expect(reachedByUtility('<main class="bg-wash">', "--wash", routes)).toBe(
      false,
    );
    // and on the real file
    expect(ROUTES.get("--bg-wash")?.map((r) => r.themeVar)).toContain(
      "@utility bg-wash",
    );
  });

  it("a Patterns page hops into .svelte files and folders outside ui/", () => {
    expect(
      compositionImports(
        [
          'import PageShell from "$lib/components/layout/PageShell.svelte";',
          'import YearMenu from "$lib/components/admin/YearMenu.svelte";',
          'import { X } from "$lib/components/charts/cashflow/index.js";',
          'import { Button } from "$lib/components/ui/button/index.js";',
        ].join("\n"),
      ),
    ).toEqual([
      "layout/PageShell.svelte",
      "admin/YearMenu.svelte",
      "charts/cashflow",
    ]);
  });

  it("reads a token table by key, not as a whole", () => {
    const tables = tokenTables(
      'export const TOKEN = {\n  einnahme: "var(--type-einnahme)",\n  paid: "var(--dataviz-paid)",\n};\nexport const SPHERE_VAR = { a: "var(--sphere-a)" };',
    );
    expect(
      reachedByTable("fill={TOKEN.einnahme}", "--type-einnahme", tables),
    ).toBe(true);
    expect(reachedByTable("fill={SPHERE_VAR[s]}", "--sphere-a", tables)).toBe(
      true,
    );
    // the table holds it, the component never reads that key: red
    expect(
      reachedByTable("fill={TOKEN.einnahme}", "--dataviz-paid", tables),
    ).toBe(false);
    expect(
      reachedByTable("fill={TOKEN.einnahmeTint}", "--type-einnahme", tables),
    ).toBe(false);
  });
});

describe("parameters.kit stays true", () => {
  it("finds pages to check at all", () => {
    // A guard that found nothing is green for the wrong reason.
    expect(storyFiles.map(rel)).toContain(
      "packages/svelte/src/lib/components/ui/button/Button.stories.svelte",
    );
  });

  it.each(storyFiles.map((f) => [rel(f), f]))(
    "%s — every token is one the component reaches for",
    (_name, file) => {
      const literal = kitLiteral(readFileSync(file, "utf8"))!;
      const source = componentText(file);
      const tables = importedTables(file);
      const stale = stringArrayField(literal, "tokens").filter(
        (token) =>
          !source.includes(token) &&
          !reachedByUtility(source, token, ROUTES) &&
          !reachedByTable(source, token, tables),
      );
      expect(
        stale,
        "listed in parameters.kit.tokens but neither written in the component's source (or a ui/ module it imports) nor reached by one of its utilities through @theme inline in src/app.css",
      ).toEqual([]);
    },
  );

  it.each(storyFiles.map((f) => [rel(f), f]))(
    "%s — every anatomy selector points at a slot the component emits",
    (_name, file) => {
      const literal = kitLiteral(readFileSync(file, "utf8"))!;
      const source = componentText(file);
      const missing = scalarField(literal, "selector").filter(
        (selector) => unresolved(selector, source).length > 0,
      );
      expect(
        missing,
        "an Anatomie pin points at something the component does not render — the overlay draws nothing and says nothing",
      ).toEqual([]);
    },
  );

  it.each(storyFiles.map((f) => [rel(f), f]))(
    "%s — every 'Bewiesen durch' names a story that exists",
    (_name, file) => {
      const text = readFileSync(file, "utf8");
      const literal = kitLiteral(text)!;
      const known = exportedStories(text);
      const dangling = scalarField(literal, "provenBy").filter(
        (name) => !known.includes(name),
      );
      expect(
        dangling,
        `keymap.provenBy must name a story in the same file. Declared: ${known.join(", ")}`,
      ).toEqual([]);
    },
  );
});
