<script lang="ts">
	// Test harness (not exported from the kit): the Betrag of an Auslage —
	// MoneyField inside a FieldGroup and a submit button, as a product uses it.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import type { FieldCharge, SmartFieldState } from '../smart-field/index.js';
	import MoneyField from './MoneyField.svelte';
	import type { MoneyGroupCut, MoneyPasteBeside } from './money-expr.js';
	import type { MoneyParsed } from './money-mask.js';

	let {
		initialCents = null,
		initialText = '',
		locale,
		currency,
		afterLeave,
		phoneSums,
		touch,
		size = 'default',
		sign = 'none',
		currencyPlace = 'hairline',
		calculate = true,
		max,
		pasteBeside,
		groupCut,
		fieldCharge,
		ringAtRest,
		chargeOf,
		required = true,
		disabled = false,
		readonly = false,
		error,
		oncents
	}: {
		initialCents?: number | null;
		initialText?: string;
		locale?: string;
		currency?: string;
		afterLeave?: 'result' | 'expression' | 'ghost';
		phoneSums?: 'key' | 'text' | 'off';
		touch?: boolean;
		size?: 'default' | 'strong' | 'hero';
		sign?: 'minus' | 'plus' | 'none';
		currencyPlace?: 'hairline' | 'edge';
		calculate?: boolean;
		max?: number;
		pasteBeside?: MoneyPasteBeside;
		groupCut?: MoneyGroupCut;
		fieldCharge?: FieldCharge;
		ringAtRest?: boolean;
		chargeOf?: (s: SmartFieldState<MoneyParsed>) => number;
		required?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		/** The server's sentence, on the group. */
		error?: string;
		oncents?: (c: number | null) => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let cents = $state<number | null>(initialCents);
	// svelte-ignore state_referenced_locally
	let text = $state(initialText);
	let s = $state<SmartFieldState<MoneyParsed> | null>(null);
	let posted = $state('');
	let posts = $state(0);
</script>

<form
	lang="de"
	onsubmit={(e) => {
		e.preventDefault();
		// happy-dom fires no `formdata` event of its own; a browser does.
		const f = e.currentTarget;
		let fired = false;
		f.addEventListener('formdata', () => (fired = true), { once: true });
		const fd = new FormData(f);
		if (!fired) {
			const ev = new Event('formdata');
			Object.defineProperty(ev, 'formData', { value: fd });
			f.dispatchEvent(ev);
		}
		posted = String(fd.get('betragCents') ?? '');
		posts++;
	}}
>
	<FieldGroup label="Betrag" for="betrag" hint="Mehrere Belege? Einfach mit + rechnen." {required} {error}>
		{#snippet children({ describedBy, invalid })}
			<MoneyField
				id="betrag"
				name="betragCents"
				bind:cents
				bind:text
				{locale}
				{currency}
				{afterLeave}
				{phoneSums}
				{touch}
				{size}
				{sign}
				{currencyPlace}
				{calculate}
				{max}
				{pasteBeside}
				{groupCut}
				{fieldCharge}
				{ringAtRest}
				{chargeOf}
				accent="var(--type-ausgabe)"
				{required}
				{disabled}
				{readonly}
				{describedBy}
				{invalid}
				{oncents}
				onstate={(x) => (s = x)}
			/>
		{/snippet}
	</FieldGroup>
	<Button type="submit" data-testid="go" chargeFor="betrag">Einreichen</Button>
	<button type="button" data-testid="elsewhere">anderswo</button>
	<button type="button" data-testid="seed" onclick={() => (cents = 5000)}>seed</button>
	<button type="button" data-testid="seed-text" onclick={() => (text = '12')}>seed text</button>
</form>
<output data-testid="value">{cents ?? ''}</output>
<output data-testid="text">{text}</output>
<output data-testid="verdict">{s?.verdict ?? ''}</output>
<output data-testid="cents">{s?.parsed?.cents ?? ''}</output>
<output data-testid="expression">{s?.parsed?.expression ?? ''}</output>
<output data-testid="posted">{posted}</output>
<output data-testid="posts">{posts}</output>
