<script lang="ts" module>
	import type { ListQueryDef, ListQueryContext } from '../../../../../../packages/svelte/src/lib/engines/query/types.js';
	import type { ListQueryController } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/controller.js';
	import type { ResultStatus } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/row-model.js';
	import type { CustomView } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/prefs.js';
	import type {
		AllChipLook,
		ContinuationForm,
		FilterRowAnatomy,
		MatchMark,
		MoreLabel,
		PageSizeSetter,
		QuickPhone,
		ResultLineForm,
		TriggerTone,
		ViewPlacement,
		ViewSharing
	} from '../../../../../../packages/svelte/src/lib/components/ui/list-query/knobs.js';

	export type ScreenKind = 'members' | 'inbox' | 'feed';

	export interface QueryScreenProps {
		kind: ScreenKind;
		/** Override the kit def (a tier demo drops the views, say). */
		def?: ListQueryDef;
		/** How many fixture rows the collection holds (a tier demo takes 6, 25, 120). */
		size?: number;
		search?: string;
		/** Server demos: how long a load takes. */
		latencyMs?: number;
		status?: ResultStatus;
		hint?: string;
		rail?: boolean;
		/** First visit: the row is visible and inert, the ledger holds skeletons. */
		loading?: boolean;
		/** Selection mode with „Alle N Treffer auswählen“. */
		selecting?: 'visible' | 'all';
		/** Rows on screen at most (a capture keeps its frame short). */
		cap?: number;
		customViews?: readonly CustomView[];
		/** Runs once on mount: a story starts a refine (and its busy states) here. */
		kick?: (query: ListQueryController<unknown>) => void;
		anatomy?: FilterRowAnatomy;
		tone?: TriggerTone;
		/** How „Alle“ looks while nothing narrows. */
		allChip?: AllChipLook;
		/** TF2-quick-phone: the quick row below md (QUICK_PHONE in list-query/knobs.ts). */
		quickPhone?: QuickPhone;
		resultForm?: ResultLineForm;
		viewPlacement?: ViewPlacement;
		viewSharing?: ViewSharing;
		mark?: MatchMark;
		continuation?: ContinuationForm;
		/** „Einträge pro Seite“'s look, or false to hide it. */
		sizeSetter?: PageSizeSetter | false;
		/** Offer „Mehr anzeigen“. */
		appendMore?: boolean;
		/** The append button's words. */
		moreLabel?: MoreLabel;
		ctx?: ListQueryContext;
		/** A page with several screens names each search apart (one landmark name each). */
		searchLabel?: string;
		/** The feed in month groups with their whole sums (list-continuation's specimen). */
		groupByMonth?: boolean;
		/** `/` focuses the search (opt-in). */
		slashShortcut?: boolean;
		/** A crowded row: a view switch before the search, two actions after the sort. */
		tools?: boolean;
		/** What the head asks for its phone form (ListHead's `narrowBy`). */
		narrowBy?: 'either' | 'window' | 'self';
		/** The selection's bar, the docs' composed one unless a story names another. */
		selectionBar?: Component<BulkBarProps>;
		/** A strip of key figures over the row. */
		figures?: boolean;
		/**
		 * The shipped head over the same rows (today's list): ListHead
		 * without `query`, as the routes ship it before adoption: a title,
		 * the count, the one lens of chips (and a plain search where the
		 * route has one). The search and the lens keep their params from
		 * `search`; facets main cannot express are dropped.
		 */
		legacy?: boolean;
	}
</script>

