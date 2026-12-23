/**
 * Moves Checkbox callers to the shared names. Plain Node, no dependencies.
 *
 * On every `<Checkbox>` that the file imports from `<aurora>/checkbox` (`@aurora/svelte` or a
 * published `@<scope>/aurora-svelte`; renamed and namespace imports too), in this order:
 *   `class` becomes `boxProps={{ class: ... }}`: it styled the drawn box, now it styles the
 *     whole control;
 *   `labelClass` becomes `class`;
 *   `contentClass` becomes `labelProps={{ class: ... }}`.
 * A string, an expression, the shorthand `{labelClass}` and a text with `{...}` in it all move.
 *
 * `class` means one thing before the rule and another after it, so a second run must know which
 * one it reads. A tag speaks the new names when it carries `boxProps`, `labelProps`, `invalid`,
 * `description` or `size="lg"` / `"xl"`: its `class` stays. Where `labelClass` became the only
 * name on a tag, nothing on the tag tells, so the rule writes one comment above the import:
 *   // aurora-codemods choice-controls/checkbox: class styles the whole control
 * In a file with that comment no `class` moves. Put it into a file by hand to say the same.
 * A lone `class` in a file without the comment is taken for the old one, moved, and reported:
 * only a person knows whether it was written after the change.
 *
 * Reported and left as written: a tag with a spread that may carry one of the names, a tag that
 * has both `labelClass` and a new `class`, or both `contentClass` and `labelProps`, a `class`
 * beside `contentClass` in a file with the comment, and a class text with an HTML entity.
 *
 * Known gaps: a props object in a script (`render(Checkbox, { props: { labelClass } })`) and a
 * wrapper component that takes the names on are not found. Scripts, styles and commented-out
 * markup are skipped. Every note counts lines in the file as it was before the rewrite.
 */

const MARK =
  "// aurora-codemods choice-controls/checkbox: class styles the whole control";
const MARKED = /aurora-codemods choice-controls\/checkbox\b/;
const OLD = ["class", "labelClass", "contentClass"];
const NEW = new Set(["boxProps", "labelProps", "invalid", "description"]);
const SOURCE =
  /^(?:@aurora\/svelte|@[\w.-]+\/aurora-svelte)\/checkbox(?:\/index(?:\.[jt]s)?)?$/;

/** The 1-based line of `index` in `text`. */
function lineOf(/** @type {string} */ text, /** @type {number} */ index) {
  return text.slice(0, index).split("\n").length;
}

/** A piece of text as spaces, so every index stays where it was. */
const blank = (/** @type {string} */ s) => s.replace(/[^\n]/g, " ");

/** Index after the quote that closes the string at `i`; a template's `${}` is skipped whole. */
function closeQuote(/** @type {string} */ s, /** @type {number} */ i) {
  const quote = s[i];
  for (let k = i + 1; k < s.length; k++) {
    if (s[k] === "\\") k++;
    else if (s[k] === quote) return k + 1;
    else if (quote === "`" && s[k] === "$" && s[k + 1] === "{")
      k = closeBrace(s, k + 1) - 1;
  }
  return s.length;
}

/** Index after the `}` that closes the `{` at `i`; strings and comments are skipped. */
function closeBrace(/** @type {string} */ s, /** @type {number} */ i) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'" || c === "`") k = closeQuote(s, k) - 1;
    else if (c === "/" && s[k + 1] === "*") {
      const end = s.indexOf("*/", k + 2);
      k = end < 0 ? s.length : end + 1;
    } else if (c === "/" && s[k + 1] === "/") {
      const end = s.indexOf("\n", k);
      k = end < 0 ? s.length : end;
    } else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return k + 1;
  }
  return s.length;
}

/**
 * The attributes of the opening tag whose name ends at `i`, or null when the rule cannot read it.
 * @returns {{ start: number, end: number, name: string|null, value: string|null }[] | null}
 */
