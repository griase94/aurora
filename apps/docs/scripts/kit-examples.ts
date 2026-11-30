/**
 * Examples and do/don't pairs for the agent files.
 *
 * A component's minimal example is a real Svelte file, `apps/docs/examples/
 * <slug>.svelte`, written the way a consumer writes it: its imports are the
 * package entries, so the compiler and `svelte-check` hold it and no rewriter
 * can drift from it. kit-gen prints the file as it is.
 *
 * The do/don't pairs live in the stories (`<DoDont goodWhy badWhy>` with a
 * `good` and a `bad` snippet). This module reads them with Svelte's own parser
 * (never a regex over markup), takes the snippet source verbatim, dedents it
 * and gives it the imports a consumer needs, rewritten to the package entries.
 * A snippet that depends on something a consumer does not have (a docs block,
 * a local demo file, a constant the story declares) is not code to copy, so
 * only its sentence stands.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "svelte/compiler";
import ts from "typescript";

/** A runnable Svelte snippet: the `<script>` header with its imports, then the markup. */
export interface StoryExample {
  name: string;
  code: string;
}

const EXAMPLES = join(
  resolve(dirname(fileURLToPath(import.meta.url)), ".."),
  "examples",
);

/** The component's example file (`apps/docs/examples/<slug>.svelte`), if it has one. */
export function exampleFor(slug: string): StoryExample[] {
  const file = join(EXAMPLES, `${slug}.svelte`);
  return existsSync(file)
    ? [{ name: "Example", code: readFileSync(file, "utf8").trimEnd() }]
    : [];
}

/** One do/don't pair: the same two sentences the page prints, and both sides as code. */
export interface DoDontFact {
  goodWhy: string;
  badWhy: string;
  /** Both sides as code, when each stands on its own (not when it leans on a story-local snippet). */
  good?: string;
  bad?: string;
}

export interface StoryCode {
  doDont: DoDontFact[];
}

// The Svelte AST is large and its public types are not exported in a form the
// docs app's tsconfig can use without ceremony; this reads only the few fields
// below, so a narrow structural type is the honest contract.
interface Node {
  type: string;
  start: number;
  end: number;
  name?: string;
  attributes?: Attr[];
  fragment?: { nodes: Node[] };
  body?: { nodes: Node[] };
  nodes?: Node[];
  expression?: { name?: string; type?: string; value?: unknown };
  children?: Node[];
  [k: string]: unknown;
}
interface Attr {
  type: string;
  name: string;
  value: true | Node | Node[];
}

/** The longest snippet worth printing (lines of markup). */
export const MAX_SNIPPET_LINES = 28;

