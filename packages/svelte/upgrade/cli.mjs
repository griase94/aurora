#!/usr/bin/env node
/**
 * Moves an app to this version of Aurora without changing how it looks, then
 * offers every improvement one by one. Plain Node; it reads the markup with the
 * app's own Svelte compiler. The
 * package's bin is `aurora-upgrade`; run it in the app, after the new version
 * is pinned and installed:
 *
 *   pnpm exec aurora-upgrade plan  [--from <v>]    what the versions in between change
 *   pnpm exec aurora-upgrade apply [--from <v>]    keep every old look; lists what it could not
 *   pnpm exec aurora-upgrade offers                the improvements the app holds back
 *   pnpm exec aurora-upgrade show <id>…            one change and what it asks of the app
 *   pnpm exec aurora-upgrade take <id>…            use the new look (`<note>` or `<note>.<n>`)
 *   pnpm exec aurora-upgrade keep <id>…            go back to the old one
 *   pnpm exec aurora-upgrade done <id>…            a person has seen to what was left of it
 *   pnpm exec aurora-upgrade check                 for CI: exit 1 when the record is behind, work
 *                                                  is left, or a part of Aurora does not build
 *
 *   --from <v>   the version the app comes from (default: the recorded one)
 *   --css <f>    the stylesheet that imports `@aurora/svelte/css` (default: src/app.css)
 *   --html <f>   the page shell (default: src/app.html)
 *   --src <d>    where the app's components are (default: src)
 *   --json       print data instead of text (plan, offers)
 *
 * What it writes: `aurora-keep.css` beside the stylesheet, one import line in
 * it, attributes on `<html>`, props on Aurora's components, and the record
 * `.aurora/looks.json`. Commit all of them. A run writes all of it or nothing.
 * Every run compares the files with the record, so `apply` also repairs a kept
 * look that got lost, and `check` finds one. Exit codes: 0 done, 1 `check`
 * failed or something is left for a person, 2 a usage error.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { toolsOf, unbuildable } from "./compiles.mjs";
import {
  KEEP_HEAD,
  addImport,
  bareCss,
  between,
  compareVersions,
  keepCss,
  looksOf,
  slugOf,
  tasksOf,
  matching,
  parseVersion,
  removeImport,
  wanted,
  wayToKeep,
} from "./looks.mjs";
import {
  before as standsBefore,
  belowTheTop,
  readAtTheTop,
  setAtTheTop,
  setIn,
  unset,
} from "./names.mjs";
import {
  ASIDE,
  bare,
  blanked,
  codeOf,
  isForeign,
  reach,
  textOf,
} from "./reach.mjs";
import {
  applyEdits,
  attribute,
  createSites,
  plainValue,
  rootTag,
  without,
} from "./sites.mjs";

/** @typedef {import("./compiles.mjs").Tools} Tools */
/** @typedef {import("./looks.mjs").Entry} Entry */
/** @typedef {import("./looks.mjs").Look} Look */
/** @typedef {import("./looks.mjs").Record_} Record_ */
/** @typedef {import("./looks.mjs").Written} Written */
/** @typedef {{ id: string, text: string }} Todo */

const HERE = dirname(fileURLToPath(import.meta.url));
const KEEP = "aurora-keep.css";
const RECORD = ".aurora/looks.json";
const SKIP = new Set(["node_modules", "dist", "build", ".git", ".svelte-kit"]);
/** @type {Record<string, string>} what each word asks for */
const REGENERATE = {
  "brand-css": ": the brand's stylesheet, where a command writes it",
  "message-pack": ": only a message pack of the app's own; Aurora's are done",
};
const PATHS = { css: "src/app.css", html: "src/app.html", src: "src" };

const USAGE = `Usage: aurora-upgrade plan|apply [--from <version>] [--json]
       aurora-upgrade offers [--json]
       aurora-upgrade show|take|keep|done <id>…
       aurora-upgrade check
Options: --css <file> --html <file> --src <folder> (the record remembers them)`;

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    SKIP.has(e.name)
      ? []
      : e.isDirectory()
        ? walk(join(dir, e.name))
        : [join(dir, e.name)],
  );
}

/** A prop's value as a script writes it. @param {string} value */
const inScript = (value) =>
  value.startsWith("{") ? value.slice(1, -1).trim() : JSON.stringify(value);
