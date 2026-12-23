<script lang="ts">
	// Test harness: a form whose own reset listener closes what holds it.
	import { RadioGroup } from "../radio-group/index.js";

	let { start = "a" }: { start?: string } = $props();
	// svelte-ignore state_referenced_locally
	let plan = $state<string | null>(start);
	let open = $state(true);
	const items = ["a", "b"].map((value) => ({ value, label: value.toUpperCase() }));
</script>

<output>{plan}</output>
{#if open}
	<form onreset={() => (open = false)}>
		<RadioGroup label="L" {items} bind:value={plan} />
	</form>
{/if}
