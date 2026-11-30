<script lang="ts">
	// Test harness: a plain kit Input inside a FieldGroup with `use:refusable`.
	import { FieldGroup } from '../field-group/index.js';
	import { refusable, type RefusableMode } from './refusable.js';
	import { smartFieldMessagesDe } from '../../../locales/de/smart-field.js';
	let { mode = 'escalate', hint = 'Acht Ziffern.' }: { mode?: RefusableMode; hint?: string } = $props();
	let value = $state('');
	const onlyDigits = (ch: string) => (/\d/.test(ch) ? null : 'Hier gehen nur Ziffern.');
</script>

<FieldGroup label="Mitgliedsnummer" for="nr" {hint}>
	{#snippet children({ describedBy })}
		<input id="nr" bind:value aria-describedby={describedBy} use:refusable={{ rule: onlyDigits, mode, messages: smartFieldMessagesDe }} />
	{/snippet}
</FieldGroup>
<output data-testid="value">{value}</output>
