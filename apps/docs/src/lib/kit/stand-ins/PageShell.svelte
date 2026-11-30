<!--
	A page's column: one width per page kind (form 640, list 1200, wide 1680,
	full 2400), one horizontal padding scale (16 / 24 / 32), centred by its
	own inline-start margin so a list can widen into a rail without moving.
	A docs-local stand-in for the page column an application's layout draws.
-->
<script lang="ts" module>
	import { PAGE_COLUMN as COLUMN, type PageWidth as Width } from './page-column.js';
	export const PAGE_COLUMN = COLUMN;
	export type PageWidth = Width;
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		width = 'list',
		rail = false,
		children
	}: {
		width?: PageWidth;
		rail?: boolean;
		children: Snippet;
	} = $props();

	const WIDTH_CLASS: Record<PageWidth, string> = {
		form: 'max-w-[640px]',
		list: 'max-w-[1200px]',
		wide: 'max-w-[1680px]',
		full: 'max-w-[2400px]'
	};

	const WIDTH_VAR: Record<PageWidth, string> = {
		form: '[--page-max:640px]',
		list: '[--page-max:1200px]',
		wide: '[--page-max:1680px]',
		full: '[--page-max:2400px]'
	};
	const PAD_VAR = '[--page-pad:1rem] sm:[--page-pad:1.5rem] lg:[--page-pad:2rem]';
</script>

<div
	data-page-shell
	data-width={width}
	data-rail={rail ? '' : undefined}
	class={[
		PAGE_COLUMN,
		'px-4 pt-6 pb-6 sm:px-6 md:pt-8 md:pb-12 lg:px-8',
		WIDTH_CLASS[width],
		WIDTH_VAR[width],
		PAD_VAR,
		rail
			? 'rail:max-w-[1680px] rail:[--page-max:1680px]'
			: width === 'list' &&
				'rail:has-[[data-list-rail]]:max-w-[1680px] rail:has-[[data-list-rail]]:[--page-max:1680px]'
	]}
>
	{@render children()}
</div>
