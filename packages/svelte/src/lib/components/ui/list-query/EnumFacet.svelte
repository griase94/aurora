<script lang="ts">
	/**
	 * EnumFacet: pick values of a list of options, OR within the facet.
	 *
	 * - Up to seven options: the filter pills (`FilterChips mode="multiple"`),
	 *   each with its disjunctive count, so a person sees what adding it gives.
	 *   A single-select enum is the single row (a radiogroup).
	 * - More than seven: a searchable checkbox list. The options picked when
	 *   the list opened stand on top, and nothing reorders while it is open
	 *   (an option that jumps under the pointer is the classic mis-click).
	 *
	 * Labels wrap to two lines rather than truncate („Wirtschaftlicher
	 * Geschäftsbetrieb“); counts are tabular and de-DE grouped. The reset is
	 * FacetBody's footer, the same for every kind.
	 */
	import Search from '@lucide/svelte/icons/search';
	import FilterChips from '../FilterChips.svelte';
	import { Checkbox } from '../checkbox/index.js';
	import { FIELD_CLASS } from '../field-class/index.js';
	import { cn } from '../../../utils.js';
	import { foldDe } from '../../../engines/query/fold.js';
	import { allChipSelectedLook, QUICK_ALL } from './knobs.js';
	import { formatCount } from './labels.js';
	import { useListFormat } from './use-list-format.js';
	import { ENUM_CHIPS_MAX, type FacetBodyProps } from './facet-body.js';
	import type { FacetOption } from '../../../engines/query/types.js';

	let { facet, value, onChange, counts, options: given, idPrefix, host = 'popover', messages: ownMessages }: FacetBodyProps =
		$props();

	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;
	const showCounts = $derived(facet.kind === 'enum' && facet.counts !== false && counts !== undefined);
	/**
	 * Runtime options (projects, categories: the data's own names, listed
	 * alphabetically) put the ones that can narrow the list first, stable
	 * inside each group: under a Verein with projects the only live option
	 * stood fifth behind four zeros. A declared option list
	 * keeps its designed order (Offen, Freigegeben, Abgelehnt), counts or not.
	 */
	const options = $derived.by<readonly FacetOption[]>(() => {
		const base = given ?? (facet.kind === 'enum' && facet.options !== 'runtime' ? facet.options : []);
		if (!showCounts || facet.kind !== 'enum' || facet.options !== 'runtime') return base;
		const live = (o: FacetOption) => (counts?.[o.value] ?? 0) > 0;
		return [...base.filter(live), ...base.filter((o) => !live(o))];
	});
	const selected = $derived(value?.kind === 'enum' ? value.values : []);
	const single = $derived(facet.kind === 'enum' && facet.multiple === false);

	function countOf(v: string): number | undefined {
		return showCounts ? (counts?.[v] ?? 0) : undefined;
	}

	function commit(values: string[]) {
		onChange(values.length ? { kind: 'enum', values } : null);
	}

	// ── long list ───────────────────────────────────────────────────────────
	let query = $state('');
	/** Picked when the list opened: pinned on top, in option order, for this visit. */
	const pinned = $state<string[]>([]);
	let pinnedOnce = false;
	$effect.pre(() => {
		if (pinnedOnce) return;
		pinnedOnce = true;
		pinned.push(...selected);
	});
	const ordered = $derived([
		...options.filter((o) => pinned.includes(o.value)),
		...options.filter((o) => !pinned.includes(o.value))
	]);
	const visible = $derived.by(() => {
		const q = foldDe(query.trim());
		if (!q) return ordered;
		return ordered.filter((o) => foldDe(o.label).includes(q));
	});

	function toggle(v: string, on: boolean) {
		if (single) commit(on ? [v] : []);
		else commit(on ? [...selected, v] : selected.filter((x) => x !== v));
	}
</script>

{#if options.length <= ENUM_CHIPS_MAX}
	{#if single}
		<FilterChips
			options={[
				{ value: '', label: t.all, selectedLook: allChipSelectedLook(QUICK_ALL) },
				...options.map((o) => ({ value: o.value, label: o.label, count: countOf(o.value) }))
			]}
			active={selected[0] ?? ''}
			onSelect={(v) => commit(v ? [v] : [])}
			ariaLabel={facet.label}
			testIdPrefix="{idPrefix}-option"
		/>
	{:else}
		<FilterChips
			mode="multiple"
			options={options.map((o) => ({ value: o.value, label: o.label, count: countOf(o.value) }))}
			value={[...selected]}
			onValueChange={(v) => commit(v)}
			ariaLabel={facet.label}
			showReset={false}
			testIdPrefix="{idPrefix}-option"
		/>
	{/if}
{:else}
	<div class="flex flex-col gap-2" data-slot="enum-facet-list">
		<!-- The one facet search input: the magnifier inside, as EntityFacet's. -->
		<div class="relative">
			<Search
				class="pointer-events-none absolute top-1/2 start-2 size-4 -translate-y-1/2 text-ink-500"
				aria-hidden="true"
				strokeWidth={2}
			/>
			<input
				type="search"
				bind:value={query}
				aria-label={t.searchWithin(facet.label)}
				placeholder={t.searchFacetPlaceholder(facet.label)}
				autocomplete="off"
				class={cn(FIELD_CLASS, 'w-full ps-[31px] [&::-webkit-search-cancel-button]:hidden')}
				data-testid="{idPrefix}-search"
			/>
		</div>
		<!-- In a popover the list scrolls from seven and a half rows: the half
		     row is the cue that more follow (at 288px the eighth row was cut on
		     its edge and nothing said the list went on). -->
		<fieldset
			aria-label={facet.label}
			class={cn(
				'min-w-0',
				host === 'popover' &&
					'-mx-2 max-h-[calc(7.5*2.75rem)] overflow-y-auto overscroll-contain px-2 md:max-h-[calc(7.5*2.5rem)]'
			)}
		>
			<ul class="flex flex-col">
				{#each visible as opt (opt.value)}
					{@const n = countOf(opt.value)}
					<li>
						<Checkbox
							checked={selected.includes(opt.value)}
							onCheckedChange={(on) => toggle(opt.value, on)}
							class="-mx-2 min-h-11 w-[calc(100%+1rem)] gap-3 rounded-inner px-2 text-body hover:bg-muted pointer-fine:min-h-10"
							labelProps={{ class: 'flex min-w-0 items-center gap-3' }}
							data-testid="{idPrefix}-option-{opt.value}"
						>
							<span class="line-clamp-2 min-w-0 flex-1 text-body text-ink-900">{opt.label}</span>
							{#if n !== undefined}
								<span class={cn('shrink-0 text-meta tabular-nums', n === 0 ? 'text-ink-500' : 'text-ink-700')}
									>{formatCount(n, lf.locale)}</span
								>
							{/if}
						</Checkbox>
					</li>
				{:else}
					<li class="py-3 text-body text-ink-500">{t.nothingMatches(query)}</li>
				{/each}
			</ul>
		</fieldset>
	</div>
{/if}
