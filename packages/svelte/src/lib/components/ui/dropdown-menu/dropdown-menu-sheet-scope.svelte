<!--
@component
Runs `run` at its place in the tree, for contexts, and renders its children.
Internal.
-->
<script lang="ts">
	import type { Snippet } from "svelte";

	let { run, children }: { run: () => void; children?: Snippet } = $props();
	// svelte-ignore state_referenced_locally
	run();
</script>

{@render children?.()}
