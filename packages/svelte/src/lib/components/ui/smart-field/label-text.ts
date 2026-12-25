/**
 * label-text — a field's label as a screen reader says it, for the sentences
 * a smart field speaks about itself („Vorschlag unter dem Feld E-Mail
 * optional: …").
 *
 * The label's visible parts are separate elements (FieldGroup: the name, then
 * the quiet „optional"); their text joined without a space came out as
 * „E-Mailoptional". Hidden parts (`aria-hidden`) are left out, and so is the
 * control itself where the label stands around it.
 */
export function accessibleLabelText(label: Element): string {
  const copy = label.cloneNode(true) as Element;
  copy
    .querySelectorAll('[aria-hidden="true"], button, input, select, textarea')
    .forEach((n) => n.remove());
  // Every element is a word boundary: a space after each, collapsed below.
  copy.querySelectorAll("*").forEach((n) => n.after(" "));
  return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
}
