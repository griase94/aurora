<script lang="ts">
	import StickyActionBar, { type StickyActionBarDesktop } from './StickyActionBar.svelte';

	let {
		desktop = undefined,
		class: className = undefined,
		testId = undefined
	}: {
		desktop?: StickyActionBarDesktop;
		class?: string;
		testId?: string;
	} = $props();
</script>

<StickyActionBar {desktop} class={className} data-testid={testId}>
	<button type="button">Save</button>
</StickyActionBar>
