<script lang="ts">
	/** Test host: a SideNav whose open groups are bound, and the ids each change reported. */
	import SideNav from './SideNav.svelte';
	import type { NavItem } from '../../../nav/index.js';

	let {
		items,
		url,
		reported = $bindable([]),
		openGroups = $bindable([])
	}: { items: NavItem[]; url: URL; reported?: string[][]; openGroups?: string[] } = $props();
</script>

<SideNav {items} {url} bind:openGroups onOpenGroupsChange={(ids) => (reported = [...reported, ids])} />
<output data-testid="bound">{openGroups.join(',')}</output>
