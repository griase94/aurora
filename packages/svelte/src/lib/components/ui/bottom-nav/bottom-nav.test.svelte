<script lang="ts">
	/** Test host: a BottomNav with a centre action, and a More button that toggles moreOpen. */
	import BottomNav from './BottomNav.svelte';
	import type { NavItem } from '../../../nav/index.js';

	let { items, bottomItems, url }: { items: NavItem[]; bottomItems: string[]; url: URL } = $props();
	let open = $state(false);
</script>

<BottomNav {items} {bottomItems} {url} moreOpen={open} onMore={() => (open = !open)}>
	{#snippet action()}<button type="button" aria-label="New">+</button>{/snippet}
</BottomNav>
