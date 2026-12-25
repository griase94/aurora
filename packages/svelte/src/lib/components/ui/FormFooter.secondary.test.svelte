<script lang="ts">
	import FormFooter from './FormFooter.svelte';
	import { Button } from './button/index.js';

	let {
		layout = undefined as 'inline' | 'stack' | 'stack-reverse' | undefined,
		withSecondary = true,
		submitting = false,
		sticky = false,
		missing = [] as string[],
		submitWidth = undefined as 'fill' | 'label' | undefined
	} = $props();
</script>

<form>
	{#if withSecondary}
		<FormFooter {layout} {sticky} {submitting} {missing} {submitWidth} submitLabel="Speichern">
			{#snippet secondary()}
				<Button type="button" variant="outline" size="cta">Abbrechen</Button>
			{/snippet}
		</FormFooter>
	{:else}
		<FormFooter {layout} {sticky} {submitting} {missing} {submitWidth} submitLabel="Speichern" />
	{/if}
</form>