/** Tags and attributes that mean "this is a docs specimen", not component usage. */
const CHROME =
  /<(figure|figcaption)\b|data-force-state|data-kit-|\bargs\b|\bctx\b|\bStage\b|\{@render\b/;

function children(n: Node): Node[] {
  return (
    n.fragment?.nodes ??
    n.body?.nodes ??
    n.nodes ??
    (Array.isArray(n.children) ? n.children : [])
  );
}

function walk(nodes: Node[], visit: (n: Node) => void) {
  for (const n of nodes) {
    visit(n);
    // Branches of an {#if}/{#each}/{#await} hold more nodes.
    for (const key of [
      "consequent",
      "alternate",
      "fallback",
      "then",
      "catch",
    ]) {
      const sub = n[key] as Node | undefined;
      if (sub && typeof sub === "object") walk([sub], visit);
    }
    walk(children(n), visit);
  }
}

const attrText = (a: Attr | undefined): string | undefined => {
  if (!a) return undefined;
  if (a.value === true) return "";
  const nodes = Array.isArray(a.value) ? a.value : [a.value];
  if (nodes.length === 1 && nodes[0]!.type === "ExpressionTag") {
    const e = nodes[0]!.expression as Node | undefined;
    if (e?.type === "Literal" && typeof e.value === "string") return e.value;
    if (e?.type === "TemplateLiteral") {
      const q = e.quasis as { value: { cooked: string } }[] | undefined;
      if (q?.length === 1) return q[0]!.value.cooked;
    }
    return undefined;
  }
  return nodes
    .map((n) => (n.type === "Text" ? (n["data"] as string) : undefined))
    .join("")
    .trim()
    .replace(/\s+/g, " ");
};

const attr = (n: Node, name: string) =>
  n.attributes?.find((a) => a.type === "Attribute" && a.name === name);

/** The source between a snippet's braces, dedented. */
function snippetBody(snippet: Node, source: string): string {
  const nodes = snippet.body?.nodes ?? [];
  if (!nodes.length) return "";
  const text = source.slice(nodes[0]!.start, nodes[nodes.length - 1]!.end);
  return dedent(text);
}

export function dedent(text: string): string {
  const lines = text.replace(/\t/g, "  ").split("\n");
  while (lines.length && lines[0]!.trim() === "") lines.shift();
  while (lines.length && lines[lines.length - 1]!.trim() === "") lines.pop();
  const indent = Math.min(
    ...lines.filter((l) => l.trim()).map((l) => /^ */.exec(l)![0].length),
  );
  return lines
    .map((l) => l.slice(Number.isFinite(indent) ? indent : 0).trimEnd())
    .join("\n");
}

/** Every `{#snippet name()}` child of a component node. */
function snippets(n: Node): Map<string, Node> {
  const out = new Map<string, Node>();
  for (const c of children(n))
    if (c.type === "SnippetBlock" && c.expression?.name)
      out.set(c.expression.name, c);
  return out;
}

/** Names the story's script declares or imports, by where they came from. */
interface Scope {
  /** local name → where it comes from. */
  imports: Map<string, { spec: string; imported: string }>;
  /** Top-level names the script declares itself, with the statement that declares each. */
  declared: Map<string, string>;
}

function scopeOf(text: string): Scope {
  const imports = new Map<string, { spec: string; imported: string }>();
  const declared = new Map<string, string>();
  for (const block of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    const sf = ts.createSourceFile(
      "story.ts",
      block[1] ?? "",
      ts.ScriptTarget.Latest,
      true,
    );
    for (const st of sf.statements) {
      if (
        ts.isImportDeclaration(st) &&
        ts.isStringLiteral(st.moduleSpecifier)
      ) {
        const clause = st.importClause;
        if (!clause || clause.isTypeOnly) continue;
        const spec = st.moduleSpecifier.text;
        if (clause.name)
          imports.set(clause.name.text, { spec, imported: "default" });
        const nb = clause.namedBindings;
        if (nb && ts.isNamespaceImport(nb))
          imports.set(nb.name.text, { spec, imported: "*" });
        if (nb && ts.isNamedImports(nb))
          for (const el of nb.elements)
            if (!el.isTypeOnly)
              imports.set(el.name.text, {
                spec,
                imported: (el.propertyName ?? el.name).text,
              });
      } else if (ts.isVariableStatement(st)) {
        const stmt = st.getText(sf);
        for (const d of st.declarationList.declarations)
          if (ts.isIdentifier(d.name)) declared.set(d.name.text, stmt);
          else
            d.name.forEachChild((c) => {
              if (ts.isBindingElement(c) && ts.isIdentifier(c.name))
                declared.set(c.name.text, stmt);
            });
      } else if (ts.isFunctionDeclaration(st) && st.name) {
        declared.set(st.name.text, st.getText(sf));
      }
    }
  }
  return { imports, declared };
}

const words = (code: string) => new Set(code.match(/[A-Za-z_$][\w$]*/g) ?? []);

/** The import lines a snippet needs: only the names it uses, one line per source. */
function importLines(scope: Scope, used: Set<string>): string[] {
  const bySpec = new Map<
    string,
    { def?: string; ns?: string; named: string[] }
  >();
  for (const [local, { spec, imported }] of scope.imports) {
    if (!used.has(local)) continue;
    const e = bySpec.get(spec) ?? { named: [] };
    if (imported === "default") e.def = local;
    else if (imported === "*") e.ns = local;
    else e.named.push(imported === local ? local : `${imported} as ${local}`);
    bySpec.set(spec, e);
  }
  return [...bySpec].map(([spec, e]) => {
    if (e.ns) return `import * as ${e.ns} from "${spec}";`;
    const parts = [
      e.def,
      e.named.length ? `{ ${e.named.join(", ")} }` : undefined,
    ];
    return `import ${parts.filter(Boolean).join(", ")} from "${spec}";`;
  });
}

/**
 * The consumer's version of a snippet: its markup under a `<script>` with the
 * imports it needs, each rewritten to a package entry by `publicLine`. Null
 * when the markup leans on anything a consumer cannot import.
 */
function runnable(
  raw: string,
  scope: Scope,
  publicLine: (line: string) => string,
  localSnippets: ReadonlySet<string> = new Set(),
): string | null {
  // A comment in a story talks to the docs reader, not to a consumer.
  const markup = raw.replace(/<!--[\s\S]*?-->\n?/g, "").trim();
  if (!markup || CHROME.test(markup)) return null;
  // A side that is only a sentence in a paragraph describes the rule; it is
  // not code to copy as the "Do".
  if (/^<p\b[^>]*>[^<]*<\/p>$/.test(markup)) return null;
  // A template-level `{#snippet gate()}` the story defines is not importable:
  // `{gate}` or `{@render gate()}` in the markup leans on it.
  for (const name of localSnippets)
    if (new RegExp(`\\{\\s*(?:@render\\s+)?${name}\\b`).test(markup))
      return null;
  if (markup.split("\n").length > MAX_SNIPPET_LINES) return null;
  // A value the story declares (`let open = $state(false)`) is part of the
  // example when it is small and stands on its own; a data table or a helper
  // is not importable, so the example is dropped.
  const used = words(markup);
  const statements: string[] = [];
  for (let again = true; again; ) {
    again = false;
    for (const name of [...used]) {
      const stmt = scope.declared.get(name);
      if (!stmt || statements.includes(stmt)) continue;
      if (
        stmt.split("\n").length > 4 ||
        !/\$state\(|\$derived\(|^let /.test(stmt)
      )
        return null;
      statements.push(stmt);
      for (const w of words(stmt)) used.add(w);
      again = true;
    }
  }
  const lines: string[] = [];
  for (const line of importLines(scope, used)) {
    // The docs app's own helpers, and the test double a story passes as a handler.
    if (/["'](\$kit|\$lib\/kit|storybook)/.test(line)) return null;
    const out = publicLine(line);
    // Still relative or an app alias: there is no entry for it, so a consumer
    // has no line that works.
    if (/from\s+["'](\.|\$)/.test(out)) return null;
    lines.push(out);
  }
  const body = [
    ...lines,
    ...(lines.length && statements.length ? [""] : []),
    ...statements,
  ];
  const head = body.length
    ? `<script lang="ts">\n${body.map((l) => (l ? `  ${l}` : l)).join("\n")}\n</script>\n\n`
    : "";
  return `${head}${markup}`;
}

/** Examples and do/don't pairs of one story file. */
export function storyCode(
  text: string,
  publicLine: (line: string) => string,
): StoryCode {
  let root: { fragment: { nodes: Node[] } };
  try {
    root = parse(text, { modern: true }) as never;
  } catch {
    return { doDont: [] };
  }
  const scope = scopeOf(text);
  const doDont: DoDontFact[] = [];

  // Every `{#snippet name()}` of the file, wherever it sits: a `<DoDont>` may
  // name its sides (`good={dodontGood}`) instead of nesting them.
  const named = new Map<string, Node>();
  walk(root.fragment.nodes, (n) => {
    if (n.type === "SnippetBlock" && n.expression?.name)
      named.set(n.expression.name, n);
  });
  const localNames = new Set(named.keys());

  /** The snippet a `<DoDont>` side stands for: a child block or the one `good={name}` points at. */
  const side = (
    n: Node,
    nested: Map<string, Node>,
    key: "good" | "bad",
  ): Node | undefined => {
    const own = nested.get(key);
    if (own) return own;
    const a = attr(n, key);
    const v = a && a.value !== true ? a.value : undefined;
    const tag = Array.isArray(v) ? v[0] : v;
    const ref = tag?.type === "ExpressionTag" ? tag.expression : undefined;
    return ref?.type === "Identifier" && ref.name
      ? named.get(ref.name)
      : undefined;
  };

  walk(root.fragment.nodes, (n) => {
    if (n.type !== "Component") return;
    if (n.name === "DoDont") {
      const nested = snippets(n);
      const good = side(n, nested, "good");
      const bad = side(n, nested, "bad");
      const goodWhy = attrText(attr(n, "goodWhy"));
      const badWhy = attrText(attr(n, "badWhy"));
      // The two sentences always stand: they are the rule.
      if (!goodWhy || !badWhy) return;
      const g = good
        ? runnable(snippetBody(good, text), scope, publicLine, localNames)
        : null;
      const b = bad
        ? runnable(snippetBody(bad, text), scope, publicLine, localNames)
        : null;
      // The code only when both sides run alone. The two sides share their
      // imports: print them once, on the good side.
      doDont.push(
        g && b
          ? { goodWhy, badWhy, good: g, bad: stripScript(b) }
          : { goodWhy, badWhy },
      );
      return;
    }
  });

  return { doDont };
}

function stripScript(code: string): string {
  return code.replace(/^<script[\s\S]*?<\/script>\n\n/, "");
}
