/**
 * Guard: Aurora's core speaks English. No string literal and no markup text
 * outside `locales/` may be German.
 *
 * It scans every `.ts` and `.svelte` file under `src/lib` except the packs
 * (`locales/`), tests, stories, showcases and demos: string literals, regular
 * expressions, markup text and attribute values. A string counts as German
 * when it holds an umlaut, an eszett or a low German opening quote, a German
 * date pattern (`TT.MM.JJJJ`), or a common German word (`GERMAN_WORDS`).
 * Text a person reads (markup text, the strings in markup expressions, and
 * the values of `aria-*`, `placeholder`, `title`, `alt` and label attributes)
 * is checked against a second, larger list too: every word of the German
 * packs that no English pack uses. Comments are not scanned: they are not
 * shown to anyone.
 *
 * A core component never names a language either (`lang="de"`): the words it
 * shows come from the packs in effect, so the language is the app's.
 *
 * Blind spots, named: a German word that is also English ("Name", "Start"),
 * German in a script string outside markup that is neither on the word list
 * nor shaped like German (a prop default like "Eintragen" passes unless the
 * markup prints it as a literal), and text assembled from pieces at runtime.
 *
 * Locale data is the exception, and it is named: German month names an input
 * parser accepts, German regional validators (postcodes, IBAN), the mail
 * domains people type. Each sits in `ALLOWED` with the file, the exact literal
 * and why. A new German string belongs in a pack, not here.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { ALLOWED, PENDING } from "./german-allowlist.js";
import { de } from "./de/index.js";
import { en } from "./en/index.js";

const LIB = resolve(__dirname, "..");

const SKIP_DIR = new Set(["locales", "node_modules", "__golden__"]);
// Specimen content is fabricated sample copy, not the kit's own words:
// tests, stories, showcases, demos, specimens and their fixture data.
const SKIP_FILE =
  /\.(test|spec|stories|showcase|story)\.(ts|svelte)$|\.demo\.svelte$|Specimen\.svelte$|\.test\.[\w.-]+\.ts$|(^|[-.])fixtures?\.ts$|^demo-[\w-]+\.ts$|\.d\.ts$/;

/** Words that are German and not English (all lower case). */
export const GERMAN_WORDS = [
  "abbrechen",
  "aktion",
  "aktionen",
  "alle",
  "allen",
  "aller",
  "andere",
  "anzeigen",
  "auch",
  "auf",
  "aufheben",
  "ausblenden",
  "auswahl",
  "auswählen",
  "bearbeiten",
  "bestätigen",
  "betrag",
  "bis",
  "bitte",
  "datum",
  "dein",
  "deine",
  "deinen",
  "dem",
  "den",
  "der",
  "des",
  "diese",
  "dieser",
  "dieses",
  "eine",
  "einen",
  "einer",
  "eingabe",
  "entfernen",
  "erneut",
  "fehler",
  "fertig",
  "filtern",
  "ganze",
  "gefunden",
  "gelöscht",
  "gespeichert",
  "heute",
  "hier",
  "hinzufügen",
  "ist",
  "jetzt",
  "kein",
  "keine",
  "keinen",
  "kopieren",
  "kopiert",
  "laden",
  "lädt",
  "leer",
  "liste",
  "löschen",
  "mehr",
  "mit",
  "monat",
  "nach",
  "nicht",
  "noch",
  "nur",
  "oder",
  "ohne",
  "rückgängig",
  "schließen",
  "seite",
  "seiten",
  "sind",
  "speichern",
  "suche",
  "suchen",
  "treffer",
  "über",
  "und",
  "verbindung",
  "vom",
  "von",
  "weiter",
  "weitere",
  "werden",
  "wird",
  "wirklich",
  "wählen",
  "zeilen",
  "zum",
  "zur",
  "zurück",
  "zurücksetzen",
  "zuletzt",
];

const WORD_RE = new RegExp(
  `(?<![\\p{L}\\d_-])(${GERMAN_WORDS.join("|")})(?![\\p{L}\\d_-])`,
  "iu",
);
// German opening quotes sit low („ ‚); their closing marks are English openers.
const CHAR_RE = /[äöüÄÖÜß„‚]/;
// German date letters: Tag, Monat, Jahr (`TT.MM.JJJJ`, `MM.JJ`).
const PATTERN_RE = /\bTT\.MM\b|\bMM\.JJ|\bJJJJ\b/;

