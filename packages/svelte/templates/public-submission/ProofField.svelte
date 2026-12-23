<!--
	The proof of a claim: one file, chosen or photographed, shown with its name
	and size, and removable (removing it brings the picker back). A part of this template: the library
	has no file field yet, so this one is built from the field group, Button and
	IconButton around a native file input, which is what posts the file.
-->
<script lang="ts" module>
	/** A file the form already holds: chosen in this visit, or kept by an enhanced form. */
	export type ChosenFile = { name: string; size: number; previewUrl?: string };
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { Button } from "@aurora/svelte/button";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { IconButton } from "@aurora/svelte/icon-button";
	import { WELL_SURFACE } from "@aurora/svelte/classes";
	import FileText from "@lucide/svelte/icons/file-text";
	import Paperclip from "@lucide/svelte/icons/paperclip";
	import X from "@lucide/svelte/icons/x";

	let {
		id,
		name = "proof",
		label,
		hint,
		error,
		required = false,
		accept = "image/*,application/pdf",
		maxBytes = 10 * 1024 * 1024,
		chosen = $bindable(null),
		chooseLabel = "Add receipt",
		removeLabel = "Remove",
		tooLarge = "This file is too large. Choose one under 10 MB.",
	}: {
		/** The id of the field's control (the picker button, or the remove button once a file is chosen); the label points at it. */
		id: string;
		/** Form name of the file input. */
		name?: string;
		label: string;
		hint?: string;
		/** The server's message about the file. */
		error?: string;
		required?: boolean;
		/** What the picker offers, as the `accept` attribute. */
		accept?: string;
		/** The largest file the form takes, in bytes. */
		maxBytes?: number;
		/** `$bindable`: the file the field holds, or null. */
		chosen?: ChosenFile | null;
		chooseLabel?: string;
		removeLabel?: string;
		/** Said when the chosen file is over `maxBytes`. */
		tooLarge?: string;
	} = $props();

	let input: HTMLInputElement | undefined = $state();
	let refused = $state("");
	// The server's message stands until the person chooses again.
	let answered = $state(untrack(() => error));
	const shown = $derived(refused || (error && error === answered ? error : ""));

	function size(bytes: number): string {
		if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}

	function release() {
		if (chosen?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(chosen.previewUrl);
	}

	function onchange() {
		const file = input?.files?.[0];
		if (!file) return;
		answered = undefined;
		if (file.size > maxBytes) {
			refused = tooLarge;
			if (input) input.value = "";
			return;
		}
		refused = "";
		release();
		chosen = {
			name: file.name,
			size: file.size,
			previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
		};
	}

	function remove() {
		release();
		if (input) input.value = "";
		chosen = null;
		refused = "";
		// The picker button returns in place of the file line: focus follows it.
		requestAnimationFrame(() => document.getElementById(id)?.focus());
	}
</script>

<FieldGroup {label} for={id} {required} {hint} error={shown || undefined}>
	{#snippet children({ describedBy, invalid })}
		<input bind:this={input} type="file" {name} {accept} class="sr-only" tabindex="-1" aria-hidden="true" {onchange} />
		{#if chosen}
			<div class="flex items-center gap-3 p-2 ps-3 {WELL_SURFACE}">
				{#if chosen.previewUrl}
					<img src={chosen.previewUrl} alt="" class="size-10 shrink-0 rounded-inner object-cover" />
				{:else}
					<FileText class="icon-md shrink-0 text-ink-500" aria-hidden="true" />
				{/if}
				<div class="min-w-0 flex-1">
					<p class="truncate text-body font-medium text-ink-900" title={chosen.name}>{chosen.name}</p>
					<p class="text-meta text-ink-500">{size(chosen.size)}</p>
				</div>
				<IconButton {id} icon={X} size="sm" aria-label="{removeLabel} {chosen.name}" aria-describedby={describedBy} onclick={remove} />
			</div>
		{:else}
			<div>
				<Button {id} variant="secondary" aria-describedby={describedBy} aria-invalid={invalid} onclick={() => input?.click()}>
					<Paperclip aria-hidden="true" />{chooseLabel}
				</Button>
			</div>
		{/if}
	{/snippet}
</FieldGroup>
