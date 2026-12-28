/**
 * FieldMessages: every string the form-field family shows or announces,
 * in one typed object (toolkit form-fields).
 *
 * Aurora core is app-agnostic, so the core ships ENGLISH defaults and no
 * domain words. A product speaks its own language by providing a pack once,
 * near its root:
 *
 *   <FieldMessagesProvider messages={fieldMessagesDe}>…</FieldMessagesProvider>
 *
 * or with `setFieldMessages(fieldMessagesDe)` in a layout's script. A single
 * component can still override single keys through its own `messages` prop.
 * Resolution, last wins: core default -> nearest provider -> `messages` prop.
 *
 * The reference app's pack lives in the product layer
 * (packages/svelte/src/lib/locales/de/field-messages.ts), not here.
 *
 * Functions, not templates: word order differs between languages
 * ("Abfluss-Datum zurücksetzen" vs "Reset Abfluss-Datum"), so each
 * sentence is built by the pack that knows its grammar.
 */
import { defineFamily } from "../../../locales/types.js";
import { provideAurora, useMessages } from "../_shared/aurora-context.js";

/** One piece of a formatted list: a name, or the punctuation between names. */
export interface ListPart {
  type: "element" | "literal";
  value: string;
}

/** A `listParts` for any locale Intl knows (`type` and `style` as in Intl.ListFormat). */
export function intlListParts(
  locale: string,
  options: Intl.ListFormatOptions = { type: "conjunction", style: "long" },
): (names: string[]) => ListPart[] {
  const fmt = new Intl.ListFormat(locale, options);
  return (names) => fmt.formatToParts(names) as ListPart[];
}

export interface FieldMessages {
  /** DerivedValue: the trailing affordance on the derived line. */
  change: string;
  /** DerivedValue: announced once the person takes over the value. */
  overridden: (label: string) => string;
  /** DerivedValue: announced after a reset, with the value that came back. */
  restored: (label: string, source: string, value: string) => string;
  /** DerivedValue: accessible name of the reset link beside the field label. */
  resetName: (label: string, source: string) => string;
  /** FormGateLine (count mode): the count phrase. */
  gateCount: (open: number) => string;
  /** FormGateLine (count mode): the line once nothing is open and no `text` was given. */
  gateDone: string;
  /** FormGateLine (count mode): the mark between the count and the names ("·"). */
  gateDivider: string;
  /**
   * A list of names as parts, in this language's list form: "a, b, c" in the
   * core, "a, b und c" in German. The shape of Intl.ListFormat's
   * formatToParts, so a pack usually returns exactly that. Each `element`
   * part is one name in order (a caller may render it as a button); each
   * `literal` part is the punctuation between them.
   */
  listParts: (names: string[]) => ListPart[];
  /** FormSection (live): visually hidden text after the title once complete. */
  sectionComplete: string;
  /**
   * FieldGroup: the quiet word beside the label of an optional field. Optional
   * in the pack, because "optional" is also the German word.
   */
  optional?: string;
  /**
   * Fieldset: said after the legend of a `required` group, whose controls
   * cannot say it one by one ("Choose at least one day").
   */
  required?: string;
  /** ErrorSummary: the heading over the list of gaps after a refused submit. */
  summaryTitle: (count: number) => string;
  /**
   * ErrorSummaryEcho: the submit row's one line after a refused submit, in
   * place of the gate line. It counts what the summary lists, so the row and
   * the list never disagree.
   */
  summaryEcho: (count: number) => string;
}

/** Core defaults: English, no domain words. */
export const fieldMessagesEn: FieldMessages = {
  change: "Change",
  overridden: (label) => `${label}: your own value`,
  restored: (label, source, value) => `${label}: ${source} again, ${value}`,
  resetName: (label, source) => `Reset ${label}: ${source}`,
  gateCount: (open) => `${open} still open`,
  gateDone: "All set",
  gateDivider: "·",
  // "a, b, c": a gate names what is open, it does not list for prose.
  listParts: intlListParts("en", { type: "unit", style: "short" }),
  sectionComplete: "(complete)",
  optional: "optional",
  required: "required",
  summaryTitle: (count) =>
    count === 1 ? "One thing still needs you" : `${count} things still need you`,
  summaryEcho: (count) =>
    count === 1
      ? "One thing is still open, see the top."
      : `${count} things still open, the list is at the top.`,
};

/** The form-field family: its name and English defaults (see `useMessages`). */
export const fieldMessages = defineFamily("field", fieldMessagesEn);

/**
 * Provide some keys of this family to every form-field component below the
 * calling component, over the packs above. Call during initialisation.
 *
 * @deprecated Use `provideAurora({ messages: { field: messages } })`.
 */
export function setFieldMessages(messages: Partial<FieldMessages>): FieldMessages {
  provideAurora({ messages: { field: messages } });
  return getFieldMessages();
}

/**
 * The pack in effect here, live: English defaults, then the packs of
 * AuroraContext. Call during component initialisation.
 */
export function getFieldMessages(): FieldMessages {
  return useMessages(fieldMessages);
}
