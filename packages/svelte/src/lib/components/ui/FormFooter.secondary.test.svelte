<script lang="ts">
	import FormFooter from './FormFooter.svelte';
	import { Button } from './button/index.js';

	let {
		layout = undefined as 'inline' | 'stack' | 'stack-reverse' | undefined,
		withSecondary = true,
		submitting = false,
		sticky = false,
		missing = [] as string[]
	} = $props();
</script>

<form>
	{#if withSecondary}
		<FormFooter {layout} {sticky} {submitting} {missing} submitLabel="Speichern">
			{#snippet secondary()}
				<Button type="button" variant="outline" size="cta">Abbrechen</Button>
			{/snippet}
		</FormFooter>
	{:else}
		<FormFooter {layout} {submitting} {missing} submitLabel="Speichern" />
	{/if}
</form>
