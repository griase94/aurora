<script lang="ts">
	// Test harness (not exported from the kit): the parent sets a still through
	// one copy of still.ts, the child reads it through another copy.
	import type { SmartStillState } from './still.js';
	import Child from './still-key-child.test.svelte';

	let { set, read }: { set: (s: SmartStillState) => void; read: () => SmartStillState | undefined } = $props();
	// Set once, during init, on purpose.
	// svelte-ignore state_referenced_locally
	set({ focused: true, frozen: true });
</script>

<Child {read} />
