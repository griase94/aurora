<script lang="ts" module>
	import { nounForms, type ListMessages } from './messages.js';
	import type { Snippet } from 'svelte';
	import type { ActiveFilterItem } from './labels.js';
	import type { ListQueryDef, ListQueryResult } from '../../../engines/query/types.js';

	export interface NoResultsProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The list's query definition: its facets, noun and sum. */
		def: Pick<ListQueryDef, 'facets' | 'noun'>;
		/** The committed search term, echoed back so a typo can be spotted. */
		q: string;
		/** The active filters, as the ActiveFilters band shows them. */
		items: readonly ActiveFilterItem[];
		/** The query result: totals and what relaxing a filter would find. */
		result: Pick<ListQueryResult<unknown>, 'totalAll' | 'relax' | 'scopeElsewhere' | 'search'>;
		/** Called with a filter's key to drop it. */
		onRemove: (key: string) => void;
		/** Called to drop every filter. */
		onReset: () => void;
		/** Drop one facet (a relax offer). */
		onRelax?: (key: string) => void;
		/** Builds the link that switches to another Buchungsjahr, when the list is scoped to a year. */
		yearHref?: (year: number) => string;
		/**
		 * The collection itself is empty (first use, or tier Quiet with nothing):
		 * the page's own first-use EmptyState renders instead.
		 */
		empty?: Snippet;
		/** `page` fills the list's place with the full message; `inline` is a compact line for a short list or a panel. */
		size?: 'page' | 'inline';
		/**
		 * The title's level, a choice every caller makes: 2 directly under the
		 * page's h1 (a list body), 3 under a section h2, 4 under an h3 (a panel
		 * inside a section). Left out, it still renders an h3 and warns in
		 * development; that fallback goes in 0.22.
		 */
		headingLevel: 2 | 3 | 4;
		/**
		 * Under a QueryRow the filters already stand above (triggers, the phone's
		 * summary line) and its ResultLine holds the one „Zurücksetzen“: then the
		 * answer neither echoes the chips nor repeats the reset. Standalone (a
		 * tab, a panel without a query row) both stay.
		 */
		underQueryRow?: boolean;
	}
</script>

<script lang="ts">
	/**
	 * NoResults: the answer when a search or a filter hides everything.
	 *
	 * Quiet and never mocking (the character stays on first use): it echoes the query („Nichts gefunden für
	 * „Anna Mueler““), shows the active filters as chips with their ×, offers
	 * at most two relaxations with their real counts („Ohne Zeitraum: 12
	 * Treffer“), „Ohne Suche: 312 Treffer“ when the words are the problem,
	 * the year offer („2 Treffer in 2025 ansehen“), and one reset that says
	 * what it clears („Alle Filter zurücksetzen“, „Alles zurücksetzen“ with a
	 * search, „Suche leeren“ when only a search is set). Nothing here
	 * is a dead end, a typo included: when the words find nothing anywhere
	 * it says so („Die Suche findet auch ohne Filter nichts …“) instead of
	 * offering a filter reset that would still find nothing.
	 *
	 * Under a QueryRow (`underQueryRow`) the chips and the reset stay above,
	 * where they already are, so the screen has one of each.
	 */
	import { DEV } from 'esm-env';
	import { EmptyState } from '../empty-state/index.js';
	import { Button } from '../button/index.js';
	import ActiveFilters from './ActiveFilters.svelte';
	import { hitsLabel } from './labels.js';
	import { useListFormat } from './use-list-format.js';
	import { cn } from '../../../utils.js';

	let {
		def,
		q,
		items,
		result,
		onRemove,
		onReset,
		onRelax,
		yearHref,
		empty,
		size = 'page',
		headingLevel: headingLevelProp,
		underQueryRow = false,
		messages: ownMessages,
	}: NoResultsProps = $props();

	/** Left out, the title stays an h3 until 0.22, and development says so. */
	const headingLevel = $derived(headingLevelProp ?? 3);
	$effect(() => {
		if (DEV && headingLevelProp === undefined)
			console.warn(
				'NoResults: pass `headingLevel` (2 under the page h1, 3 under a section h2). Without it the title renders an h3 until 0.22.'
			);
	});

	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;
	const hits = (n: number) => hitsLabel(n, lf);
	const title = $derived(q ? t.nothingFoundFor(q) : t.nothingFound);
	const facetCount = $derived(items.filter((i) => i.key !== 'q').length);
	/** The words find nothing anywhere: a typo, not a filter problem. */
	const wordsFindNothing = $derived(!!q && result.search?.alone === 0);
	const relax = $derived((result.relax ?? []).slice(0, 2));
	const year = $derived(result.scopeElsewhere?.[0]);
	/** „Ohne Suche: 312 Treffer“: what the facets alone hold. */
	const clearSearch = $derived(q && result.search && result.search.without > 0 ? result.search.without : 0);
	/**
	 * The only way out is another year: the answer says so, instead of
	 * suggesting a typo while it offers hits in 2025.
	 */
	const onlyYear = $derived(!!year && !!yearHref && relax.length === 0 && clearSearch === 0);
	const description = $derived(
		onlyYear && year
			? t.notThisYear(year.year)
			: wordsFindNothing && facetCount > 0
			? t.searchFindsNothing
			: q && facetCount > 0
				? t.noneMatchSearchAndFilters(nounForms(def.noun))
				: q
					? t.checkSpelling
					: t.noneMatchFilters(nounForms(def.noun))
	);
	const showChips = $derived(!underQueryRow && items.length > 0);
	/** A search alone is a way out too: standalone, it gets „Suche leeren“. */
	const showReset = $derived(!underQueryRow && (items.length > 0 || !!q));
	const label = (key: string) => def.facets.find((f) => f.key === key)?.label ?? key;
	/**
	 * The reset says what it clears: only a search, „Suche leeren“; a search
	 * and facets, „Alles zurücksetzen“ (it clears the words too); facets alone, „Alle Filter zurücksetzen“.
	 */
	const resetLabel = $derived(
		facetCount === 0 ? t.clearSearch : q ? t.resetEverything : t.resetAllFilters
	);
	/**
	 * The helpful offers lead, all of one weight (secondary, md): each one
	 * returns rows, so none is quieter than another („Ohne Status: 1 Treffer“ stood as bare text beside a bordered „Ohne Suche“); the reset
	 * steps back to ghost under them. md wraps at 200 % text, so nothing runs
	 * past a 320 phone.
	 */
	const offers = $derived([
		...(clearSearch > 0 ? [{ id: 'q', text: t.withoutSearch(hits(clearSearch)) }] : []),
		...relax.map((r) => ({ id: r.facetKey, text: t.withoutFacet({ facet: label(r.facetKey), hits: hits(r.count) }) })),
		...(year && yearHref ? [{ id: 'year', text: t.seeHitsIn({ hits: hits(year.count), year: year.year }) }] : [])
	]);
	function takeOffer(id: string) {
		if (id === 'q') onRemove('q');
		else onRelax?.(id);
	}
