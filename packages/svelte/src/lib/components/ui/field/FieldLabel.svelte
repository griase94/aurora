<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLLabelAttributes } from "svelte/elements";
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
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { fieldMessages } from "../field-messages/messages.js";
	import { getFieldContext } from "./context.svelte.js";

	let { ref = $bindable(null), class: className, children, ...rest }: FieldLabelProps = $props();

	const field = getFieldContext();
	const t = useMessages(fieldMessages);
	// The key is optional in a pack; the English default fills a gap.
	const optionalWord = $derived(t.optional ?? fieldMessages.en.optional);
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
		{...rest}
		onclick={(e: MouseEvent & { currentTarget: HTMLSpanElement }) => {
			(rest.onclick as ((e: MouseEvent) => void) | undefined)?.(e);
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
