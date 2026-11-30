<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: DialogPrimitive.TitleProps = $props();
</script>

<!-- Long German titles wrap balanced; a word longer than the line (200 %
     text on a phone) breaks at a syllable. Only the title keeps clear of the
     close button, which is centred on its first line. -->
<DialogPrimitive.Title
	bind:ref
	data-slot="dialog-title"
	class={cn(
		"text-title-s font-semibold text-ink-900 text-balance [overflow-wrap:break-word] hyphens-manual in-data-has-close:pe-10",
		className
	)}
	{...restProps}
/>