/** Code without spaces, every string in the same quotes. @param {string} code */
const plainly = (code) => code.replace(/\s+/g, "").replace(/['`]/g, '"');
/**
 * A setting as a key of what a call is given: `name: …`, `name` or a getter.
 * @param {string} name
 */
const keyOf = (name) =>
  new RegExp(
    `(?<![\\w$.-])${name}["']?\\s*:|[{,]\\s*(${name}\\s*[,}]|get\\s+${name}\\s*\\()`,
  );
/**
 * What each call of a function is given, under the name the text imports it.
 * @param {string} code without comments
 * @param {string} name
 */
function callsOf(code, name) {
  const as = [
    ...code.matchAll(new RegExp(`\\b${name}\\s+as\\s+([\\w$]+)`, "g")),
  ];
  const names = [name, ...as.map(([, own = ""]) => own.replace(/\$/g, "\\$&"))];
  const call = new RegExp(
    `(?<![\\w$.])(?:${names.join("|")})\\s*(?:<[^()]*>\\s*)?\\(`,
    "g",
  );
  // A bracket in a string opens nothing; the strings keep their length.
  const plain = code.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (s) =>
    s.replace(/[()]/g, "_"),
  );
  return [...code.matchAll(call)].map((m) => {
    const from = m.index + m[0].length;
    let open = 1;
    let to = from;
    for (; to < code.length && open; to++)
      if (plain[to] === "(") open++;
      else if (plain[to] === ")") open--;
    return code.slice(from, to);
  });
}

/**
 * Whether a SvelteKit layout stands around another file: it lies above it, and
 * no layout between them starts afresh (`+layout@.svelte`).
 * @param {string} layout
 * @param {string} file
 * @param {Iterable<string>} files
 */
function isAbove(layout, file, files) {
  if (!/(^|\/)\+layout\.svelte$/.test(layout)) return false;
  const under = (/** @type {string} */ dir, /** @type {string} */ f) =>
    f.startsWith(`${dir}/`);
  const dir = dirname(layout);
  if (!under(dir, file) || !/(^|\/)\+(layout|page)\.svelte$/.test(file))
    return false;
  return ![...files].some(
    (f) =>
      /\/\+layout@[^/]*$/.test(f) && under(dir, f) && under(dirname(f), file),
  );
}

/** The entries that packing the library writes. @returns {Entry[]} */
const packed = () => {
  const { entries } = JSON.parse(
    readFileSync(join(HERE, "entries.json"), "utf8"),
  );
  // Without this, the library's own sources would say that nothing changed.
  if (!entries.length)
    throw new Error(
      "this copy holds no upgrade entries: run the command of the installed package",
    );
  return entries;
};

/** The Svelte compiler of the app. @param {string} cwd */
const compilerOf = (cwd) => {
  try {
    return createRequire(join(cwd, "package.json"))("svelte/compiler").parse;
  } catch {
    throw new Error(
      "cannot load svelte/compiler from this app: install its dependencies and run this in the app's folder",
    );
  }
};

/**
 * @param {string[]} argv
 * @param {{ cwd?: string, pkg?: string, entries?: Entry[], version?: string, log?: (line: string) => void, parse?: import("./sites.mjs").Parse, tools?: Tools | { missing: string } }} [opts]
 *   pkg: the folder of the installed package. tools: the app's compiler; without
 *   it `check` builds nothing
 * @returns {number} the exit code
 */
export function main(argv, opts = {}) {
  const { log = console.log } = opts;
  try {
    return run(argv, { ...opts, log });
  } catch (e) {
    log(/** @type {Error} */ (e).message);
    return 2;
  }
}

/**
 * @param {string[]} argv
 * @param {{ cwd?: string, pkg?: string, entries?: Entry[], version?: string, log: (line: string) => void, parse?: import("./sites.mjs").Parse, tools?: Tools | { missing: string } }} opts
 */
function run(
  argv,
  {
    cwd = process.cwd(),
    pkg = join(HERE, ".."),
    entries = packed(),
    version = JSON.parse(readFileSync(join(HERE, "../package.json"), "utf8"))
      .version,
    log,
    parse,
    tools,
  },
) {
  /** @type {{ values: Record<string, string | boolean | undefined>, positionals: string[] }} */
  let args;
  try {
    args = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        from: { type: "string" },
        css: { type: "string" },
        html: { type: "string" },
        src: { type: "string" },
        json: { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (e) {
    throw new Error(`${/** @type {Error} */ (e).message}\n${USAGE}`, {
      cause: e,
    });
  }
  const { values, positionals } = args;
  const [command = "", ...ids] = positionals;
  if (values["help"]) {
    log(USAGE);
    return 0;
  }
  const at = (/** @type {string} */ p) => resolve(cwd, p);
  const recordFile = at(RECORD);
  /** @type {Record_ | null} */
  let record = null;
  if (existsSync(recordFile))
    try {
      record = JSON.parse(readFileSync(recordFile, "utf8"));
      if (!record?.looks) throw new Error("it has no looks");
    } catch (e) {
      throw new Error(
        `${RECORD} is damaged (${/** @type {Error} */ (e).message}): take it back from git, or solve its merge conflict`,
        { cause: e },
      );
    }
  /** @type {Record<string, string>} */
  const paths = {};
  for (const [k, usual] of Object.entries(PATHS))
    paths[k] = String(values[k] ?? record?.paths?.[k] ?? usual);
  const { css: cssPath = "", html: htmlPath = "", src = "" } = paths;
  const keepPath = join(dirname(cssPath), KEEP);
  const all = [...looksOf(entries), ...tasksOf(entries)];
  const known = new Set(all.map((l) => l.id));

  /** All of the app's code, found once. @type {ReturnType<typeof codeOf> | null} */
  let found = null;
  const codeRead = () => (found ??= codeOf(pkg, cwd));

  /** The app's own files without comments, read once. @type {{ file: string, text: string }[] | null} */
  let owned = null;
  /**
   * The app's own files that give a custom property a value, the generated
   * stylesheet aside.
   * @param {string} name
   * @param {(text: string, file: string) => string} [part] what of a file counts
   */
  const setting = (name, part = (text) => text) => {
    // A brand may lie in a package of its own, beside the app. Another app of
    // the repository has values of its own, and kept looks of its own.
    owned ??= ownTexts();
    // As a declaration, a directive, a key, or in `setProperty(name, value)`.
    const sets = new RegExp(
      `(?<![\\w-])${name}(?:["'\`]?\\]?\\s*[:=]|["'\`]\\s*,)`,
    );
    return owned
      .filter((f) => sets.test(f.text) && sets.test(part(f.text, f.file)))
      .map((f) => f.file);
  };
  const ownTexts = () => {
    const code = codeRead();
    const foreign = isForeign(code, cwd);
    return [
      ...new Set([
        ...[...code.styles, ...code.files],
        ...[htmlPath, cssPath].filter((f) => existsSync(at(f))).map(at),
      ]),
    ]
      .filter(
        (f) =>
          !/\.mdx?$|\.d\.ts$/.test(f) &&
          !ASIDE.test(f) &&
          basename(f) !== KEEP &&
          !foreign(f),
      )
      .map((f) => ({
        file: relative(cwd, f).split(sep).join("/"),
        text: textOf(f)
          .replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, "")
          .replace(/(^|[\s;{}])\/\/.*$/gm, "$1"),
      }));
  };
  /**
   * The same for a person to look at: the app's pages first, and nothing out
   * of a tool's folder (`.name`), which may hold copies of them.
   * @param {string} name
   * @param {(text: string, file: string) => string} [part]
   */
  const settingHere = (name, part) => {
    const files = setting(name, part).filter(
      (f) => !/(^|\/)\.(?!storybook\/)[^/.]/.test(f),
    );
    const page = (/** @type {string} */ f) => f.startsWith(`${src}/`);
    return [...files.filter(page), ...files.filter((f) => !page(f))];
  };
  /** Files as the subject of a sentence. @param {string[]} files */
  const theySet = (files) =>
    `${files.slice(0, 3).join(", ")}${files.length > 3 ? " and more" : ""} ${files.length > 1 ? "set" : "sets"}`;

  /**
   * The hooks of the recipes that the app's own files set further out: its
   * value stays, because nothing changed there for this app.
   * @param {Look[]} kept
   * @param {Todo[]} todo
   */
  const ownHooks = (kept, todo) => {
    /** @type {Set<string>} */
    const own = new Set();
    for (const { name, id } of kept.flatMap((l) =>
      (l.keep?.hooks ?? []).map((name) => ({ name, id: l.id })),
    )) {
      const where = setting(name);
      if (!where.length) continue;
      own.add(name);
      todo.push({
        id,
        text: `${where.slice(0, 3).join(", ")} sets ${name} itself: that value stays, and nothing was written for it. Is it meant for every place the note names?`,
      });
    }
    return own;
  };

  /**
   * Declarations as a person writes them again; where one name has a value
   * per mode, each with its rule.
   * @param {{ into: string, value: string, rule: string }[]} all
   */
  const repeated = (all) => {
    /** @type {Map<string, typeof all>} */
    const values = new Map();
    for (const d of all) {
      const line = `${d.into}: ${d.value};`;
      values.set(line, [...(values.get(line) ?? []), d]);
    }
    const names = [...values.values()].map(([d]) => d?.into);
    return [...values]
      .map(([line, [d, ...more]]) =>
        names.filter((n) => n === d?.into).length > 1
          ? `${line} (as in ${[d, ...more].map((x) => x?.rule).join(" and in ")})`
          : line,
      )
      .join(" ");
  };
  /**
   * A recipe that reads a name at the top of the page does not see the value
   * the app gives it further in. The same declaration, repeated there, does.
   * @param {Look[]} kept
   * @param {ReadonlySet<string>} own the hooks nothing was written for
   * @returns {Todo[]}
   */
  const furtherIn = (kept, own) =>
    kept.flatMap(({ id, keep }) =>
      [...readAtTheTop([keep?.css ?? []].flat().join("\n"))].flatMap(
        ([name, into]) => {
          const to = into.filter((d) => !own.has(d.into));
          const where = to.length
            ? settingHere(name, belowTheTop).filter(
                (f) =>
                  /\.(svelte|css|scss|less|pcss)$/.test(f) &&
                  !to.every((d) => setting(d.into).includes(f)),
              )
            : [];
          return where.length
            ? [
                {
                  id,
                  text: `${theySet(where)} ${name}, which the kept look reads at the top of the page only. Where the part shows there, repeat beside it: ${repeated(to)}`,
                },
              ]
            : [];
        },
      ),
    );

  /**
   * What leaves a look that was just taken without effect in places: another
   * look the app keeps, or a value of the app's own. Another look counts where
   * its rule is for the whole page or for a part they share.
   * @param {Look[]} looks
   * @param {Record_["looks"]} state
   */
  const heldBack = (looks, state) => {
    const kept = all.filter((l) => state[l.id]?.state === "kept");
    const cssOf = (/** @type {Look["keep"]} */ keep) =>
      [keep?.css ?? []].flat().join("\n");
    /** @type {ReturnType<typeof standsBefore> | null} */
    let over = null;
    /** @type {ReturnType<typeof unset>} */
    let free = new Set();
    return looks.flatMap(({ id, keep, components }) => {
      const names = setIn(cssOf(keep));
      const told = setIn(keep?.manual ?? "");
      if (!names.size && !told.size) return [];
      if (!over) {
        const texts = libraryTexts();
        over = standsBefore(texts.map((f) => f.text));
        free = unset(
          texts.map((f) => f.text),
          [...texts, ...tokenTexts()]
            .filter((f) => f.file.endsWith(".css"))
            .map((f) => f.text),
        );
      }
      const above = (/** @type {Set<string>} */ of) =>
        [...of].flatMap((n) => [...(over?.get(n) ?? [])]);
      const hides = new Set([...names, ...above(names)]);
      const asked = new Set([...hides, ...told, ...above(told)]);
      const page = setAtTheTop(cssOf(keep));
      const wide = new Set([...page, ...above(page)]);
      // What the recipe set inside a part alone, and the library sets for the
      // page, comes from there now, as the new look means it: the app's own
      // value at the top hides nothing.
      const own = (/** @type {string} */ name) =>
        wide.has(name) || !names.has(name) || free.has(name);
      return [
        ...kept.flatMap((l) => {
          const css = cssOf(l.keep);
          const top = setAtTheTop(css);
          const shared = l.components.some((c) => components.includes(c));
          const by = [...setIn(css)].filter(
            (n) => hides.has(n) && (shared || top.has(n) || wide.has(n)),
          );
          return by.length
            ? [
                `${id}: the app keeps ${l.id}, which sets ${by.join(", ")}. Where the new look does not show, that is why: take that one too, unless it is meant to stay`,
              ]
            : [];
        }),
        ...[...asked].flatMap((name) => {
          const where = settingHere(name, own(name) ? undefined : belowTheTop);
          return where.length
            ? [`${id}: ${theySet(where)} ${name} itself: that value stays`]
            : [];
        }),
      ];
    });
  };
  /** The library's code and styles, as the app has them. */
  const libraryTexts = () => {
    const dir = join(pkg, "dist");
    return existsSync(dir)
      ? walk(dir)
          .filter(
            (f) =>
              /\.(css|svelte|js|ts)$/.test(f) &&
              !/\.d\.ts$/.test(f) &&
              !ASIDE.test(f),
          )
          .map((file) => ({ file, text: bare(textOf(file)) }))
      : [];
  };
  /** The stylesheets of the tokens, wherever they are installed. */
  const tokenTexts = () => {
    const beside = [pkg, existsSync(pkg) ? realpathSync(pkg) : pkg].map((p) =>
      join(dirname(p), "tokens", "dist"),
    );
    const dir = beside.find(existsSync);
    return dir
      ? walk(dir)
          .filter((f) => f.endsWith(".css"))
          .map((file) => ({ file, text: textOf(file) }))
      : [];
  };

  /**
   * What the files of the app must be for some states, and what no command
   * can do. It writes nothing.
   * @param {Record_} next
   */
  const reconcile = (next) => {
    const kept = all.filter((l) => next.looks[l.id]?.state === "kept");
    const want = wanted(kept);
    /** @type {Map<string, string | null>} the new text of a file, null to delete it */
    const edits = new Map();
    /** @type {string[]} */
    const gaps = [];
    /** @type {Todo[]} */
    const todo = [];
    const read = (/** @type {string} */ p, /** @type {string} */ option) => {
      if (!existsSync(at(p)))
        throw new Error(`there is no ${p}: name the file with ${option}`);
      return readFileSync(at(p), "utf8");
    };

    // The stylesheet of kept looks, and its import.
    const mine = ownHooks(kept, todo);
    const css = keepCss(kept, mine);
    todo.push(...furtherIn(kept, mine));
    const there = existsSync(at(keepPath))
      ? readFileSync(at(keepPath), "utf8")
      : "";
    const ours = there.startsWith(KEEP_HEAD.slice(0, 32));
    if (css) {
      if (there && !ours)
        throw new Error(
          `${keepPath} is a file of the app's own: rename it, this command writes a file of that name`,
        );
      const app = read(cssPath, "--css");
      const linked = addImport(app, `./${KEEP}`);
      if (linked === null)
        throw new Error(
          `${cssPath} does not import "@aurora/svelte/css": name the stylesheet that does with --css`,
        );
      if (bareCss(css) !== bareCss(there)) {
        edits.set(keepPath, css);
        gaps.push(`${keepPath} is not what the record says`);
      }
      if (linked !== app) {
        edits.set(cssPath, linked);
        gaps.push(
          `${cssPath} does not import ./${KEEP} right after Aurora's stylesheet`,
        );
      }
    } else if (ours || !there) {
      if (ours) {
        edits.set(keepPath, null);
        gaps.push(`${keepPath} is left over`);
      }
      const app = existsSync(at(cssPath))
        ? readFileSync(at(cssPath), "utf8")
        : "";
      const bare = removeImport(app, `./${KEEP}`);
      if (bare !== app) {
        edits.set(cssPath, bare);
        gaps.push(`${cssPath} imports ./${KEEP}, which nothing needs`);
      }
    }

    // The attributes on <html>.
    const wrote = { ...next.root };
    if (want.root.size || Object.keys(wrote).length) {
      let html = read(htmlPath, "--html");
      const before = html;
      for (const name of new Set([
        ...want.root.keys(),
        ...Object.keys(wrote),
      ])) {
        const tag = rootTag(html);
        if (!tag) throw new Error(`${htmlPath} has no <html> tag`);
        const has = tag.props.get(name);
        const own = has && has.value !== wrote[name];
        const w = want.root.get(name);
        if (w && own && has.value !== w.value)
          todo.push({
            id: w.id,
            text: `${htmlPath} sets ${name}="${has.value}" itself: that value stays`,
          });
        if (own || (w && has?.value === w.value)) {
          if (own) delete wrote[name];
          continue;
        }
        const insert = w ? ` ${attribute(name, w.value)}` : "";
        if (has) {
          const [from, to] = without(html, has);
          html = applyEdits(html, [[from, to, insert]]);
        } else if (w) html = applyEdits(html, [[tag.after, tag.after, insert]]);
        if (w) {
          wrote[name] = w.value;
          gaps.push(`${htmlPath} lacks ${attribute(name, w.value)}`);
        } else delete wrote[name];
      }
      if (html !== before) edits.set(htmlPath, html);
    }

    // The props at the places that use a component.
    /** @type {Written[]} */
    const props = [];
    /** @type {NonNullable<Record_["doubts"]>} */
    const doubts = [...(next.doubts ?? [])];
    const before = new Map(
      (next.props ?? []).map((p) => [`${p.component} ${p.name}`, p]),
    );
    const keys = new Set([...want.props.keys(), ...before.keys()]);
    if (keys.size || doubts.length) {
      if (!existsSync(at(src)))
        throw new Error(`there is no folder ${src}: name it with --src`);
      const files = new Map(
        walk(at(src))
          .filter((f) => /\.(svelte|ts|js)$/.test(f) && !f.endsWith(".d.ts"))
          .map((f) => [
            relative(cwd, f).split(sep).join("/"),
            readFileSync(f, "utf8"),
          ]),
      );
      const sitesOf = createSites(files, parse ?? compilerOf(cwd), installs());
      for (const key of keys) {
        const w = want.props.get(key);
        const old = before.get(key);
        const { component, name } =
          /** @type {{ component: string, name: string }} */ (w ?? old);
        const value =
          w && plainValue(attribute(name, w.value).slice(name.length + 1));
        const oldValue =
          old && plainValue(attribute(name, old.value).slice(name.length + 1));
        // The look the person hears about when the command stops here.
        const id =
          w?.id ??
          all.find(
            (l) =>
              l.keep?.prop?.component === component &&
              l.keep.prop.name === name &&
              l.keep.prop.value === old?.value,
          )?.id ??
          key;
        /** @type {Record<string, number>} */
        const count = {};
        // Places the command set that are not where they were.
        let lost =
          (old?.lost ?? 0) +
          Object.entries(old?.files ?? {})
            .filter(([f]) => !files.has(f))
            .reduce((n, [, k]) => n + k, 0);
        /** @type {string[]} files with the value that the record does not know */
        const strangers = [];
        for (const file of files.keys()) {
          const { sites, unclear } = sitesOf(file, component);
          if (w)
            todo.push(
              ...unclear.map((text) => ({
                id,
                text: `${text}. It needs ${attribute(name, w.value)}`,
              })),
            );
          const text = /** @type {string} */ (files.get(file));
          /** @type {import("./sites.mjs").Edit[]} */
          const change = [];
          const mine = old?.files[file] ?? 0;
          const same = sites.filter(
            (s) => old && s.props.get(name)?.value === oldValue,
          );
          let n = Math.min(mine, same.length);
          lost += mine - n;
          if (!mine && same.length) strangers.push(file);
          const replace = mine > 0 && value !== oldValue;
          if (replace && unclear.some((u) => u.includes("cannot be read")))
            strangers.push(file);
          if (replace && same.length > mine) {
            doubts.push({
              id,
              file,
              component,
              name,
              value: String(old?.value),
            });
            n = 0;
          } else if (replace)
            for (const s of same) {
              const prop = /** @type {import("./sites.mjs").Prop} */ (
                s.props.get(name)
              );
              const [from, to] = without(text, prop);
              change.push(
                w
                  ? [prop.start, prop.end, attribute(name, w.value)]
                  : [from, to, ""],
              );
            }
          /** @type {number[]} */
          const spread = [];
          if (w)
            for (const s of sites) {
              if ([name, ...(w.unless ?? [])].some((p) => s.props.has(p)))
                continue;
              if (s.spread) spread.push(s.line);
              else {
                // Where every prop has a line of its own, so has this one.
                const gap = /^\r?\n[ \t]*(?=[^\s/>])/.exec(text.slice(s.after));
                change.push([
                  s.after,
                  s.after,
                  `${gap?.[0] ?? " "}${attribute(name, w.value)}`,
                ]);
                n++;
                gaps.push(
                  `${file}:${s.line} <${component}> lacks ${attribute(name, w.value)}`,
                );
              }
            }
          if (w && spread.length)
            todo.push({
              id,
              text: `${file}: ${spread.length} <${component}> (line ${spread.join(", ")}) with {...props}: set ${attribute(name, w.value)} there unless they hold it`,
            });
          if (w && n) count[file] = n;
          if (change.length) {
            const out = applyEdits(text, change);
            files.set(file, out);
            edits.set(file, out);
          }
        }
        if (old && value !== oldValue && lost) {
          for (const file of strangers)
            doubts.push({ id, file, component, name, value: old.value });
          lost = 0;
        }
        if (w && component === "AuroraRoot")
          todo.push(...provided(files, name, w, sitesOf));
        if (w && (Object.keys(count).length || lost))
          props.push({
            component,
            name,
            value: w.value,
            files: count,
            ...(lost ? { lost } : {}),
          });
      }
      // The app had the same value of its own there: which one goes?
      for (const d of doubts.splice(0)) {
        const value = plainValue(
          attribute(d.name, d.value).slice(d.name.length + 1),
        );
        const text = `${d.file} may have ${attribute(d.name, d.value)} on a <${d.component}> from an upgrade or from the app itself: take it off where the new look belongs`;
        if (
          !next.looks[d.id]?.seen?.includes(text) &&
          files.has(d.file) &&
          (sitesOf(d.file, d.component).sites.some(
            (s) => s.props.get(d.name)?.value === value,
          ) ||
            sitesOf(d.file, d.component).unclear.some((u) =>
              u.includes("cannot be read"),
            ))
        ) {
          doubts.push(d);
          todo.push({ id: d.id, text });
        }
      }
    }

    // What a person has seen to is no work any more; the line may have moved.
    const place = (/** @type {string} */ t) =>
      t.replace(/ \(line [\d, ]+\)/, "");
    const own = Object.entries(paths).filter(
      ([k, v]) => v !== PATHS[/** @type {keyof typeof PATHS} */ (k)],
    );
    return {
      edits,
      gaps,
      place,
      todo: todo.filter(
        (t) => !next.looks[t.id]?.seen?.includes(place(t.text)),
      ),
      next: /** @type {Record_} */ ({
        version: next.version,
        looks: next.looks,
        ...(own.length ? { paths: Object.fromEntries(own) } : {}),
        ...(props.length ? { props } : {}),
        ...(doubts.length ? { doubts } : {}),
        ...(Object.keys(wrote).length ? { root: wrote } : {}),
      }),
    };
  };

  /**
   * A setting of AuroraRoot in an app that calls `provideAurora` itself, or
   * that has neither: a person writes it there. An AuroraRoot beside such a
   * call reaches its own content only, so the call is named all the same.
   * @param {ReadonlyMap<string, string>} files
   * @param {string} name
   * @param {{ id: string, value: string }} want
   * @param {ReturnType<typeof createSites>} sitesOf
   * @returns {Todo[]}
   */
  const provided = (files, name, { id, value }, sitesOf) => {
    const l = all.find((x) => x.id === id);
    if (l && !mayShow(l)) return [];
    const shown = [...files].filter(([file]) => !ASIDE.test(file));
    const calls = shown.flatMap(([file, text]) => {
      const args = callsOf(bare(text), "provideAurora");
      return args.length ? [{ file, args }] : [];
    });
    if (calls.length) {
      const js = inScript(value);
      const key = keyOf(name);
      const open = calls.filter(
        (c) =>
          !c.args.every((a) => key.test(a)) &&
          // A layout above it hands its settings down.
          !calls.some((o) => o !== c && isAbove(o.file, c.file, files.keys())),
      );
      return open.length
        ? [
            {
              id,
              text: `${open.map((c) => c.file).join(", ")} calls provideAurora: set \`${name}: ${js}\` there`,
            },
          ]
        : [];
    }
    for (const [file] of shown) {
      const { sites, unclear } = sitesOf(file, "AuroraRoot");
      if (sites.length || unclear.length) return [];
    }
    return [
      {
        id,
        text: `the app has no AuroraRoot and no provideAurora call: put \`<AuroraRoot ${attribute(name, value)}>\` around it`,
      },
    ];
  };

  /**
   * A setting a person wrote to keep a look, in `provideAurora` or on an
   * AuroraRoot. It still keeps it once the look is taken, and only a person
   * can take it out. A value that is not plainly another one may be the old.
   * @param {Look} l
   */
  const stillSet = ({ id, keep }) => {
    if (keep?.prop?.component !== "AuroraRoot") return [];
    const { name, value } = keep.prop;
    const old = plainly(inScript(value));
    const onTag = plainValue(attribute(name, value).slice(name.length + 1));
    const key = new RegExp(keyOf(name), "g");
    const literal = new RegExp(
      `(?<![\\w$.-])${name}["']?\\s*:\\s*("[^"\\n]*"|'[^'\\n]*'|\`[^\`$\\n]*\`|true|false|-?[\\d.]+)\\s*(?=[,}\\n]|$)`,
      "g",
    );
    /** @param {string} code @returns {"still sets" | "may still set" | null} */
    const says = (code) => {
      const plain = [...code.matchAll(literal)].map(([, v = ""]) => plainly(v));
      if (plain.includes(old)) return "still sets";
      // Every place that is no plain other value may be the old one.
      if ([...code.matchAll(key)].length === plain.length) return null;
      return plainly(code).includes(`${name}:${old}`)
        ? "still sets"
        : "may still set";
    };
    // Read anew: the command may have just taken its own prop out.
    const files = new Map(
      sources()
        .filter(({ file }) => !ASIDE.test(file))
        .map(({ file }) => [file, textOf(at(file))]),
    );
    const sitesOf = createSites(files, parse ?? compilerOf(cwd), installs());
    // The settings may stand in a variable, in this file or another.
    let apart = false;
    /** @type {Map<string, ReturnType<typeof says>>} */
    const found = new Map();
    for (const [file, text] of files) {
      const args = callsOf(bare(text), "provideAurora");
      const { sites, unclear } = sitesOf(file, "AuroraRoot");
      const onTags = sites.map(({ props }) => props.get(name)?.value);
      apart ||=
        unclear.length > 0 ||
        sites.some((site) => site.spread) ||
        args.some((a) => a.includes("...") || !a.match(key));
      const all = [
        ...args.map(says),
        ...onTags.map((v) =>
          v === onTag
            ? /** @type {const} */ ("still sets")
            : v?.startsWith("{")
              ? /** @type {const} */ ("may still set")
              : null,
        ),
      ];
      found.set(
        file,
        all.find((x) => x === "still sets") ?? all.find(Boolean) ?? null,
      );
    }
    return [...files].flatMap(([file, text]) => {
      const is =
        found.get(file) ?? (apart && says(bare(text)) ? "may still set" : null);
      return is
        ? [
            `${id}: ${file} ${is} \`${name}: ${inScript(value)}\`: take it out there, or the old look stays`,
          ]
        : [];
    });
  };

  /** Writes what `reconcile` found. @param {ReturnType<typeof reconcile>} r */
  const write = ({ edits, next }) => {
    for (const [file, text] of edits)
      if (text === null) rmSync(at(file));
      else writeFileSync(at(file), text);
    mkdirSync(dirname(recordFile), { recursive: true });
    writeFileSync(recordFile, JSON.stringify(next, null, 2) + "\n");
  };

  /** The packages the app installs. */
  const installs = () => {
    const own = existsSync(at("package.json"))
      ? JSON.parse(readFileSync(at("package.json"), "utf8"))
      : {};
    return new Set(
      Object.keys({ ...own.dependencies, ...own.devDependencies }),
    );
  };

  /** The app's own modules, read once. @type {{ file: string, text: string }[] | null} */
  let modules = null;
  const sources = () =>
    (modules ??= existsSync(at(src))
      ? walk(at(src))
          .filter((f) => /\.(svelte|ts|js|svx)$/.test(f))
          .map((f) => ({
            file: relative(cwd, f).split(sep).join("/"),
            text: readFileSync(f, "utf8"),
          }))
      : []);
  /** @type {ReturnType<typeof reach> | null} */
  let reached = null;
  const reaching = () =>
    (reached ??= reach(pkg, { cwd, src, code: codeRead() }));
  /** All of the app's code, read once. @type {{ file: string, text: string, foreign: boolean }[] | null} */
  let whole = null;
  /**
   * The files that hold what a person has to change.
   * @param {string} find
   * @param {boolean} [own] only the app's own code, not another app's beside it
   */
  const holding = (find, own = false) => {
    const { files: code, styles, markdown } = codeRead();
    const foreign = whole ? () => false : isForeign(codeRead(), cwd);
    // The app's own styles too: they may reach into a part's markup.
    whole ??= [...code, ...styles.filter((f) => basename(f) !== KEEP)]
      .filter(
        (f) =>
          !ASIDE.test(f) &&
          !/\.([cm]js|config\.\w+)$/.test(f) &&
          (markdown || !/\.mdx?$/.test(f)),
      )
      .map((f) => ({
        file: relative(cwd, f).split(sep).join("/"),
        text: bare(textOf(f)),
        foreign: foreign(f),
      }));
    const some = new RegExp(find);
    const files = whole
      .filter((s) => !(own && s.foreign) && some.test(s.text))
      .map((s) => s.file);
    const page = (/** @type {string} */ f) => f.startsWith(`${src}/`);
    return [...files.filter(page), ...files.filter((f) => !page(f))];
  };
  /**
   * Whether the app may show a look, by itself or inside another part, and
   * has a place where a person could keep it. Where some code was not read, a
   * search that finds nothing proves nothing. A task is about the app's own
   * code alone, whatever is known of the library's parts.
   * @param {Look} l
   */
  const mayShow = (l) =>
    l.task
      ? codeRead().unsure === true ||
        holding(l.keep?.find ?? "", true).length > 0
      : (l.keep?.prop ? draws : shows)(l.components) &&
        (!l.keep?.find ||
          reaching().unread === true ||
          holding(l.keep.find).length > 0);
  const shows = (/** @type {string[]} */ parts) => parts.some(reaching());
  /**
   * The same for a look that a prop keeps: a part that only lends a class or
   * a text to another has no tag to put it on.
   * @param {string[]} parts
   */
  const draws = (parts) => parts.some(reaching().draws ?? reaching());
  /**
   * Whether another look, kept, leaves nothing to do for this one. A place of
   * the app that goes its own way (`settledUnless`) still has to be looked at.
   * @param {Look} l
   * @param {Record_["looks"]} looks
   */
  const settled = ({ keep }, looks) =>
    !!keep?.settledBy &&
    looks[keep.settledBy]?.state === "kept" &&
    (!keep.settledUnless ||
      (!reaching().unread && !holding(keep.settledUnless).length));

  /**
   * The notes a person reads and the command that prints them. Those about
   * parts the app does not show stand apart, with a command of their own.
   * @param {Entry[]} prose
   */
  const reading = (prose) => {
    const GENERAL = new Set(["styles", "tokens", "_shared"]);
    const near = (/** @type {Entry} */ n) =>
      tasksOf([n]).some(mayShow) ||
      (n.changes?.some((c) => {
        const named = c.components.filter((name) => !GENERAL.has(name));
        // A changed look is never far where it is asked about.
        return (
          shows(named.length ? named : c.components) ||
          (c.look === "changed" &&
            mayShow(/** @type {Look} */ (/** @type {unknown} */ (c))))
        );
      }) ??
        true);
    const show = (/** @type {Entry[]} */ notes) =>
      `pnpm exec aurora-upgrade show ${notes.map((n) => n.slug).join(" ")}`;
    const slugs = (/** @type {Entry[]} */ notes) =>
      notes.map((n) => n.slug).join(", ");
    const skills = prose.filter((n) => n.skills);
    const code = prose.filter((n) => !n.skills);
    const here = code.filter(near);
    const far = code.filter((n) => !here.includes(n));
    return [
      ...here.map((n) => `  ${n.slug}: ${n.title}`),
      ...(skills.length
        ? [`  About the installed skills: ${slugs(skills)}`]
        : []),
      ...(here.length || skills.length
        ? [
            "Read all of these; the file is long, and nothing to commit:",
            `  ${show([...here, ...skills])} > aurora-changes.md`,
          ]
        : []),
      ...(far.length
        ? [
            "About parts this app does not show, not in that file. Read one when you use its part:",
            `  ${show(far)}`,
          ]
        : []),
    ];
  };

  /** The files that import a part of Aurora. @param {string[]} parts */
  const importers = (parts) => {
    const names = parts.flatMap((p) => [
      `@aurora/svelte/${p.replace(/(?<=[a-z])(?=[A-Z])/g, "-").toLowerCase()}["']`,
      `\\b${p.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase())}\\b[^;]*["']@aurora/svelte["']`,
    ]);
    const some = new RegExp(names.join("|"));
    return sources()
      .filter((s) => some.test(s.text))
      .map((s) => s.file);
  };
  /** The lines of a file a search finds, as `file:12, 40`. */
  const linesIn = (/** @type {string} */ file, /** @type {string} */ find) => {
    const text = blanked(textOf(at(file)));
    const lines = [...text.matchAll(new RegExp(find, "g"))].map(
      (m) => text.slice(0, m.index).split("\n").length,
    );
    return lines.length ? `${file}:${[...new Set(lines)].join(", ")}` : file;
  };
  /** Where a look that a person keeps may show. @param {Look} l */
  const where = (l) => {
    if (l.task) {
      const find = l.keep?.find ?? "";
      const files = holding(find, true);
      // Each of them has to change, so all are named.
      return files.length
        ? files.map((f) => `\n    ${linesIn(f, find)}`).join("")
        : codeRead().unsure
          ? `\n    Some of the app's code is not here to be read, and the rest does not hold it: search for ${find}`
          : "\n    Nothing holds it any more.";
    }
    const { find } = l.keep ?? {};
    const files = find
      ? holding(find)
      : importers(l.components).filter((f) => !ASIDE.test(f));
    const some = files.slice(0, 5).join(", ");
    return files.length
      ? `\n    ${find ? "Look at" : `${l.components.join(", ")} in`}: ${some}${files.length > 5 ? " and more" : ""}`
      : `\n    No file here ${find ? "names it" : `imports ${l.components.join(" or ")} itself`}; another component may show it.`;
  };

  /** What waits for a person, one line each. @param {Record_} next @param {Todo[]} todo */
  const waiting = (next, todo) => [
    // First what names a file and a value; then what a person has to look for.
    ...todo.map((t) => `${t.id}: ${t.text}`),
    ...all
      .filter((l) => next.looks[l.id]?.state === "open")
      .map((l) => `${l.id}: ${l.keep?.manual}${where(l)}`),
  ];
  const DONE =
    "Do each one, or decide against it. Then: pnpm exec aurora-upgrade done <id>";

  /** @param {Look} l */
  const show = (l) =>
    l.task
      ? `  ${l.id}  (${l.version})\n    do:  ${l.keep?.manual}`
      : [
          `  ${l.id}  (${l.version}, ${l.components.join(", ")})`,
          `    was: ${l.was}`,
          `    now: ${l.now}`,
          ...(l.story ? [`    see: story ${l.story}`] : []),
        ].join("\n");
  /** A note as people read it. @param {string} slug */
  const note = (slug) => {
    const e = entries.find((n) => n.slug === slug);
    return `\n# ${e?.title}\n\n${e?.body ?? ""}\n`;
  };

  const range = () => {
    const from =
      String(values["from"] ?? "").replace(/^[\^~>=\s]+/, "") ||
      record?.version;
    if (!from)
      throw new Error(
        `which version does the app come from? Pass --from <version> once; later runs read it from ${RECORD}`,
      );
    if (!parseVersion(from))
      throw new Error(`"${from}" is not a version: pass --from as in 0.30.0`);
    if (compareVersions(from, version) > 0)
      throw new Error(`${from} is newer than the installed ${version}`);
    const notes = between(entries, from, version);
    return {
      from,
      notes,
      looks: looksOf(notes),
      tasks: tasksOf(notes),
      prose: notes.filter((n) => !n.silent && n.body),
    };
  };

  /** @param {string[]} words */
  const named = (words) => {
    if (!record)
      throw new Error(`no ${RECORD}: run aurora-upgrade apply first`);
    const { looks } = record;
    if (!words.length)
      throw new Error(
        "name at least one id (aurora-upgrade offers lists them)",
      );
    return words.map((word) => {
      const found = matching(all, word).filter((l) => looks[l.id]);
      // Its own code is no look to take or to keep.
      const hits = found.filter((l) => command === "done" || !l.task);
      if (!hits.length)
        throw new Error(
          found.length
            ? `${word} is something to do, not a look: pnpm exec aurora-upgrade done ${word}`
            : `the app has no look "${word}"`,
        );
      return { word, hits, one: hits[0]?.id === word };
    });
  };

  switch (command) {
    case "plan": {
      const { from, notes, looks, tasks, prose } = range();
      if (values["json"]) {
        log(
          JSON.stringify({ from, to: version, notes, looks, tasks }, null, 2),
        );
        return 0;
      }
      const of = (/** @type {string} */ way) =>
        looks.filter((l) => wayToKeep(l) === way && mayShow(l));
      log(`Aurora ${from} to ${version}`);
      const section = (
        /** @type {string} */ title,
        /** @type {string[]} */ lines,
      ) => lines.length && log(`\n${title}\n${lines.join("\n")}`);
      section(
        "Will look different, and cannot be kept:",
        of("none").map(
          (l) => `${show(l)}\n    why: ${l.keep?.none}. ${l.keep?.why}`,
        ),
      );
      section(
        "Has to change in this app's own code:",
        tasks.filter(mayShow).map((l) => `${show(l)}${where(l)}`),
      );
      section(
        "Only a person can keep:",
        of("manual").map(
          (l) =>
            `${show(l)}\n    do:  ${l.keep?.manual}${l.keep?.settledBy ? ` Nothing where the app keeps ${l.keep.settledBy}.` : ""}`,
        ),
      );
      section("`apply` keeps as it is:", of("recipe").map(show));
      section(
        "Nothing in this app to change for:",
        [...looks, ...tasks].some((l) => !mayShow(l))
          ? [
              `  ${[...looks, ...tasks]
                .filter((l) => !mayShow(l))
                .map((l) => l.id)
                .join(", ")}`,
            ]
          : [],
      );
      section(
        "Codemods to run first, in this order:",
        [...new Set(notes.flatMap((n) => n.codemods ?? []))].map(
          (id) => `  pnpm exec aurora-codemods --rule ${id} --write ${src}`,
        ),
      );
      section(
        "Generate again:",
        [...new Set(notes.flatMap((n) => n.regenerate ?? []))].map(
          (id) => `  ${id}${REGENERATE[id] ?? ""}`,
        ),
      );
      section("What else changed, behaviour first of all:", reading(prose));
      return 0;
    }
    case "apply": {
      const { from, looks, tasks, prose } = range();
      /** @type {Record_} */
      const next = { ...record, version, looks: { ...record?.looks } };
      /** @type {Look[]} */
      const lost = [];
      /** @type {Look[]} of parts the app does not show: one that comes later is new */
      const unused = [];
      const fresh = [...looks, ...tasks].filter((l) => !next.looks[l.id]);
      for (const l of fresh) {
        const way = wayToKeep(l);
        const idle = !mayShow(l);
        if (idle) unused.push(l);
        else if (way === "none") lost.push(l);
        next.looks[l.id] = {
          state: idle
            ? "taken"
            : { recipe: "kept", manual: "open", none: "taken" }[way],
        };
      }
      const answered = fresh.filter(
        (l) => next.looks[l.id]?.state === "open" && settled(l, next.looks),
      );
      for (const l of answered) next.looks[l.id] = { state: "settled" };
      const r = reconcile(next);
      write(r);
      const left = waiting(next, r.todo);
      log(
        `Aurora ${from} to ${version}: ${left.length ? "every old look a command can keep is" : "the old look is"} in place.`,
      );
      if (lost.length)
        log(
          `\nLooks different and cannot be kept:\n${lost.map((l) => `  ${l.id} (${l.keep?.none}): ${l.now}`).join("\n")}`,
        );
      if (unused.length)
        log(
          `\nNothing in this app to change for: ${unused.map((l) => l.id).join(", ")}`,
        );
      if (answered.length)
        log(
          `\nNothing to do, a look the app keeps answers it: ${answered.map((l) => `${l.id} (${l.keep?.settledBy})`).join(", ")}`,
        );
      if (record?.version === version && r.gaps.length)
        log(`\nPut right:\n${r.gaps.map((g) => `  ${g}`).join("\n")}`);
      if (prose.length)
        log(
          `\nWhat else changed, behaviour first of all:\n${reading(prose).join("\n")}`,
        );
      if (!left.length) return 0;
      log(`\nLeft for you:\n${left.map((x) => `  ${x}`).join("\n")}\n${DONE}`);
      return 1;
    }
    case "offers": {
      const held = all.filter((l) => record?.looks[l.id]?.state === "kept");
      if (values["json"]) log(JSON.stringify(held, null, 2));
      else if (!record)
        throw new Error(`no ${RECORD}: run aurora-upgrade apply first`);
      else if (!held.length) log("The app uses every new look.");
      else
        log(
          `Held back. A new look can ask something of the code around it: read \`aurora-upgrade show <id>\`, then \`take <id>\`:\n${held.map(show).join("\n")}`,
        );
      return 0;
    }
    case "show": {
      if (!ids.length) throw new Error("name at least one id or note");
      for (const word of ids) {
        const looks = matching(all, word);
        const slug = looks.length ? slugOf(word) : word;
        if (!entries.some((e) => e.slug === slug))
          throw new Error(`this version has no look or note "${word}"`);
        for (const l of looks) log(show(l));
        log(note(slug));
      }
      return 0;
    }
    case "take":
    case "keep":
    case "done": {
      const next = structuredClone(
        /** @type {Record_} */ (record ?? { looks: {} }),
      );
      // A look this version no longer knows: the person has seen to it.
      const gone =
        command === "done"
          ? ids.filter((i) => next.looks[i] && !known.has(i))
          : [];
      for (const id of gone) delete next.looks[id];
      const words =
        gone.length === ids.length && gone.length
          ? []
          : named(ids.filter((i) => !gone.includes(i)));
      const now = reconcile(structuredClone(next));
      /** @type {Set<string>} the notes of the looks taken */
      const asked = new Set();
      for (const { word, hits, one } of words) {
        let done = 0;
        for (const l of hits) {
          const is = /** @type {Record_["looks"][string]} */ (next.looks[l.id]);
          if (command === "take") {
            next.looks[l.id] = { state: "taken" };
            asked.add(slugOf(l.id));
            done++;
          } else if (command === "keep") {
            const way = wayToKeep(l);
            if (way === "none") {
              if (one)
                throw new Error(
                  `${l.id} cannot be kept (${l.keep?.none}): ${l.keep?.why}`,
                );
              log(`${l.id} cannot be kept (${l.keep?.none}): ${l.keep?.why}`);
              continue;
            }
            done++;
            if (is.state === "taken")
              next.looks[l.id] = { state: way === "recipe" ? "kept" : "open" };
          } else {
            const seen = now.todo
              .filter((t) => t.id === l.id)
              .map((t) => now.place(t.text));
            if (is.state === "open") next.looks[l.id] = { state: "settled" };
            else if (seen.length)
              next.looks[l.id] = { ...is, seen: [...(is.seen ?? []), ...seen] };
            else continue;
            done++;
          }
        }
        if (!done) throw new Error(`nothing of "${word}" waits for a person`);
      }
      const r = reconcile(next);
      write(r);
      for (const slug of asked) log(note(slug));
      // Only what this call is about: `check` lists the rest.
      const about = new Set(words.flatMap((w) => w.hits.map((l) => l.id)));
      const left = [
        ...waiting(
          {
            ...next,
            looks: Object.fromEntries(
              Object.entries(next.looks).filter(([id]) => about.has(id)),
            ),
          },
          r.todo.filter((t) => about.has(t.id)),
        ),
      ];
      const still =
        command === "take"
          ? words.flatMap((w) => w.hits.flatMap((l) => stillSet(l)))
          : [];
      if (still.length)
        log(`Still set by hand:\n${still.map((x) => `  ${x}`).join("\n")}`);
      const held =
        command === "take"
          ? heldBack(
              words.flatMap((w) => w.hits),
              next.looks,
            )
          : [];
      if (held.length)
        log(
          `May hold the new look back:\n${held.map((x) => `  ${x}`).join("\n")}`,
        );
      if (left.length)
        log(`Left for you:\n${left.map((x) => `  ${x}`).join("\n")}\n${DONE}`);
      return left.length || still.length || held.length ? 1 : 0;
    }
    case "check": {
      if (!record) {
        log(`no ${RECORD}: run aurora-upgrade apply --from <version>`);
        return 1;
      }
      const r = reconcile(record);
      const APPLY = "run: pnpm exec aurora-upgrade apply";
      const behind = [
        ...(record.version === version
          ? []
          : [`the record is at ${record.version}, Aurora at ${version}`]),
        ...r.gaps,
      ];
      const left = waiting(record, r.todo);
      const strange = Object.keys(record.looks).filter((id) => !known.has(id));
      if (behind.length) log(`${behind.join("\n")}\n${APPLY}`);
      if (left.length)
        log(
          `Waits for a person:\n${left.map((x) => `  ${x}`).join("\n")}\n${DONE}`,
        );
      const { files } = reaching();
      const able = tools && "compile" in tools ? tools : null;
      const built = existsSync(join(pkg, "dist"));
      const broken = able && built ? unbuildable(pkg, able, files) : [];
      if (able && !built)
        log("Did not try to build Aurora's parts: the package has no dist.");
      if (tools && !able)
        log(
          `Did not try to build Aurora's parts, the app's Svelte did not load: ${/** @type {{ missing: string }} */ (tools).missing}`,
        );
      if (broken.length)
        log(
          [
            `Svelte ${able?.version} with esrap ${able?.printer} cannot build these parts of Aurora${files ? ", and what shows one does not build either" : "; which of them the app uses could not be told"}:`,
            ...broken.map((b) => `  ${b.file}: ${b.why}`),
            "Did the lock file move svelte or esrap beside Aurora? Put them back where they were, or raise Svelte. If neither moved, the fault is the library's: report it.",
          ].join("\n"),
        );
      for (const id of strange)
        log(
          `${id}: Aurora ${version} knows no such look. Look at what it kept, then: pnpm exec aurora-upgrade done ${id}`,
        );
      if (behind.length || left.length || strange.length || broken.length)
        return 1;
      log(`aurora-upgrade: the app is at ${version}, every kept look in place`);
      return 0;
    }
    default:
      log(USAGE);
      return 2;
  }
}

const invoked = process.argv[1];
if (
  invoked &&
  statSync(invoked, { throwIfNoEntry: false }) &&
  realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))
) {
  const argv = process.argv.slice(2);
  // Only `check` builds anything; the compiler loads as a module, so it waits.
  const tools = argv.includes("check")
    ? await toolsOf(process.cwd())
    : undefined;
  // Not process.exit(): it would cut off what a pipe has not read yet.
  process.exitCode = main(argv, tools ? { tools } : {});
}
