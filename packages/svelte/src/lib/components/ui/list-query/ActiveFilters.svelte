<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type { ActiveFilterItem } from './labels.js';

	export interface ActiveFiltersProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The active filters, each with its label and value (build them with `activeFilterItems`). */
		items: readonly ActiveFilterItem[];
		/** Removes one filter (`q` is the search term). */
		onRemove: (key: string) => void;
		/** „Alle zurücksetzen“: search, every facet and the view. */
		onReset: () => void;
		/**
		 * `band`: the removable chips (the filter-button and token layouts, and the default layout from md where a
		 * filter is active that no trigger shows). `summary`: the phone's one
		 * line, values only, ending in „Bearbeiten“.
		 */
		form?: 'band' | 'summary';
		/** `summary`: opens the FilterSheet. */
		onEdit?: () => void;
		/** Where focus goes when the last chip is gone (the search or `+ Filter`). */
		emptyFocus?: HTMLElement | string | null;
		/** The band's own „Alle zurücksetzen“ (off where the host shows one). */
		showReset?: boolean;
		/** Chip testids: `<prefix>-<key>`. Default `list-query-chip`. */
		testIdPrefix?: string;
	}
</script>

<script lang="ts">
	/**
	 * ActiveFilters: what narrows the list, said once, removable.
	 *
	 * Chip state and URL are always the same thing: the band renders the
	 * committed state, each × is one navigation, and there is exactly one
	 * „Alle zurücksetzen“. The phone gets the same facts as a single line
	 * („Offen · Mitglied · 2026 · Bearbeiten“), because a wrapping chip band
	 * under a 390 title bar pushes the first row below the fold.
	 */
	import FilterChips from '../FilterChips.svelte';
	import { LQ_LINK_BOX } from './link-class.js';
	import { joinFacts } from './labels.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from './messages.js';
	import { cn } from '../../../utils.js';

	let {
		items,
		onRemove,
		onReset,
		form = 'band',
		onEdit,
		emptyFocus = null,
		showReset = true,
		testIdPrefix = 'list-query-chip',
		messages: ownMessages,
	}: ActiveFiltersProps = $props();

	const t = useMessages(listMessages, () => ownMessages);
	const summary = $derived(joinFacts(items.map((i) => (i.flag ? i.label : i.value))));
</script>

{#if form === 'summary'}
	{#if items.length > 0}
		<!-- One 44px line, or more when the facts wrap: „Bearbeiten“ stands on
		     the FIRST line's baseline, never between two lines. -->
		<p class="flex min-h-11 min-w-0 items-baseline gap-2 py-[calc((2.75rem-1lh)/2)] text-body" data-slot="active-filters" data-form="summary">
			<span class="line-clamp-2 min-w-0 text-ink-700" title={summary}>
				<span class="sr-only">{t.activeFiltersPrefix} </span>{summary}
			</span>
			{#if onEdit}
				<button
					type="button"
					class={cn(LQ_LINK_BOX, "shrink-0")}
					onclick={onEdit}
					data-testid="list-query-summary-edit"
				>
					{t.edit}
				</button>
			{/if}
		</p>
	{/if}
{:else if items.length > 0}
	<div class="min-w-0 max-w-full" data-slot="active-filters" data-form="band">
		<FilterChips
			mode="removable"
			items={items.map((i) => ({ key: i.key, label: i.label, value: i.flag ? undefined : i.value }))}
			{onRemove}
			onReset={showReset ? onReset : undefined}
			{emptyFocus}
			ariaLabel={t.activeFilters}
			{testIdPrefix}
		/>
	</div>
{/if}
