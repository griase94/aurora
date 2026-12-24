<script lang="ts">
	/** Test host: a date in the form of a dialog that owns a history entry. */
	import * as Dialog from "../dialog/index.js";
	import DatePicker from "./DatePicker.svelte";

	let { onselect, onDismiss }: { onselect: (iso: string) => void; onDismiss: () => void } = $props();
</script>

<Dialog.Root open>
	<Dialog.Content historyEntry="edit" {onDismiss}>
		<Dialog.Header><Dialog.Title>Edit the receipt</Dialog.Title></Dialog.Header>
		<Dialog.Body><DatePicker pickerId="p1" label="Date" {onselect} /></Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
