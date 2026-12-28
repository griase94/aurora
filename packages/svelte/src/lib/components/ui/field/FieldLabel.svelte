<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes, HTMLLabelAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type FieldLabelProps = WithElementRef<Omit<HTMLLabelAttributes, "children">> & {
		children: Snippet;
	};
</script>

<!--
@component
The field's name. A `<label for>` pointing at the field's control; for a control a label cannot
name (`labelable={false}` on the root) a text with an id that names the control through
`aria-labelledby`, and pressing it focuses the control. Draws the word "optional" when the root
says `optional`.
-->
<script lang="ts">
	import { onDestroy } from "svelte";
	import { cn } from "../../../utils.js";
	import { useWords } from "../_shared/words.js";
	import { getFieldContext } from "./context.svelte.js";

	let { ref = $bindable(null), class: className, children, ...rest }: FieldLabelProps = $props();

	const field = getFieldContext();
	if (field) onDestroy(field.addLabel());
	// The same attributes on the `<span>` a non-labelable field draws instead of a `<label>`.
	const spanRest = $derived(rest as unknown as HTMLAttributes<HTMLSpanElement>);
	// Only the `field.optional` key, not the whole messages machinery: that
	// would cost this entry several kilobytes.
	const words = useWords("field", { optional: "optional" });
	const optionalWord = $derived(words().optional);
	const base = "flex flex-wrap items-baseline gap-x-1.5 text-body font-medium";
</script>

{#snippet body()}
	<span>{@render children()}</span>{#if field?.optional}<span
			data-slot="field-optional"
			class="text-meta font-normal text-ink-500">{optionalWord}</span
		>{/if}
{/snippet}

{#if field && !field.labelable}
	<span
		bind:this={ref}
		id={field.labelId}
		data-slot="field-label"
		class={cn(base, className)}
		{...spanRest}
		onclick={(e: MouseEvent & { currentTarget: HTMLSpanElement }) => {
			(spanRest.onclick as ((e: MouseEvent) => void) | undefined)?.(e);
			if (!e.defaultPrevented) field.focusControl();
		}}>{@render body()}</span
	>
{:else}
	<label
		bind:this={ref}
		for={field?.controlId}
		id={field?.labelId}
		data-slot="field-label"
		class={cn(base, className)}
		{...rest}>{@render body()}</label
	>
{/if}
