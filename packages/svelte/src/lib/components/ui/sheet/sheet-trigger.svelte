<script lang="ts" module>
	import type { DialogTriggerProps } from "../dialog/dialog-trigger.svelte";

	/** The button that opens the sheet; `child` renders your own element. */
	export type SheetTriggerProps = DialogTriggerProps;
</script>

<!--
@component
The button that opens the sheet. Focus returns to it when the sheet closes;
around a menu's row that has left, to the menu's button. Where several open one
sheet, to the one that was pressed.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { dialogTrigger } from "../dialog/trigger.svelte.js";

	let { ref = $bindable(null), type = "button", onclick, onkeydown, ...restProps }: SheetTriggerProps = $props();

	const press = dialogTrigger(() => ref, () => ({ onclick, onkeydown }));
</script>

<DialogPrimitive.Trigger
	bind:ref
	data-slot="sheet-trigger"
	{type}
	{...restProps as Omit<DialogPrimitive.TriggerProps, "ref" | "type" | "onclick" | "onkeydown">}
	{...press}
/>
