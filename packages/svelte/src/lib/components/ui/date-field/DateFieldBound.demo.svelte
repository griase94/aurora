<script lang="ts">
	// Story demo (not exported from the kit): `bind:value` on both engines.
	// Each field shares its state with the line beneath it.
	import DateField from './DateField.svelte';

	let smart = $state('2026-10-12');
	let mask = $state('');
</script>

<div class="grid w-64 max-w-full gap-4">
	<div class="grid gap-1">
		<label for="datefield-bound-smart" class="text-sm">Smart engine</label>
		<DateField id="datefield-bound-smart" name="smart" engine="smart" bind:value={smart} />
		<output data-testid="bound-smart" class="text-xs">{smart || 'no date'}</output>
	</div>
	<div class="grid gap-1">
		<label for="datefield-bound-mask" class="text-sm">Mask engine</label>
		<DateField id="datefield-bound-mask" name="mask" engine="mask" bind:value={mask} />
		<output data-testid="bound-mask" class="text-xs">{mask || 'no date'}</output>
	</div>
</div>