function attributes(/** @type {string} */ s, /** @type {number} */ i) {
  const attrs = [];
  while (i < s.length) {
    while (/\s/.test(s[i] ?? "")) i++;
    if (s[i] === ">" || (s[i] === "/" && s[i + 1] === ">")) return attrs;
    const start = i;
    if (s[i] === "{") {
      i = closeBrace(s, i);
      attrs.push({ start, end: i, name: null, value: s.slice(start, i) });
      continue;
    }
    const name = /^[^\s=>/{"']+/.exec(s.slice(i))?.[0];
    if (!name) return null;
    i += name.length;
    let value = null;
    if (s[i] === "=") {
      const from = ++i;
      const quote = s[i];
      if (quote === '"' || quote === "'") {
        i++;
        while (i < s.length && s[i] !== quote)
          i = s[i] === "{" ? closeBrace(s, i) : i + 1;
        i++;
      } else if (quote === "{") i = closeBrace(s, i);
      else while (i < s.length && !/[\s>]/.test(s[i])) i++;
      value = s.slice(from, i);
    }
    attrs.push({ start, end: i, name, value });
  }
  return null;
}

/** An expression that reads the same inside other code: a trailing `//` comment gets its line end. */
const contained = (/** @type {string} */ x) =>
  /\/\/[^\n]*$/.test(x.trim()) ? `${x.trim()}\n` : x.trim();

/**
 * An attribute's value as a script expression, or null when it is not a plain class text.
 * A text with `{x}` in it becomes a template literal, where an empty `x` still adds nothing.
 */
function expression(/** @type {string | null} */ value) {
  if (value === null) return null;
  if (value.startsWith("{")) return contained(value.slice(1, -1));
  const text = /^["']/.test(value) ? value.slice(1, -1) : value;
  /** @type {{ text: string, code: boolean }[]} */
  const parts = [];
  for (let i = 0; i < text.length; ) {
    const code = text[i] === "{";
    let end = code ? closeBrace(text, i) : text.indexOf("{", i);
    if (end < 0) end = text.length;
    parts.push({ text: text.slice(i, end), code });
    i = end;
  }
  // `&amp;` is one character in markup and five in a script.
  if (parts.some((p) => !p.code && /&(?:#|\w+;)/.test(p.text))) return null;
  if (parts.length === 1 && parts[0].code)
    return contained(parts[0].text.slice(1, -1));
  if (parts.every((p) => !p.code) && !text.includes("\n"))
    return JSON.stringify(text);
  const body = parts.map((p) => {
    if (!p.code) return p.text.replace(/[\\`]|\$(?=\{)/g, "\\$&");
    const x = contained(p.text.slice(1, -1));
    // Two literals to choose from are never empty.
    if (/^[^?:]+\?\s*(["'])[^"'\\]*\1\s*:\s*(["'])[^"'\\]*\2$/.test(x))
      return `\${${x}}`;
    return /^[\w$.]+$/.test(x) ? `\${${x} ?? ""}` : `\${(${x}) ?? ""}`;
  });
  return `\`${body.join("")}\``;
}

/** Whether a spread may carry one of the old names: all but an object literal without them. */
function mayCarry(/** @type {string} */ spread) {
  const x = spread.replace(/^\{\s*\.\.\.\s*|\s*\}$/g, "");
  return (
    !x.startsWith("{") ||
    !x.endsWith("}") ||
    x.includes("...") ||
    /[[\]]/.test(x) ||
    OLD.some((n) => new RegExp(`\\b${n}\\b`).test(x))
  );
}

/** The local names of Checkbox in this file, and where the first import of it starts. */
function imports(/** @type {string} */ script) {
  // Comments could stand inside the braces of an import.
  const code = script.replace(
    /\/\*[\s\S]*?\*\/|(?<=^|[\s,{;])\/\/[^\n]*/g,
    blank,
  );
  /** @type {string[]} */
  const names = [];
  let at = -1;
  for (const m of code.matchAll(
    /\bimport\s+(?!type\s*[{*])([\w$*\s{},]+?)\s*from\s*["']([^"']+)["']/g,
  )) {
    if (!SOURCE.test(m[2])) continue;
    const before = names.length;
    const all = /\*\s*as\s+([\w$]+)/.exec(m[1]);
    if (all) names.push(`${all[1]}.Checkbox`);
    for (const part of (/\{([^}]*)\}/.exec(m[1])?.[1] ?? "").split(",")) {
      const one = /^Checkbox(?:\s+as\s+([\w$]+))?$/.exec(part.trim());
      if (one) names.push(one[1] ?? "Checkbox");
    }
    if (at < 0 && names.length > before) at = m.index;
  }
  return { names, at };
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "choice-controls",
  description:
    "Moves Checkbox's class to boxProps, labelClass to class and contentClass to labelProps, in that order; reports spreads and places that carry both names.",
  files: "**/*.svelte",
  apply(text) {
    const markup = text.replace(
      /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/g,
      blank,
    );
    // The scripts alone: an example in the markup imports nothing.
    let script = "";
    let from = 0;
    for (const m of text
      .replace(/<!--[\s\S]*?-->/g, blank)
      .matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/g)) {
      const open = m[0].indexOf(">") + 1;
      script +=
        blank(text.slice(from, m.index + open)) +
        text.slice(m.index + open, m.index + m[0].length);
      from = m.index + m[0].length;
    }
    const { names, at } = imports(script);
    if (!names.length) return { text, manual: [] };

    const marked = MARKED.test(text);
    let needsMark = false;
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];
    /** @type {{ at: number, note: string }[]} */
    const notes = [];
    const tags = new RegExp(
      `<(?:${names.map((n) => n.replace(/[$.]/g, "\\$&")).join("|")})(?=[\\s/>])`,
      "g",
    );
    for (const m of markup.matchAll(tags)) {
      const flag = (/** @type {string} */ note) =>
        notes.push({ at: m.index, note });
      const attrs = attributes(text, m.index + m[0].length);
      if (!attrs) {
        flag("this Checkbox tag cannot be read: move its class names by hand");
        continue;
      }
      /** The attribute of that name, `{name}` included. */
      const get = (/** @type {string} */ name) => {
        const a = attrs.find(
          (x) =>
            x.name === name ||
            (x.name === null && (x.value ?? "").slice(1, -1).trim() === name),
        );
        return a && { ...a, value: a.name ? a.value : `{${name}}` };
      };
      const [box, root, body] = OLD.map(get);
      const speaksNew =
        [...NEW].some(get) ||
        /^(?:["']?(?:lg|xl)["']?|\{\s*["'](?:lg|xl)["']\s*\})$/.test(
          get("size")?.value ?? "",
        );
      const moved = marked || speaksNew;

      const spread = attrs.some(
        (a) =>
          a.name === null &&
          /^\{\s*\.\.\./.test(a.value ?? "") &&
          mayCarry(a.value ?? ""),
      );
      if (spread) {
        // A finished tag without an old name has nothing to report.
        if (!moved || root || body)
          flag(
            "a spread on Checkbox may carry class (the drawn box before, the whole control now), labelClass or contentClass: move them to boxProps, class and labelProps by hand",
          );
        continue;
      }
      if (moved && box && root) {
        flag(
          "Checkbox has a new class and labelClass, and both style the whole control: merge them by hand",
        );
        continue;
      }
      if (marked && !speaksNew && box && body) {
        flag(
          "Checkbox has contentClass, so its class may be the old one for the drawn box: move both by hand",
        );
        continue;
      }
      if (body && get("labelProps")) {
        flag(
          "Checkbox has contentClass and labelProps: merge the class into labelProps by hand",
        );
        continue;
      }
      const boxClass = box && !moved ? expression(box.value) : undefined;
      const bodyClass = body ? expression(body.value) : undefined;
      if (boxClass === null || bodyClass === null || root?.value === null) {
        flag(
          "a class on Checkbox is no plain text or expression: move class to boxProps, labelClass to class and contentClass to labelProps by hand",
        );
        continue;
      }
      if (box && boxClass !== undefined) {
        edits.push({ ...box, to: `boxProps={{ class: ${boxClass} }}` });
        if (!root && !body)
          flag(
            "Checkbox class moved to boxProps, the drawn box it styled before; if it was written for the whole control, move it back",
          );
      }
      if (root) edits.push({ ...root, to: `class=${root.value}` });
      if (body && bodyClass !== undefined)
        edits.push({ ...body, to: `labelProps={{ class: ${bodyClass} }}` });
      // The next run would take this class for the old one.
      if (root && !moved && !box && !body) needsMark = true;
    }
    if (needsMark) {
      const indent = /[ \t]*$/.exec(text.slice(0, at))?.[0] ?? "";
      edits.push({ start: at, end: at, to: `${MARK}\n${indent}` });
    }
    edits.sort((a, b) => a.start - b.start);
    let out = "";
    let done = 0;
    for (const e of edits) {
      out += text.slice(done, e.start) + e.to;
      done = e.end;
    }
    return {
      text: out + text.slice(done),
      manual: notes
        .sort((a, b) => a.at - b.at)
        .map((n) => `line ${lineOf(text, n.at)}: ${n.note}`),
    };
  },
};

export default rule;
