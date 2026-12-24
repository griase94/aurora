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

	// Every opening starts from the entry as it is now. The derived value keeps
	// a new `entry` from starting over while the dialog is open.
	const shown = $derived(open);
	$effect.pre(() => {
		if (!shown) return;
		untrack(() => {
			draft = $state.snapshot(entry);
			start = JSON.stringify(draft);
		});
	});

	// A half-typed date or time leaves its value empty: only the field itself
	// knows. An empty required field reports an error too, but nobody typed.
	const halfTyped = (el: Element) =>
		el instanceof HTMLInputElement &&
		(el.validity.badInput || (el.validity.customError && el.value !== ""));
	const changed = () =>
		JSON.stringify(draft) !== start || [...(form?.elements ?? [])].some(halfTyped);

	// Every way to close ends here. Closed, the dialog still shows while it fades
	// out and holds what was just saved: then nothing asks and nothing saves.
	function setOpen(next: boolean) {
		if (next || !open || !changed()) open = next;
		else {
			// The question gives the focus back to where it finds it: to the field,
			// not to the button that was pressed.
			lastField?.focus();
			asking = true;
		}
	}
	// Back closes what is on top, not the page under it. On a reload the browser asks.
	beforeNavigate(({ cancel, type }) => {
		if (!open || (type === "leave" && !changed())) return;
		cancel();
		if (type === "leave") return;
		if (asking) asking = false;
		else setOpen(false);
	});
	// The question closes first: closed together, neither gives the focus back.
	const discard = () => void tick().then(() => (open = false));

	function save(event: SubmitEvent) {
		event.preventDefault();
		if (!open) return;
		onsave($state.snapshot(draft));
		open = false; // past setOpen: what is saved is not lost
	}
</script>

<Dialog.Root bind:open={() => open, setOpen}>
	<Dialog.Content dragToDismiss={false}>
		<Dialog.Header><Dialog.Title>Entry</Dialog.Title></Dialog.Header>
		<!-- A press outside takes the focus away before the question opens. -->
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
				<FieldGroup label="Date" for="entry-date" required>
					<DateField id="entry-date" required bind:value={draft.date} />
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
			contentProps={{ returnFocus: () => lastField }}
		/>
	</Dialog.Content>
</Dialog.Root>
