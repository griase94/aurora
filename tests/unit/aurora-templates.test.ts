/**
 * The screen templates (packages/svelte/templates) keep what their manifests
 * promise: the manifest satisfies template.schema.json, lists exactly the
 * files, entries and states the folder has, and the sources import only what
 * an app can import and pass the check an app's screen passes.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parse } from "svelte/compiler";
import ts from "typescript";
// @ts-expect-error a plain Node script without types
import { checkText as untypedCheck } from "../../packages/svelte/skills/aurora-building-screens/scripts/check-screen.mjs";

const checkText = untypedCheck as (
  text: string,
  path: string,
) => { line: number; level: "error" | "review"; id: string }[];

const REPO = resolve(__dirname, "..", "..");
const PKG = join(REPO, "packages/svelte");
const ROOT = join(PKG, "templates");
const read = (p: string) => readFileSync(p, "utf8");

// ── the part of JSON Schema that template.schema.json uses ──────────────
interface Schema {
  type?: string;
  enum?: unknown[];
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  uniqueItems?: boolean;
  items?: Schema;
  required?: string[];
  additionalProperties?: boolean;
  properties?: Record<string, Schema>;
}
const KNOWN = new Set([
  "$schema",
  "title",
  "description",
  "type",
  "enum",
  "pattern",
  "minLength",
  "maxLength",
  "minItems",
  "uniqueItems",
  "items",
  "required",
  "additionalProperties",
  "properties",
]);

/** Every way `value` breaks `schema`, as `path: reason`. A keyword this reader does not know is one too. */
function violations(schema: Schema, value: unknown, at = "$"): string[] {
  const out = Object.keys(schema)
    .filter((k) => !KNOWN.has(k))
    .map((k) => `${at}: this test does not read the schema keyword "${k}"`);
  const type = Array.isArray(value) ? "array" : typeof value;
  if (schema.type && type !== schema.type)
    return [...out, `${at}: ${type}, not ${schema.type}`];
  if (schema.enum && !schema.enum.includes(value))
    out.push(`${at}: ${JSON.stringify(value)} is not one of the choices`);
  if (typeof value === "string") {
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value))
      out.push(`${at}: "${value}" does not match ${schema.pattern}`);
    if (value.length < (schema.minLength ?? 0)) out.push(`${at}: too short`);
    if (value.length > (schema.maxLength ?? Infinity))
      out.push(`${at}: too long (${value.length} > ${schema.maxLength})`);
  } else if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0)) out.push(`${at}: too few items`);
    if (
      schema.uniqueItems &&
      new Set(value.map((v) => JSON.stringify(v))).size !== value.length
    )
      out.push(`${at}: an item is there twice`);
    if (schema.items)
      for (const [i, v] of value.entries())
        out.push(...violations(schema.items, v, `${at}[${i}]`));
  } else if (value && typeof value === "object") {
    const props = schema.properties ?? {};
    for (const k of schema.required ?? [])
      if (!(k in value)) out.push(`${at}: "${k}" is missing`);
    for (const [k, v] of Object.entries(value)) {
      if (Object.hasOwn(props, k))
        out.push(...violations(props[k]!, v, `${at}.${k}`));
      else if (schema.additionalProperties === false)
        out.push(`${at}: "${k}" is not in the schema`);
    }
  }
  return out;
}

// ── sources ─────────────────────────────────────────────────────────────
/** Every module specifier in a script: static, re-exported, dynamic, and in type positions. */
function specifiers(code: string): string[] {
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (
      (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) &&
      n.moduleSpecifier &&
      ts.isStringLiteral(n.moduleSpecifier)
    )
      out.push(n.moduleSpecifier.text);
    else if (
      ts.isCallExpression(n) &&
      n.expression.kind === ts.SyntaxKind.ImportKeyword
    )
      out.push(
        n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])
          ? n.arguments[0].text
          : "(a computed import)",
      );
    else if (
      ts.isImportTypeNode(n) &&
      ts.isLiteralTypeNode(n.argument) &&
      ts.isStringLiteral(n.argument.literal)
    )
      out.push(n.argument.literal.text);
    ts.forEachChild(n, visit);
  };
  visit(ts.createSourceFile("m.ts", code, ts.ScriptTarget.Latest));
  return out;
}

/** The specifiers of a template source; a `.svelte` file's are in its script elements. */
function importsOf(file: string): string[] {
  const text = read(file);
  if (!file.endsWith(".svelte")) return specifiers(text);
  const ast = parse(text, { modern: true });
  return [ast.module, ast.instance].flatMap((s) => {
    if (!s) return [];
    const { start, end } = s.content as unknown as {
      start: number;
      end: number;
    };
    return specifiers(text.slice(start, end));
  });
}

