/**
 * The part of an upgrade note a script reads: which components changed their
 * look, what it was and is, and how an app keeps what it had. It is one JSON
 * block at the end of `packages/svelte/upgrade-notes/<slug>.md`, fenced as
 * "```json aurora-entry", so a change has one file and one source. The
 * fields are explained in that directory's README.md.
 *
 * Pure functions, tested in scripts/upgrade-entries.test.ts.
 * scripts/ci/look-check.mjs asks for the block; `aurora-upgrade` reads it.
 */
/** The info string of the fence. */
export const FENCE_INFO = "json aurora-entry";

/** What a design document may describe, so that a change can point at it. */
export const TOPICS = [
  "buttons",
  "colour",
  "edges",
  "elevation",
  "fields",
  "forms",
  "layout",
  "lists",
  "motion",
  "navigation",
  "overlays",
  "status",
  "type",
];

/** Files an app generates from the library and has to write again. */
export const REGENERATE = ["brand-css", "message-pack"];

/** The only reasons to ship a new look that an app cannot turn back (R-KEEP-1). */
export const NO_KEEP = ["defect", "removed", "accessibility"];

/**
 * @typedef {{
 *   css?: string | string[],
 *   hooks?: string[],
 *   root?: Record<string, string>,
 *   prop?: { component: string, name: string, value: string, unless?: string[] },
 *   manual?: string,
 *   find?: string,
 *   settledBy?: string,
 *   settledUnless?: string,
 *   none?: string,
 *   why?: string,
 * }} Keep
 * @typedef {{
 *   components: string[],
 *   look: "changed" | "same",
 *   was?: string,
 *   now?: string,
 *   why?: string,
 *   keep?: Keep,
 *   story?: string,
 *   design?: string[],
 * }} Change
 * @typedef {{ find: string, what: string }} Task
 * @typedef {{ changes?: Change[], do?: Task[], codemods?: string[], regenerate?: string[], silent?: true, skills?: true }} Entry
 */

