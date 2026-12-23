/**
 * `@aurora/svelte/form-footer`: a form's submit with its guardrail
 * (FormFooter.svelte sits at the top of ui/ until the package move).
 */
import type { ComponentProps } from "svelte";
import FormFooter, { STICKY_FOOTER, stickyFooter, type FormGap } from "../FormFooter.svelte";

export { FormFooter, STICKY_FOOTER, stickyFooter, type FormGap };
export type FormFooterProps = ComponentProps<typeof FormFooter>;
