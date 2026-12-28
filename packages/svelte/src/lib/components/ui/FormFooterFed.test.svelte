<script lang="ts">
	// `missing` written by an effect after the guard's word, as the page of FormFooter shows it.
	import FormFooter from './FormFooter.svelte';
	import type { FormGap } from './field-messages/jump.js';

	let { onsubmit }: { onsubmit: (e: SubmitEvent) => void } = $props();
	let form = $state<HTMLFormElement>();
	let refused = $state.raw<FormGap[]>([{ label: 'Code', target: 'nowhere' }]);
	let open = $state.raw<FormGap[]>([]);
	$effect(() => {
		open = refused;
	});
	$effect(() => {
		const answer = () => (refused = []);
		form?.addEventListener('formrefuse', answer);
		return () => form?.removeEventListener('formrefuse', answer);
	});
</script>

<form bind:this={form} {onsubmit}>
	<FormFooter missing={open} submitLabel="Send" />
</form>
