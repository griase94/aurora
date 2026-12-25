/**
 * What an empty press says about a control in the form's own words: those the
 * control carries itself (`data-required-message`), else those of the field it
 * stands in. The innermost field answers, also when it has none: the words of a
 * field further out are about something else.
 */
export function ownRequiredWords(control: Element | null | undefined): string | undefined {
  const at = control?.closest<HTMLElement>(
    '[data-required-message], [data-slot="field"], [data-slot="field-group"]',
  );
  return at?.dataset["requiredMessage"] || undefined;
}
