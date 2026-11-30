<script lang="ts">
	import { Label as LabelPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { getFieldMessages } from "../field-messages/index.js";

	let {
		ref = $bindable(null),
		class: className,
		disabled = false,
		optional = false,
		children,
		...restProps
	}: LabelPrimitive.RootProps & {
		/**
		 * The control this names is disabled: the label quiets to `ink-500`.
		 * Explicit, because the CSS relations cannot see it in the usual
		 * order: `peer-disabled` only reaches a label AFTER its field.
		 */
		disabled?: boolean;
		/**
		 * The field is optional: the quiet word FieldGroup draws (FieldMessages
		 * `optional`, `text-meta` `ink-500`, on the label's baseline, 6px
		 * after it). One grammar for a hand-built label too: there used to be
		 * three hand-typed variants (an 8px gap, a centred word, a 12px label).
		 */
		optional?: boolean;
	} = $props();

	const optionalWord = getFieldMessages().optional ?? "optional";
</script>

<!--
	Label type: `text-body` 500 in `ink-700`, one step under the
	15px value it names, so the value leads and the label orients. Disabled is
	`ink-500`, never opacity: an opacity-50 label falls under 4.5:1 and the
	person could no longer read what the dead field was for. Three ways in, for
	the three layouts: the `disabled` prop (a label above its field, the usual
	order), a `group/field` wrapper holding a disabled control (what FieldGroup
	does), and `peer-disabled` (a label after a `peer` field).
-->
<LabelPrimitive.Root
	bind:ref
	data-slot="label"
	data-disabled={disabled ? "true" : undefined}
	class={cn(
		// data-[disabled=true] reads the prop on the label ITSELF; the group-
		// rule is the ancestor case. An earlier version had only the group rule, which
		// compiles to `.group[data-disabled] *` and never matched the label
		// that carries the attribute, so `<Label disabled>` stayed ink-700.
		"flex items-center gap-2 text-body font-medium text-ink-700 select-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:text-ink-500 group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:text-ink-500 peer-disabled:cursor-not-allowed peer-disabled:text-ink-500",
		optional && "flex-wrap items-baseline gap-x-1.5 gap-y-0",
		className
	)}
	{...restProps}
>
	{@render children?.()}{#if optional}<span data-slot="field-optional" class="text-meta font-normal text-ink-500"
			>{optionalWord}</span
		>{/if}
</LabelPrimitive.Root>
