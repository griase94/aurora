<script lang="ts">
	// Test harness (not exported from the kit): reads the still during init.
	import type { SmartStillState } from './still.js';

	let { read }: { read: () => SmartStillState | undefined } = $props();
	// Read once, during init, on purpose.
	// svelte-ignore state_referenced_locally
	const seen = read();
</script>

<p data-testid="seen">{seen ? `${seen.focused}/${seen.frozen}` : 'none'}</p>
