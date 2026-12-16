/**
 * Input and Textarea draw a frame: `class` and `data-slot="input"` / `"textarea"` are on the
 * frame now, the native element is `data-slot="input-input"` / `"textarea-input"`. Rewrites
 * selectors and queries that targeted the native element through the old slot. Reports what
 * needs a person: `type="file"` on Input (no longer accepted), input-only utilities in an
 * Input's `class` (they now style the frame), Label's removed `child` snippet, and
 * `FIELD_HEIGHT` (deprecated: use FIELD_CLASS or a control's `size`).
 */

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
      for (const m of out.matchAll(/<(Input|Textarea)(?=[\s/>])[^>]*?>/g)) {
        const where = `line ${lineOf(out, m.index)}`;
        if (m[1] === "Input" && /\stype="file"/.test(m[0]))
          manual.push(
            `${where}: <Input type="file"> is no longer accepted: use a native <input type="file">`,
          );
        const cls = /\sclass="([^"]*)"/.exec(m[0]);
        if (cls && INPUT_ONLY.test(cls[1]))
          manual.push(
            `${where}: <${m[1]}> class has input-only utilities; class lands on the frame now: move them to the native element's selector`,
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
