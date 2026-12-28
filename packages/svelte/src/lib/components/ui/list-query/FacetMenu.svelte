<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type { FacetDef, FacetOption, FacetValue, ListQueryContext } from '../../../engines/query/types.js';

	export interface FacetMenuProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The facets not shown as triggers, in preset order. */
		facets: readonly FacetDef[];
		values: Readonly<Record<string, FacetValue | undefined>>;
		onChange: (key: string, value: FacetValue | null) => void;
		counts?: Readonly<Record<string, Readonly<Record<string, number>>>>;
		options?: Readonly<Record<string, readonly FacetOption[] | undefined>>;
		recent?: Readonly<Record<string, readonly string[] | undefined>>;
		ctx?: ListQueryContext;
		/** The button's words; „Filter“ in facet-trigger A and C, „+ Filter“ in B. */
		label?: string;
		/** Active facets this menu holds (the count after the label). */
		activeCount?: number;
		/** Open straight into one facet (a token chip in facet-trigger C, a suggestion). */
		openFacet?: string | null;
		open?: boolean;
		/** Testid of the button; `list-query-add-filter` by default. */
		testId?: string;
	}
</script>

<script lang="ts">
	/**
	 * FacetMenu („+ Filter“): the facets that are not in the row, and the way
	 * to every facet in facet-trigger A and C.
	 *
	 * One popover, two levels: the list of facets, then the chosen facet's
	 * body with a back arrow (never a second popover on top of the first).
	 * The row decides which facets land here: the ones the preset did not make
	 * primary, plus the primaries that did not fit the measured row.
	 */
	import * as Popover from '../popover/index.js';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import Plus from '@lucide/svelte/icons/plus';
	import { cn } from '../../../utils.js';
	import { PILL_CAP, PILL_HULL, PILL_OFF } from '../pill-class.js';
	import FacetBody from './FacetBody.svelte';
	import { preloadFacetBody } from './facet-body.js';
	import { isFigure } from './figure.js';
	import { facetValueLabel } from './labels.js';
	import { tabLeaves } from './focus-exit.js';
	import { tick } from 'svelte'; import { ignoreHeldEnter } from '../_shared/hand-off-focus.js';
	import { useListFormat } from './use-list-format.js';

	let {
		facets,
		values,
		onChange,
		counts = {},
		options = {},
		recent = {},
		ctx,
		label: labelProp,
		activeCount = 0,
		openFacet = null,
		open = $bindable(false),
		testId = 'list-query-add-filter',
		messages: ownMessages,
	}: FacetMenuProps = $props();
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;
	const label = $derived(labelProp ?? t.filter);

	const uid = $props.id();
	let drilled = $state<string | null>(null);
	$effect(() => {
		if (open) drilled = openFacet;
		else drilled = null;
	});
	const current = $derived(facets.find((f) => f.key === drilled) ?? null);
	let listEl = $state<HTMLElement | null>(null);

	let triggerEl = $state<HTMLButtonElement | null>(null);
	/** A Tab out of the content closes it through the trigger (`focus-exit.ts`). */
	let leaving = false;
	function onContentKeydown(e: KeyboardEvent) {
		if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
		if (!tabLeaves(e.currentTarget as HTMLElement, document.activeElement, e.shiftKey)) return;
		leaving = true;
		triggerEl?.focus();
		if (e.shiftKey) e.preventDefault();
		open = false;
	}

	/**
	 * The pressed row goes with the list: focus goes to „back“, the pane's
	 * first control and there before its body has loaded.
	 */
	let backEl = $state<HTMLButtonElement | null>(null);
	async function drill(key: string) {
		drilled = key;
		await tick();
		backEl?.focus({ preventScroll: true }); ignoreHeldEnter();
	}

	function back() {
		const key = drilled;
		drilled = null;
		queueMicrotask(() =>
			listEl?.querySelector<HTMLButtonElement>(`[data-facet="${key}"]`)?.focus()
		);
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<button
				{...props}
				bind:this={triggerEl}
				type="button"
				data-testid={testId}
				aria-label={activeCount > 0 ? t.filterActive({ label, n: activeCount }) : label}
				class={PILL_HULL}
			>
				<span class={cn(PILL_CAP, PILL_OFF, 'pe-[13px] ps-2.5')}>
					{#if label.startsWith('+')}
						<Plus class="size-3.5" aria-hidden="true" strokeWidth={2.25} />
						<span>{label.replace(/^\+\s*/, '')}</span>
					{:else}
						<ListFilter class="size-3.5" aria-hidden="true" strokeWidth={2} />
						<span>{label}</span>
					{/if}
					{#if activeCount > 0}
						<span
							class="inline-flex h-[19px] min-w-[22px] items-center justify-center rounded-full bg-(--pill-count) px-1.5 text-micro font-bold tabular-nums text-ink-700"
							data-slot="filter-count">{activeCount}</span
						>
					{/if}
				</span>
			</button>
		{/snippet}
	</Popover.Trigger>
	<!-- Anchored at the trigger's END and as wide as its list until a facet
	     drills in (then the body's 24rem): the trigger is the row's last, so
	     a start-anchored 24rem menu overhung the content column by 104px at
	     1440 for four short labels. Drilling grows it
	     leftwards, inside the column. -->
	<Popover.Content
		presentation="anchored"
		role="dialog"
		aria-label={current ? current.label : label.replace(/^\+\s*/, '')}
		trapFocus={false}
		onkeydown={onContentKeydown}
		onCloseAutoFocus={(e: Event) => {
			if (leaving) e.preventDefault();
			leaving = false;
		}}
		align="end"
		class={cn('max-w-none p-[calc(0.5rem+1px)]', current ? 'w-[min(24rem,calc(100vw-2rem))]' : 'w-[min(18rem,calc(100vw-2rem))]')}
		data-testid="list-query-menu"
	>
		{#if current}
			<div class="flex items-center gap-1 pb-2">
				<button
					bind:this={backEl}
					type="button"
					class="hit-area grid size-8 place-items-center rounded-control text-ink-700 hover:bg-muted focus-visible:focus-ring"
					aria-label={t.backToFilters}
					onclick={back}
				>
					<ChevronLeft class="size-4 rtl:-scale-x-100" aria-hidden="true" strokeWidth={2} />
				</button>
				<p class="text-body font-semibold text-ink-900">{current.label}</p>
			</div>
			<div class="px-2 pb-2">
				<FacetBody
					facet={current}
					value={values[current.key]}
					onChange={(v) => onChange(current.key, v)}
					counts={counts[current.key]}
					options={options[current.key]}
					recent={recent[current.key]}
					{ctx}
					idPrefix="{uid}-{current.key}"
					host="popover"
				/>
			</div>
		{:else}
			<ul bind:this={listEl} class="flex flex-col" aria-label={t.filters}>
				{#each facets as facet (facet.key)}
					{@const v = values[facet.key]}
					<li>
						<button
							type="button"
							data-facet={facet.key}
							data-testid="list-query-menu-{facet.key}"
							class="flex min-h-11 w-full items-center gap-3 rounded-inner px-3 text-start text-body text-ink-900 hover:bg-muted focus-visible:focus-ring-inset pointer-fine:min-h-10"
							onpointerenter={() => preloadFacetBody(facet.kind)}
							onfocus={() => preloadFacetBody(facet.kind)}
							onclick={() => drill(facet.key)}
						>
							<span class="min-w-0 flex-1">
								<span class="block font-medium">{facet.label}</span>
								{#if v}
									{@const words = facetValueLabel(facet, v, options, lf) || t.flagOn}
									<span class={['block text-meta text-ink-500 tabular-nums', !isFigure(words) && 'truncate']}>{words}</span>
								{/if}
							</span>
							<ChevronRight class="size-4 shrink-0 text-ink-300 rtl:-scale-x-100" aria-hidden="true" strokeWidth={2} />
						</button>
					</li>
				{:else}
					<li class="px-3 py-3 text-body text-ink-500">{t.allFiltersShown}</li>
				{/each}
			</ul>
		{/if}
	</Popover.Content>
</Popover.Root>