/** Why `s` reads as German, or nothing. */
export function germanIn(s: string): string | undefined {
  const c = CHAR_RE.exec(s);
  if (c) return `"${c[0]}"`;
  const p = PATTERN_RE.exec(s);
  if (p) return `"${p[0]}"`;
  const w = WORD_RE.exec(s);
  return w ? `"${w[1]}"` : undefined;
}

/** The words (four letters or more, lower case) of every string in a pack. */
function packWords(pack: object): Set<string> {
  const out = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === "string" || typeof v === "function")
      for (const w of String(v).match(/\p{L}{4,}/gu) ?? [])
        out.add(w.toLowerCase());
    else if (v && typeof v === "object") Object.values(v).forEach(add);
  };
  add(pack);
  return out;
}

/**
 * Words the German packs use and the English packs do not: what a German
 * label, hint or announcement is made of. Function packs count by their
 * source, so a template's words are in.
 */
export const GERMAN_PACK_WORDS: ReadonlySet<string> = (() => {
  const english = packWords(en);
  return new Set([...packWords(de)].filter((w) => !english.has(w)));
})();

/** Why text a person reads is German, or nothing. */
export function germanInShownText(s: string): string | undefined {
  const why = germanIn(s);
  if (why) return why;
  for (const w of s.match(/\p{L}{4,}/gu) ?? []) {
    if (GERMAN_PACK_WORDS.has(w.toLowerCase()))
      return `"${w}" (a German pack word)`;
  }
  return undefined;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (!SKIP_DIR.has(name)) walk(p, out);
    } else if (/\.(ts|svelte)$/.test(name) && !SKIP_FILE.test(name))
      out.push(p);
  }
  return out;
}