const BLOCK = /^```json aurora-entry[ \t]*\n([\s\S]*?)^```[ \t]*$/gm;
const BLOCK_AND_SPACE = new RegExp(`\\n*${BLOCK.source}\\n*`, "gm");
/** A fence that means to be the block and is not, or JSON at a note's end. */
const NEAR_BLOCK =
  /^[ \t]*(?:```|~~~)(?!json aurora-entry[ \t]*$)(?=.*aurora)(?=.*entry).*$|^[ \t]*(?:```|~~~)[ \t]*jsonc?[ \t]*\n(?:(?![ \t]*(?:```|~~~)).*\n)*[ \t]*(?:```|~~~)\s*(?![\s\S])/m;
/** A line that gives an app something to do. */
const WORK = /^\s*(?:[-*]\s*)?(?:Find|Decide|Do|Check|Decide\/Do)\b[^:\n]*:/m;
const VERSION_TEXT = /\bv?\d+\.\d+\.\d+\b/;

/** A note without its block, as people read it. */
export const withoutEntry = (/** @type {string} */ text) =>
  text.replace(BLOCK_AND_SPACE, "\n\n").trim();

/**
 * @param {unknown} v
 * @returns {v is Record<string, unknown>}
 */
const isRecord = (v) =>
  typeof v === "object" && v !== null && !Array.isArray(v);
/** @param {unknown} v */
const isText = (v) => typeof v === "string" && v.trim() !== "";
/**
 * @param {unknown} v
 * @param {readonly string[]} [of]
 */
const isList = (v, of) =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.every((x) => isText(x) && (!of || of.includes(x)));

/**
 * @param {Record<string, unknown>} o
 * @param {string[]} allowed
 */
const unknownKeys = (o, allowed) =>
  Object.keys(o).filter((k) => !allowed.includes(k));

/** A selector without what stands in its brackets. @param {string} s */
const withoutArguments = (s) => {
  let depth = 0;
  return [...s]
    .filter((c) => {
      if ("([".includes(c)) depth++;
      if (")]".includes(c)) return --depth === 0;
      return depth === 0 || (depth === 1 && "([".includes(c));
    })
    .join("");
};

/**
 * Why a text is not a list of style rules that can stand among others: a
 * quote or a bracket left open would swallow the recipes after it.
 * @param {string} css
 * @returns {string | null}
 */
export function cssProblem(css) {
  const text = css
    // A string or an address may hold what looks like a comment or a bracket.
    .replace(
      /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|url\([^"')]*\)|\/\*[\s\S]*?\*\//g,
      (all, text) => (text ? '""' : all.startsWith("/*") ? " " : "url()"),
    );
  if (/["']/.test(text.replace(/""/g, ""))) return "a string is not closed";
  if (text.includes("/*")) return "a comment is not closed";
  if (/\\[{}]/.test(text)) return "a brace is escaped";
  /** @type {{ at: boolean, has: number }[]} */
  const open = [];
  let part = "";
  /** @type {string[]} */
  const round = [];
  let rules = 0;
  const declaration = () => {
    const d = part.trim();
    part = "";
    if (!d) return null;
    const inside = open.at(-1);
    if (!inside) return `"${d}" stands outside a rule`;
    if (inside.at) return `"${d}" stands in an at-rule without a selector`;
    const m = /^(--[\w-]+|-?[a-z][a-z-]*)\s*:\s*(\S[\s\S]*)$/.exec(d);
    if (!m) return `"${d}" is no declaration`;
    if (/(^|\s)[a-z-]+\s*:/.test(withoutArguments(String(m[2]))))
      return `"${d}" misses a semicolon`;
    inside.has++;
    return null;
  };
  for (const c of text) {
    if (c === "(" || c === "[") {
      round.push(c === "(" ? ")" : "]");
      part += c;
    } else if (c === ")" || c === "]") {
      if (round.pop() !== c) return "a bracket closes that was not opened";
      part += c;
    } else if (round.length) {
      if ("{};".includes(c)) return "a bracket is not closed";
      part += c;
    } else if (c === "{") {
      const head = part.trim();
      part = "";
      if (!head) return "a rule has no selector";
      const at = head.startsWith("@");
      if (at && !/^@(media|supports|container)\s*\S/.test(head))
        return `"${head}": only @media, @supports and @container with a condition stand around rules`;
      if (
        !at &&
        !withoutArguments(head)
          .split(",")
          .every(
            (x) =>
              /^[.#[:*&>~+a-z]/i.test(x.trim()) &&
              !/:::|[.#:>~+]$/.test(x.trim()),
          )
      )
        return `"${head}" is no selector`;
      open.push({ at, has: 0 });
    } else if (c === "}") {
      const why = declaration();
      if (why) return why;
      const rule = open.pop();
      if (!rule) return "a brace closes that was not opened";
      if (!rule.has) return "a rule is empty";
      const around = open.at(-1);
      if (around) around.has++;
      rules++;
    } else if (c === ";") {
      if (!open.length && !part.trim())
        return "a semicolon stands after a rule";
      const why = declaration();
      if (why) return why;
    } else part += c;
  }
  if (round.length) return "a bracket is not closed";
  if (open.length) return "a brace is not closed";
  if (part.trim()) return `"${part.trim()}" stands outside a rule`;
  return rules ? null : "it has no rule";
}

/** A value that stays one attribute: plain text, or one whole expression. */
function isPropValue(/** @type {unknown} */ v) {
  if (typeof v !== "string" || !v.trim()) return false;
  if (!v.startsWith("{")) return !/["{}<>\n]/.test(v);
  let depth = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i] === "{") depth++;
    if (v[i] === "}" && --depth === 0 && i < v.length - 1) return false;
  }
  return depth === 0 && !/["'`<>\n]/.test(v);
}

/**
 * @param {unknown} keep
 * @returns {string[]}
 */
function keepProblems(keep) {
  if (!isRecord(keep))
    return [
      `has no "keep": say how an app keeps the look it has. Without a way back a look changes only where the old one was a defect, hard to access, or its part is gone: "keep": { "none": "${NO_KEEP.join('" | "')}", "why": "…" } (R-KEEP-1 in packages/svelte/CHARTER.md)`,
    ];
  /** @type {string[]} */
  const out = [];
  const odd = unknownKeys(keep, [
    "css",
    "hooks",
    "root",
    "prop",
    "manual",
    "find",
    "settledBy",
    "settledUnless",
    "none",
    "why",
  ]);
  if (odd.length) out.push(`keep: unknown ${odd.join(", ")}`);
  const ways = ["css", "root", "prop", "manual"].filter((k) => k in keep);
  if ("none" in keep) {
    if (!NO_KEEP.includes(String(keep["none"])))
      out.push(`keep.none is one of ${NO_KEEP.join(", ")}`);
    if (!isText(keep["why"])) out.push("keep.none needs a why");
    if (ways.length) out.push(`keep.none stands alone, not beside ${ways[0]}`);
    return out;
  }
  if (!ways.length) out.push("keep needs css, root, prop, manual or none");
  if (/!important|@layer/.test(JSON.stringify(keep["css"] ?? "")))
    out.push(
      "keep.css sets no layer and no !important: it stands beside the components' own CSS, under an app's classes",
    );
  if ("css" in keep) {
    const css = keep["css"];
    const why =
      typeof css === "string" || isList(css)
        ? cssProblem([css].flat().join("\n"))
        : "it is a text or a list of texts";
    if (why) out.push(`keep.css: ${why}`);
  }
  if ("hooks" in keep) {
    const css = [keep["css"] ?? ""].flat().join("\n");
    const sets = (/** @type {string} */ hook) =>
      css.split(/[{;]/).some((d) => d.split(":")[0]?.trim() === hook);
    if (
      !isList(keep["hooks"]) ||
      !(/** @type {string[]} */ (keep["hooks"]).every(sets))
    )
      out.push(
        "keep.hooks lists properties keep.css sets: those that stay out where an app sets them itself",
      );
  }
  if (
    "root" in keep &&
    !(
      isRecord(keep["root"]) &&
      Object.keys(keep["root"]).length &&
      Object.entries(keep["root"]).every(
        ([k, v]) => /^data-aurora-[a-z-]+$/.test(k) && isText(v),
      )
    )
  )
    out.push('keep.root is { "data-aurora-<name>": "<value>" }');
  const prop = keep["prop"];
  if (
    "prop" in keep &&
    !(
      isRecord(prop) &&
      /^[A-Z][\w.]*$/.test(String(prop["component"])) &&
      /^[a-z]\w*$/i.test(String(prop["name"])) &&
      isPropValue(prop["value"]) &&
      (!("unless" in prop) || isList(prop["unless"])) &&
      !unknownKeys(prop, ["component", "name", "value", "unless"]).length
    )
  )
    out.push('keep.prop is { "component", "name", "value", "unless"? }');
  if ("manual" in keep && !isText(keep["manual"]))
    out.push("keep.manual is a sentence that says what to do");
  for (const [name, beside] of [
    ["find", "manual"],
    ["settledUnless", "settledBy"],
  ]) {
    if (!name || !beside || !(name in keep)) continue;
    let fits = isText(keep[name]) && beside in keep;
    try {
      new RegExp(String(keep[name]));
    } catch {
      fits = false;
    }
    if (!fits)
      out.push(
        `keep.${name} goes with keep.${beside}: a regular expression that finds the places in an app`,
      );
  }
  if (
    "settledBy" in keep &&
    !("manual" in keep && /^[a-z\d-]+\.\d+$/.test(String(keep["settledBy"])))
  )
    out.push(
      "keep.settledBy goes with keep.manual: the id of the look that, kept, leaves nothing to do here",
    );
  return out;
}

/**
 * @param {unknown} task
 * @returns {string[]}
 */
function taskProblems(task) {
  if (!isRecord(task)) return ['is not { "find", "what" }'];
  /** @type {string[]} */
  const out = [];
  const odd = unknownKeys(task, ["find", "what"]);
  if (odd.length) out.push(`unknown ${odd.join(", ")}`);
  if (!isText(task["what"]))
    out.push('"what" is a sentence that says what to do at each place');
  let finds = isText(task["find"]);
  try {
    // One that matches nothing at all would ask every app.
    finds &&= !new RegExp(String(task["find"])).test("");
  } catch {
    finds = false;
  }
  if (!finds)
    out.push(
      '"find" is a regular expression for the places in an app that have to change',
    );
  return out;
}

/**
 * Why a parsed block is not an entry; empty when it is one.
 * @param {unknown} entry
 * @param {{ components?: ReadonlySet<string>, codemods?: ReadonlySet<string> }} [known]
 * @returns {string[]}
 */
export function entryProblems(entry, known = {}) {
  if (!isRecord(entry)) return ["the entry is not an object"];
  /** @type {string[]} */
  const out = [];
  const odd = unknownKeys(entry, [
    "changes",
    "do",
    "codemods",
    "regenerate",
    "silent",
    "skills",
  ]);
  if (odd.length) out.push(`unknown ${odd.join(", ")}`);
  if ("skills" in entry) {
    if (entry["skills"] !== true || Object.keys(entry).length > 1)
      out.push(
        '"skills" is true and stands alone: no part of the library changes, the note is about the installed skills',
      );
    return out;
  }
  const changes = entry["changes"];
  if (!("changes" in entry) && "do" in entry) {
    // A change of behaviour alone: no part of the library looks different.
  } else if (!Array.isArray(changes) || !changes.length)
    out.push('"changes" is not a list with at least one change');
  else
    changes.forEach((c, i) => {
      const fail = (/** @type {string} */ why) =>
        out.push(`change ${i + 1}: ${why}`);
      if (!isRecord(c)) return fail("is not an object");
      const extra = unknownKeys(c, [
        "components",
        "look",
        "was",
        "now",
        "why",
        "keep",
        "story",
        "design",
      ]);
      if (extra.length) fail(`unknown ${extra.join(", ")}`);
      const parts = c["components"];
      if (!isList(parts)) fail('"components" is not a list of folders');
      else
        for (const p of /** @type {string[]} */ (parts))
          if (known.components && !known.components.has(p))
            fail(`"${p}" is no component folder`);
      if (c["look"] === "same") {
        if (!isText(c["why"]))
          fail('look "same" needs a why: what changed that nobody sees');
        for (const k of ["was", "now", "keep"])
          if (k in c) fail(`look "same" has no ${k}`);
      } else if (c["look"] === "changed") {
        for (const k of ["was", "now"])
          if (!isText(c[k]) || String(c[k]).startsWith("<"))
            fail(`look "changed" needs "${k}", one sentence`);
        for (const p of keepProblems(c["keep"])) fail(p);
      } else fail('"look" is "changed" or "same"');
      if ("story" in c && !/^[a-z0-9-]+--[a-z0-9-]+$/.test(String(c["story"])))
        fail('"story" is a story id');
      if ("design" in c && !isList(c["design"], TOPICS))
        fail(`"design" takes ${TOPICS.join(", ")}`);
    });
  if ("do" in entry) {
    const tasks = entry["do"];
    if (!Array.isArray(tasks) || !tasks.length)
      out.push('"do" is not a list with at least one { "find", "what" }');
    else
      tasks.forEach((t, i) => {
        for (const why of taskProblems(t)) out.push(`do ${i + 1}: ${why}`);
      });
  }
  if ("codemods" in entry) {
    if (!isList(entry["codemods"])) out.push('"codemods" is not a list');
    else
      for (const id of /** @type {string[]} */ (entry["codemods"]))
        if (known.codemods && !known.codemods.has(id))
          out.push(`no codemod "${id}"`);
  }
  if ("regenerate" in entry && !isList(entry["regenerate"], REGENERATE))
    out.push(`"regenerate" takes ${REGENERATE.join(", ")}`);
  if (
    "silent" in entry &&
    (entry["silent"] !== true ||
      "codemods" in entry ||
      "do" in entry ||
      "regenerate" in entry ||
      (Array.isArray(changes) && changes.some((c) => c?.look !== "same")))
  )
    out.push(
      '"silent" is true, and only where every look is the same and an app runs nothing',
    );
  if (VERSION_TEXT.test(JSON.stringify(entry)))
    out.push("names a version; the tag decides the version");
  return out;
}

/**
 * The entry of one note, or null when it has no block.
 * @param {string} text
 * @param {Parameters<typeof entryProblems>[1]} [known]
 * @returns {{ entry: Entry | null, problems: string[] }}
 */
export function parseEntry(text, known) {
  const plain = text.replace(/\r\n/g, "\n");
  const blocks = [...plain.matchAll(BLOCK)];
  if (NEAR_BLOCK.test(withoutEntry(plain)))
    return {
      entry: null,
      problems: [
        `has a fence that looks like the machine-readable block and is not: it starts with \`\`\`${FENCE_INFO}`,
      ],
    };
  if (!blocks.length) return { entry: null, problems: [] };
  if (blocks.length > 1)
    return { entry: null, problems: ["has more than one aurora-entry block"] };
  /** @type {unknown} */
  let entry;
  try {
    entry = JSON.parse(/** @type {string} */ (blocks[0]?.[1]));
  } catch (e) {
    return {
      entry: null,
      problems: [`the block is not JSON: ${/** @type {Error} */ (e).message}`],
    };
  }
  const problems = entryProblems(entry, known);
  if (isRecord(entry) && entry["silent"] && WORK.test(withoutEntry(plain)))
    problems.push(
      '"silent" hides the note from apps, but its text gives them something to do',
    );
  return {
    entry: problems.length ? null : /** @type {Entry} */ (entry),
    problems,
  };
}

/**
 * Whether a note is kept from what apps read. Its author says so: a change of
 * behaviour can leave every look the same and still ask something of an app.
 */
export const isSilent = (/** @type {Entry | null | undefined} */ entry) =>
  entry?.silent === true;
