/**
 * By itself or by a fieldset around it. `:disabled` covers the fieldset in
 * browsers; the explicit check keeps test DOMs (happy-dom) honest too.
 */
const isDisabled = (el: Element): boolean =>
  el.matches(":disabled") || el.closest("fieldset[disabled]") !== null;

/**
 * form-data — what a smart field POSTS.
 *
 * One posting mechanism, no hidden inputs: `name` and `autocomplete` stay on
 * the visible input, so browsers and password managers recognise, fill and
 * save it, and a no-JS submit posts the typed text (the server normalises it
 * with the same pure module). With JS, the field swaps in its PAYLOAD through
 * the form's `formdata` event, which fires on real submits and on
 * `new FormData(form)` — what SvelteKit's `enhance` calls.
 *
 * Payload = the canonical value when the verdict is valid or unusual, else
 * the raw text, so the server answers with its own error instead of
 * receiving nothing.
 */
export function attachFormData(
  input: HTMLInputElement,
  entry: () => { name: string; payload: string } | null,
): () => void {
  const form = input.form;
  if (!form) return () => {};
  const onFormData = (e: FormDataEvent) => {
    const it = entry();
    if (!it || !it.name || isDisabled(input)) return;
    // Rewrite only this input's own entry: rows that repeat one name (read
    // with `getAll`) must each keep their value. The entries follow the
    // form's controls in tree order, so this input's place among the
    // enabled controls of that name is its index in the list.
    // Counted by FormData's own rules: no disabled control (a disabled
    // fieldset included, `:disabled`), no unchecked box or radio, no button
    // (only a submitter posts, and this is not one).
    const named = [...form.elements].filter((el): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => {
      if (!("name" in el) || (el as HTMLInputElement).name !== it.name) return false;
      if (el instanceof HTMLButtonElement) return false;
      if (isDisabled(el)) return false;
      if (el instanceof HTMLInputElement) {
        if (["submit", "button", "reset", "image"].includes(el.type)) return false;
        if ((el.type === "checkbox" || el.type === "radio") && !el.checked) return false;
      }
      return true;
    });
    const values = e.formData.getAll(it.name);
    const at = named.indexOf(input);
    if (named.length <= 1 && values.length <= 1) {
      e.formData.set(it.name, it.payload);
      return;
    }
    // Several entries we cannot map onto controls: leave them as they are
    // (this field posts its visible text) rather than collapse every row of
    // that name into one.
    if (at < 0 || values.length !== named.length) return;
    values[at] = it.payload;
    e.formData.delete(it.name);
    for (const v of values) e.formData.append(it.name, v);
  };
  form.addEventListener("formdata", onFormData);
  return () => form.removeEventListener("formdata", onFormData);
}
