<script lang="ts">
	import FormFooter, { type FormGap } from './FormFooter.svelte';

	let {
		missing = [] as (string | FormGap)[],
		nonFieldError = undefined as { severity: 'warn' | 'critical'; message: string } | undefined
	} = $props();
</script>

<form>
	<input data-testid="gap-field" data-missing={missing.length > 0 ? 'true' : undefined} />
	<div data-testid="gap-group"><input data-testid="gap-in-group" /></div>
	<FormFooter {missing} {nonFieldError} submitLabel="Speichern" />
</form>
