<script lang="ts">
	import FormFooter from './FormFooter.svelte';
	import type { FormGap } from './field-messages/jump.js';

	let {
		missing = [],
		nonFieldError,
		...rest
	}: Record<string, unknown> & {
		missing?: (string | FormGap)[];
		nonFieldError?: { severity: 'warn' | 'critical'; message: string };
	} = $props();
	let ref = $state<HTMLDivElement | null>(null);
</script>

<form>
	<input data-testid="gap-field" data-missing={missing.length > 0 ? 'true' : undefined} />
	<div data-testid="gap-group"><input data-testid="gap-in-group" /></div>
	<details><summary>Mehr</summary><input id="items[0].note" data-testid="gap-folded" /></details>
	<input id="gap-off" disabled />
	<FormFooter {missing} {nonFieldError} submitLabel="Speichern" {...rest} bind:ref />
	<output data-testid="gap-ref">{ref?.dataset['slot']}</output>
</form>
