/**
 * AmountField and SignCaption name the direction of the money in English. Rewrites
 * `type="ausgabe"` to `direction="out"`, `einnahme` to `in`, `spende` to `gift` and
 * `neutral` to `neutral` on both. An `<AmountField>` without a `type` was an expense and is
 * neutral now, so it gets `direction="out"` and looks as before. The word handed to
 * `signCaptionText("ausgabe")` changes the same way, in scripts too.
 *
 * Only what the file imports from `<aurora>/hero-field` is rewritten (`<aurora>` is
 * `@aurora/svelte` or a published `@<scope>/aurora-svelte`), under the name the file gives it:
 * `AmountField as Money`, `Hero.AmountField`.
 *
 * Reports what needs a person: a `type={…}` whose value only the app knows (it keeps working,
 * as a deprecated alias), a spread that may bring a `type`, a tag inside a string, a tag this
 * rule cannot read, and one of these names from another module, which may re-export Aurora's.
 * A tag that names a `direction` is done. A component imported from a `.svelte` file of the app
 * is its own and is left alone, as are HTML comments.
 */

/** @type {Record<string, string>} */
const DIRECTIONS = {
  ausgabe: "out",
  einnahme: "in",
  spende: "gift",
  neutral: "neutral",
};
const WORDS = "ausgabe → out, einnahme → in, spende → gift";

const EXPORTS = ["AmountField", "SignCaption", "signCaptionText"];
const LIBRARY =
  /^(?:@aurora\/svelte|@[\w.-]+\/aurora-svelte)\/hero-field(?:\/|$)/;
