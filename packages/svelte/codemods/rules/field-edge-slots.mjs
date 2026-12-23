/**
 * Renames the three field-edge slots of a brand: `au-field-edge`, `-hover` and `-readonly` are
 * `au-field-edge-strong`, `au-field-edge-hover-strong` and `au-field-edge-readonly-strong`. The
 * old names are roles now, a share of the brand's strong edge that `data-aurora-edges` picks. A
 * brand that still sets one pins it on its own scope, where the attribute does not move it.
 *
 * Renamed, where the brand element itself is what is styled:
 *   in CSS and in a `<style>`, `--au-field-edge:` in a rule for `[data-aurora-brand="…"]` or
 *     `[data-theme="…"]`, its Dark and media variants included;
 *   in a script, the key `"au-field-edge": { light: … }` of a brand values object.
 *
 * Reported, because the choice is the caller's: a rule for anything else (a form, `:root`), an
 * inline style, `setProperty`, a key whose value is no `{ light }` object, and a brand that
 * already fills the new slot beside the old name. A renamed slot whose value reads one of the
 * three roles is reported too: the share would apply twice. Any other read of a role
 * (`border-color: var(--au-field-edge)`) is right as it is.
 */

/** The 1-based line of `index` in `text`. */
function lineOf(/** @type {string} */ text, /** @type {number} */ index) {
  return text.slice(0, index).split("\n").length;
}

/** Comments and strings as spaces, so every index stays where it was. */
function mask(/** @type {string} */ css) {
  return css.replace(
    /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g,
    (m) => m.replace(/[^\n]/g, " "),
  );
}

/** Split a selector outside brackets: on commas, or into compounds on combinators. */
function split(/** @type {string} */ selector, /** @type {RegExp} */ at) {
  const out = [""];
  let depth = 0;
  for (const c of selector) {
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    if (depth === 0 && at.test(c)) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

/** Whether every selector of a list styles an element that carries a brand. */
function stylesBrand(/** @type {string} */ selectors) {
  const list = split(selectors, /,/);
  return (
    list.length > 0 &&
    list.every((selector) => {
      const subject = (split(selector, /[\s>+~]/).pop() ?? "").replace(
        /:not\((?:[^()]|\([^()]*\))*\)/g,
        "",
      );
      return (
        /\[data-(?:aurora-brand|theme)\s*[~|^$*]?[=\]]/.test(subject) &&
        // A descendant inside :is() or :where() is the subject then.
        !/\]\s*[>+~]|\]\s+[^\s,)]/.test(subject)
      );
    })
  );
}

/** A read of one of the three roles. */
const READS_ROLE = /var\(\s*(--au-field-edge(?:-hover|-readonly)?)\s*[,)]/;
const twice = (/** @type {string} */ slot, /** @type {string} */ role) =>
  `${slot} reads var(${role}), so the share applies twice: read ${role}-strong`;

const DECLARATION =
  /(?<![\w-])--au-field-edge(-hover|-readonly)?(-strong)?(?=\s*:)/g;

/**
 * The declarations of the old names in a piece of CSS. `from` is where the
 * piece starts in the file.
 */
function css(
  /** @type {string} */ text,
  /** @type {number} */ from,
  /** @type {{ at: number, len: number, repl: string }[]} */ edits,
  /** @type {(at: number, note: string) => void} */ note,
) {
  const masked = mask(text);
  const found = [...masked.matchAll(DECLARATION)];
  /** @type {{ prelude: string, filled: Set<string>, old: { at: number, len: number, step: string }[] }[]} */
  const stack = [];
  let next = 0;
  let start = 0;
  const close = () => {
    const block = stack.pop();
    if (!block) return;
    // The rule's own selector: `&…` without a combinator is the parent again.
    const selectors = [...stack.map((b) => b.prelude), block.prelude].filter(
      (p) => !p.startsWith("@"),
    );
    while (selectors.length > 1 && /^&[^\s>+~]*$/.test(selectors.at(-1) ?? ""))
      selectors.pop();
    const brand = stylesBrand(selectors.at(-1) ?? "");
    for (const { at, len, step } of block.old) {
      const name = `--au-field-edge${step}`;
      if (!brand)
        note(
          from + at,
          `${name} is set outside a brand rule and pins the edge there: use data-aurora-edges on that element, or keep it on purpose`,
        );
      else if (block.filled.has(step))
        note(
          from + at,
          `${name} pins the role beside ${name}-strong: drop it, or keep it on purpose`,
        );
      else {
        edits.push({ at: from + at, len, repl: `${name}-strong` });
        const value = /^[^;}]*/.exec(masked.slice(at + len))?.[0] ?? "";
        const role = READS_ROLE.exec(value)?.[1];
        if (role) note(from + at, twice(`${name}-strong`, role));
      }
    }
  };
  for (let i = 0; i < masked.length; i++) {
    const hit = found[next];
    if (hit && hit.index === i) {
      next++;
      const block = stack.at(-1);
      const step = hit[1] ?? "";
      if (block && hit[2]) block.filled.add(step);
      else if (block) block.old.push({ at: i, len: hit[0].length, step });
    }
    const c = masked[i];
    if (c === "{") {
      // Read from the text, not the mask: the brand's id is a string.
      const prelude = text
        .slice(start, i)
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .trim();
      stack.push({ prelude, filled: new Set(), old: [] });
      start = i + 1;
    } else if (c === "}") {
      close();
      start = i + 1;
    } else if (c === ";") start = i + 1;
  }
}

