<script lang="ts">
	// Test harness (not exported from the kit): one DateField that is bound
	// (`bind:value`), one-way (`oneWay`) or controlled by a function binding
	// that refuses every write (`refuse`), under a provider whose locale the
	// test switches; a second field to leave to, and what was reported.
	import { provideAurora } from '../_shared/aurora-context.js';
	import DateField from './DateField.svelte';

	let {
		engine = 'smart',
		value = '',
		oneWay = false,
		refuse = false,
		max,
		locale = 'de-DE',
		quick,
		bound = $bindable(value)
	}: {
		engine?: 'mask' | 'smart';
		value?: string;
		oneWay?: boolean;
		refuse?: boolean;
		max?: string;
		locale?: string;
		quick?: ('heute' | 'gestern')[];
		bound?: string;
	} = $props();

	provideAurora(() => ({ locale, today: () => '2026-09-30' }));

	let changed = $state('never');
	/** Every onchange and onValueChange call, in order. */
	let calls = $state<string[]>([]);
	const onchange = (v: string) => (calls = [...calls, `change:${v}`]);
	const onValueChange = (v: string) => {
		changed = v;
		calls = [...calls, `value:${v}`];
	};
</script>

<label for="datum">Datum</label>
{#if oneWay}
	<DateField id="datum" name="datum" {engine} today="2026-09-30" {max} {value} />
{:else if refuse}
	<DateField
		id="datum"
		name="datum"
		{engine}
		today="2026-09-30"
		{max}
		{quick}
		quickAt="line"
		bind:value={() => bound, () => {}}
		{onchange}
		{onValueChange}
	/>
{:else}
	<DateField id="datum" name="datum" {engine} today="2026-09-30" {max} {quick} bind:value={bound} {onchange} {onValueChange} />
{/if}
<input data-testid="other" aria-label="Zweck" />
<output data-testid="changed">{changed}</output>
<output data-testid="calls">{calls.join(' ')}</output>
<output data-testid="bound">{bound}</output>
<button type="button" data-testid="outside" onclick={() => (bound = '2026-04-03')}>Setzen</button>
<button type="button" data-testid="outside-late" onclick={() => (bound = '2027-06-01')}>Spät</button>
