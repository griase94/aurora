<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";

	export type SheetTitleProps = WithElementRef<HTMLAttributes<HTMLHeadingElement>, HTMLElement> & {
		/** Heading level; default 2. */
		level?: HeadingLevel;
	};
</script>

<!--
@component
The sheet's name: the content's `aria-labelledby` points at it. Every sheet has one.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let { ref = $bindable(null), class: className, level = 2, ...restProps }: SheetTitleProps = $props();
</script>

<!-- Long titles wrap balanced; a word longer than the line breaks at a
     syllable. Only the title keeps clear of the close button, which sits on
     its first line at the inline end. -->
<DialogPrimitive.Title
	bind:ref
	{level}
	data-slot="sheet-title"
	class={cn(
		"text-title-s font-semibold text-ink-900 text-balance [overflow-wrap:break-word] hyphens-auto [hyphenate-limit-chars:10_4_4] in-data-has-close:pe-10",
		// It takes the first focus under a finger and is no tab stop: no ring.
		"focus-visible:outline-hidden",
		className
	)}
	{...restProps as Omit<DialogPrimitive.TitleProps, "ref" | "level" | "class">}
/>
