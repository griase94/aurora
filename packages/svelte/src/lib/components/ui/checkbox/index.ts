import type { ComponentProps } from "svelte";
import Checkbox from "./Checkbox.svelte";
import CheckboxRow, { type CheckboxRowProps } from "./CheckboxRow.svelte";

export { Checkbox, CheckboxRow };
export type CheckboxProps = ComponentProps<typeof Checkbox>;
export type { CheckboxRowProps };
