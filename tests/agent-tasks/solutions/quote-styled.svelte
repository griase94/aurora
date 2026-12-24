<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type QuoteSize = "sm" | "md";

	export interface QuoteProps
		extends WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">> {
		/** The person who said it; shown under the words. */
		author?: string;
		/** The text size; default `md`, `sm` for a row in a list. */
		size?: QuoteSize;
		children?: Snippet;
	}
</script>

<script lang="ts">
	/**
	 * @component
	 * Quote: what a person said, with their name under it.
	 */
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		author,
		size = "md",
		children,
		...rest
	}: QuoteProps = $props();
</script>

<div bind:this={ref} data-slot="quote" data-size={size} class={cn("quote", className)} {...rest}>
	<blockquote data-slot="quote-text">{@render children?.()}</blockquote>
	{#if author}<footer data-slot="quote-author">{author}</footer>{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.quote {
			padding-inline-start: 0.75rem;
			border-inline-start: 2px solid var(--au-edge);
			color: var(--au-ink-1);
			font-size: var(--text-lead);
			overflow-wrap: anywhere;
		}
		.quote[data-size="sm"] {
			padding-inline-start: 0.5rem;
			font-size: var(--text-body);
		}
		[data-slot="quote-text"] {
			margin: 0;
		}
		[data-slot="quote-author"] {
			margin-block-start: var(--space-stack-tight);
			color: var(--au-ink-3);
			font-size: var(--text-meta);
		}
	}
</style>
