/**
 * In a stacked form every control is as wide as its row. A field with a width
 * of its own, or a submit that is as wide as its words, stands beside
 * full-width neighbours like a mistake, most of all on a phone. Two short
 * controls side by side are a row of their own (a grid) and need no width.
 */
const FIELDS = [
  "Input",
  "Textarea",
  "Select",
  "Select.Trigger",
  "SelectTrigger",
  "Combobox",
  "DateField",
  "MoneyField",
  "NumberField",
  "EmailField",
  "IbanField",
];
/** A width without a variant in front: `md:w-44` says it for wide windows only. */
const NARROW =
  /(?:^|[\s"'`{(])(?:w-(?:\d+(?:\.\d+)?|fit|auto|min|\d+\/\d+|\[[^\]]+\])|max-w-(?:\d+|\[[^\]]+\]|3?xs|2xs|sm)|size-fit|self-start|justify-self-start)(?=[\s"'`})]|$)/;
/** A width to start from, that then grows, fills the row all the same. */
const GROWS =
  /(?:^|[\s"'`{(])(?:grow(?:-\d+)?|flex-1|flex-auto)(?=[\s"'`})]|$)/;
const narrow = (/** @type {string} */ value) =>
  NARROW.test(value) && !GROWS.test(value);
/** Where a stack of fields stands: a form, or an overlay that holds one. */
const HOLDERS = [
  "form",
  "Dialog.Content",
  "DialogContent",
  "Sheet.Content",
  "SheetContent",
];
/** The tag right around a field, when it holds nothing before it. */
const WRAPPER = /<(?:div|span|p)\b[^<]*>\s*$/;
const classOf = (/** @type {string} */ tag) =>
  /\bclass\s*=\s*("[^"]*"|'[^']*'|\{[\s\S]*?\})(?=[\s/>])/.exec(tag)?.[1] ?? "";

export default {
  id: "field-narrow",
  level: "review",
  files: "svelte",
  finds:
    "a form control has a width of its own and leaves the rest of its row empty",
  todo: "let it fill the row, or put two short controls into one row on purpose (references/forms.md)",
  from: "A date field and a submit button stayed narrow between full-width neighbours; on a phone the form looked broken.",
  examples: {
    bad: [
      `<form class="form-rows flex flex-col"><DateField name="day" class="w-44" /></form>`,
      `<form><Input name="note" class={cn("max-w-[23rem]", extra)} /></form>`,
      `<form><Button type="submit" class="w-fit">Save</Button></form>`,
      // the width sits on the element around the field
      `<form>{#snippet children()}<div class="max-w-[14rem]"><DateField name="paid" /></div>{/snippet}</form>`,
      `<Sheet.Content><section><div class="w-40"><DateField name="due" /></div></section></Sheet.Content>`,
    ],
    good: [
      `<form class="form-rows flex flex-col"><DateField name="day" /></form>`,
      `<form><Input name="note" class="w-full" /></form>`,
      // narrow in wide windows only
      `<form><DateField name="day" class="w-full md:w-44" /></form>`,
      // two short ones share a row
      `<form><div class="grid grid-cols-2 gap-4"><DateField name="from" /><DateField name="to" /></div></form>`,
      // a width to start from, and it grows: a wide card holds all in one line
      `<form><div class="flex flex-wrap gap-2"><div class="w-44 grow"><DateField name="paid" /></div><div class="w-52 grow-3"><Select name="way" /></div></div></form>`,
      // a quiet action is as wide as its words
      `<form><Button type="button" variant="ghost" class="w-fit">Remove</Button></form>`,
      // no form: a filter in a toolbar
      `<div class="flex gap-2"><Select class="w-44" bind:value={year} /></div>`,
      // in a dialog's footer the submit is as wide as its words
      `<form><DialogFooter><Button type="submit" class="w-fit">Save</Button></DialogFooter></form>`,
    ],
  },
  /** @param {{ markup: string, tags: (name: string) => { index: number, tag: string }[] }} file */
  check(file) {
    const { markup } = file;
    const inForm = (/** @type {number} */ index) =>
      HOLDERS.some(
        (name) =>
          markup.lastIndexOf(`<${name}`, index) >
          markup.lastIndexOf(`</${name}`, index),
      );
    const around = (/** @type {number} */ index) =>
      WRAPPER.exec(markup.slice(Math.max(0, index - 400), index))?.[0] ?? "";
    const inFooter = (/** @type {number} */ index) => {
      const open = [
        ...markup.slice(0, index).matchAll(/<(\/?)[\w.]*Footer\b/g),
      ];
      return open.length > 0 && open[open.length - 1]?.[1] === "";
    };
    const submits = file
      .tags("Button")
      .filter(({ tag }) => /\btype\s*=\s*["']submit["']/.test(tag))
      .filter(({ index }) => !inFooter(index));
    return [...FIELDS.flatMap((name) => file.tags(name)), ...submits]
      .filter(
        ({ index, tag }) =>
          inForm(index) &&
          (narrow(classOf(tag)) || narrow(classOf(around(index)))),
      )
      .map(({ index }) => ({ index }));
  },
};