<script lang="ts">
	/**
	 * A list screen under a live query: ListHead with the `query` prop over
	 * the kit's large Verein, and the DemoList under it. The Handbuch's
	 * QueryRow and Overview pages draw this,
	 * so every option is seen on the same real screen.
	 */
	import { onMount, type Component } from 'svelte';
	import Send from '@lucide/svelte/icons/send';
	import Download from '@lucide/svelte/icons/download';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import List from '@lucide/svelte/icons/list';
	import type { ToolbarAction } from '../../../../../../packages/svelte/src/lib/components/ui/list-toolbar/tiers.js';
	import ListHead from '../../../../../../packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte';
	import { StatCard, StatCardStrip } from '../../../../../../packages/svelte/src/lib/components/ui/stat-card/index.js';
	// The demo's bulk bar is the Mitglieder one, as on the page it mirrors.
	import BulkBar, { type BulkBarProps } from '../stand-ins/BulkBar.svelte';
	import QueryHarness from './QueryHarness.svelte';
	import DemoList from './DemoList.svelte';
	import SortButton from '../../../../../../packages/svelte/src/lib/components/ui/list-toolbar/SortButton.svelte';
	import {
		KIT_FEED_DEF,
		KIT_INBOX_DEF,
		KIT_MEMBERS_DEF,
		auslageGet,
		feedGet,
		kitVerein,
		memberGet
	} from '../fixtures/list-query/defs.js';
	import { formatCount as formatCountIn } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/labels.js';
	import { useListFormat } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/use-list-format.js';
	import { runClientQuery } from '../../../../../../packages/svelte/src/lib/engines/query/matcher.js';
	import { LIST_QUERY_PARTS } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/parts.js';
	import FilterChips from '../../../../../../packages/svelte/src/lib/components/ui/FilterChips.svelte';
	import { formatMoney } from '../../../../../../packages/svelte/src/lib/components/ui/money/index.js';

	const ACTIONS: ToolbarAction[] = [
		{ id: 'demo-remind', label: 'Remind', icon: Send, count: 3, inlineFrom: 'lg', onclick: () => {} },
		{ id: 'demo-export', label: 'CSV', icon: Download, inlineFrom: 'never', onclick: () => {} }
	];
	const VIEW = {
		options: [
			{ value: 'list', label: 'List' },
			{ value: 'matrix', label: 'Matrix' }
		],
		value: 'list',
		onChange: () => {},
		ariaLabel: 'View',
		glyphs: { list: List, matrix: LayoutGrid },
		switchLabels: { list: 'Switch to the list', matrix: 'Switch to the matrix' }
	};

	let {
		kind,
		def: defProp,
		size,
		search = '',
		latencyMs,
		status = 'ok',
		hint,
		rail = false,
		loading = false,
		selecting,
		cap = 8,
		customViews = [],
		kick,
		anatomy,
		tone,
		allChip,
		quickPhone,
		resultForm,
		viewPlacement,
		viewSharing,
		mark,
		continuation,
		sizeSetter,
		appendMore = false,
		moreLabel,
		ctx = { scopeYear: 2026, today: '2026-10-28' },
		searchLabel,
		groupByMonth = false,
		slashShortcut = false,
		tools = false,
		narrowBy,
		selectionBar = BulkBar,
		figures = false,
		legacy = false
	}: QueryScreenProps = $props();
	const lf = useListFormat();
	const formatCount = (n: number) => formatCountIn(n, lf.locale);

	const v = kitVerein();
	const SETUP = {
		members: { def: KIT_MEMBERS_DEF, rows: v.verein.members, get: memberGet, options: {}, title: 'Mitglieder' },
		inbox: { def: KIT_INBOX_DEF, rows: v.verein.auslagen, get: auslageGet, options: v.inboxOptions, title: 'Auslagen' },
		feed: { def: KIT_FEED_DEF, rows: v.verein.feed, get: feedGet, options: v.feedOptions, title: 'Transaktionen' }
	} as const;
	// The kit is static per story; a screen never switches its kind.
	// svelte-ignore state_referenced_locally
	const setup = SETUP[kind];
	// svelte-ignore state_referenced_locally
	const def = defProp ?? setup.def;
	// svelte-ignore state_referenced_locally
	const rows = (size ? setup.rows.slice(0, size) : setup.rows) as readonly unknown[];
	const get = setup.get as (row: unknown, key: string) => unknown;
	/** The Buchungsjahr a row books into, so the demo scopes to 2026 and offers other years. */
	const yearOf = (row: unknown): number =>
		kind === 'inbox'
			? Number((row as { submittedAt: string }).submittedAt.slice(0, 4))
			: kind === 'feed'
				? Number((row as { datum: string }).datum.slice(0, 4))
				: 2026;
	const recent = { mitglied: v.recentMembers };
	const sortOptions = $derived(def.sort?.map((s) => ({ value: s.key, label: s.label, effect: s.effect })) ?? []);

	/**
	 * The selection demo answers its own buttons: „Alle … Treffer auswählen“
	 * takes every match, „Auswahl aufheben“ clears the rows (the offer then
	 * goes, and its box keeps the focus).
	 */
	// svelte-ignore state_referenced_locally
	let pick = $state<'visible' | 'all' | 'none'>(selecting ?? 'visible');

	/** The rows the selection holds now, and what they add up to (the def's sum field). */
	function selectedSum(snap: { result: { rows: readonly unknown[]; total: number; sumCents?: unknown } }): number | undefined {
		const field = def.sum && 'field' in def.sum ? def.sum.field : undefined;
		if (!field) return undefined;
		if (pick === 'none') return 0;
		if (pick === 'all' && typeof snap.result.sumCents === 'number') return snap.result.sumCents;
		return snap.result.rows
			.slice(0, Math.min(cap, snap.result.rows.length))
			.reduce<number>((n, r) => n + (Number(get(r, field)) || 0), 0);
	}

	// ── main's head (legacy) ───────────────────────────────────────────────
	/** Main's own title per list: the inbox is „Prüfung“. */
	const LEGACY_TITLE = { members: 'Mitglieder', inbox: 'Prüfung', feed: 'Transaktionen' } as const;
	/** The one facet main's lens filters by: the def's quick facet. */
	const lensFacet = def.facets.find((f) => f.kind === 'enum' && f.quick);
	/** Main keeps the term, the lens, sort and depth; every other facet is the query layer's. */
	const legacySearch = (() => {
		const kept = [...new URLSearchParams(search)].filter(([k]) => ['q', 'sort', 'dir', 'page', lensFacet?.key].includes(k));
		// Main's Prüfung opens on „Offen“.
		if (kind === 'inbox' && lensFacet && !kept.some(([k]) => k === lensFacet.key)) kept.push([lensFacet.key, 'offen']);
		const out = kept.map(([k, val]) => `${encodeURIComponent(k)}=${encodeURIComponent(val)}`).join('&');
		return out ? `?${out}` : '';
	})();

	/**
	 * The error demo answers its own „Nochmal versuchen“: a second of
	 * loading, then the list is back (the callout had no way out, because no screen passed `onRetry`).
	 */
	// svelte-ignore state_referenced_locally
	let liveStatus = $state(status);
	let retrying = $state(false);
	let retryTimer: ReturnType<typeof setTimeout> | undefined;
	function retry() {
		retrying = true;
		retryTimer = setTimeout(() => {
			retrying = false;
			liveStatus = 'ok';
		}, 900);
	}
	onMount(() => () => clearTimeout(retryTimer));

	let saved = $state<CustomView[]>([]);
	onMount(() => {
		saved = [...customViews];
	});
