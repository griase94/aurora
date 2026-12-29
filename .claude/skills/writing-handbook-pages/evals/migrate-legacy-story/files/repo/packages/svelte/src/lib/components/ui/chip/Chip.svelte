<script lang="ts" module>
	export type ChipTone = "neutral" | "brand";
</script>

<script lang="ts">
	/**
	 * Chip: one short word on a quiet ground, inside a line of text.
	 * @component
	 */
	import type { Snippet } from "svelte";
	import { cn } from "../../../utils.js";

	let {
		children,
		tone = "neutral",
		class: className,
	}: {
		children: Snippet;
		/** The ground: `neutral` (default) or `brand`. */
		tone?: ChipTone;
		class?: string;
	} = $props();
</script>

<span
	data-slot="chip"
	class={cn(
		"inline-flex items-center rounded-full px-2 text-meta",
		tone === "brand" ? "bg-brand-100 text-brand-800" : "bg-muted text-foreground",
		className,
	)}
>
	{@render children()}
</span>
