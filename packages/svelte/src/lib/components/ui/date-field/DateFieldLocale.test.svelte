<script lang="ts">
	// Test harness (not exported from the kit): one DateField under a provider
	// whose locale the test switches at runtime, a second field to leave to,
	// and the value the field reports.
	import { provideAurora } from '../_shared/aurora-context.js';
	import DateField from './DateField.svelte';

	let {
		locale = 'de-DE',
		engine = 'smart',
		value = ''
	}: { locale?: string; engine?: 'mask' | 'smart'; value?: string } = $props();

	provideAurora(() => ({ locale, today: () => '2026-09-30' }));

	// svelte-ignore state_referenced_locally
	let iso = $state(value);
	// The first value only. A rerender (here: the locale) re-runs every prop
	// getter, and a one-way `value` re-run by its parent resets the field
	// (pinned in DateFieldBind.test.ts); these tests are about the locale.
	// svelte-ignore state_referenced_locally
	const initial = value;
</script>

<label for="datum">Datum</label>
<DateField id="datum" name="datum" {engine} today="2026-09-30" value={initial} onchange={(v: string) => (iso = v)} />
<input data-testid="other" aria-label="Zweck" />
<output data-testid="iso">{iso}</output>
