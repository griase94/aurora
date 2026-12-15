<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type DialogDescriptionProps = WithElementRef<HTMLAttributes<HTMLParagraphElement>, HTMLElement>;
</script>

<!--
@component
What the dialog is about or what follows: the content's `aria-describedby` points at it.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { cn } from "../../../utils.js";

	let { ref = $bindable(null), class: className, ...restProps }: DialogDescriptionProps = $props();
</script>

<DialogPrimitive.Description
	bind:ref
	data-slot="dialog-description"
	class={cn("text-lead text-ink-700 text-pretty [overflow-wrap:break-word] hyphens-manual *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-ink-900", className)}
	{...restProps as Omit<DialogPrimitive.DescriptionProps, "ref" | "class">}
/>
