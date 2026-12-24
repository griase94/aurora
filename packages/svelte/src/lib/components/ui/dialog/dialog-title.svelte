<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";

	export type DialogTitleProps = WithElementRef<HTMLAttributes<HTMLHeadingElement>, HTMLElement> & {
		/** Heading level; default 2. */
		level?: HeadingLevel;
	};
</script>

<!--
@component
The dialog's name: the content's `aria-labelledby` points at it. Every dialog has one.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let { ref = $bindable(null), class: className, level = 2, ...restProps }: DialogTitleProps = $props();
</script>

<!-- Long titles wrap balanced; a word longer than the line (200 % text on a
     phone) breaks at a syllable. Only the title keeps clear of the close
     button, which is centred on its first line. -->
<DialogPrimitive.Title
	bind:ref
	{level}
	data-slot="dialog-title"
	class={cn(
		"text-title-s font-semibold text-ink-900 text-balance [overflow-wrap:break-word] hyphens-manual in-data-has-close:pe-10 focus-visible:outline-hidden",
		// Short viewport: the compact header's title, at the lead size.
		"in-[[data-slot=dialog-content][data-short]]:text-lead",
		// It takes the first focus under a finger and is no tab stop: no ring.
		"focus-visible:outline-hidden",
		className
	)}
	{...restProps as Omit<DialogPrimitive.TitleProps, "ref" | "level" | "class">}
/>
