<script lang="ts">
	// Test harness (not exported from the kit): one DateField that is bound
	// (`bind:value`) or one-way (`oneWay`), a second field to leave to, and the
	// bound value read back.
	import DateField from './DateField.svelte';

	let {
		engine = 'smart',
		value = '',
		oneWay = false,
		bound = $bindable(value)
	}: { engine?: 'mask' | 'smart'; value?: string; oneWay?: boolean; bound?: string } = $props();
	let changed = $state('never');
</script>

<label for="datum">Datum</label>
{#if oneWay}
	<DateField id="datum" name="datum" {engine} today="2026-09-30" {value} />
{:else}
	<DateField id="datum" name="datum" {engine} today="2026-09-30" bind:value={bound} onValueChange={(v) => (changed = v)} />
{/if}
<input data-testid="other" aria-label="Zweck" />
<output data-testid="changed">{changed}</output>
<output data-testid="bound">{bound}</output>
<button type="button" data-testid="outside" onclick={() => (bound = '2026-04-03')}>Setzen</button>
