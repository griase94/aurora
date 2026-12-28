<script lang="ts" module>
	export const TAG_TONES = ["neutral", "brand"] as const;
	export type TagTone = (typeof TAG_TONES)[number];
	export const TAG_SIZES = ["sm", "md"] as const;
	export type TagSize = (typeof TAG_SIZES)[number];
</script>

<script lang="ts">
	import type { Snippet } from "svelte";
	import { cn } from "../../../utils.js";

	let {
		children,
		tone = "neutral",
		size = "md",
		class: className,
	}: { children: Snippet; tone?: TagTone; size?: TagSize; class?: string } = $props();
</script>

<span
	data-slot="tag"
	class={cn(
		"inline-flex items-center rounded-full",
		tone === "brand" ? "bg-brand-100 text-brand-800" : "bg-muted text-foreground",
		size === "sm" ? "px-1.5 text-micro" : "px-2 text-meta",
		className,
	)}
>
	{@render children()}
</span>