function filesIn(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory()
      ? filesIn(p, base)
      : [relative(base, p).split(sep).join("/")];
  });
}

/** Whether a template source may import `spec`. */
function allowed(spec: string, file: string, dir: string): boolean {
  if (spec.startsWith("."))
    return resolve(dirname(file), spec).startsWith(dir + sep);
  return (
    /^@aurora\/svelte\/[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(spec) ||
    /^@lucide\/svelte\/icons\/[a-z0-9-]+$/.test(spec) ||
    /^svelte(\/[a-z-]+)*$/.test(spec)
  );
}

interface Manifest {
  id: string;
  files: { path: string; role: string }[];
  entries: string[];
  states: { id: string }[];
}

const FIXTURES = import.meta.glob<
  (demo: { go(state: string): void }) => Record<string, unknown>
>("../../packages/svelte/templates/*/fixtures.ts", { import: "states" });

const folders = readdirSync(ROOT).filter((d) =>
  existsSync(join(ROOT, d, "template.json")),
);
const manifestOf = (id: string) =>
  JSON.parse(read(join(ROOT, id, "template.json"))) as Manifest;
const schema = JSON.parse(read(join(ROOT, "template.schema.json"))) as Schema;
const exported = JSON.parse(read(join(PKG, "package.json"))).exports as Record<
  string,
  unknown
>;

describe("screen templates", () => {
  it("there are some, each with an id of its own", () => {
    expect(folders.length).toBeGreaterThan(0);
    const ids = folders.map((f) => manifestOf(f).id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("the schema reader sees a broken manifest", () => {
    const good = JSON.parse(read(join(ROOT, folders[0]!, "template.json")));
    expect(violations(schema, { ...good, extra: 1 })).toHaveLength(1);
    expect(violations(schema, { ...good, status: "new" })).toHaveLength(1);
    expect(violations(schema, { ...good, id: "Not An Id" })).toHaveLength(1);
    const { title: _title, ...untitled } = good;
    expect(violations(schema, untitled)).toEqual(['$: "title" is missing']);
  });

  it("the import reader sees every kind of import", () => {
    expect(
      specifiers(
        `import a from "a"; export * from "b"; import type { C } from "c"; const d = await import("d"); type E = import("e").E;`,
      ),
    ).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe.each(folders)("template %s", (folder) => {
  const dir = join(ROOT, folder);
  const manifest = manifestOf(folder);
  const files = filesIn(dir);
  const sources = files.filter((f) => /\.(svelte|ts)$/.test(f));
  const imports = sources.flatMap((f) =>
    importsOf(join(dir, f)).map((spec) => ({ f, spec })),
  );

  it("has a manifest that satisfies the schema, named after its folder", () => {
    expect(violations(schema, manifest)).toEqual([]);
    expect(manifest.id).toBe(folder);
  });

  it("lists exactly its files, one of them the screen", () => {
    expect(manifest.files.map((f) => f.path).sort()).toEqual(
      files.filter((f) => f !== "template.json").sort(),
    );
    expect(manifest.files.filter((f) => f.role === "screen")).toHaveLength(1);
  });

  it("imports only what an app can import", () => {
    expect(
      imports
        .filter(({ f, spec }) => !allowed(spec, join(dir, f), dir))
        .map(({ f, spec }) => `${f}: ${spec}`),
    ).toEqual([]);
  });

  it("lists the Aurora entries it imports, sorted, and the package exports each", () => {
    const used = new Set(
      imports.map((i) => i.spec).filter((s) => s.startsWith("@aurora/svelte/")),
    );
    expect(manifest.entries).toEqual([...used].sort());
    expect(
      manifest.entries.filter(
        (e) => !Object.hasOwn(exported, e.replace("@aurora/svelte", ".")),
      ),
    ).toEqual([]);
  });

  it("has fixture props for every state and no other", async () => {
    const load =
      FIXTURES[`../../packages/svelte/templates/${folder}/fixtures.ts`];
    expect(load, "fixtures.ts exports states()").toBeDefined();
    const states = (await load!())({ go() {} });
    expect(Object.keys(states).sort()).toEqual(
      manifest.states.map((s) => s.id).sort(),
    );
    // The first import of a fixture compiles the parts it reads; the list's
    // read the whole list family (8 s alone, 25 s beside other suites).
  }, 60_000);

  it("styles nothing locally and passes the screen check", () => {
    const svelte = sources.filter((f) => f.endsWith(".svelte"));
    expect(svelte.filter((f) => /<style\b/.test(read(join(dir, f))))).toEqual(
      [],
    );
    expect(
      svelte.flatMap((f) =>
        checkText(read(join(dir, f)), f)
          .filter((x) => x.level === "error")
          .map((x) => `${f}:${x.line}: ${x.id}`),
      ),
    ).toEqual([]);
  });
});