</script>

{#snippet keyFigures()}
	<StatCardStrip label="Key figures">
		<StatCard label="Collected" value="€25,875.00" format="money" />
		<StatCard label="Open" value="€4,120.00" format="money" />
		<StatCard label="Overdue" value="€980.00" format="money" />
		<StatCard label="Exempt" value="12" format="count" />
	</StatCardStrip>
{/snippet}

<!-- An article: a demo screen is a self-contained composition, and its
     ListHead <header> must not become the docs page's banner landmark. -->
<article class="min-w-0">
<QueryHarness {def} {rows} {get} {ctx} search={legacy ? legacySearch : search} {latencyMs} {customViews} {yearOf} {continuation} onready={kick ? (d) => kick(d.query as ListQueryController<unknown>) : undefined}>
	{#snippet children({ query, snap, demo })}
		{@const q = query as ListQueryController<unknown>}
		{#if legacy}
			{@const lensValue = lensFacet ? snap.state.filters[lensFacet.key] : undefined}
			{@const lensCounts = lensFacet ? snap.result.facetCounts?.[lensFacet.key] : undefined}
			<ListHead
				title={LEGACY_TITLE[kind]}
				search={kind === 'inbox'
					? undefined
					: {
							value: snap.draft,
							placeholder: `${def.noun.many} durchsuchen`,
							testId: 'legacy-search',
							'aria-label': `${def.noun.many} durchsuchen`,
							onValueChange: (val: string) => q.setDraft(val)
						}}
			>
				{#snippet meta()}
					{#if kind === 'inbox' && typeof snap.result.sumCents === 'number'}
						<span data-meta-fact>{formatCount(snap.result.total)} offen · {formatMoney(snap.result.sumCents)} warten auf Freigabe</span>
					{:else}
						<span data-meta-fact>{formatCount(snap.result.totalAll)} {snap.result.totalAll === 1 ? def.noun.one : def.noun.many}</span>
					{/if}
				{/snippet}
				{#snippet lens()}
					{#if lensFacet && lensFacet.kind === 'enum' && lensFacet.options !== 'runtime'}
						<div class="min-w-0 flex-1 md:flex-none md:shrink-0">
							<FilterChips
								options={[
									...(kind === 'inbox' ? [] : [{ value: '', label: 'Alle' }]),
									...lensFacet.options.map((o) => ({ value: o.value, label: o.label, count: lensCounts?.[o.value] ?? 0 }))
								]}
								active={lensValue?.kind === 'enum' ? (lensValue.values[0] ?? '') : ''}
								onSelect={(nv) => q.setFilter(lensFacet.key, nv ? { kind: 'enum', values: [nv] } : null)}
								ariaLabel="{def.noun.many} filtern"
								testIdPrefix="legacy-lens"
							/>
						</div>
					{/if}
				{/snippet}
				<DemoList {kind} query={q} {snap} index={demo.index} options={setup.options} {cap} {continuation} {groupByMonth} {sizeSetter} {appendMore} {moreLabel} pagerLabel={searchLabel ? `Seiten (${searchLabel})` : undefined} plain />
			</ListHead>
		{:else}
		<ListHead
			title={setup.title}
			{narrowBy}
			kpi={figures ? keyFigures : undefined}
			view={tools ? VIEW : undefined}
			actions={tools ? ACTIONS : []}
			query={{
				query: q,
				parts: LIST_QUERY_PARTS,
				ctx,
				searchLabel,
				countFor: (draft) => runClientQuery(demo.index, draft, { ctx }).total,
				options: setup.options,
				recent,
				status: liveStatus,
				onRetry: liveStatus === 'error' ? retry : undefined,
				retrying,
				hint,
				rail,
				disabled: loading,
				customViews: saved,
				headCount: true,
				slashShortcut,
				onSaveView: (view) => {
					saved = [...saved.filter((s) => s.id !== view.id), view];
					q.setCustomViews(saved);
				},
				onDeleteView: (id) => {
					saved = saved.filter((s) => s.id !== id);
					q.setCustomViews(saved);
				},
				anatomy,
				tone,
				allChip,
				quickPhone,
				resultForm,
				viewPlacement,
				viewSharing,
				yearHref: (y) => `?jahr=${y}`,
				// A selecting row has no chevron: the sum ends on the card's inset,
				// where the status pills end.
				sumInset: selecting ? 'var(--card-pad)' : undefined
			}}
			{selectionBar}
			selection={selecting
				? {
						count: pick === 'all' ? snap.result.total : pick === 'none' ? 0 : Math.min(cap, snap.result.rows.length),
						allOpenLabel: 'Alle offenen (2026)',
						// The header box is checked only for every match, mixed
						// while the visible rows alone are picked.
						allOpenChecked: pick === 'all',
						onToggleAllOpen: () => (pick = pick === 'all' ? 'none' : 'all'),
						gezahltAm: '2026-10-28',
						onPickDate: () => {},
						commitLabel: `${formatCount(pick === 'all' ? snap.result.total : pick === 'none' ? 0 : Math.min(cap, snap.result.rows.length))} als bezahlt markieren`,
						commitShortLabel: 'Als bezahlt markieren',
						onCommit: () => {},
						onExit: () => {},
						gateText: 'Wähle Mitglieder aus.',
						sumCents: selectedSum(snap)
					}
				: null}
			selectAll={selecting
				? {
						selected: pick === 'none' ? 0 : Math.min(cap, snap.result.rows.length),
						shown: Math.min(cap, snap.result.rows.length),
						total: snap.result.total,
						allMatching: pick === 'all',
						onSelectAll: () => (pick = 'all'),
						onClear: () => (pick = 'none'),
						noun: def.noun
					}
				: null}
		>
			{#snippet meta()}
				<span data-meta-fact>{formatCount(snap.result.totalAll)} {snap.result.totalAll === 1 ? def.noun.one : def.noun.many}</span>
				<span data-meta-fact>Buchungsjahr 2026</span>
			{/snippet}
			{#snippet sort(placement: 'row' | 'bar')}
				{#if sortOptions.length}
					<SortButton
						{placement}
						look="box"
						dir={snap.state.sort ? snap.state.dir : def.defaultSort?.dir}
						options={sortOptions}
						value={snap.state.sort ?? def.defaultSort?.key ?? sortOptions[0]!.value}
						onValueChange={(key: string) => q.setSort(key)}
						testId="list-query-sort"
						aria-label="{def.noun.many} sortieren"
					/>
				{/if}
			{/snippet}
			<DemoList {kind} query={q} {snap} index={demo.index} options={setup.options} {cap} {mark} {continuation} {loading} selected={!!selecting} checked={pick !== 'none'} {groupByMonth} {sizeSetter} {appendMore} {moreLabel} pagerLabel={searchLabel ? `Seiten (${searchLabel})` : undefined} />
		</ListHead>
		{/if}
	{/snippet}
</QueryHarness>
</article>
