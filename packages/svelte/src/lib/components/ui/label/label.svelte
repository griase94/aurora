<script lang="ts">
	import type { HTMLLabelAttributes } from "svelte/elements";
	import type { ControlSize } from "../_shared/control-size.js";
	import { cn, type WithElementRef } from "../../../utils.js";
	import { messageKey } from "../_shared/message-key.js";

	let {
		ref = $bindable(null),
		class: className,
		disabled = false,
		optional = false,
		size = "md",
		messages,
		children,
		...restProps
	}: WithElementRef<HTMLLabelAttributes, HTMLLabelElement> & {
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
		/** `sm | md | lg`; `lg` is 15px for a large field. */
		size?: Exclude<ControlSize, "xl">;
		/** Overrides the component's own words. */
		messages?: Partial<{ optional: string }>;
	} = $props();

	// Only the `field.optional` key, not the whole messages machinery.
	const optionalWord = messageKey("field", "optional", "optional");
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
<label
	bind:this={ref}
	data-slot="label"
	data-size={size}
	data-disabled={disabled ? "" : undefined}
	class={cn(
		// data-disabled reads the prop on the label ITSELF; the group-
		// rule is the ancestor case. An earlier version had only the group rule, which
		// compiles to `.group[data-disabled] *` and never matched the label
		// that carries the attribute, so `<Label disabled>` stayed ink-700.
		"flex items-center gap-2 text-body font-medium text-ink-700 select-none data-disabled:cursor-not-allowed data-disabled:text-ink-500 data-[size=lg]:text-lead text-balance group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:text-ink-500 peer-disabled:cursor-not-allowed peer-disabled:text-ink-500",
		optional && "flex-wrap items-baseline gap-x-1.5 gap-y-0",
		className
	)}
	{...restProps}
>
	{@render children?.()}{#if optional}<span data-slot="field-optional" class="text-meta font-normal text-ink-500"
			>{messages?.optional ?? optionalWord()}</span
		>{/if}
</label>
