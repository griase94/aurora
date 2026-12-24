/**
 * `FieldGroup` names its control by id: `for` on the group, the same `id` on
 * the control. Without it the label belongs to nothing: a press on it does not
 * reach the field, and a screen reader reads a field without a name.
 */

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "group-for",
  level: "error",
  files: "svelte",
  finds:
    "the `for` of a `FieldGroup` names an id that no control inside it has",
  todo: "give the control that `id` (`for` and `id` are the same word)",
  from: "references/forms.md, rule 1. A form was handed over with an amount whose label named nothing.",
  examples: {
    bad: [
      `<FieldGroup label="Amount" for="amount">\n  {#snippet children()}\n    <MoneyField name="amount" bind:cents />\n  {/snippet}\n</FieldGroup>`,
      `<FieldGroup label="Photo" for="photo">{#snippet children({ describedBy })}<input type="file" name="photo" id="file" aria-describedby={describedBy} />{/snippet}</FieldGroup>`,
    ],
    good: [
      `<FieldGroup label="Amount" for="amount">{#snippet children({ describedBy, invalid })}<MoneyField id="amount" name="amount" {describedBy} {invalid} />{/snippet}</FieldGroup>`,
      // an id from the script
      `<FieldGroup label="Amount" for={amountId}>{#snippet children()}<MoneyField id={amountId} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<MoneyField {id} />{/snippet}</FieldGroup>`,
      `<FieldGroup label="Amount" for="amount">{#snippet children()}<MoneyField {...field} />{/snippet}</FieldGroup>`,
      // a part of the app's own takes the id under another name
      `<FieldGroup label="Category" for="category">{#snippet children()}<CategoryPicker inputId="category" />{/snippet}</FieldGroup>`,
      // the control is somewhere else: nothing to say about it here
      `<FieldGroup label="Amount" for="amount" {children} />`,
      `<FieldGroup label="Amount" for="amount">{@render children()}</FieldGroup>`,
    ],
  },
  check: (file) =>
    file
      .tags("FieldGroup")
      .filter(({ tag, body }) => {
        const id = /\sfor\s*=\s*(?:\{\s*)?(["'])([^"'{}]+)\1/.exec(tag)?.[2];
        if (!id || !/<[\w.]+/.test(body)) return false;
        // an id the text does not spell out: in an expression, a spread, a snippet from outside
        if (
          /[\s{]id\s*=\s*(?:["'][^"']*)?\{|\{id\}|\{\.\.\.|@render/.test(body)
        )
          return false;
        const named = new RegExp(
          `(?<!\\sname)\\s*=\\s*(?:\\{\\s*)?(["'\`])${id.replace(/[^\w-]/g, "\\$&")}\\1`,
        );
        return !named.test(body);
      })
      .map(({ index }) => ({ index })),
};
