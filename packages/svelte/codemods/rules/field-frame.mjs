/**
 * Input and Textarea draw a frame: `class` and `data-slot="input"` / `"textarea"` are on the
 * frame now, the native element is `data-slot="input-input"` / `"textarea-input"`. Rewrites
 * selectors and queries that targeted the native element through the old slot. Reports what
 * needs a person: the types Input no longer accepts (`file`, `checkbox`, `radio`, `range`,
 * `color`, `hidden`), `type="number"` (its `onValueChange` gets the text), input-only, padding
 * and height utilities in `class` and a dynamic `class={…}` (class styles the frame now),
 * `style=` (it lands on the frame now), Label's removed `child` snippet, and `FIELD_HEIGHT`
 * (deprecated: use FIELD_CLASS or a control's `size`).
 */

/** Where the opening tag that starts at `at` ends (its `>`), braces and quotes skipped, so an
 * arrow function (`=>`) inside an attribute does not end it. */
function tagEnd(/** @type {string} */ text, /** @type {number} */ at) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let i = at; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (depth === 0 && (c === '"' || c === "'")) quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return i;
  }
  return -1;
}

/** Native types Input no longer accepts; each has its own component or element. */
const DROPPED_TYPES = /\stype="(file|checkbox|radio|range|color|hidden)"/;
/** Padding and height utilities: on the frame now, they fight its own inset and size. */
const FRAME_SIZE =
  /(?:^|\s)(?:[\w-]+:)*(?:p[xyse]?|ps|pe|pt|pb|pl|pr|h|min-h|max-h)-[\w[\]().%-]+/;

/** The 1-based line of `index` in `text`. */
function lineOf(/** @type {string} */ text, /** @type {number} */ index) {
  return text.slice(0, index).split("\n").length;
}

const SLOT = /\[data-slot=(["']?)(input|textarea)\1\]/g;
const INPUT_ONLY =
  /(?:^|\s)(?:[\w-]+:)*(?:placeholder:|file:|caret-|selection:|autofill:)/;

/** @type {import("../run.mjs").Rule} */
const rule = {
  id: "field-frame",
  description:
    "Points selectors at Input's and Textarea's native element (input-input, textarea-input) and reports type=\"file\", input-only classes, Label's child snippet and FIELD_HEIGHT.",
  files: "**/*.{svelte,ts,js,css}",
  apply(text, path = "") {
    /** @type {string[]} */
    const manual = [];
    const out = text.replace(
      SLOT,
      (_all, q, name) => `[data-slot=${q}${name}-input${q}]`,
    );
    for (const m of out.matchAll(/\bFIELD_HEIGHT\b/g))
      manual.push(
        `line ${lineOf(out, m.index)}: FIELD_HEIGHT is deprecated: use FIELD_CLASS or the control's size`,
      );
    if (path.endsWith(".svelte")) {
      for (const m of out.matchAll(/<(Input|Textarea)(?=[\s/>])/g)) {
        const end = tagEnd(out, m.index + m[0].length);
        if (end < 0) break;
        const tag = out.slice(m.index, end + 1);
        const where = `line ${lineOf(out, m.index)}`;
        const dropped = m[1] === "Input" && DROPPED_TYPES.exec(tag);
        if (dropped)
          manual.push(
            `${where}: <Input type="${dropped[1]}"> is no longer accepted: use ${dropped[1] === "checkbox" ? "Checkbox" : dropped[1] === "radio" ? "RadioGroup" : `a native <input type="${dropped[1]}">`}`,
          );
        if (m[1] === "Input" && /\stype="number"/.test(tag))
          manual.push(
            `${where}: <Input type="number">: bind:value still gives a number (null when empty); onValueChange gets the text, a string`,
          );
        const cls = /\sclass="([^"]*)"/.exec(tag);
        if (cls && INPUT_ONLY.test(cls[1]))
          manual.push(
            `${where}: <${m[1]}> class has input-only utilities; class lands on the frame now: move them to the native element's selector`,
          );
        if (cls && FRAME_SIZE.test(cls[1]))
          manual.push(
            `${where}: <${m[1]}> class sets padding or height; class lands on the frame now: use size, leading or trailing instead`,
          );
        if (/\sclass=\{/.test(tag))
          manual.push(
            `${where}: <${m[1]}> class={…} lands on the frame now: check it styles the frame, not the text`,
          );
        if (/\sstyle[=:]/.test(tag))
          manual.push(
            `${where}: <${m[1]}> style lands on the frame now (custom properties too), like class`,
          );
      }
      if (/<Label(?=[\s/>])/.test(out))
        for (const m of out.matchAll(/\{#snippet child\(/g))
          manual.push(
            `line ${lineOf(out, m.index)}: Label has no child snippet any more: render the <label> content directly`,
          );
    }
    return { text: out, manual };
  },
};

export default rule;
