<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type SheetDescriptionProps = WithElementRef<HTMLAttributes<HTMLParagraphElement>, HTMLElement>;
</script>

<!--
@component
What the sheet is about or what follows: the content's `aria-describedby` points at it.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let { ref = $bindable(null), class: className, ...restProps }: SheetDescriptionProps = $props();
</script>

<DialogPrimitive.Description
	bind:ref
	data-slot="sheet-description"
	class={cn("text-lead text-ink-700 text-pretty [overflow-wrap:break-word] hyphens-auto [hyphenate-limit-chars:10_4_4]", className)}
	{...restProps as Omit<DialogPrimitive.DescriptionProps, "ref" | "class">}
/>
