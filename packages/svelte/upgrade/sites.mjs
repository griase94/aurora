/**
 * Where an app uses a component of Aurora, and the edits of a prop there.
 * It reads the markup with the app's own Svelte compiler (`parse`), so a tag
 * is a tag and not something in a string, and follows an import under another
 * name, a namespace (`Popover.Content`) and the app's own files that hand
 * Aurora's components on. What it cannot follow it names, for a person.
 *
 * Pure: the caller hands it the files (cli.mjs).
 */
import { dirname, join, normalize } from "node:path";

const AURORA = /^@aurora\/svelte(?:\/(.+))?$/;

/** @typedef {(text: string, options: { modern: true }) => any} Parse */
/** @typedef {Map<string, string>} Files a path relative to the app, and its text */
/** @typedef {{ start: number, end: number, value: string }} Prop */
/**
 * @typedef {{ after: number, line: number, props: Map<string, Prop>, spread: boolean }} Site
 *   `after`: the index behind the tag's name
 */
/** @typedef {[start: number, end: number, text: string]} Edit */

/** @param {string} text @param {Edit[]} edits */
export const applyEdits = (text, edits) =>
  [...edits]
    .sort((a, b) => b[0] - a[0])
    .reduce((t, [from, to, by]) => t.slice(0, from) + by + t.slice(to), text);

/** @param {string} name @param {string} value */
export const attribute = (name, value) =>
  /^\{[\s\S]*\}$/.test(value) ? `${name}=${value}` : `${name}="${value}"`;

/** One spelling per value: `"s"`, `'s'` and `{"s"}` are the same. @param {string} raw */
export function plainValue(raw) {
  const text = raw.trim();
  const m =
    /^"([^"{]*)"$|^'([^'{]*)'$|^\{\s*(?:"([^"]*)"|'([^']*)'|`([^`$]*)`)\s*\}$/.exec(
      text,
    );
  if (m) return m.slice(1).find((x) => x !== undefined) ?? "";
  return text.replace(/^["'](\{[\s\S]*\})["']$/, "$1").replace(/\s+/g, "");
}

const pascal = (/** @type {string} */ s) =>
  s.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());

const noComments = (/** @type {string} */ code) =>
  code.replace(/\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/.*$/gm, "");

/** `A, B as C, type D` as pairs of the name outside and inside. @param {string} list */
const pairs = (list) =>
  list
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x && !x.startsWith("type "))
    .map((x) => {
      const [from = "", to = from] = x.split(/\s+as\s+/);
      return { from, to };
    });

/**
 * @param {Files} files every `.svelte`, `.ts` and `.js` file of the app
 * @param {Parse} parse
 * @param {ReadonlySet<string>} [packages] what the app installs: `@a/b` is a
 *   package when it is in here, and an alias of the app's own otherwise
 */
