/**
 * A basic part drawn from native elements beside Aurora's own looks and behaves
 * a little different: another height, no error line, no size for a finger.
 * Nobody finds it by searching for a component's name, so it is found by the
 * element or the role it is made of.
 */
/** @type {Record<string, string>} */
const ELEMENTS = {
  select: "Select",
  textarea: "Textarea",
  dialog: "Dialog",
  button: "Button, IconButton or QuietAction",
  table: "Table",
};
/** @type {Record<string, string>} */
const INPUTS = {
  text: "Input",
  search: "Input",
  checkbox: "Checkbox",
  radio: "RadioGroup",
  date: "DateField",
  number: "NumberField",
  email: "EmailField",
};
/** @type {Record<string, string>} */
const ROLES = {
  switch: "Switch",
  checkbox: "Checkbox",
  radiogroup: "RadioGroup or SegmentedControl",
  tablist: "Tabs",
  combobox: "Combobox",
  menu: "DropdownMenu",
  dialog: "Dialog or Sheet",
  alertdialog: "ConfirmDialog",
  tooltip: "Tooltip",
};
/** The value of an attribute that is written out, "" for one that is not there or an expression. */
const literal = (/** @type {string} */ tag, /** @type {string} */ name) =>
  new RegExp(`\\s${name}\\s*=\\s*(?:\\{\\s*)?["']([\\w-]+)["']`).exec(
    tag,
  )?.[1] ?? "";
/** The type of an `<input>`: "text" without one, "" where the text does not say it. */
const typeOf = (/** @type {string} */ tag) => {
  const said =
    /\stype\s*=\s*(?:\{\s*(["'`])([\w-]+)\1\s*\}|(["']?)([\w-]+)\3(?=[\s/>]))/.exec(
      tag,
    );
  if (said) return said[2] ?? said[4] ?? "";
  return /[\s{]type\b(?!-)/.test(tag) ? "" : "text";
};
/** Classes that take an element out of sight. */
const HIDDEN = /^(?:sr-only|visually-hidden|hidden|invisible|opacity-0)$/;
/** Nobody sees it: it only carries a value, or a visible part drives it. */
const UNSEEN =
  /\shidden(?=[\s/>=])|\baria-hidden\s*=\s*["'{]\s*true|\btabindex\s*=\s*["'{]\s*-1/;

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "hand-made-control",
  level: "review",
  files: "svelte",
  finds:
    "a basic part made of a native element or a role that Aurora has a component for",
  todo: "use the component it names (`aurora-skills component <Name>`); when none does the job, that is a gap",
  from: "An app builds no basic part of its own (SKILL.md): a switch drawn by hand stayed unnoticed, since the search was for component names.",
  examples: {
    bad: [
      `<select name="year"><option>2026</option></select>`,
      `<label><input type="checkbox" bind:checked={on} /> Send it</label>`,
      `<input name="title" class="h-9" />`,
      `<button type="button" class="toggle" class:on aria-pressed={on} onclick={flip}><span class="knob"></span></button>`,
      `<div role="tablist"><button role="tab">A</button></div>`,
      `<textarea name="note"></textarea>`,
      `<button type="submit" class="h-10 px-4">Save</button>`,
      `<table class="w-full"><tbody></tbody></table>`,
    ],
    good: [
      `<Select name="year" {options} />`,
      `<input type="hidden" name="id" value={id} />`,
      `<input type=hidden name=id>`,
      `<input {type} name="value" />`,
      `<input type={kind} name="value" />`,
      `<input type="checkbox" class="sr-only" name="all" checked={all} />`,
      `<input type="checkbox" class="peer opacity-0" name="all" />`,
      `<input type="text" tabindex="-1" aria-hidden="true" name="trap" />`,
      // no component for it
      `<input type="file" name="photo" />`,
      // the element inside a part of Aurora's: its own markup, handed over by a snippet
      `<Checkbox>{#snippet child({ props })}<button {...props}>x</button>{/snippet}</Checkbox>`,
      `<TogglePill pressed={on}>Mine</TogglePill>`,
      `<Button type="submit">Save</Button>`,
      // a table that only arranges: the text of an e-mail
      `<table role="presentation"><tbody></tbody></table>`,
    ],
  },
  check: (file) =>
    file
      .tags()
      .filter(
        ({ name, tag, classes }) =>
          /^[a-z]+$/.test(name) &&
          !UNSEEN.test(tag) &&
          !classes.some((c) => HIDDEN.test(c)) &&
          !/\{\s*\.\.\./.test(tag),
      )
      .flatMap(({ name, tag, index }) => {
        const role = literal(tag, "role");
        const instead =
          role === "presentation" || role === "none"
            ? undefined
            : (ROLES[role] ??
              (name === "button" && /\saria-pressed(?=[\s=/>])/.test(tag)
                ? "TogglePill, Switch for a setting, OptionGrid for one of several"
                : undefined) ??
              ELEMENTS[name] ??
              (name === "input" ? INPUTS[typeOf(tag)] : undefined));
        return instead
          ? [
              {
                index,
                message: `<${name}> made by hand; Aurora has ${instead}`,
              },
            ]
          : [];
      }),
};
