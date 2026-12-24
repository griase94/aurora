const TYPED_INPUTS = [
  "input",
  "textarea",
  "Input",
  "Textarea",
  "SmartField",
  "DateField",
  "MoneyField",
  "NumberField",
  "AmountField",
  "EmailField",
  "IbanField",
  "HeroField",
  "Combobox",
  "PostcodeCity",
];

/** Whether the tag turns the drag off, or may do so through a spread. */
function dragIsOff(/** @type {string} */ tag) {
  if (/\{\s*\.\.\./.test(tag) || /\{\s*dragToDismiss\s*\}/.test(tag))
    return true;
  const value =
    /(?<!\{\s*)\bdragToDismiss\b\s*(?:=\s*(\{[^}]*\}|"[^"]*"))?/.exec(tag);
  // The bare attribute means true.
  return (
    value?.[1] !== undefined && !/^\{\s*true\s*\}$|^"true"$/.test(value[1])
  );
}

/**
 * Each dialog with its own body, so a second dialog in the file is judged on
 * its own. A body that renders a snippet is judged by the whole file's
 * inputs, since the snippet may be defined elsewhere.
 * @type {import("../screen-rules.mjs").ScreenRule}
 */
export default {
  id: "dialog-drag",
  level: "review",
  files: "any",
  finds:
    "a dialog with typed input that can be dragged closed on a phone (no `dragToDismiss` on its `Dialog.Content`)",
  todo: "set `dragToDismiss={false}`",
  from: "references/dialogs.md",
  examples: {
    bad: [
      "<Dialog.Content><Input bind:value={name} /></Dialog.Content>",
      "<DialogContent dragToDismiss><textarea></textarea></DialogContent>",
      "<Dialog.Content><Combobox.Root><Combobox.Input /></Combobox.Root></Dialog.Content>",
      "{#snippet form()}<DateField />{/snippet}\n<Dialog.Content>{@render form()}</Dialog.Content>",
    ],
    good: [
      "<Dialog.Content dragToDismiss={false}><Input bind:value={name} /></Dialog.Content>",
      "<Dialog.Content {...NO_DRAG_DISMISS}><Input bind:value={name} /></Dialog.Content>",
      '<Dialog.Content><input type="hidden" name="id" />Delete it?</Dialog.Content>',
      "<Input bind:value={name} />\n<Dialog.Content>Delete it?</Dialog.Content>",
    ],
  },
  check(file) {
    // `Combobox.Root` is a Combobox
    const typed = file
      .tags()
      .filter(({ name }) => TYPED_INPUTS.includes(name.split(".")[0] ?? ""))
      .filter(({ tag }) => !/type\s*=\s*["']hidden["']/.test(tag));
    return file
      .tags("Dialog.Content", "DialogContent")
      .filter(({ index, tag, body }) => {
        const from = index + tag.length;
        const holdsOne = typed.some(
          (t) => t.index >= from && t.index < from + body.length,
        );
        return (
          (holdsOne || (/\{@render\b/.test(body) && typed.length > 0)) &&
          !dragIsOff(tag)
        );
      })
      .map(({ index }) => ({ index }));
  },
};
