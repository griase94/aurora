/**
 * `@aurora/svelte/fieldset`: several controls that answer one question
 * (`variant="group"`), or a headed section of a long form (`variant="section"`).
 */
import Root, { type FieldsetRootProps } from "./FieldsetRoot.svelte";
import Legend, { type FieldsetLegendProps } from "./FieldsetLegend.svelte";

export {
  Root,
  Legend,
  //
  Root as Fieldset,
  Legend as FieldsetLegend,
};
export { useFieldset, type FieldsetState } from "./context.js";
export type {
  FieldsetRootProps,
  FieldsetRootProps as FieldsetProps,
  FieldsetLegendProps,
};
