<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/** The scale of a quote: `md` on its own, `sm` in a row of a list. */
	export type QuoteSize = "sm" | "md";

	export type QuoteProps = WithElementRef<HTMLAttributes<HTMLElement>> & {
		/** Who said it: the name stands under the words. Left out, nothing stands there. */
		author?: string;
		/** The scale: `md` (default) on its own, `sm` in a row of a list. */
		size?: QuoteSize;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * Quote: a person's own words, set off from the text around them by a quiet
	 * line at the start edge. The words are the children; `author` stands under
	 * them and outside the quotation, because the name is not part of it.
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

	const small = $derived(size === "sm");
</script>

<figure
	bind:this={ref}
	data-slot="quote"
	data-size={size}
	class={cn(
		"m-0 flex min-w-0 flex-col border-s-2 border-(--au-edge-input)",
		small ? "gap-1 ps-2" : "gap-stack-tight ps-3",
		className,
	)}
	{...rest}
>
	<blockquote
		data-slot="quote-text"
		class={cn("m-0 text-(--au-ink-1) [overflow-wrap:anywhere]", small ? "text-body" : "text-lead")}
	>
		{@render children?.()}
	</blockquote>
	{#if author}
		<figcaption data-slot="quote-author" class="text-meta text-(--au-ink-3) [overflow-wrap:anywhere]">
			{author}
		</figcaption>
	{/if}
</figure>
