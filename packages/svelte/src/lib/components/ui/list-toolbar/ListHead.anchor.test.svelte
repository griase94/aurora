<script lang="ts">
	/** Harness: a ListHead with key figures inside a shell whose page anchor can change. */
	import ListHead from './ListHead.svelte';
	import { providePageAnchor, type PageAnchor } from '../_shared/page-anchor.js';

	let { anchor }: { anchor: PageAnchor } = $props();

	providePageAnchor(() => anchor);
</script>

<ListHead title="Open jobs">
	{#snippet kpi()}<p>12 open</p>{/snippet}
	<p>Rows</p>
</ListHead>
