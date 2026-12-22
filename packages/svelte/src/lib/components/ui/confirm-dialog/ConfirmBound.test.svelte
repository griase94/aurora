<!-- A caller that owns the open state through a function binding: it may refuse a close. -->
<script lang="ts">
	import { ConfirmDialog, type ConfirmDialogProps } from "./index.js";

	let {
		get,
		set,
		onConfirm,
	}: { get: () => boolean; set: (open: boolean) => void; onConfirm: ConfirmDialogProps["onConfirm"] } = $props();
</script>

<ConfirmDialog
	bind:open={() => get(), (v) => set(v)}
	title="Delete invoice?"
	consequence="The invoice and its file are gone for good."
	confirmLabel="Delete invoice"
	{onConfirm}
/>
