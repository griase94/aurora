<script lang="ts">
	/** A page inside a stand-in shell: what the shell's bar is told about its title. */
	import ListHead from './ListHead.svelte';
	import PageHeader from '../page-header/PageHeader.svelte';
	import { providePageTitle } from '../_shared/page-title.js';
	import type { BarProps } from './ListHead.bar.test.svelte';

	let {
		title,
		header,
		sticky = true,
		selection = null,
		onTitle
	}: {
		title?: string;
		/** The title of a PageHeader above the list. */
		header?: string;
		sticky?: boolean;
		selection?: BarProps | null;
		onTitle: (title: string | null) => void;
	} = $props();
	providePageTitle((heading) => onTitle(heading && !heading.held ? heading.title : null));
</script>

{#if header}<PageHeader title={header} />{/if}
<ListHead {title} {sticky} {selection}>
	{#snippet children()}<p>Rows</p>{/snippet}
</ListHead>
