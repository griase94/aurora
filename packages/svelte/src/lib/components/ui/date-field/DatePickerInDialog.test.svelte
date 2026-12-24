<script lang="ts">
	/** Test host: a date in the form of a dialog; `own`: the dialog has a history entry. */
	import * as Dialog from "../dialog/index.js";
	import DatePicker from "./DatePicker.svelte";

	let {
		onselect,
		onDismiss,
		own = false
	}: { onselect: (iso: string) => void; onDismiss: () => void; own?: boolean } = $props();
</script>

<Dialog.Root open>
	<Dialog.Content historyEntry={own ? "edit" : undefined} {onDismiss}>
		<Dialog.Header><Dialog.Title>Edit the receipt</Dialog.Title></Dialog.Header>
		<Dialog.Body><DatePicker pickerId="p1" label="Date" {onselect} /></Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
