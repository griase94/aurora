<script lang="ts">
	// Test harness (not exported from the kit): the pair in a form, under a
	// provider with a fixed day and locale, with what the page holds, what was
	// reported and whether a submit got through.
	import { provideAurora } from '../_shared/aurora-context.js';
	import { DateField } from '../date-field/index.js';
	import { DateRangeField, type DateRangeFieldProps, type DateRangeValue } from './index.js';

	let {
		start = { from: '', to: '' },
		refuse = false,
		pair = {},
		single
	}: {
		start?: DateRangeValue;
		/** A page that takes no change. */
		refuse?: boolean;
		pair?: DateRangeFieldProps;
		/** A DateField by itself, with this day. */
		single?: string;
	} = $props();

	provideAurora(() => ({ locale: 'en-GB', today: () => '2026-10-15' }));

	// svelte-ignore state_referenced_locally
	let value = $state<DateRangeValue>({ ...start });
	let calls = $state<DateRangeValue[]>([]);
	let sent = $state(0);
	const onValueChange = (v: DateRangeValue) => (calls = [...calls, { ...v }]);
</script>

<form
	data-testid="form"
	onsubmit={(e) => {
		e.preventDefault();
		sent += 1;
	}}
>
	{#if single !== undefined}
		<DateField id="single" label="Day" value={single} />
	{:else if refuse}
		<DateRangeField {...pair} id="stay" bind:value={() => value, () => {}} {onValueChange} />
	{:else}
		<DateRangeField {...pair} id="stay" bind:value {onValueChange} />
	{/if}
</form>
<output data-testid="held">{JSON.stringify(value)}</output>
<output data-testid="calls">{JSON.stringify(calls)}</output>
<output data-testid="sent">{sent}</output>
<button type="button" data-testid="page-clears" onclick={() => (value = { from: '', to: '' })}>Clear</button>
<button type="button" data-testid="page-writes" onclick={() => (value = { from: '2026-11-02', to: '2026-11-06' })}>Set</button>
