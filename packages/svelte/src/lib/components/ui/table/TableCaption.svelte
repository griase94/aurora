<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { TableCaptionSide } from "./types.js";

	export type TableCaptionProps = WithElementRef<
		Omit<HTMLAttributes<HTMLElement>, "children">
	> & {
		/** Above the table as its title (default `top`), or under it as a note. */
		side?: TableCaptionSide;
		/** The caption's text. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/** Table.Caption: what the table is, above it, or a note under it. */
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		side = "top",
		children,
		...rest
	}: TableCaptionProps = $props();
</script>

<caption
	bind:this={ref}
	data-slot="table-caption"
	data-side={side}
	class={cn(className)}
	{...rest}>{@render children?.()}</caption
>
