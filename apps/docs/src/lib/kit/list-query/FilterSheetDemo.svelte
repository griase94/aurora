<script lang="ts">
	/**
	 * FilterSheet as a page opens it: a trigger, the open state in the router's
	 * history entry (Back closes it), a live count and a batch that stays
	 * applied. Unlike the framed specimens it measures the window, so a spec
	 * can turn a tablet while it is open. It needs a router with a history
	 * (`<AuroraRoot router={historyRouter()}>`).
	 */
	import { useAurora } from '../../../../../../packages/svelte/src/lib/components/ui/_shared/aurora-context.js';
	import { Button } from '../../../../../../packages/svelte/src/lib/components/ui/button/index.js';
	import FilterSheet from '../../../../../../packages/svelte/src/lib/components/ui/list-query/FilterSheet.svelte';
	import { parse } from '../../../../../../packages/svelte/src/lib/engines/query/codec.js';
	import { buildIndex, runClientQuery } from '../../../../../../packages/svelte/src/lib/engines/query/matcher.js';
	import type { ListQueryState } from '../../../../../../packages/svelte/src/lib/engines/query/types.js';
	import { KIT_INBOX_DEF, auslageGet, kitVerein } from '../fixtures/list-query/defs.js';

	let {
		facets = 'many',
		latencyMs = 0,
		presentation,
		contentProps,
		portalTo
	}: {
		/** `many`: every facet of the list; `few`: an entity, an amount and a flag. */
		facets?: 'few' | 'many';
		/** Above 0 the count is a request that takes this long. */
		latencyMs?: number;
		/** FilterSheet's own. */
		presentation?: 'auto' | 'docked';
		/** FilterSheet's own. */
		contentProps?: Record<string, unknown>;
		/** A selector the sheet is portalled to. */
		portalTo?: string;
	} = $props();

	const KEY = 'filterSheetDemo';
	const FEW = ['mitglied', 'betrag', 'belegFehlt'];

	const { router } = useAurora();
	const v = kitVerein();
	const ctx = { scopeYear: 2026, today: '2026-10-28' };
	const index = buildIndex(KIT_INBOX_DEF, v.verein.auslagen, { get: auslageGet });
	const answer = (s: ListQueryState) => runClientQuery(index, s, { ctx });

	let committed = $state.raw(parse(KIT_INBOX_DEF, new URLSearchParams()));
	const result = $derived(answer(committed));
	const exclude = $derived(
		KIT_INBOX_DEF.facets
			.map((f) => f.key)
			.filter((key) => (facets === 'few' ? !FEW.includes(key) : key === 'status'))
	);

	function close() {
		if (router.hasShallowEntry()) history.back();
	}
	function count(s: ListQueryState): number | Promise<number> {
		const n = answer(s).total;
		return latencyMs > 0 ? new Promise((done) => setTimeout(() => done(n), latencyMs)) : n;
	}
</script>

<div class="flex flex-wrap items-center gap-4 p-4">
	<Button variant="secondary" onclick={() => router.pushState('', { [KEY]: true })} data-testid="filter-sheet-demo-open">
		Filter
	</Button>
	<p class="text-body text-ink-700 tabular-nums" data-testid="filter-sheet-demo-total">{result.total}</p>
</div>
<FilterSheet
	def={KIT_INBOX_DEF}
	{committed}
	isOpen={() => router.state[KEY] === true}
	onApply={(filters) => {
		committed = { ...committed, filters };
		close();
	}}
	{count}
	counts={result.facetCounts}
	options={v.inboxOptions}
	recent={{ mitglied: v.recentMembers }}
	{ctx}
	{exclude}
	{presentation}
	{contentProps}
	portalProps={portalTo ? { to: portalTo } : undefined}
/>
