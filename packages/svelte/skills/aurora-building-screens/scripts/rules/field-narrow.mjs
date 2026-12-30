/**
 * In a form every row is filled. A field alone in its row with a width of its
 * own, or a submit that is as wide as its words, stands under full-width
 * neighbours like a mistake, most of all on a phone. Inside a row the widths
 * follow the values: a short one stands beside a neighbour that takes the rest.
 */
const FIELDS = [
  "Input",
  "Textarea",
  "Select",
  "Select.Trigger",
  "SelectTrigger",
  "Combobox",
  "DateField",
  "FileField",
  "MoneyField",
  "NumberField",
  "EmailField",
  "IbanField",
];
/** A width without a variant in front: `md:w-44` says it for wide windows only. */
const NARROW =
  /(?:^|[\s"'`{(])(?:w-(?:\d+(?:\.\d+)?|fit|auto|min|\d+\/\d+|\[(?!100%\])[^\]]+\])|max-w-(?:\d+|\[[^\]]+\]|3?xs|2xs|sm)|size-fit|self-start|justify-self-start)(?=[\s"'`})]|$)/;
/** A width to start from, that then grows, fills the row all the same. */
const GROWS =
  /(?:^|[\s"'`{(])(?:grow(?:-\d+)?|flex-1|flex-auto)(?=[\s"'`})]|$)/;
const narrow = (/** @type {string} */ value) =>
  NARROW.test(value) && !GROWS.test(value);
/** An element that places its children itself. */
const LAYOUT = /(?:^|[\s"'`{(])(?:flex|grid)(?=[\s"'`})]|$)/;
const FLEX_ROW = /(?:^|[\s"'`{(])flex(?=[\s"'`})]|$)/;
const TAKES_REST =
  /(?:^|[\s"'`{(])(?:grow(?:-\d+)?|flex-1|flex-auto|w-full)(?=[\s"'`})]|$)/;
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
  todo: "let it fill the row, or put a neighbour beside it that takes the rest (references/forms.md, rule 11)",
  from: "A date field and a submit button stayed narrow between full-width neighbours; on a phone the form looked broken.",
  examples: {
    bad: [
      `<form class="form-rows flex flex-col"><DateField name="day" class="w-44" /></form>`,
      `<form><Input name="note" class={cn("max-w-[23rem]", extra)} /></form>`,
      `<form><Button type="submit" class="w-fit">Save</Button></form>`,
      // the width sits on the element around the field
      `<form>{#snippet children()}<div class="max-w-[14rem]"><DateField name="paid" /></div>{/snippet}</form>`,
      // stacked by a grid without columns: alone in its row all the same
      `<form><div class="form-rows grid"><DateField name="day" class="w-44" /><div class="flex"><div class="flex-1"><Input name="note" /></div></div></div></form>`,
      // a page in two columns: the row it stands in is its own
      `<div class="flex"><main class="flex-1"><form class="form-rows"><div class="flex flex-col"><DateField name="day" class="w-44" /></div></form></main></div>`,
      // a row in wide windows, a stack on a phone: there it stands narrow and alone (`sm:w-24` does it)
      `<form><div class="flex flex-col sm:flex-row"><Input name="no" class="w-24" /><Input name="street" class="flex-1" /></div></form>`,
      `<form><div class="grid grid-cols-1"><Input name="no" class="w-24" /></div></form>`,
      `<Sheet.Content><section><div class="w-40"><DateField name="due" /></div></section></Sheet.Content>`,
    ],
    good: [
      `<form class="form-rows flex flex-col"><DateField name="day" /></form>`,
      `<form><Input name="note" class="w-full" /></form>`,
      // narrow in wide windows only
      `<form><DateField name="day" class="w-full md:w-44" /></form>`,
      `<form><div class="flex flex-col sm:flex-row"><Input name="no" class="sm:w-24" /><Input name="street" class="flex-1" /></div></form>`,
      // two short ones share a row
      `<form><div class="grid grid-cols-2 gap-4"><DateField name="from" /><DateField name="to" /></div></form>`,
      // a width to start from, and it grows: a wide card holds all in one line
      `<form><div class="flex flex-wrap gap-2"><div class="w-44 grow"><DateField name="paid" /></div><div class="w-52 grow-3"><Select name="way" /></div></div></form>`,
      // a short value beside one that takes the rest: the row is full
      `<form><div class="flex gap-2"><div class="w-16"><Input name="no" /></div><div class="flex-1"><Input name="street" /></div></div></form>`,
      `<form><section class="flex gap-2"><div class="flex flex-col w-24"><Input name="no" /></div><Input name="street" class="w-full" /></section></form>`,
      `<form class="grid grid-cols-[6rem_1fr]"><Input name="no" class="w-24" /><Input name="street" /></form>`,
      `<form><Input name="note" class="w-[100%]" /></form>`,
      // the form is somewhere else; this one only carries the submit
      `<form id="remove" method="post" />\n<div class="flex gap-2"><Select class="w-44" bind:value={year} /></div>`,
      // a quiet action is as wide as its words
      `<form><Button type="button" variant="ghost" class="w-fit">Remove</Button></form>`,
      // no form: a filter in a toolbar
      `<div class="flex gap-2"><Select class="w-44" bind:value={year} /></div>`,
      // in a dialog's footer the submit is as wide as its words
      `<form><DialogFooter><Button type="submit" class="w-fit">Save</Button></DialogFooter></form>`,
    ],
  },
  /** @param {{ markup: string, tags: (...names: string[]) => { index: number, tag: string, body: string }[] }} file */
  check(file) {
    const { markup } = file;
    /** @param {{ index: number, tag: string, body: string }} t */
    const holds = (t, /** @type {number} */ index) =>
      t.index < index && index < t.index + t.tag.length + t.body.length;
    const holders = file.tags(...HOLDERS);
    const inForm = (/** @type {number} */ index) =>
      holders.some((t) => holds(t, index));
    /**
     * Whether the row it stands in is full: a grid with columns, or a flex row
     * in which a neighbour takes the room it leaves.
     */
    const rowIsFull = (/** @type {number} */ index) => {
      const all = file.tags();
      const holder = holders.filter((t) => holds(t, index)).pop();
      const row = all
        .filter((t) => t.index >= (holder?.index ?? 0) && holds(t, index))
        .filter(({ tag }) => LAYOUT.test(classOf(tag)) && !narrow(classOf(tag)))
        .pop();
      if (!row) return false;
      const layout = classOf(row.tag);
      if (/(?:^|[\s"'`{(])grid-cols-(?!1(?![\w.[-]))/.test(layout)) return true;
      if (!FLEX_ROW.test(layout) || /\bflex-col\b/.test(layout)) return false;
      const inside = all.filter((t) => holds(row, t.index));
      return inside
        .filter((t) => !inside.some((u) => holds(u, t.index)))
        .some(({ tag }) => TAKES_REST.test(classOf(tag)));
    };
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
          (narrow(classOf(tag)) || narrow(classOf(around(index)))) &&
          !rowIsFull(index),
      )
      .map(({ index }) => ({ index }));
  },
};
