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
	import { onDestroy, untrack } from "svelte";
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
		errorKey,
		required = false,
		accept = "image/*,application/pdf",
		maxBytes = 10 * 1024 * 1024,
		chosen = $bindable(null),
		chooseLabel = "Add receipt",
		removeLabel = "Remove",
		tooLarge = "This file is too large. Choose one under 10 MB.",
	}: {
		/** The id of the field: on the picker button, or on the file's line once one is chosen. An error summary jumps to it. */
		id: string;
		/** Form name of the file input. */
		name?: string;
		label: string;
		hint?: string;
		/** The server's message about the file. */
		error?: string;
		/** The identity of the answer that carries `error`: a new answer shows the same sentence again. */
		errorKey?: unknown;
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
	// The server's word is about the old file: it steps back once another is
	// chosen, and returns with the next answer.
	let dismissed = $state<string | undefined>(undefined);
	// svelte-ignore state_referenced_locally
	let lastError = error;
	// svelte-ignore state_referenced_locally
	let lastKey = errorKey;
	$effect(() => {
		const e = error;
		const k = errorKey;
		untrack(() => {
			// Only a changed sentence or a new answer brings it back, not a rerun.
			if (e === lastError && k === lastKey) return;
			lastError = e;
			lastKey = k;
			dismissed = undefined;
		});
	});
	const shown = $derived(refused || (error !== undefined && error !== dismissed ? error : undefined));

	function size(bytes: number): string {
		if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}

	function release() {
		if (chosen?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(chosen.previewUrl);
	}
	onDestroy(release);

	function onchange() {
		const file = input?.files?.[0];
		if (!file) return;
		dismissed = error;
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
		<!--
			The input posts the file and carries `required`, so a form's submit guard
			judges it with the other fields and its sentence lands in this group's
			line. It is never a tab stop: focus sent to it goes on to the button.
		-->
		<input
			bind:this={input}
			type="file"
			{name}
			{accept}
			required={required && !chosen}
			class="sr-only"
			tabindex="-1"
			aria-hidden="true"
			{onchange}
			onfocus={() => document.getElementById(id)?.focus()}
		/>
		{#if chosen}
			<!-- The id sits on the line, not on the remove button: a click on the field's label must not remove the file. -->
			<div {id} tabindex="-1" role="group" aria-label={label} aria-describedby={describedBy} class="flex items-center gap-3 p-2 ps-3 {WELL_SURFACE}">
				{#if chosen.previewUrl}
					<img src={chosen.previewUrl} alt="" class="size-10 shrink-0 rounded-inner object-cover" />
				{:else}
					<FileText class="icon-md shrink-0 text-ink-500" aria-hidden="true" />
				{/if}
				<div class="min-w-0 flex-1">
					<p class="truncate text-body font-medium text-ink-900" title={chosen.name}>{chosen.name}</p>
					<p class="text-meta text-ink-500">{size(chosen.size)}</p>
				</div>
				<IconButton icon={X} size="sm" aria-label="{removeLabel} {chosen.name}" onclick={remove} />
			</div>
		{:else}
			<div>
				<!-- Named by its own words: the field's label alone would name it "Receipt". -->
				<Button {id} variant="secondary" aria-label="{label}: {chooseLabel}" aria-describedby={describedBy} aria-invalid={invalid} onclick={() => input?.click()}>
					<Paperclip aria-hidden="true" />{chooseLabel}
				</Button>
			</div>
		{/if}
	{/snippet}
</FieldGroup>
