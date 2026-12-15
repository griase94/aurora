<script lang="ts">
	import { overlayPresentation } from "./presentation.svelte.js";
	import { getScopeBox } from "./scope.svelte.js";

	const props: { width: number } = $props();
	const p = overlayPresentation();
	// happy-dom lays nothing out: the test measures the scope by hand.
	// svelte-ignore state_referenced_locally
	getScopeBox()?.measure(props.width, 600);
</script>

<div data-testid="in-scope" data-compact={String(p.compact)} data-sheet={String(p.sheet)}></div>