</script>

{#if result.totalAll === 0 && empty}
	{@render empty()}
{:else}
	<EmptyState
		variant="no-results"
		{size}
		{headingLevel}
		{title}
		{description}
		data-testid="list-query-no-results"
		class={cn(
			// A 320 phone keeps the first offer clear of the bottom bar's FAB
			// at rest („Ohne Suche“ sat under the „+“).
			size === 'page' && 'max-[22.5rem]:gap-1.5 max-[22.5rem]:py-6',
			// The well is a tint: forced colours drop it, so the answer keeps
			// an edge there.
			'forced-colors:border forced-colors:border-[CanvasText]'
		)}
	>
		{#snippet action()}
			<div class="flex w-full min-w-0 flex-col items-center gap-3">
				{#if showChips}
					<!-- Centred like every other line of the answer: wrapped onto two
					     lines, the chips sat flush left under a centred title. -->
					<div class="flex max-w-full justify-center [&_[data-slot=filter-chips]]:justify-center">
						<ActiveFilters {items} {onRemove} {onReset} showReset={false} testIdPrefix="list-query-no-results-chip" />
					</div>
				{/if}
				{#if offers.length > 0}
					<ul class="flex max-w-full flex-wrap items-center justify-center gap-2" aria-label={t.broaden}>
						{#each offers as o (o.id)}
							<!-- Literal variants and sizes (the Button guard reads them):
							     every offer secondary and md (one weight). -->
							<li class="max-w-full">
								{#if o.id === 'year' && year && yearHref}
									<Button variant="secondary" size="md" href={yearHref(year.year)} data-testid="list-query-year-offer">{o.text}</Button>
								{:else}
									<Button variant="secondary" size="md" onclick={() => takeOffer(o.id)} data-testid="list-query-relax-{o.id}">{o.text}</Button>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
				{#if showReset}
					{#if offers.length > 0}
						<Button variant="ghost" size="md" onclick={onReset} data-testid="list-query-no-results-reset">{resetLabel}</Button>
					{:else}
						<Button variant="outline" size="md" onclick={onReset} data-testid="list-query-no-results-reset">{resetLabel}</Button>
					{/if}
				{/if}
			</div>
		{/snippet}
	</EmptyState>
{/if}
