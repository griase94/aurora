<script lang="ts">
	// Story demo (not exported from the kit): the dock over a real list, with
	// a sticky ListHead above it, so every pinned region of a list page is on
	// one screen. Rows are ticked to open the dock; clearing the selection
	// lets it leave, keeping its last count.
	import { onMount, tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import SelectionBar from './SelectionBar.svelte';
	import { ListHead } from '../list-toolbar/index.js';
	import { EntityList, EntityRow } from '../entity-row/index.js';
	import { Checkbox } from '../checkbox/index.js';

	let {
		initial = [2, 3, 5],
		at = 'middle',
		leaving = false,
		countLabel
	}: {
		/** Rows ticked at first paint. */
		initial?: number[];
		/** Where the page opens: content beneath the dock or not. */
		at?: 'top' | 'middle' | 'end';
		/** Clear the selection right after the first paint: the dock's exit. */
		leaving?: boolean;
		/** The bar's own count phrase. */
		countLabel?: (n: number) => string;
	} = $props();

	const STAFF = [
		['Abbott, Mira', 'Board · Treasury', 42],
		['Baker, Jonah', 'Helper · Drinks', 18],
		['Brandt-Whitfield, Annalena', 'Coach · Kids gymnastics', 104],
		['Cole, Dana', 'Helper · Set-up', 27],
		['Dorsey, Hanna', 'Coach · Under 12', 64],
		['Ellis, Luke', 'Helper · Till', 9],
		['Fisher, Paula', 'Secretary', 31],
		['Grant, Toby', 'Groundskeeper', 88],
		['Hayes, Leah', 'Helper · Cakes', 12],
		['Ivers, Sofia', 'Coach · Under 9', 57],
		['Jensen, Mal', 'Helper · Clear-up', 15],
		['Kramer, Emily', 'Youth lead', 73],
		['Lane, Felix', 'Helper · Grill', 21],
		['Moore, Joanna', 'Helper · Drinks', 16],
		['Novak, Peter', 'Coach · Seniors', 49],
		['Oakes, Clara', 'Helper · Till', 8],
		['Price, Ole', 'Kit manager', 36],
		['Quinn, Ida', 'Helper · Set-up', 11],
		['Reed, Ben', 'Board member', 24],
		['Shaw, Greta', 'Coach · Under 15', 61],
		['Thorne, Henry', 'Helper · Grill', 14],
		['Upton, Marla', 'Helper · Cakes', 7],
		['Vance, Anton', 'Auditor', 5],
		['Webb, Nell', 'Helper · Clear-up', 19],
		['York, Emre', 'Coach · Under 12', 52]
	] as const;

	// svelte-ignore state_referenced_locally
	const selected = new SvelteSet(initial);
	const open = $derived(selected.size > 0);
	const toggle = (i: number, on: boolean) => {
		if (on) selected.add(i);
		else selected.delete(i);
	};

	onMount(async () => {
		await tick();
		const end = document.documentElement.scrollHeight - window.innerHeight;
		window.scrollTo(0, at === 'top' ? 0 : at === 'end' ? end : Math.round(end / 2));
		if (leaving) requestAnimationFrame(() => selected.clear());
	});
</script>

<div
	data-testid="dock-demo"
	class="min-h-dvh bg-background text-ink-900 [--fab-overhang:0px] [--tabbar-h:0px]"
>
	<main class="mx-auto flex max-w-4xl flex-col gap-4 px-4 pt-4 pb-6 sm:px-6 sm:[--au-page-pad:1.5rem] md:px-8 md:[--au-page-pad:2rem] md:pt-8">
		<ListHead title="Staff">
			<EntityList label="Staff">
				{#each STAFF as [name, role, hours], i (name)}
					{@const on = selected.has(i)}
					<EntityRow role="listitem" title={name} class="row-interactive" data-selected={on ? '' : undefined}>
						{#snippet leading()}
							<span class="pointer-events-auto relative z-20 flex">
								<Checkbox checked={on} label="Select {name}" onCheckedChange={(v) => toggle(i, v)} />
							</span>
						{/snippet}
						{#snippet meta()}<span>{role}</span>{/snippet}
						{#snippet trailing()}
							<span class="text-lead font-semibold tabular-nums text-ink-900">{hours}&nbsp;h</span>
						{/snippet}
					</EntityRow>
				{/each}
			</EntityList>
		</ListHead>
		<SelectionBar
			placement="dock"
			{open}
			count={selected.size}
			{countLabel}
			commitLabel="Assign to shift"
			oncommit={() => {}}
			onexit={() => selected.clear()}
		/>
	</main>
</div>
