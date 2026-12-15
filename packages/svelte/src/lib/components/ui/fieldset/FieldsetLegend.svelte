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
	import { getFieldsetContext } from "./context.js";

	let { ref = $bindable(null), class: className, children, ...rest }: FieldsetLegendProps = $props();

	const fieldset = getFieldsetContext();
	const section = $derived(fieldset?.variant === "section");
	const description = $derived(fieldset?.description);
	const messages = $derived(fieldset?.messages ?? []);
</script>

<legend
	bind:this={ref}
	data-slot="fieldset-legend"
	class={cn(section ? "text-title-s font-semibold text-ink-900" : "text-body font-medium", className)}
	{...rest}
>
	{#if section}
		<svelte:element
			this={`h${fieldset?.headingLevel ?? 2}`}
			data-slot="fieldset-heading"
			class="flex items-start gap-2 text-balance"
			>{#if fieldset?.invalid}<CircleAlertIcon
					data-slot="fieldset-invalid-icon"
					class="mt-[0.2em] size-3.5 flex-none text-severity-critical-accent"
					aria-hidden="true"
				/>{/if}<span>{@render children()}</span></svelte:element
		>
	{:else}
		{@render children()}
	{/if}
</legend>
{#if fieldset}
	<!-- The group's own line, read before its parts. -->
	<div data-slot="fieldset-line" data-empty={description || messages.length ? undefined : ""}>
		{#if typeof description === "string"}
			<p id={fieldset.descriptionId} data-slot="fieldset-description" class="max-w-[70ch] text-ink-500 text-pretty {section ? 'text-body' : 'text-meta'}">
				{description}
			</p>
		{:else if description}
			<div id={fieldset.descriptionId} data-slot="fieldset-description" class="max-w-[70ch] text-ink-500 text-pretty {section ? 'text-body' : 'text-meta'}">
				{@render description()}
			</div>
		{/if}
		<div
			id={messages.length ? fieldset.errorId : undefined}
			aria-live={fieldset.summaryOwned ? "off" : "polite"}
			data-slot="fieldset-error-live"
		>
			{#each messages as message, i (i)}
				<p data-slot="fieldset-error" class="flex max-w-[70ch] items-start gap-1.5 text-meta text-severity-critical-text">
					<CircleAlertIcon class="mt-px size-3.5 flex-none" aria-hidden="true" /><span class="text-balance">{message}</span>
				</p>
			{/each}
		</div>
	</div>
{/if}
