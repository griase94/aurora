/**
 * `FieldGroup` names its control by id: `for` on the group, the same `id` on
 * the control. Without it the label belongs to nothing: a press on it does not
 * reach the field, and a screen reader reads a field without a name.
 *
 * It speaks only where the text settles it: every part inside is an element or
 * one of Aurora's own, and none has the id. A part of the app's own may carry
 * the id itself.
 */
const AURORA = new Set(
  (
    "Input Textarea Select Select.Root Select.Trigger SelectTrigger Combobox " +
    "Checkbox Switch RadioGroup SmartField EmailField IbanField MoneyField " +
    "NumberField DateField FileField Button Label Badge"
  ).split(" "),
);
/** An attribute that hands an id on: `id`, `bind:id`, `inputId`, not `data-id`. */
const ID = "(?<![\\w-])(?:bind:)?(?:id|[a-z]\\w*Id)";
/** An id the text does not spell out: an expression, a shorthand, a spread, an attachment. */
const UNSAID = new RegExp(
  `${ID}\\s*=\\s*(?:\\{(?!\\s*(["'\`])[^"'\`$]*\\1\\s*\\})|["'][^"']*\\{)|\\{\\s*(?:id|[a-z]\\w*Id)\\s*\\}|bind:id(?!\\s*=)|\\bid["']?\\s*(?::(?!\\s*["'])|[,}])|\\{\\s*(?:\\.\\.\\.|@attach)|\\suse:`,
);
/** The parts the file imports from somewhere else: an `Input` of the app's own is not Aurora's. */
const foreign = (/** @type {string} */ code) =>
  new Set(
    [...code.matchAll(/\bimport\s+([^;"']+?)\s+from\s+["']([^"']+)["']/g)]
      .filter(([, , from = ""]) => !/\baurora[-/]svelte\b/.test(from))
      .flatMap(([, names = ""]) => names.match(/\b[A-Z]\w*/g) ?? []),
  );

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "group-for",
  level: "error",
  files: "svelte",
  finds:
    "the `for` of a `FieldGroup` names an id that no control inside it has",
  todo: "give the control that `id`: `for` and `id` are the same word (rule 1 of the reference)",
  from: "references/forms.md",
  examples: {
    bad: [
      `<FieldGroup label="Amount" for="amount">\n  {#snippet children()}\n    <MoneyField name="amount" bind:cents />\n  {/snippet}\n</FieldGroup>`,
      `<FieldGroup label="Photo" for="photo">{#snippet children({ describedBy })}<input type="file" name="photo" id="file" aria-describedby={describedBy} />{/snippet}</FieldGroup>`,
      `<script>\n  import { Input } from "@aurora/svelte/input";\n</script>\n<FieldGroup label="Name" for="name">{#snippet children()}<Input name="name" />{/snippet}</FieldGroup>`,
      // the word stands there, but not as the id
      `<FieldGroup label="Email" for="email">{#snippet children()}<input type="email" name="email" autocomplete="email" data-id="email" />{/snippet}</FieldGroup>`,
    ],
    good: [
      `<FieldGroup label="Amount" for="amount">{#snippet children({ describedBy, invalid })}<MoneyField id="amount" name="amount" {describedBy} {invalid} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<input id=amount />{/snippet}</FieldGroup>`,
      // an id from the script
      `<FieldGroup label="Amount" for={amountId}>{#snippet children()}<MoneyField id={amountId} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<MoneyField {id} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<MoneyField bind:id />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<MoneyField { ...field } />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<Combobox inputProps={{ id: fieldId }} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<Combobox inputProps={{ id: "amount" }} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<Combobox inputProps={{ "id": fieldId }} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<input {@attach named} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<input use:named />{/snippet}</FieldGroup>`,
      // a part of the app's own: it may set the id itself, or take it under another name
      `<FieldGroup label="Member" for="member">{#snippet children({ describedBy })}<MemberPicker name="member" {describedBy} />{/snippet}</FieldGroup>`,
      `<script>\n  import Input from "$lib/ui/Input.svelte";\n</script>\n<FieldGroup label="Name" for="name">{#snippet children()}<Input name="name" />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Category" for="category">{#snippet children()}<CategoryPicker inputId="category" />{/snippet}</FieldGroup>`,
      // the control is somewhere else: nothing to say about it here
      `<FieldGroup label="Amount" for="amount" {children} />`,
      `<FieldGroup label="Amount" for="amount">{@render children()}</FieldGroup>`,
    ],
  },
  check(file) {
    const all = file.tags();
    const own = foreign(file.code);
    const known = (/** @type {string} */ name) =>
      /^[a-z][a-z0-9]*$/.test(name) ||
      (AURORA.has(name) && !own.has(name.split(".")[0] ?? ""));
    return file
      .tags("FieldGroup")
      .filter(({ index, tag, body }) => {
        const id = /\sfor\s*=\s*(?:\{\s*)?(["'])([^"'{}]+)\1/.exec(tag)?.[2];
        if (!id || /@render|@html/.test(body)) return false;
        const from = index + tag.length;
        const inside = all.filter(
          (t) => t.index >= from && t.index < from + body.length,
        );
        const word = id.replace(/[^\w-]/g, "\\$&");
        const named = new RegExp(
          `(?:${ID}\\s*=\\s*(?:\\{\\s*)?|\\bid["']?\\s*:\\s*)(?:(["'\`])${word}\\1|${word}(?=[\\s/>]))`,
        );
        return (
          inside.length > 0 &&
          inside.every(
            (t) => known(t.name) && !UNSAID.test(t.tag) && !named.test(t.tag),
          )
        );
      })
      .map(({ index }) => ({ index }));
  },
};