export function createSites(files, parse, packages = new Set()) {
  /**
   * The file an import names; null for a package or an alias of the app's own.
   * @param {string} source
   * @param {string} from
   */
  const fileOf = (source, from) => {
    const base = source.startsWith("$lib")
      ? source.replace("$lib", "src/lib")
      : source.startsWith(".")
        ? normalize(join(dirname(from), source))
        : null;
    if (!base) return null;
    return (
      [
        base,
        base.replace(/\.js$/, ".ts"),
        `${base}.ts`,
        `${base}.js`,
        `${base}/index.ts`,
        `${base}/index.js`,
      ].find((f) => files.has(f)) ?? null
    );
  };

  /**
   * Aurora's names for what an import gives: `Popover.Content` for the
   * `Content` of a namespace of `@aurora/svelte/popover`; "" is the package
   * itself. `unknown` when the import, or a file on its way, leaves for a
   * place this cannot follow.
   * @param {string} source
   * @param {string} name `*` for the whole module
   * @param {string} from
   * @param {number} [depth]
   * @returns {{ names: string[], unknown: boolean }}
   */
  const originOf = (source, name, from, depth = 0) => {
    const aurora = AURORA.exec(source);
    if (aurora)
      return {
        names:
          name !== "*" ? [name] : aurora[1] ? ["", pascal(aurora[1])] : [""],
        unknown: false,
      };
    const file = source.endsWith(".svelte") ? null : fileOf(source, from);
    if (!file || depth > 8)
      return {
        names: [],
        unknown:
          !source.endsWith(".svelte") &&
          // SvelteKit's own modules hold no component.
          !/^\$(app|env|service-worker)\b/.test(source) &&
          /^[.$~#@]/.test(source) &&
          !packages.has(source.split("/").slice(0, 2).join("/")),
      };
    const code = noComments(/** @type {string} */ (files.get(file)));
    /** @type {string[]} */
    const names = [];
    let unknown = false;
    /** @param {string} next @param {string} what */
    const follow = (next, what) => {
      const r = originOf(next, what, file, depth + 1);
      names.push(...r.names);
      unknown ||= r.unknown;
    };
    for (const m of code.matchAll(
      /\bexport\s+(?:(\*)(?:\s+as\s+(\w+))?|\{([^}]*)\})\s*from\s*["']([^"']+)["']/g,
    )) {
      const next = String(m[4]);
      if (m[2]) {
        if (m[2] === name) follow(next, "*");
      } else if (m[1]) follow(next, name);
      else
        for (const p of pairs(String(m[3])))
          if (p.to === name) follow(next, p.from);
    }
    for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}(?!\s*from)/g))
      for (const p of pairs(String(m[1])))
        if (p.to === name)
          for (const i of importsIn(code))
            if (i.local === p.from) follow(i.source, i.name);
    return { names, unknown: unknown && !names.length };
  };

  /** The imports of a script, by its text. @param {string} code */
  const importsIn = (code) => {
    /** @type {{ local: string, name: string, source: string }[]} */
    const out = [];
    for (const m of code.matchAll(
      /\bimport\s+(?!type\b)(?:(\w+)\s*,?\s*)?(?:\*\s+as\s+(\w+)|\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g,
    )) {
      const source = String(m[4]);
      if (m[1]) out.push({ local: m[1], name: "default", source });
      if (m[2]) out.push({ local: m[2], name: "*", source });
      for (const p of pairs(m[3] ?? ""))
        out.push({ local: p.to, name: p.from, source });
    }
    return out;
  };

  /**
   * Whether a name used in a file is a component of Aurora: true, false, or
   * null when nobody can tell from here.
   * @param {string} used as the tag has it
   * @param {ReturnType<typeof importsIn>} imports
   * @param {string} component
   * @param {string} file
   */
  const isIt = (used, imports, component, file) => {
    const [first = "", ...parts] = used.split(".");
    const from = imports.find((i) => i.local === first);
    if (!from) return false;
    // `Ui.Tabs` of a namespace of the app's own is that module's `Tabs`.
    const inside =
      from.name === "*" && !AURORA.test(from.source) && parts.length > 0;
    const name = inside ? String(parts[0]) : from.name;
    const rest = inside ? parts.slice(1) : parts;
    const { names, unknown } = originOf(from.source, name, file);
    const full = (/** @type {string} */ n) =>
      [n, ...rest].filter(Boolean).join(".");
    if (names.some((n) => full(n) === component)) return true;
    return unknown && full(name) === component ? null : false;
  };

  /** @type {Map<string, { text: string, imports: ReturnType<typeof importsIn>, tags: (Site & { name: string })[], values: string[] } | { text: string, error: string }>} */
  const known = new Map();

  /** @param {string} file */
  const readFile = (file) => {
    const text = /** @type {string} */ (files.get(file));
    const hit = known.get(file);
    if (hit && hit.text === text) return hit;
    /** @type {any} */
    let ast;
    try {
      ast = parse(
        // The compiler drops a byte-order mark, which would move every index.
        // Only the markup and the imports are needed: a style in another
        // language would stop the parser.
        text
          .replace(/^\uFEFF/, " ")
          .replace(
            /<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g,
            (all, open, css, close) =>
              open ? open + css.replace(/[^\r\n]/g, " ") + close : all,
          ),
        { modern: true },
      );
    } catch (e) {
      const bad = {
        text,
        error: String(/** @type {Error} */ (e).message).split("\n")[0] ?? "",
      };
      known.set(file, bad);
      return bad;
    }
    /** @type {(Site & { name: string })[]} */
    const tags = [];
    /** @type {string[]} names used as a value, `A` or `A.B` */
    const values = [];
    /** @param {any} node */
    const walk = (node) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) return node.forEach(walk);
      const type = String(node.type ?? "");
      if (type === "ImportDeclaration") return;
      // A type draws nothing; what stands beside one does.
      if (type.startsWith("TS")) return walk(node.expression);
      if (type === "Identifier") return void values.push(node.name);
      if (type === "MemberExpression" && !node.computed) {
        if (node.object.type === "Identifier")
          return void values.push(`${node.object.name}.${node.property.name}`);
        return walk(node.object);
      }
      if (type === "Property" && !node.computed) return walk(node.value);
      if (node.type === "Component") {
        /** @type {Site["props"]} */
        const props = new Map();
        for (const a of node.attributes)
          if (a.type === "Attribute" || a.type === "BindDirective") {
            const raw = text.slice(a.start, a.end);
            const at = raw.indexOf("=");
            props.set(a.name, {
              start: a.start,
              end: a.end,
              value:
                a.type === "BindDirective"
                  ? "{bind}"
                  : plainValue(
                      raw.startsWith("{")
                        ? raw
                        : at < 0
                          ? "{true}"
                          : raw.slice(at + 1),
                    ),
            });
          }
        tags.push({
          name: node.name,
          after: node.start + 1 + node.name.length,
          line: text.slice(0, node.start).split("\n").length,
          props,
          spread: node.attributes.some(
            (/** @type {any} */ a) => a.type === "SpreadAttribute",
          ),
        });
      }
      for (const [key, value] of Object.entries(node))
        if (key !== "metadata" && key !== "parent" && key !== "typeAnnotation")
          walk(value);
    };
    walk(ast.fragment);
    walk(ast.module?.content);
    walk(ast.instance?.content);
    const scripts = [ast.module, ast.instance]
      .filter(Boolean)
      .map((s) => text.slice(s.content.start, s.content.end))
      .join("\n");
    const good = {
      text,
      imports: importsIn(noComments(scripts)),
      tags,
      values: [...new Set(values)],
    };
    known.set(file, good);
    return good;
  };

  /** The names a component goes by. @param {string} component */
  const namesIn = (component) => {
    const [first = ""] = component.split(".");
    const as = new RegExp(`\\b${first}\\s+as\\s+([\\w$]+)`, "g");
    return [
      first,
      ...[...files.values()].flatMap((t) =>
        [...t.matchAll(as)].map(([, own = ""]) => own),
      ),
    ];
  };

  /**
   * The places a component is used in one file, and what a person has to
   * look at because the place cannot be read or edited.
   * @param {string} file
   * @param {string} component
   * @returns {{ sites: Site[], unclear: string[] }}
   */
  return (file, component) => {
    const text = /** @type {string} */ (files.get(file));
    if (!file.endsWith(".svelte")) {
      if (/\.(test|spec)\./.test(file)) return { sites: [], unclear: [] };
      const code = noComments(text);
      const imports = importsIn(code);
      const [first] = component.split(".");
      // What a file only hands on is found where it is used.
      const rest = code
        .replace(/\bimport\b[^;"']*["'][^"']*["']/g, "")
        .replace(/\bexport\s*\{[^}]*\}/g, "");
      const used = imports.some((i) =>
        [
          ...rest.matchAll(
            new RegExp(
              `(?<![\\w$]|(?<!\\.\\.)\\.)${i.local}\\b((?:\\.\\w+|\\[["']\\w+["']\\])*)`,
              "g",
            ),
          ),
        ].some((m) => {
          const path = `${i.local}${m[1]}`
            .replace(/\[["'](\w+)["']\]/g, ".$1")
            .split(".");
          return path.some(
            (_, n) =>
              isIt(path.slice(0, n + 1).join("."), imports, component, file) !==
              false,
          );
        }),
      );
      return {
        sites: [],
        unclear: used ? [`${file} uses ${first} in a script`] : [],
      };
    }
    const r = readFile(file);
    if ("error" in r)
      return {
        sites: [],
        // Nobody has to look for what the file does not even name, under its
        // own name or one the app gave it.
        unclear: namesIn(component).some((n) => text.includes(n))
          ? [`${file} cannot be read (${r.error}): look for ${component}`]
          : [],
      };
    /** @type {Site[]} */
    const sites = [];
    /** @type {string[]} */
    const unclear = [];
    for (const t of r.tags) {
      const it = isIt(t.name, r.imports, component, file);
      if (it) sites.push(t);
      else if (it === null)
        unclear.push(
          `${file}: <${t.name}> comes from "${r.imports.find((i) => i.local === t.name.split(".")[0])?.source}", which may be Aurora's`,
        );
    }
    // Handed on as a value (`icon={Toggletip}`), with no tag to edit.
    for (const v of r.values)
      if (isIt(v, r.imports, component, file) !== false)
        unclear.push(`${file} uses ${v} as a value, not as a tag`);
    return { sites, unclear: [...new Set(unclear)] };
  };
}

/**
 * The attributes of a page's `<html>` tag, or null without one.
 * @param {string} html
 */
export function rootTag(html) {
  const plain = html.replace(/<!--[\s\S]*?-->/g, (c) => " ".repeat(c.length));
  const m = /<html\b(?:"[^"]*"|'[^']*'|[^>"'])*>/i.exec(plain);
  if (!m) return null;
  const after = m.index + "<html".length;
  /** @type {Map<string, Prop>} */
  const props = new Map();
  for (const a of m[0]
    .slice("<html".length, -1)
    .matchAll(/([^\s=/>"']+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>"']+))?/g))
    props.set(String(a[1]), {
      start: after + a.index,
      end: after + a.index + a[0].length,
      value: (a[2] ?? "").replace(/^["']|["']$/g, ""),
    });
  return { after, props };
}

/**
 * An attribute out of a tag, with the white space before it.
 * @param {string} text
 * @param {Prop} prop
 * @returns {Edit}
 */
export function without(text, { start, end }) {
  let from = start;
  while (/\s/.test(text[from - 1] ?? "")) from--;
  return [from, end, ""];
}
