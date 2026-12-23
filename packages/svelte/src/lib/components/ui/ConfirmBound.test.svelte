<!-- A caller that owns the open state through a function binding: it may refuse a
     close. Its phrase lives in an object it replaces, so the setter reads state. -->
<script lang="ts">
	import { ConfirmDialog, type ConfirmDialogProps } from "./confirm-dialog/index.js";

	let {
		get,
		set,
		onConfirm,
	}: { get: () => boolean; set: (open: boolean) => void; onConfirm: ConfirmDialogProps["onConfirm"] } = $props();

	let form = $state({ phrase: "", note: 0 });
	/** Change what the phrase's setter reads. */
	export function touch(): void {
		form = { ...form, note: form.note + 1 };
	}
</script>

<ConfirmDialog
	bind:open={() => get(), (v) => set(v)}
	bind:typedValue={() => form.phrase, (v) => (form = { ...form, phrase: v ?? "" })}
	title="Delete invoice?"
	consequence="The invoice and its file are gone for good."
	confirmLabel="Delete invoice"
	{onConfirm}
/>
