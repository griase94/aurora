<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type DialogTriggerProps = WithElementRef<
		Omit<HTMLButtonAttributes, "children">,
		HTMLButtonElement
	> & {
		/** The trigger's label. */
		children?: Snippet;
		/** Render the trigger as your own element; spread `props` on it. */
		child?: Snippet<[{ props: Record<string, unknown> }]>;
	};
</script>

<!--
@component
The button that opens the dialog. Focus returns to it when the dialog closes;
around a menu's row that has left, to the menu's button. Where several open one
dialog, to the one that was pressed.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { dialogTrigger } from "./trigger.svelte.js";

	let { ref = $bindable(null), type = "button", onclick, onkeydown, ...restProps }: DialogTriggerProps = $props();

	const press = dialogTrigger(() => ref, () => ({ onclick, onkeydown }));
</script>

<DialogPrimitive.Trigger
	bind:ref
	data-slot="dialog-trigger"
	{type}
	{...restProps as Omit<DialogPrimitive.TriggerProps, "ref" | "type" | "onclick" | "onkeydown">}
	{...press}
/>
