<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: DialogPrimitive.DescriptionProps = $props();
</script>

<!-- bits-ui wires it to the content's aria-describedby. -->
<DialogPrimitive.Description
	bind:ref
	data-slot="dialog-description"
	class={cn("text-lead text-ink-700 text-pretty [overflow-wrap:break-word] hyphens-manual *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-ink-900", className)}
	{...restProps}
/>