const IMPORT =
  /(?<=^|[;>])[ \t]*import\s+([^;'"]*?)\s*\bfrom\s*["']([^"']+)["']/gm;
const TAG = /<([A-Za-z_$][\w$:-]*(?:\.[\w$]+)*)(?=[\s/>])/g;
const CALL =
  /(?<![\w$.])([\w$]+(?:\.[\w$]+)?)\(\s*(["'])(ausgabe|einnahme|spende)\2/g;
const REGEX = /\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\//y;

/** @typedef {{ name: string, value: string | null, start: number, end: number }} Attribute */
/** @typedef {{ list: Attribute[], end: number }} Tag */
/** @typedef {{ name: string, source: string | undefined }} Origin */

/** The index after the string that opens at `at`; a stray quote is one character. */
function stringEnd(/** @type {string} */ text, /** @type {number} */ at) {
  const quote = text[at];
  for (let i = at + 1; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === quote) return i + 1;
    else if (quote === "`" && text.startsWith("${", i)) {
      const end = braceEnd(text, i + 1);
      if (end < 0) break;
      i = end - 1;
    } else if (text[i] === "\n" && quote !== "`") break;
  }
  return at + 1;
}

/** The index after the `//` or block comment at `at`; `at` when there is none. */
function commentEnd(/** @type {string} */ text, /** @type {number} */ at) {
  const line = text.startsWith("//", at);
  if (!line && !text.startsWith("/*", at)) return at;
  const end = text.indexOf(line ? "\n" : "*/", at + 2);
  return end < 0 ? text.length : line ? end : end + 2;
}

/**
 * The index after the brace that closes the one at `at`; -1 when none does. Braces in strings,
 * comments and regular expressions do not count.
 * @returns {number}
 */
function braceEnd(/** @type {string} */ text, /** @type {number} */ at) {
  let depth = 0;
  let before = "";
  for (let i = at; i < text.length; ) {
    const c = /** @type {string} */ (text[i]);
    const comment = commentEnd(text, i);
    if (comment > i) {
      i = comment;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") i = stringEnd(text, i);
    else if (c === "/" && before && "(,=:[!&|?;>".includes(before)) {
      // After one of these a slash opens a regular expression, it does not divide.
      REGEX.lastIndex = i;
      i += REGEX.exec(text)?.[0].length ?? 1;
    } else {
      if (c === "{") depth++;
      else if (c === "}" && --depth === 0) return i + 1;
      i++;
    }
    if (c.trim()) before = c;
  }
  return -1;
}

/** The index after the quoted attribute value at `at`, which may hold `{…}`; -1 when it is open. */
function quotedEnd(/** @type {string} */ text, /** @type {number} */ at) {
  for (let i = at + 1; i < text.length; i++) {
    if (text[i] === text[at]) return i + 1;
    if (text[i] !== "{") continue;
    const end = braceEnd(text, i);
    if (end < 0) return -1;
    i = end - 1;
  }
  return -1;
}

/**
 * The attributes of the opening tag whose name ends at `at`, and where the tag ends; null when
 * it cannot be read. A shorthand `{type}` has the name and its braces as the value, a spread
 * the name `...`.
 * @returns {Tag | null}
 */
function readTag(/** @type {string} */ text, /** @type {number} */ at) {
  /** @type {Attribute[]} */
  const list = [];
  let i = at;
  while (i < text.length) {
    const c = /** @type {string} */ (text[i]);
    if (c === ">") return { list, end: i + 1 };
    const comment = commentEnd(text, i);
    if (comment > i) {
      i = comment;
      continue;
    }
    const start = i;
    if (c === "{") {
      i = braceEnd(text, i);
      if (i < 0) return null;
      const value = text.slice(start, i);
      const inner = value
        .slice(1, -1)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .trim();
      const name = inner.startsWith("...") ? "..." : inner;
      list.push({ name, value, start, end: i });
      continue;
    }
    const name = /^[^\s=>{}/"']+/.exec(text.slice(i, i + 200))?.[0];
    if (!name) {
      i++;
      continue;
    }
    i += name.length;
    /** @type {string | null} */
    let value = null;
    if (text[i] === "=") {
      const from = ++i;
      if (text[i] === "{") i = braceEnd(text, i);
      else if (text[i] === '"' || text[i] === "'") i = quotedEnd(text, i);
      else i += /^[^\s>]*/.exec(text.slice(i))?.[0].length ?? 0;
      if (i < 0) return null;
      value = text.slice(from, i);
    }
    list.push({ name, value, start, end: i });
  }
  return null;
}

/**
 * The opening tags of a component's markup by where they start, and its HTML comments. What
 * looks like a tag and is neither stands in a script, an expression or an attribute: a string.
 */
function readMarkup(/** @type {string} */ text) {
  /** @type {Map<number, Tag | null>} */
  const tags = new Map();
  /** @type {[number, number][]} */
  const comments = [];
  const next = /<!--|\{|<([A-Za-z][^\s/>]*)/g;
  for (let m = next.exec(text); m; m = next.exec(text)) {
    let end = next.lastIndex;
    if (m[0] === "<!--") {
      const close = text.indexOf("-->", end);
      end = close < 0 ? text.length : close + 3;
      comments.push([m.index, end]);
    } else if (m[0] === "{") {
      end = Math.max(end, braceEnd(text, m.index));
    } else {
      const tag = readTag(text, end);
      tags.set(m.index, tag);
      end = tag?.end ?? end;
      if (m[1] === "script" || m[1] === "style") {
        const close = text.indexOf(`</${m[1]}`, end);
        end = close < 0 ? text.length : close;
      }
    }
    next.lastIndex = end;
  }
  return { tags, comments };
}

/**
 * Looks up a name as the file writes it: which export it is, and the module it comes from.
 * Undefined for everything this rule has no business with.
 */
function originsOf(/** @type {string} */ text) {
  /** @type {Map<string, Origin | null>} null: the app's own */
  const names = new Map();
  /** @type {Map<string, string>} */
  const modules = new Map();
  for (const m of text.matchAll(IMPORT)) {
    const clause = /** @type {string} */ (m[1]);
    const source = /** @type {string} */ (m[2]);
    const named = /\{([^}]*)\}/.exec(clause)?.[1] ?? "";
    for (const part of named.split(",")) {
      const [name = "", local = name] = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/);
      names.set(local, EXPORTS.includes(name) ? { name, source } : null);
      modules.set(local, source);
    }
    const space = /\*\s+as\s+([\w$]+)/.exec(clause)?.[1];
    if (space) modules.set(space, source);
    const own = /^(?!type\s+[{*])([\w$]+)/.exec(clause)?.[1];
    if (!own) continue;
    // The default export of a `.svelte` file is that component, whatever the file calls it.
    const file = /([^/]+)\.svelte$/.exec(source)?.[1];
    const name = LIBRARY.test(source) ? file : file ? undefined : own;
    names.set(own, name && EXPORTS.includes(name) ? { name, source } : null);
  }
  return (/** @type {string} */ written) => {
    if (names.has(written)) return names.get(written) ?? undefined;
    const [first = "", last] = written.split(".");
    const name = last ?? first;
    return EXPORTS.includes(name)
      ? { name, source: last ? modules.get(first) : undefined }
      : undefined;
  };
}

/** The word a value spells out (`"x"`, `{"x"}`, `x`), or null for an expression. */
function literal(/** @type {string | null} */ value) {
  if (value === null) return null;
  const text = /^\{([\s\S]*)\}$/.exec(value)?.[1]?.trim() ?? value;
  const quoted = /^(["'`])([\w-]*)\1$/.exec(text);
  if (quoted) return /** @type {string} */ (quoted[2]);
  return !value.startsWith("{") && /^[\w-]+$/.test(value) ? value : null;
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "amount-direction",
  description:
    "Renames AmountField's and SignCaption's type to direction (ausgabe → out, einnahme → in, spende → gift; signCaptionText too) and gives an AmountField without one direction=\"out\", its old default; reports a type={…}, a spread, a tag in a string and a component that is not imported from the library.",
  files: "**/*.{svelte,ts,js}",
  apply(text, path = "") {
    /** @type {{ at: number, note: string }[]} */
    const notes = [];
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];
    const originOf = originsOf(text);
    const { tags, comments } = path.endsWith(".svelte")
      ? readMarkup(text)
      : { tags: new Map(), comments: [] };

    for (const m of text.matchAll(TAG)) {
      const written = /** @type {string} */ (m[1]);
      const origin = originOf(written);
      if (!origin || origin.name === "signCaptionText") continue;
      const start = m.index;
      if (comments.some(([from, to]) => from < start && start < to)) continue;
      const inMarkup = tags.has(start);
      // In a script: a type argument (`Props<AmountField>`) or a line of a comment.
      const line = text.slice(text.lastIndexOf("\n", start) + 1, start);
      if (!inMarkup && /[\w$]$|^\s*(?:\/\/|\/?\*)/.test(line)) continue;

      const at = start + m[0].length;
      const found = (inMarkup ? tags.get(start) : readTag(text, at))?.list;
      const type = found?.find((a) => a.name === "type");
      const isAmount = origin.name === "AmountField";
      if (found?.some((a) => a.name === "direction")) continue;
      if (found && !type && !isAmount) continue;

      const flag = (/** @type {string} */ note) =>
        notes.push({ at: start, note });
      const byHand = `type is direction now (${WORDS})${isAmount ? '; without a type it was an expense and is neutral now, so add direction="out" to keep the look' : ""}`;
      if (!inMarkup) {
        flag(`<${written}> stands in a string: ${byHand}`);
        continue;
      }
      if (!origin.source || !LIBRARY.test(origin.source)) {
        flag(
          `<${written}> is not imported from the library (${origin.source ? `"${origin.source}"` : "no import found"}) and is left as it is; if it is Aurora's, ${byHand}`,
        );
        continue;
      }
      if (!found) {
        flag(`the tag <${written}> cannot be read: ${byHand}`);
        continue;
      }
      if (type) {
        const direction = DIRECTIONS[literal(type.value) ?? ""];
        if (!direction)
          flag(
            `<${written}> takes its type from an expression: pass direction instead and map the value (${WORDS}); type keeps working until then${isAmount ? ", but undefined was an expense and is neutral now: map it to out" : ""}`,
          );
        else if (found.some((a) => a.name === "..." && a.start > type.start))
          flag(
            `<${written}> spreads props after its type: a type in them wins over it, but would lose to a direction; rename both to direction (${WORDS})`,
          );
        else
          edits.push({
            start: type.start,
            end: type.end,
            to: `direction="${direction}"`,
          });
      } else if (found.some((a) => a.name === "..."))
        flag(
          `<${written}> spreads its props: without a type or a direction in them, or with an undefined type, it was an expense and is neutral now; add direction="out" there to keep the look`,
        );
      else {
        // On a line of its own where the attributes stand on lines of their own.
        const space = /^\s*\n\s*(?=[^\s/>])/.exec(text.slice(at))?.[0] ?? " ";
        edits.push({ start: at, end: at, to: `${space}direction="out"` });
      }
    }

    for (const m of text.matchAll(CALL)) {
      const written = /** @type {string} */ (m[1]);
      const word = /** @type {string} */ (m[3]);
      const origin = originOf(written);
      if (origin?.name !== "signCaptionText") continue;
      const end = m.index + m[0].length - 1;
      if (origin.source && LIBRARY.test(origin.source))
        edits.push({
          start: end - word.length,
          end,
          to: /** @type {string} */ (DIRECTIONS[word]),
        });
      else
        notes.push({
          at: m.index,
          note: `${written}("${word}") is not imported from the library and is left as it is; if it is Aurora's, pass "${DIRECTIONS[word]}"`,
        });
    }

    let out = text;
    for (const e of edits.sort((a, b) => b.start - a.start))
      out = out.slice(0, e.start) + e.to + out.slice(e.end);
    const lineOf = (/** @type {number} */ at) =>
      text.slice(0, at).split("\n").length;
    return {
      text: out,
      manual: notes
        .sort((a, b) => a.at - b.at)
        .map((n) => `line ${lineOf(n.at)}: ${n.note}`),
    };
  },
};

export default rule;
