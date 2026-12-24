/**
 * `@aurora/svelte/form-footer`: a form's submit with its guardrail
 * (FormFooter.svelte sits at the top of ui/ until the package move).
 */
import type { ComponentProps } from "svelte";
import FormFooter, { STICKY_FOOTER, stickyFooter } from "../FormFooter.svelte";

export { FormFooter, STICKY_FOOTER, stickyFooter };
export type { FormGap } from "../field-messages/jump.js";
export type FormFooterProps = ComponentProps<typeof FormFooter>;
