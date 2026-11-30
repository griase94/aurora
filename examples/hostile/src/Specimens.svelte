<!--
	The specimens every Aurora consumer fixture renders: a Button in
	two variants, a SmartField in a FieldGroup and a Dialog. The three
	fixtures carry the same copy of this file (examples/*/src/Specimens.svelte;
	tests/unit/aurora-examples.test.ts holds them equal), and
	tests/examples/fixtures.spec.ts compares what each one computes.

	The markup names no utility class of its own: every class on the page
	comes from Aurora's components, so a class Tailwind did not generate can
	only be one the package's own `@source` missed.
-->
<script lang="ts">
	import { Button } from "@aurora/svelte/button";
	import * as Dialog from "@aurora/svelte/dialog";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { SmartField, type Validation } from "@aurora/svelte/smart-field";

	let { id = "specimens" }: { id?: string } = $props();
	let open = $state(false);

	/** A four-digit code: enough to exercise the field's states. */
	function validate(raw: string): Validation<string> {
		if (!raw) return { verdict: "empty", progress: 0 };
		if (!/^\d+$/.test(raw))
			return { verdict: "invalid", progress: 1, problem: "Nur Ziffern, bitte." };
		if (raw.length < 4)
			return {
				verdict: "partial",
				progress: raw.length / 4,
				problem: `Da fehlen noch ${4 - raw.length} Ziffern.`,
			};
		return { verdict: "valid", progress: 1, canonical: raw, parsed: raw };
	}
</script>

<section data-specimens={id} aria-labelledby="{id}-title">
	<h2 id="{id}-title" data-specimen="heading">Aurora im Einsatz</h2>
	<p data-specimen="text">Drei Bausteine, aus dem Paket gerendert.</p>
	<div data-specimen-row>
		<Button data-specimen="button">Speichern</Button>
		<Button variant="outline" data-specimen="button-outline">Abbrechen</Button>
		<Button variant="secondary" data-specimen="open-dialog" onclick={() => (open = true)}
			>Kategorie umbenennen…</Button
		>
	</div>
	<FieldGroup label="Code" for="{id}-code">
		{#snippet children({ describedBy, invalid })}
			<SmartField
				id="{id}-code"
				name="code"
				value="2026"
				numeric
				{validate}
				{describedBy}
				{invalid}
			/>
		{/snippet}
	</FieldGroup>
	<Dialog.Root bind:open>
		<Dialog.Content data-specimen="dialog">
			<Dialog.Header>
				<Dialog.Title>Kategorie umbenennen</Dialog.Title>
				<Dialog.Description>Der neue Name gilt ab sofort in allen Buchungen.</Dialog.Description>
			</Dialog.Header>
			<Dialog.Footer>
				<Button variant="ghost" size="cta" onclick={() => (open = false)}>Abbrechen</Button>
				<Button size="cta" data-specimen="dialog-confirm" onclick={() => (open = false)}
					>Umbenennen</Button
				>
			</Dialog.Footer>
		</Dialog.Content>
	</Dialog.Root>
</section>
