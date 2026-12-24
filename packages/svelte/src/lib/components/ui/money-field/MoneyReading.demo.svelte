<script lang="ts">
	// Story demo (not exported from the kit): an amount in a form, with buttons that paste
	// into it or delete from it. The form keeps room for a sentence (`regular`), so the
	// question moves nothing; a person can type and paste as well.
	import { tick } from 'svelte';
	import { Button } from '../button/index.js';
	import { FieldGroup, formRhythmAttrs, type FormRhythm } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import { provideDemoLanguage } from '../_shared/demo-language.js';
	import MoneyField from './MoneyField.svelte';
	import type { MoneyGroupCut, MoneyPasteBeside } from './money-expr.js';

	let {
		topic,
		pasteBeside = 'ask',
		groupCut = 'digits',
		rhythm = 'regular'
	}: {
		topic: 'beside' | 'cut';
		pasteBeside?: MoneyPasteBeside;
		groupCut?: MoneyGroupCut;
		rhythm?: FormRhythm;
	} = $props();
	provideDemoLanguage(() => 'en');

	const uid = $props.id();
	const id = `${uid}-amount`;
	const pastes = ['Invoice 4711 €250.00', '2026-09-01 Bakery 12.50', '48.90 of which 7.81'];
	let cents = $state<number | null>(null);

	function edit(from: number, inputType: string, data?: string) {
		const input = document.getElementById(id) as HTMLInputElement;
		input.focus();
		input.setSelectionRange(from, input.value.length);
		input.dispatchEvent(
			new InputEvent('beforeinput', { inputType, data, cancelable: true, bubbles: true })
		);
	}
	async function cut() {
		cents = null;
		await tick();
		cents = 123400;
		await tick();
		edit(4, 'deleteContentBackward');
	}
</script>

<div lang="en" class="flex w-full max-w-form flex-col gap-6">
	<div class="form-rows flex flex-col" {...formRhythmAttrs(rhythm)}>
		<FieldGroup label="Amount" for={id}>
			{#snippet children({ describedBy, invalid })}
				<MoneyField {id} name="amount" locale="en-IE" currency="EUR" bind:cents {pasteBeside} {groupCut} {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Note" for="{uid}-note">
			{#snippet children({ describedBy })}
				<Input id="{uid}-note" aria-describedby={describedBy} />
			{/snippet}
		</FieldGroup>
	</div>
	<div class="flex flex-wrap gap-2">
		{#if topic === 'beside'}
			{#each pastes as text (text)}
				<Button variant="secondary" size="sm" onclick={() => edit(0, 'insertFromPaste', text)}>Paste “{text}”</Button>
			{/each}
		{:else}
			<Button variant="secondary" size="sm" onclick={cut}>Cut 1,234.00 after 1,23</Button>
		{/if}
	</div>
	<p class="text-meta text-ink-500">Cents: <output data-testid="reading-cents">{cents ?? 'none'}</output></p>
</div>
