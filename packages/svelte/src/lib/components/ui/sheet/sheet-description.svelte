<script lang="ts">
	import { Dialog as SheetPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: SheetPrimitive.DescriptionProps = $props();
</script>

<SheetPrimitive.Description
	bind:ref
	data-slot="sheet-description"
	class={cn("text-lead text-ink-700 text-pretty [overflow-wrap:break-word] hyphens-auto [hyphenate-limit-chars:10_4_4]", className)}
	{...restProps}
/>