/** The braces that open at `open`, with what they hold. */
function braces(/** @type {string} */ text, /** @type {number} */ open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return text.slice(open, i + 1);
  }
  return "";
}
/** The nearest braces around `index`, with what they hold. */
function around(/** @type {string} */ text, /** @type {number} */ index) {
  let depth = 0;
  for (let i = index - 1; i >= 0; i--) {
    if (text[i] === "}") depth++;
    else if (text[i] === "{" && depth-- === 0) return braces(text, i);
  }
  return "";
}

/** The old names in a script or in markup. */
function script(
  /** @type {string} */ text,
  /** @type {{ at: number, len: number, repl: string }[]} */ edits,
  /** @type {(at: number, note: string) => void} */ note,
) {
  for (const m of text.matchAll(
    /(["'])(au-field-edge(?:-hover|-readonly)?)\1(\s*:\s*)/g,
  )) {
    // `x ? "au-field-edge" : y` is no key.
    if (/\?\s*$/.test(text.slice(0, m.index))) continue;
    const name = m[2];
    const value = m.index + m[0].length;
    if (text[value] !== "{" || !/\blight\b/.test(braces(text, value)))
      note(
        m.index,
        `"${name}": if this is a brand's value for the slot, the key is "${name}-strong" now`,
      );
    else if (new RegExp(`["']${name}-strong["']`).test(around(text, m.index)))
      note(
        m.index,
        `"${name}" pins the role beside "${name}-strong": drop it, or keep it on purpose`,
      );
    else {
      edits.push({ at: m.index + 1, len: name.length, repl: `${name}-strong` });
      const role = READS_ROLE.exec(braces(text, value))?.[1];
      if (role) note(m.index, twice(`"${name}-strong"`, role));
    }
  }
  for (const m of text.matchAll(
    /\[\s*(["'])(au-field-edge(?:-hover|-readonly)?)\1\s*\]\s*=(?!=)/g,
  ))
    note(
      m.index,
      `"${m[2]}": if this is a brand's value for the slot, the key is "${m[2]}-strong" now`,
    );
  // setProperty(), a style: directive, an inline style or CSS in a string.
  for (const m of text.matchAll(
    /(?<![\w-])(--au-field-edge(?:-hover|-readonly)?)(?=\s*[:=]|["'`]\s*[,:])/g,
  ))
    note(
      m.index,
      `${m[1]} is set here and pins the edge: on a brand set ${m[1]}-strong, elsewhere use data-aurora-edges`,
    );
}

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "field-edge-slots",
  description:
    "Renames a brand's au-field-edge, -hover and -readonly slots to their -strong names, and lists the places that pin the role instead.",
  files: "**/*.{css,svelte,ts,js,mjs}",
  apply(text, path = "") {
    /** @type {{ at: number, len: number, repl: string }[]} */
    const edits = [];
    /** @type {{ at: number, note: string }[]} */
    const notes = [];
    const note = (/** @type {number} */ at, /** @type {string} */ message) =>
      notes.push({ at, note: message });
    if (path.endsWith(".css")) css(text, 0, edits, note);
    else {
      // The stylesheets of a component are CSS, the rest of the file is not.
      let rest = text;
      if (path.endsWith(".svelte"))
        for (const m of text.matchAll(/(<style[^>]*>)([\s\S]*?)<\/style>/g)) {
          const from = m.index + m[1].length;
          css(m[2], from, edits, note);
          rest =
            rest.slice(0, from) +
            m[2].replace(/[^\n]/g, " ") +
            rest.slice(from + m[2].length);
        }
      script(rest, edits, note);
    }
    edits.sort((a, b) => a.at - b.at);
    let out = "";
    let from = 0;
    for (const e of edits) {
      out += text.slice(from, e.at) + e.repl;
      from = e.at + e.len;
    }
    out += text.slice(from);
    return {
      text: out,
      manual: notes
        .sort((a, b) => a.at - b.at)
        .map((n) => `line ${lineOf(text, n.at)}: ${n.note}`),
    };
  },
};

export default rule;
