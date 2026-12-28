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
 * The comment speaks for a whole file. While a tag in it is left with a `class`, or a spread, that
 * may be the old one, the `labelClass` tags that need the comment stay as they are: finish the
 * reported tag and run the rule again.
 *
 * Reported and left as written: a tag with a spread that may carry one of the names, a tag that
 * has both `labelClass` and a new `class`, or both `contentClass` and `labelProps`, a `class`
 * beside `contentClass` in a file with the comment, and a class text with an HTML entity.
 *
 * Known gaps: a props object in a script (`render(Checkbox, { props: { labelClass } })`) and a
 * wrapper component that takes the names on are not found, nor is a tag written as text in a
 * quoted attribute (`title="<Checkbox ...>"`), which is rewritten like a tag. A
 * `<svelte:component this={Checkbox}>` and a tag in a string of a `{...}` are reported, never
 * rewritten; a `this` that chooses between components is not seen. Scripts, styles and commented-out
 * markup are skipped. Every note counts lines in the file as it was before the rewrite.
 */

const NAME = "aurora-codemods choice-controls/checkbox";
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

/** After these a `/` starts a regex literal; after anything else it divides. */
const BEFORE_REGEX =
  /(?:[(,=:[!&|?{};]|=>|(?<![\w$.])(?:return|typeof|case))\s*$/;

/**
 * Index after the quote that closes the string at `i`, or -1: a `'` or `"` string cannot hold a
 * line break, so one that meets it was no string. A template's `${}` is skipped whole.
 */
function closeQuote(/** @type {string} */ s, /** @type {number} */ i) {
  const quote = s[i];
  for (let k = i + 1; k < s.length; k++) {
    if (s[k] === "\\") k++;
    else if (s[k] === quote) return k + 1;
    else if (s[k] === "\n" && quote !== "`") return -1;
    else if (quote === "`" && s[k] === "$" && s[k + 1] === "{") {
      const end = closeBrace(s, k + 1);
      if (end < 0) return -1;
      k = end - 1;
    }
  }
  return -1;
}

/**
 * Index after the `}` that closes the `{` at `i`, or -1 where the rule is not sure. Strings,
 * comments and regex literals are skipped.
 */
function closeBrace(/** @type {string} */ s, /** @type {number} */ i) {
  let depth = 0;
  // The code so far without its comments: what stands before a `/` decides what it is.
  let before = "";
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    let end = k + 1;
    if (c === '"' || c === "'" || c === "`") end = closeQuote(s, k);
    else if (c === "/" && s[k + 1] === "*") {
      end = s.indexOf("*/", k + 2) + 2;
      if (end < 2) return -1;
      k = end - 1;
      continue;
    } else if (c === "/" && s[k + 1] === "/") {
      k = s.indexOf("\n", k);
      if (k < 0) return -1;
      continue;
    } else if (c === "/" && BEFORE_REGEX.test(before)) {
      const regex = /^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\//.exec(
        s.slice(k),
      );
      end = regex ? k + regex[0].length : -1;
    } else if (c === "/" && /^\/[^\n/{}]*["'`][^\n/{}]*\//.test(s.slice(k)))
      // A division, or a regex with a quote in it.
      return -1;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return k + 1;
    if (end < 0) return -1;
    before = (before + s.slice(k, end)).slice(-40);
    k = end - 1;
  }
  return -1;
}

/**
 * The `{...}` of the markup, as `[from, to)`. No tag starts in one: what looks like it is text in
 * a string. Where one cannot be read, the rest of the file cannot either: `sure` ends there.
 */
function expressions(/** @type {string} */ markup) {
  /** @type {[number, number][]} */
  const ranges = [];
  for (let i = markup.indexOf("{"); i >= 0; ) {
    // `{/if}` closes a block; its slash starts no regex.
    const block = /^\{\/\w+\s*\}/.exec(markup.slice(i, i + 40));
    const end = block ? i + block[0].length : closeBrace(markup, i);
    if (end < 0) return { ranges, sure: i };
    ranges.push([i, end]);
    i = markup.indexOf("{", end);
  }
  return { ranges, sure: markup.length };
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
      if (i < 0) return null;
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
        while (i < s.length && s[i] !== quote) {
          i = s[i] === "{" ? closeBrace(s, i) : i + 1;
          if (i < 0) return null;
        }
        i++;
      } else if (quote === "{") i = closeBrace(s, i);
      else while (i < s.length && !/[\s>]/.test(s[i])) i++;
      if (i < 0) return null;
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
  // Comments could stand inside the braces of an import, and an import inside a string is an
  // example: only the strings an import names its module with stay.
  const code = script.replace(
    /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (m, at) =>
      /^["']/.test(m) && /\b(?:from|import)\s*$/.test(script.slice(0, at))
        ? m
        : blank(m),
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

    const marked = text.includes(NAME);
    /** Tags whose `labelClass` is all they have: moved only when the whole file is decided. */
    /** @type {{ at: number, edit: { start: number, end: number, to: string } }[]} */
    const lone = [];
    /** The first tag left with a class, or a spread, that may still mean the drawn box. */
    let open = -1;
    /** @type {{ start: number, end: number, to: string }[]} */
    const edits = [];
    /** @type {{ at: number, note: string }[]} */
    const notes = [];
    const { ranges, sure } = expressions(markup);
    const tags = new RegExp(
      `<(?:${names.map((n) => n.replace(/[$.]/g, "\\$&")).join("|")}|svelte:component)(?=[\\s/>])`,
      "g",
    );
    for (const m of markup.matchAll(tags)) {
      const flag = (/** @type {string} */ note) =>
        notes.push({ at: m.index, note });
      /** Left to a person, and what its class means is open until then. */
      const leave = (/** @type {string} */ note) => {
        if (open < 0) open = m.index;
        flag(note);
      };
      const dynamic = m[0] === "<svelte:component";
      if (ranges.some(([from, to]) => m.index > from && m.index < to)) {
        if (
          !dynamic &&
          /^[^>]*?\s\{?(?:class|labelClass|contentClass)\b/.test(
            text.slice(m.index + m[0].length - 1),
          )
        )
          flag(
            "this Checkbox stands in a string or an expression: move its class names by hand",
          );
        continue;
      }
      const attrs =
        m.index < sure ? attributes(text, m.index + m[0].length) : null;
      if (!attrs) {
        if (!dynamic)
          leave(
            "this Checkbox tag cannot be read, or something before it: move its class names by hand",
          );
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
      if (
        dynamic &&
        !names.includes((get("this")?.value ?? "").slice(1, -1).trim())
      )
        continue;

      const spread = attrs.some(
        (a) =>
          a.name === null &&
          /^\{\s*\.\.\./.test(a.value ?? "") &&
          mayCarry(a.value ?? ""),
      );
      if (spread) {
        // A finished tag without an old name has nothing to report.
        if (!moved || root || body)
          (moved ? flag : leave)(
            `a spread on Checkbox may carry class (the drawn box before, the whole control now), labelClass or contentClass: move them to boxProps, class and labelProps by hand; when nothing in the file is left to move, put the comment ${NAME} above the import`,
          );
        continue;
      }
      if (dynamic) {
        if (root || body || (box && !moved))
          (box && !moved ? leave : flag)(
            "a Checkbox through svelte:component: move class to boxProps, labelClass to class and contentClass to labelProps by hand",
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
        (box && !moved ? leave : flag)(
          "a class on Checkbox is no plain text or expression: move class to boxProps, labelClass to class and contentClass to labelProps by hand",
        );
        continue;
      }
      if (box && boxClass !== undefined) {
        edits.push({ ...box, to: `boxProps={{ class: ${boxClass} }}` });
        if (!root && !body)
          flag(
            `Checkbox class moved to boxProps, the drawn box it styled before; if it was written for the whole control, move it back and put the comment ${NAME} above the import`,
          );
      }
      if (root) {
        const edit = { ...root, to: `class=${root.value}` };
        // The next run would take this class for the old one.
        if (!moved && !box && !body) lone.push({ at: m.index, edit });
        else edits.push(edit);
      }
      if (body && bodyClass !== undefined)
        edits.push({ ...body, to: `labelProps={{ class: ${bodyClass} }}` });
    }
    // The comment speaks for the whole file, so it waits until every class in it is decided.
    if (lone.length && open >= 0)
      for (const { at } of lone)
        notes.push({
          at,
          note: `labelClass stays: finish the Checkbox on line ${lineOf(text, open)} first, then run this rule again`,
        });
    else if (lone.length) {
      const indent = /[ \t]*$/.exec(text.slice(0, at))?.[0] ?? "";
      const eol = text.includes("\r\n") ? "\r\n" : "\n";
      edits.push(...lone.map((l) => l.edit), {
        start: at,
        end: at,
        to: `// ${NAME}: class styles the whole control${eol}${indent}`,
      });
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
