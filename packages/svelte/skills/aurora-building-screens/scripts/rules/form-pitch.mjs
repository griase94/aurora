/**
 * The fields of a form stand at one pitch, which the class `form-rows` sets and
 * the app chooses once (`formRhythm`). A gap written by hand on the stack stays
 * the same on a phone and on a desktop, and in every form a little different.
 */
const WRAPPERS = ["Field.Root", "FieldGroup"];
/** A gap between rows; one behind a variant (`md:gap-6`) counts too. */
const GAP = /(?:^|:)(?:gap-(?!x-)|space-y-)(?!(?:y-)?0$)/;
/** Columns, or a row: its gap is not the one between the fields of a form. */
const ACROSS =
  /(?:^|:)(?:grid-cols-(?!1$)|grid-flow-col|auto-cols-|\[grid-template(?:-columns)?:|flex-row$|flex-wrap$)/;
/** Columns set in the `style` of the element. */
const COLUMNS = /\bstyle(?::|\s*=)[^>]*\bgrid-template(?:-columns)?\b/;
const words = (/** @type {string} */ tag) =>
  (
    /\bclass\s*=\s*("[^"]*"|'[^']*'|\{[\s\S]*?\})(?=[\s/>])/.exec(tag)?.[1] ??
    ""
  )
    .split(/[\s"'`{}(),]+/)
    .filter(Boolean);

/**
 * A `<div>` around one field alone is a row of the stack like the field itself.
 * @param {{ name: string, body: string }} wrapper
 * @param {{ tag: string, body: string }} field
 */
const holdsOnly = (wrapper, field) =>
  wrapper.name === "div" &&
  wrapper.body.trimStart().startsWith(field.tag) &&
  wrapper.body.trim().length <=
    field.tag.length + field.body.length + "</Field.Root>".length + 2;

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "form-pitch",
  level: "review",
  files: "svelte",
  finds:
    "a stack of form fields has a gap of its own, so it does not follow the form's pitch",
  todo: "put `form-rows` on the element that stacks the fields and take its gap away, or let a `Fieldset` stack them (rule 3 of the reference)",
  from: "references/forms.md",
  examples: {
    bad: [
      `<form class="mt-4 grid gap-4"><Field.Root name="a"><Input /></Field.Root><Field.Root name="b"><Input /></Field.Root></form>`,
      `<form>\n  <div class="flex flex-col gap-6">\n    <FieldGroup label="A" for="a"></FieldGroup>\n    {#if more}\n      <Field.Root name="b"></Field.Root>\n    {/if}\n  </div>\n</form>`,
      `<form class={cn("space-y-4", extra)}><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></form>`,
      // each field in an element of its own
      `<form class="grid gap-4"><div><FieldGroup label="A" for="a"></FieldGroup></div><div class="mt-2"><FieldGroup label="B" for="b"></FieldGroup></div></form>`,
      `<form class="grid grid-cols-1 gap-4"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></form>`,
      // the class sets the gap: one beside it wins or loses by chance
      `<form class="form-rows grid gap-4"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></form>`,
    ],
    good: [
      `<form class="form-rows mt-4 grid"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></form>`,
      // two fields side by side
      `<div class="grid grid-cols-2 gap-4"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      `<div class="flex gap-4"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      // one column on a phone, two from there on
      `<div class="grid gap-4 sm:grid-cols-2"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      `<div class="grid gap-4 @[32rem]:grid-cols-[12rem_minmax(0,1fr)]"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      `<div class="grid grid-flow-col gap-4"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      `<div class="grid gap-4 [grid-template-columns:6rem_1fr]"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      `<div class="grid gap-4" style="grid-template-columns: 6rem 1fr"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      `<div class="grid gap-y-0"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      `<div class="grid gap-0"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></div>`,
      // one of the two at a time
      `<div class="grid gap-4">{#if company}<Field.Root name="a"></Field.Root>{:else}<Field.Root name="b"></Field.Root>{/if}</div>`,
      // sections with a heading, one field in each
      `<form class="grid gap-8"><div><h2>A</h2><Field.Root name="a"></Field.Root></div><div><h2>B</h2><Field.Root name="b"></Field.Root></div></form>`,
      `<form class="form-rows grid gap-x-4"><Field.Root name="a"></Field.Root><Field.Root name="b"></Field.Root></form>`,
      // the sections of a form, each with its own stack
      `<form class="grid gap-8"><Fieldset legend="A"><Field.Root name="a"></Field.Root></Fieldset><Fieldset legend="B"><Field.Root name="b"></Field.Root></Fieldset></form>`,
      // one field and its button
      `<form class="grid gap-4"><Field.Root name="a"></Field.Root><Button type="submit">Save</Button></form>`,
    ],
  },
  check(file) {
    const fields = file.tags(...WRAPPERS);
    if (fields.length < 2) return [];
    const all = file.tags();
    return all
      .filter(({ tag }) => {
        const own = words(tag);
        const stacks =
          own.includes("grid") ||
          (own.includes("flex") && own.includes("flex-col")) ||
          own.some((c) => c.startsWith("space-y-"));
        return (
          stacks &&
          own.some((c) => GAP.test(c)) &&
          !own.some((c) => ACROSS.test(c)) &&
          !COLUMNS.test(tag)
        );
      })
      .filter((stack) => {
        const start = stack.index + stack.tag.length;
        const end = start + stack.body.length;
        const between = all.filter((t) => t.index >= start && t.index < end);
        const rows = fields.filter(
          (f) =>
            f.index >= start &&
            f.index < end &&
            between.every(
              (t) =>
                t.index >= f.index ||
                f.index >= t.index + t.tag.length + t.body.length ||
                holdsOnly(t, f),
            ),
        );
        // two that stand on the two sides of an `{:else}` never show together
        return rows.some((f, i) => {
          const before = rows[i - 1];
          return (
            before !== undefined &&
            !file.markup
              .slice(
                before.index + before.tag.length + before.body.length,
                f.index,
              )
              .includes("{:else")
          );
        });
      })
      .map(({ index }) => ({ index }));
  },
};
