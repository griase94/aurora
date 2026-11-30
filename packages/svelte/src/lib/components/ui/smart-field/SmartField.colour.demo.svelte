<script lang="ts">
	// Story demo (not exported from the kit): the open colour word inside its
	// FieldGroup, with ghost, correction chip, undo and soft stop. One
	// instance per id, so a page can show several moments of it at once.
	import { onMount } from 'svelte';
	import { FieldGroup } from '../field-group/index.js';
	import SmartField, { type FieldCharge, type RefusalMode, type SmartFieldApi } from './SmartField.svelte';
	import SmartSuggestion from './SmartSuggestion.svelte';
	import type { ProblemLook } from './problem-look.js';
	import { colourGhost, colourMask, diffParts, validateColour } from './demo-masks.js';

	let {
		id = 'demo-colour',
		value = $bindable(''),
		refusal = 'escalate',
		fieldCharge = 'ring',
		problemAtRest = true,
		problemLook
	}: {
		id?: string;
		value?: string;
		refusal?: RefusalMode;
		fieldCharge?: FieldCharge;
		problemAtRest?: boolean;
		problemLook?: ProblemLook;
	} = $props();

	let colourRaw = $state('');
	let field = $state<SmartFieldApi>();
	let dismissed = $state<string | null>(null);
	let accepted = $state<{ from: string; to: string } | null>(null);
	let coarse = $state(false);
	const result = $derived(validateColour(colourRaw, dismissed));
	const ghost = $derived(colourGhost(colourRaw));
	onMount(() => {
		coarse = matchMedia('(pointer: coarse)').matches;
	});
	const acceptGhost = () => ghost && field?.replace(colourRaw.trim() + ghost);
	function acceptFix() {
		const fix = result.suggestion?.value;
		if (!fix) return;
		accepted = { from: colourRaw, to: fix };
		field?.replace(fix);
	}
	function undoFix() {
		if (!accepted) return;
		const back = accepted.from;
		dismissed = back.trim();
		accepted = null;
		field?.replace(back, undefined, undefined, { rest: false });
	}
</script>

{#snippet colourSuggestion()}
	{#if accepted && colourRaw === accepted.to}
		<SmartSuggestion kind="undo" for={id} onundo={undoFix} />
	{:else if result.suggestion}
		<SmartSuggestion
			kind="correction"
			for={id}
			value={result.suggestion.value}
			parts={diffParts(colourRaw.trim(), result.suggestion.value)}
			onaccept={acceptFix}
			ondismiss={() => (dismissed = colourRaw.trim())}
		/>
	{:else if ghost && coarse}
		<SmartSuggestion kind="completion" for={id} value={colourRaw.trim() + ghost} onaccept={acceptGhost} />
	{/if}
{/snippet}

<FieldGroup label="Lieblingsfarbe" for={id} hint="Ein Wort reicht.">
	{#snippet children({ describedBy, invalid })}
		<SmartField
			bind:this={field}
			{id}
			name="colour"
			mask={colourMask}
			validate={(raw) => validateColour(raw, dismissed)}
			bind:value
			placeholder="z. B. Türkis"
			autocapitalize="words"
			{ghost}
			onghostaccept={acceptGhost}
			suggestion={accepted || result.suggestion || (ghost && coarse) ? colourSuggestion : undefined}
			suggestionWhen={accepted || (ghost && coarse) ? 'now' : 'rest'}
			suggestionAnnounce={result.suggestion ? `Meintest du ${result.suggestion.value}?` : undefined}
			softStop
			{refusal}
			{fieldCharge}
			{problemLook}
			timing={{ problemAtRest }}
			{describedBy}
			{invalid}
			onstate={() => {
				colourRaw = field?.getRaw() ?? '';
				if (accepted && colourRaw !== accepted.to) accepted = null;
			}}
		/>
	{/snippet}
</FieldGroup>
