<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type FieldsetLegendProps = WithElementRef<Omit<HTMLAttributes<HTMLLegendElement>, "children">> & {
		children: Snippet;
	};
</script>

<!--
@component
The fieldset's name: a label for a `group`, a real heading (`h2`–`h6`) for a `section`, so heading
navigation finds every section of a long form. The fieldset's description and error follow it.
-->
<script lang="ts">
	import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
	import { cn } from "../../../utils.js";
	import { useWords } from "../_shared/words.js";
	import { getFieldsetContext } from "./context.js";

	let { ref = $bindable(null), class: className, children, ...rest }: FieldsetLegendProps = $props();

	const fieldset = getFieldsetContext();
	fieldset?.legend();
	const section = $derived(fieldset?.variant === "section");
	// `caps` is in fieldset.css, the ink of all three too: under the utilities, so
	// a class on the Legend wins, and a disabled section can quieten its heading.
	const LOOK = { title: "text-title-s font-semibold", lead: "text-lead font-semibold", caps: "" };
	const words = useWords("field", { required: "required" });
</script>

{#snippet asked()}{#if fieldset?.required}<span class="sr-only" data-slot="fieldset-required">{` ${words().required}`}</span>{/if}{/snippet}

<legend
	bind:this={ref}
	data-slot="fieldset-legend"
	class={cn("fieldset-legend", section ? LOOK[fieldset?.heading ?? "title"] : "text-body font-medium", className)}
	{...rest}
>
	{#if section}
		<svelte:element
			this={`h${fieldset?.headingLevel ?? 2}`}
			data-slot="fieldset-heading"
			class="flex items-start gap-2 text-balance"
			>{#if fieldset?.invalid && !fieldset.saysError}<CircleAlertIcon
					data-slot="fieldset-invalid-icon"
					class="mt-[0.2em] size-3.5 flex-none text-severity-critical-accent"
					aria-hidden="true"
				/>{/if}<span>{@render children()}{@render asked()}</span></svelte:element
		>
	{:else}
		{@render children()}{@render asked()}
	{/if}
</legend>
{#if fieldset}{@render fieldset.line()}{/if}
