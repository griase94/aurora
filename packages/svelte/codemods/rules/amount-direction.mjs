/**
 * AmountField and SignCaption name the direction of the money in English. Rewrites
 * `type="ausgabe"` to `direction="out"`, `einnahme` to `in`, `spende` to `gift` and
 * `neutral` to `neutral` on both. An `<AmountField>` without a `type` was an expense and is
 * neutral now, so it gets `direction="out"` and looks as before. The word handed to
 * `signCaptionText("ausgabe")` changes the same way, in scripts too.
 *
 * Reports what needs a person: a `type={…}` whose value only the app knows (it keeps working,
 * as a deprecated alias), and an `<AmountField>` that spreads props, which may bring a `type`,
 * or whose tag a template string puts together.
 * A tag that names a `direction` is done. A component the file imports from a `.svelte` file
 * outside `hero-field` is the app's own and is left alone.
 */

/** @type {Record<string, string>} */
const DIRECTIONS = {
  ausgabe: "out",
  einnahme: "in",
  spende: "gift",
  neutral: "neutral",
};

/** @typedef {{ name: string, value: string | null, start: number, end: number }} Attribute */

/** The index after the string that opens at `at`; a stray quote is one character. */
function stringEnd(/** @type {string} */ text, /** @type {number} */ at) {
  const quote = text[at];
  for (let i = at + 1; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === quote) return i + 1;
    else if (text[i] === "\n" && quote !== "`") break;
  }
  return at + 1;
}

/** The index after the brace that closes the one at `at`, strings skipped; -1 when none does. */
function braceEnd(/** @type {string} */ text, /** @type {number} */ at) {
  let depth = 0;
  for (let i = at; i < text.length; ) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      i = stringEnd(text, i);
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
    i++;
  }
  return -1;
}

/**
 * The attributes of the opening tag whose name ends at `at`; null when the tag does not close.
 * A shorthand `{type}` has the name and its braces as the value, a spread the name `...`.
 */
function attributes(/** @type {string} */ text, /** @type {number} */ at) {
  /** @type {Attribute[]} */
  const out = [];
  let i = at;
  while (i < text.length) {
    const c = /** @type {string} */ (text[i]);
    if (c === ">") return out;
    if (c === "{") {
      const end = braceEnd(text, i);
      if (end < 0) return null;
      const value = text.slice(i, end);
      const inner = value.slice(1, -1).trim();
      out.push({
        name: inner.startsWith("...") ? "..." : inner,
        value,
        start: i,
        end,
      });
      i = end;
      continue;
    }
    const name = /^[^\s=>{}/"']+/.exec(text.slice(i, i + 200))?.[0];
    if (!name) {
      i++;
      continue;
    }
    const start = i;
    i += name.length;
    /** @type {string | null} */
    let value = null;
    if (text[i] === "=") {
      const from = ++i;
      const open = text[i];
      if (open === "{") i = braceEnd(text, i);
      else if (open === '"' || open === "'") {
        const close = text.indexOf(open, i + 1);
        i = close < 0 ? -1 : close + 1;
      } else i += /^[^\s>]*/.exec(text.slice(i))?.[0].length ?? 0;
      if (i < 0) return null;
      value = text.slice(from, i);
    }
    out.push({ name, value, start, end: i });
  }
  return null;
}

/** The word a value spells out (`"x"`, `{"x"}`, `x`), or null for an expression. */
function literal(/** @type {string | null} */ value) {
  if (value === null) return null;
  const text = /^\{([\s\S]*)\}$/.exec(value)?.[1]?.trim() ?? value;
  const quoted = /^(["'`])([\w-]*)\1$/.exec(text);
  if (quoted) return /** @type {string} */ (quoted[2]);
  return !value.startsWith("{") && /^[\w-]+$/.test(value) ? value : null;
}

/** The 1-based line of `index` in `text`. */
function lineOf(/** @type {string} */ text, /** @type {number} */ index) {
  return text.slice(0, index).split("\n").length;
}

/** Whether the file imports `name` as its own component, not as Aurora's. */
function isOwn(/** @type {string} */ text, /** @type {string} */ name) {
  const from = new RegExp(
    `\\bimport\\s+${name}\\s*(?:,[^;'"]*)?\\bfrom\\s*["']([^"']+)["']`,
  ).exec(text)?.[1];
  return from !== undefined && !from.includes("hero-field");
}

/** The word in `signCaptionText("…")`, in a script or in markup. */
function renameCalls(/** @type {string} */ text) {
  return text.replace(
    /(\bsignCaptionText\(\s*)(["'])(ausgabe|einnahme|spende)\2/g,
    (_all, call, quote, word) => `${call}${quote}${DIRECTIONS[word]}${quote}`,
  );
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "amount-direction",
  description:
    "Renames AmountField's and SignCaption's type to direction (ausgabe → out, einnahme → in, spende → gift; signCaptionText too) and gives an AmountField without one direction=\"out\", its old default; reports a type={…} and a spread.",
  files: "**/*.{svelte,ts,js}",
  apply(text, path = "") {
    /** @type {string[]} */
    const manual = [];
    if (!path.endsWith(".svelte")) return { text: renameCalls(text), manual };
    const own = new Set(
      ["AmountField", "SignCaption"].filter((name) => isOwn(text, name)),
    );
    let out = "";
    let done = 0;
    for (const m of text.matchAll(/<(AmountField|SignCaption)(?=[\s/>])/g)) {
      const name = /** @type {string} */ (m[1]);
      if (own.has(name) || m.index < done) continue;
      const at = m.index + m[0].length;
      const found = attributes(text, at);
      if (!found || found.some((a) => a.name === "direction")) continue;
      const where = `line ${lineOf(text, m.index)}`;
      const type = found.find((a) => a.name === "type");
      if (type) {
        const word = literal(type.value);
        const direction = word === null ? undefined : DIRECTIONS[word];
        if (!direction) {
          manual.push(
            `${where}: <${name}> takes its type from an expression: pass direction instead and map the value (ausgabe → out, einnahme → in, spende → gift); type keeps working until then`,
          );
          continue;
        }
        out += `${text.slice(done, type.start)}direction="${direction}"`;
        done = type.end;
      } else if (name === "AmountField") {
        if (found.some((a) => a.name === "...")) {
          manual.push(
            `${where}: <AmountField> spreads its props: without a type or a direction in them it was an expense and is neutral now; add direction="out" there to keep the look`,
          );
          continue;
        }
        if (found.some((a) => a.name.endsWith("$"))) {
          manual.push(
            `${where}: this <AmountField> is put together in a string: without a type it was an expense and is neutral now; add direction="out" to keep the look`,
          );
          continue;
        }
        // On a line of its own where the attributes stand on lines of their own.
        const space = /^\s*\n\s*(?=[^\s/>])/.exec(text.slice(at))?.[0] ?? " ";
        out += `${text.slice(done, at)}${space}direction="out"`;
        done = at;
      }
    }
    return { text: renameCalls(out + text.slice(done)), manual };
  },
};

export default rule;
