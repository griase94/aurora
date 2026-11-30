<script lang="ts">
	import { Dialog as SheetPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: SheetPrimitive.TitleProps = $props();
</script>

<SheetPrimitive.Title
	bind:ref
	data-slot="sheet-title"
	class={cn(
		"text-title-s font-semibold text-ink-900 text-balance [overflow-wrap:break-word] hyphens-auto [hyphenate-limit-chars:10_4_4] in-data-has-close:pe-10",
		className
	)}
	{...restProps}
/>
