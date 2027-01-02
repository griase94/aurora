<script lang="ts">
	/** A page inside a stand-in shell: what the shell's bar is told about its title. */
	import ListHead from './ListHead.svelte';
	import PageHeader from '../page-header/PageHeader.svelte';
	import { providePageTitle } from '../_shared/page-title.js';
	import StandInBar, { type BarProps } from './ListHead.bar.test.svelte';

	let {
		title,
		header,
		titlePlacement,
		sticky = true,
		selection = null,
		bar = false,
		onTitle
	}: {
		title?: string;
		/** The title of a PageHeader above the list. */
		header?: string;
		titlePlacement?: 'page' | 'bar';
		sticky?: boolean;
		selection?: BarProps | null;
		/** Dock the stand-in bar for the selection. */
		bar?: boolean;
		onTitle: (title: string | null) => void;
	} = $props();
	providePageTitle((heading) => onTitle(heading && !heading.held ? heading.title : null));
</script>

{#if header}<PageHeader title={header} {titlePlacement} />{/if}
<ListHead {title} {sticky} {selection} selectionBar={bar ? StandInBar : undefined}>
	<p>Rows</p>
</ListHead>
