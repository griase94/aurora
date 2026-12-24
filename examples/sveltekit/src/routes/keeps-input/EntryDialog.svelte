<script lang="ts">
	import { tick, untrack } from "svelte";
	import { beforeNavigate } from "$app/navigation";
	import { Button } from "@aurora/svelte/button";
	import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";
	import { DateField } from "@aurora/svelte/date-field";
	import * as Dialog from "@aurora/svelte/dialog";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { Input } from "@aurora/svelte/input";

	type Entry = { title: string; date: string };
	type Props = { open?: boolean; entry: Entry; onsave: (entry: Entry) => void };
	let { open = $bindable(false), entry, onsave }: Props = $props();

	let form = $state<HTMLFormElement>();
	let draft = $state<Entry>({ title: "", date: "" });
	let start = "";
	let asking = $state(false);
	let lastField: HTMLElement | null = null;

	// Every opening starts from the entry as it is now.
	$effect.pre(() => {
		if (!open) return;
		untrack(() => {
			draft = { ...entry };
			start = JSON.stringify(draft);
		});
	});

	// A half-typed date or time leaves its value empty: only the field itself knows.
	const halfTyped = (el: Element) =>
		el instanceof HTMLInputElement && (el.validity.badInput || el.validity.customError);
	const changed = () =>
		JSON.stringify(draft) !== start || [...(form?.elements ?? [])].some(halfTyped);

	// Every way to close ends here.
	function setOpen(next: boolean) {
		if (!next && changed()) asking = true;
		else open = next;
	}
	// Back closes the dialog, not the page under it. On a reload the browser asks.
	beforeNavigate(({ cancel, willUnload }) => {
		if (!open || (willUnload && !changed())) return;
		cancel();
		if (!willUnload) setOpen(false);
	});
	// The question closes first: closed together, neither gives the focus back.
	const discard = () => void tick().then(() => (open = false));
	// "Keep editing" goes on in the field, not on the button that was pressed.
	function backToField(event: Event) {
		if (!lastField) return;
		event.preventDefault();
		lastField.focus();
	}

	function save(event: SubmitEvent) {
		event.preventDefault();
		onsave({ ...draft });
		open = false; // past setOpen: what is saved is not lost
	}
</script>

<Dialog.Root bind:open={() => open, setOpen}>
	<Dialog.Content dragToDismiss={false}>
		<Dialog.Header><Dialog.Title>Entry</Dialog.Title></Dialog.Header>
		<form
			id="entry-form"
			bind:this={form}
			onsubmit={save}
			onfocusin={(e) => (lastField = e.target as HTMLElement)}
		>
			<Dialog.Body class="form-rows">
				<FieldGroup label="Title" for="entry-title">
					<Input id="entry-title" bind:value={draft.title} />
				</FieldGroup>
				<FieldGroup label="Date" for="entry-date">
					<DateField id="entry-date" bind:value={draft.date} />
				</FieldGroup>
			</Dialog.Body>
		</form>
		<Dialog.Footer>
			<Button variant="ghost" onclick={() => setOpen(false)}>Cancel</Button>
			<Button type="submit" form="entry-form">Save</Button>
		</Dialog.Footer>
		<ConfirmDialog
			bind:open={asking}
			title="Discard this entry?"
			consequence="What you typed is not saved."
			confirmLabel="Discard"
			messages={{ cancel: "Keep editing" }}
			onConfirm={discard}
			contentProps={{ onCloseAutoFocus: backToField }}
		/>
	</Dialog.Content>
</Dialog.Root>