/** String literals and template pieces of TypeScript source, with their lines. */
function tsStrings(
  code: string,
  lineOffset = 0,
): { text: string; line: number }[] {
  const sf = ts.createSourceFile("x.ts", code, ts.ScriptTarget.Latest, true);
  const out: { text: string; line: number }[] = [];
  const visit = (node: ts.Node) => {
    // Module specifiers and string-literal types name code, not copy.
    if (
      ts.isImportDeclaration(node) ||
      ts.isExportDeclaration(node) ||
      ts.isLiteralTypeNode(node)
    )
      return;
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isRegularExpressionLiteral(node)
    ) {
      const line =
        sf.getLineAndCharacterOfPosition(node.getStart()).line + 1 + lineOffset;
      out.push({ text: node.text, line });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

function lineAt(code: string, index: number): number {
  return code.slice(0, index).split("\n").length;
}

interface Found {
  text: string;
  line: number;
  /** Read by a person: markup text, a markup expression, a user-facing attribute. */
  shown?: boolean;
}

/** Attributes and props whose value a person reads or hears. */
const SHOWN_ATTR =
  /^(aria-|aria[A-Z])|^(placeholder|title|alt|label|hint|description|caption)$|Label$/;

/** Script strings, markup text and attribute text of a Svelte component. */
function svelteStrings(code: string): Found[] {
  return svelteScan(code).strings;
}

/** The strings of a Svelte component, and the literal `lang` attributes it sets. */
function svelteScan(code: string): { strings: Found[]; langs: Found[] } {
  const ast = parse(code, { modern: true });
  const out: Found[] = [];
  const langs: Found[] = [];
  for (const script of [ast.instance, ast.module]) {
    if (!script) continue;
    const start = (script.content as unknown as { start: number }).start;
    const end = (script.content as unknown as { end: number }).end;
    const body = code.slice(start, end);
    out.push(...tsStrings(body, lineAt(code, start) - 1));
  }
  const visit = (node: unknown, shown: boolean) => {
    if (!node || typeof node !== "object") return;
    const n = node as {
      type?: string;
      name?: string;
      data?: string;
      start?: number;
      value?: unknown;
      expression?: { start: number; end: number };
    };
    if (n.type === "Text" && n.data?.trim())
      out.push({ text: n.data, line: lineAt(code, n.start ?? 0), shown });
    if (n.type === "ExpressionTag" && n.expression) {
      const src = code.slice(n.expression.start, n.expression.end);
      for (const f of tsStrings(
        `(${src})`,
        lineAt(code, n.expression.start) - 1,
      ))
        out.push({ ...f, shown });
      return;
    }
    if (n.type === "Attribute" && typeof n.name === "string") {
      const values = Array.isArray(n.value) ? n.value : [n.value];
      if (n.name === "lang")
        for (const v of values as { type?: string; data?: string }[])
          if (v?.type === "Text" && v.data?.trim())
            langs.push({ text: v.data, line: lineAt(code, n.start ?? 0) });
      const attrShown = SHOWN_ATTR.test(n.name);
      for (const v of values) visit(v, attrShown);
      return;
    }
    // Directives (`class:`, `style:`, `bind:`, `on:`) carry code, not copy.
    if (n.type?.endsWith("Directive")) return;
    for (const [k, v] of Object.entries(node)) {
      if (
        k === "instance" ||
        k === "module" ||
        k === "css" ||
        k === "options" ||
        k === "metadata"
      )
        continue;
      if (Array.isArray(v)) v.forEach((c) => visit(c, shown));
      else if (v && typeof v === "object") visit(v, shown);
    }
  };
  visit(ast.fragment, true);
  return { strings: out, langs };
}

/** Why one found string is German, or nothing. */
function whyGerman(f: Found): string | undefined {
  return f.shown ? germanInShownText(f.text) : germanIn(f.text);
}

interface Hit {
  file: string;
  line: number;
  text: string;
  why: string;
}

/** An entry's `text`: one literal, a list of them, or (data lists only) the whole file. */
function allows(
  text: string | readonly string[] | undefined,
  t: string,
): boolean {
  if (text === undefined) return true;
  return typeof text === "string" ? text === t : text.includes(t);
}

function scan(): Hit[] {
  const hits: Hit[] = [];
  for (const path of walk(LIB)) {
    const file = relative(LIB, path).split("\\").join("/");
    const code = readFileSync(path, "utf8");
    const strings = path.endsWith(".svelte")
      ? svelteStrings(code)
      : tsStrings(code);
    for (const f of strings) {
      const { text, line } = f;
      const why = whyGerman(f);
      if (!why) continue;
      const t = text.trim();
      if (ALLOWED.some((a) => a.file === file && allows(a.text, t))) continue;
      hits.push({
        file,
        line,
        text: t.length > 80 ? `${t.slice(0, 77)}...` : t,
        why,
      });
    }
  }
  return hits;
}

// It reads every kit source file: a loaded bare-tree run took past the 5 s default.
describe("no German in Aurora's core", { timeout: 30_000 }, () => {
  it("detects German and leaves English alone", () => {
    expect(germanIn("Schließen")).toBeDefined();
    expect(germanIn("Wirklich löschen?")).toBeDefined();
    expect(germanIn("Seite 2 von 5")).toBeDefined();
    expect(germanIn("Page 2 of 5")).toBeUndefined();
    expect(germanIn("Close")).toBeUndefined();
    expect(germanIn("data-state")).toBeUndefined();
  });

  it("finds the German chrome a word list missed: date letters and the packs' own words", () => {
    // Four sites the first version of this guard let through.
    const fixture = [
      "<script>let t = $props();</script>",
      '<span class="sr-only">Erledigt:</span>',
      '<span class="sr-only">Fehlt:</span>',
      '<FilterChips ariaLabel="Ansichten" />',
      '<input placeholder="TT.MM.JJJJ" class="w-full" />',
      '<Button title="Close" class="Anzeige" />',
    ].join("\n");
    const hits = svelteScan(fixture)
      .strings.filter((f) => whyGerman(f) !== undefined)
      .map((f) => f.text.trim());
    expect(hits).toEqual(["Erledigt:", "Fehlt:", "Ansichten", "TT.MM.JJJJ"]);
    expect(germanIn("/^(\\S+)\\s+(von\\s.+)$/")).toBeDefined();
    expect(
      germanInShownText("Choose a date on or after the From date."),
    ).toBeUndefined();
  });

  it("finds no German string literal or markup text outside locales/", () => {
    const hits = scan().filter((h) => PENDING[h.file] === undefined);
    const report = hits.map(
      (h) => `${h.file}:${h.line} ${h.why} ${JSON.stringify(h.text)}`,
    );
    expect(report).toEqual([]);
  });

  it("the files still waiting for their family only shrink", () => {
    const counts = new Map<string, number>();
    for (const h of scan()) {
      if (PENDING[h.file] !== undefined)
        counts.set(h.file, (counts.get(h.file) ?? 0) + 1);
    }
    const grew: string[] = [];
    const shrank: string[] = [];
    for (const [file, max] of Object.entries(PENDING)) {
      const n = counts.get(file) ?? 0;
      if (n > max) grew.push(`${file}: ${n} German literals, at most ${max}`);
      if (n < max)
        shrank.push(
          `${file}: lower PENDING to ${n}${n === 0 ? " (remove the entry)" : ""}`,
        );
    }
    expect(grew, "move the new German into a message pack").toEqual([]);
    expect(shrank, "a moved literal lowers the ratchet").toEqual([]);
  });

  it("no core component names a language: lang comes from the app", () => {
    expect(
      svelteScan('<span lang="de">x</span>').langs.map((l) => l.text),
    ).toEqual(["de"]);
    const found: string[] = [];
    for (const path of walk(LIB)) {
      if (!path.endsWith(".svelte")) continue;
      const file = relative(LIB, path).split("\\").join("/");
      for (const l of svelteScan(readFileSync(path, "utf8")).langs)
        found.push(`${file}:${l.line} lang="${l.text}"`);
    }
    expect(found).toEqual([]);
  });

  it("no doc, MDX page or story promises a German default", () => {
    // A prop's doc reaches IDE hovers, kit.json, llms-full.txt and the
    // Controls table: "default „Schließen“" there tells an English consumer
    // the wrong word. Name the family's key instead. A German quote either
    // side of "default" is caught; a variant marked "(default)" or a German
    // sample sentence is not a default value and stays.
    const DEFAULT_DE =
      /default[^\n„)(|.,;]{0,20}„|„[^“]{1,40}“[^\n]{0,12}by default/i;
    expect(DEFAULT_DE.test("default „Schließen“")).toBe(true);
    expect(DEFAULT_DE.test("„Seiten“ by default")).toBe(true);
    expect(DEFAULT_DE.test("Defaults to „Wirklich {label}?“")).toBe(true);
    expect(DEFAULT_DE.test("The default is „Eintragen“ (line 58)")).toBe(true);
    expect(DEFAULT_DE.test("default: the `overlay` family's `close`")).toBe(
      false,
    );
    const found: string[] = [];
    const visit = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (!SKIP_DIR.has(name)) visit(path);
          continue;
        }
        // Tests hold the regex above and fabricated sample text.
        if (!/\.(ts|svelte|mdx)$/.test(name) || /\.(test|spec)\./.test(name))
          continue;
        const file = relative(LIB, path).split("\\").join("/");
        const lines = readFileSync(path, "utf8").split("\n");
        // A promise can wrap: test each line, then each pair of neighbours
        // joined (comment and list markers dropped) that no single line caught.
        const bare = (l: string) => l.replace(/^\s*(\*|\/\/|-)\s?/, "");
        lines.forEach((line, i) => {
          const next = lines[i + 1] ?? "";
          if (DEFAULT_DE.test(line)) found.push(`${file}:${i + 1}`);
          else if (
            !DEFAULT_DE.test(next) &&
            DEFAULT_DE.test(`${bare(line)} ${bare(next)}`)
          )
            found.push(`${file}:${i + 1}`);
        });
      }
    };
    visit(LIB);
    expect(found).toEqual([]);
  });

  it("allows only entries that still match a literal", () => {
    const strings = new Map<string, Set<string>>();
    for (const path of walk(LIB)) {
      const file = relative(LIB, path).split("\\").join("/");
      const code = readFileSync(path, "utf8");
      const found = path.endsWith(".svelte")
        ? svelteStrings(code)
        : tsStrings(code);
      strings.set(file, new Set(found.map((s) => s.text.trim())));
    }
    const stale = ALLOWED.flatMap((a) => {
      const set = strings.get(a.file);
      if (!set) return [`${a.file} (no such file)`];
      const texts =
        a.text === undefined
          ? []
          : typeof a.text === "string"
            ? [a.text]
            : a.text;
      return texts
        .filter((t) => !set.has(t))
        .map((t) => `${a.file} ${JSON.stringify(t)}`);
    });
    expect(stale).toEqual([]);
    // A whole file is allowed only for a pure data list.
    const wholeFiles = ALLOWED.filter((a) => a.text === undefined).map(
      (a) => a.file,
    );
    expect(wholeFiles.sort()).toEqual([
      "components/ui/email-field/email-suggest.ts",
      "components/ui/email-field/iana-tld-list.ts",
    ]);
  });
});
