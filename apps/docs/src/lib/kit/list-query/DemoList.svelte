<script lang="ts" generics="T">
	/**
	 * The list under a demo query: the real EntityList ledger with real
	 * EntityRows, the Highlight in each name, the MatchNote for a hit in a
	 * field the row does not show, NoResults at zero and the
	 * ListContinuation under the rows. Rows are drawn by `kind` from the kit's
	 * large Verein (Mitglieder, Auslagen, the Transaktionen feed).
	 *
	 * Kit-only: a route builds its own rows; this exists so a Handbuch story
	 * and a specimen page show the query against a list that looks real.
	 */
	import { EntityList, EntityRow } from '../../../../../../packages/svelte/src/lib/components/ui/entity-row/index.js';
	import { Money } from '../../../../../../packages/svelte/src/lib/components/ui/money/index.js';
	import { StatusPill } from '../../../../../../packages/svelte/src/lib/components/ui/status-pill/index.js';
	import { Checkbox } from '../../../../../../packages/svelte/src/lib/components/ui/checkbox/index.js';
	import Highlight from '../../../../../../packages/svelte/src/lib/components/ui/list-query/Highlight.svelte';
	import MatchNote from '../../../../../../packages/svelte/src/lib/components/ui/list-query/MatchNote.svelte';
	import NoResults from '../../../../../../packages/svelte/src/lib/components/ui/list-query/NoResults.svelte';
	import ListContinuation from '../../../../../../packages/svelte/src/lib/components/ui/list-query/ListContinuation.svelte';
	import { activeFilterItems, formatIsoDay } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/labels.js';
	import { useListFormat } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/use-list-format.js';
	import { nounForms } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/messages.js';
	import { ymdIn } from '../../../../../../packages/svelte/src/lib/engines/date/zone.js';
	import { hiddenMatches, runClientQuery, type IndexEntry, type ListIndex } from '../../../../../../packages/svelte/src/lib/engines/query/matcher.js';
	import { pageSizeOf, pageSizesOf } from '../../../../../../packages/svelte/src/lib/engines/query/paging.js';
	import { PAGE_MAX } from '../../../../../../packages/svelte/src/lib/engines/query/codec.js';
	import { GroupedList, ListGroup } from '../../../../../../packages/svelte/src/lib/components/ui/grouped-list/index.js';
	import { formatMoney } from '../../../../../../packages/svelte/src/lib/components/ui/money/index.js';
	import { tokenize } from '../../../../../../packages/svelte/src/lib/engines/query/tokens.js';
	import { CONTINUATION, MATCH_MARK, type ContinuationForm, type MatchMark, type MoreLabel, type PageSizeSetter } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/knobs.js';
	import type { ListQueryController, ListQuerySnapshot } from '../../../../../../packages/svelte/src/lib/components/ui/list-query/controller.js';
	import type { FacetOption } from '../../../../../../packages/svelte/src/lib/engines/query/types.js';
	import type { LqAuslage, LqFeedRow, LqMember } from '../fixtures/list-query/large-verein.js';

	interface Props {
		kind: 'members' | 'inbox' | 'feed';
		query: ListQueryController<T>;
		snap: ListQuerySnapshot<T>;
		index: ListIndex<T>;
		options?: Readonly<Record<string, readonly FacetOption[] | undefined>>;
		/** Rows on screen at most (a story keeps its frame short). */
		cap?: number;
		mark?: MatchMark;
		continuation?: ContinuationForm;
		/** First load: the ledger's skeleton rows. */
		loading?: boolean;
		/** A selection mode with every visible row selected: rows carry their box, checked. */
		selected?: boolean;
		/** In a selection mode: the rows' boxes are ticked (false after „Auswahl aufheben“). */
		checked?: boolean;
		/**
		 * The feed in month groups with each month's whole sum (the ledgers'
		 * shape), so list-continuation shows what a page boundary does to a month: A cuts
		 * it, B and C continue it.
		 */
		groupByMonth?: boolean;
		/** The shipped list as it is today: no mark, no match note. */
		plain?: boolean;
		/** „Einträge pro Seite“'s look, or false to hide it. */
		sizeSetter?: PageSizeSetter | false;
		/** Offer „Mehr anzeigen“ (appends the next page). */
		appendMore?: boolean;
		/** The append button's words. */
		moreLabel?: MoreLabel;
		/** The pager's landmark name, unique where a page holds several lists. */
		pagerLabel?: string;
	}

	let {
		kind,
		query,
		snap,
		index,
		options = {},
		cap,
		mark = MATCH_MARK,
		continuation = CONTINUATION,
		loading = false,
		selected = false,
		checked = true,
		groupByMonth = false,
		plain = false,
		sizeSetter,
		appendMore = false,
		moreLabel,
		pagerLabel
	}: Props = $props();
	const lf = useListFormat();

	const byRow = $derived(new Map<T, IndexEntry<T>>(index.entries.map((e) => [e.row, e])));
	const tokens = $derived(plain ? [] : tokenize(snap.state.q ?? ''));
	const items = $derived(activeFilterItems(snap.def, snap.state, options, { format: lf }));
	const pageSize = $derived(pageSizeOf(snap.def, snap.state));
	// The answer is the continuation's window already: one page or a run of
	// pages in A, the whole depth in B and C.
	const pageRows = $derived(snap.result.rows);
	/** Where the window starts in the whole answer (A: the rows on earlier pages). */
	const offset = $derived(snap.result.offset ?? 0);
	/**
	 * A capped frame keeps a capture short; its „Weitere … anzeigen“ still
	 * works: each press lifts the cap by a step and loads deeper when the
	 * loaded rows run out (the specimen button did nothing).
	 */
	let grown = $state(0);
	const capNow = $derived(cap ? cap + grown : undefined);
	const rows = $derived(capNow ? pageRows.slice(0, capNow) : pageRows);

	const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
	/** Every match, in order, whatever the window shows (the month notes count against it). */
	const allRows = $derived(
		groupByMonth && kind === 'feed' ? runClientQuery(index, { ...snap.state, page: PAGE_MAX }, { continuation: 'B' }).rows : []
	);
	/** Every matched row's month: its whole count and sum, whatever is loaded. */
	const monthTotals = $derived.by(() => {
		const out: Record<string, { n: number; cents: number }> = {};
		if (!groupByMonth || kind !== 'feed') return out;
		for (const r of allRows) {
			const f = r as unknown as LqFeedRow;
			const t = (out[f.datum.slice(0, 7)] ??= { n: 0, cents: 0 });
			t.n++;
			t.cents += f.kind === 'ausgabe' ? -f.betragCents : f.betragCents;
		}
		return out;
	});
	/** The rows on screen, month by month, and whether a month runs past them. */
	/**
	 * The rows on screen, month by month. Per month: how many of its rows
	 * stand on earlier pages (`earlier`, list-continuation A's „Fortsetzung“), on this page
	 * beyond the frame's cap (`rest`), and on later pages (`later`), so the
	 * notes add up to the month's whole count.
	 */
	const months = $derived.by(() => {
		const groups: { key: string; label: string; rows: T[]; earlier: number; rest: number; later: number }[] = [];
		// A: the rows before the window (earlier pages, before a run too), so a
		// month the window starts inside reads „(Fortsetzung)“.
		const before = continuation === 'A' ? allRows.slice(0, offset) : [];
		const monthOf = (r: T) => (r as unknown as LqFeedRow).datum.slice(0, 7);
		const count = (list: readonly T[], k: string) => list.filter((r) => monthOf(r) === k).length;
		for (const r of rows) {
			const k = monthOf(r);
			let g = groups.at(-1);
			if (!g || g.key !== k) {
				const [y, m] = k.split('-');
				g = { key: k, label: `${MONTHS[Number(m) - 1]} ${y}`, rows: [], earlier: count(before, k), rest: 0, later: 0 };
				groups.push(g);
			}
			g.rows.push(r);
		}
		for (const g of groups) {
			const onPage = count(pageRows, g.key);
			g.rest = onPage - g.rows.length;
			g.later = Math.max(0, (monthTotals[g.key]?.n ?? 0) - g.earlier - onPage);
		}
		return groups;
	});

	const BEITRAG: Record<LqMember['beitrag'], { tone: 'open' | 'warn' | 'success' | 'neutral'; label: string }> = {
		offen: { tone: 'open', label: 'Offen' },
		ueberfaellig: { tone: 'warn', label: 'Überfällig' },
		bezahlt: { tone: 'success', label: 'Bezahlt' },
		befreit: { tone: 'neutral', label: 'Befreit' }
	};
	const AUSLAGE: Record<LqAuslage['status'], { tone: 'open' | 'success' | 'neutral'; label: string }> = {
		offen: { tone: 'open', label: 'Offen' },
		geprueft: { tone: 'success', label: 'Geprüft' },
		abgelehnt: { tone: 'neutral', label: 'Abgelehnt' }
	};
	/** A timestamp or an ISO day as „14.04.2026“, on the Berlin calendar. */
	const day = (iso: string) => formatIsoDay(iso.length > 10 ? ymdIn(new Date(iso), 'Europe/Berlin') : iso, lf.locale);

	function hidden(row: T, visible: string[]) {
		const e = byRow.get(row);
		return e && tokens.length ? hiddenMatches(index, e, tokens, visible) : [];
	}
</script>

{#snippet memberMeta(m: LqMember, hits: ReturnType<typeof hidden>)}
	{#if hits.length}<MatchNote {hits} {tokens} {mark} />{:else if m.email}<span><Highlight text={m.email} {tokens} {mark} breaks="email" /></span>{:else}<span>keine E-Mail</span>{/if}
{/snippet}
{#snippet memberStatus(m: LqMember)}<StatusPill tone={BEITRAG[m.beitrag].tone}>{BEITRAG[m.beitrag].label}</StatusPill>{/snippet}

{#snippet feedRow(row: T)}
	{@const f = row as unknown as LqFeedRow}
	{@const hits = hidden(row, ['bezeichnung', 'payer'])}
	<EntityRow title={f.bezeichnung} href="#{f.id}" role="listitem">
		{#snippet titleContent()}<Highlight text={f.bezeichnung} {tokens} {mark} />{/snippet}
		{#snippet meta()}
			<span class="tabular-nums">{f.businessId}</span>
			<span><Highlight text={f.payer} {tokens} {mark} /></span>
			<span class="tabular-nums">{day(f.datum)}</span>
			{#if hits.length}<MatchNote {hits} {tokens} {mark} />{/if}
		{/snippet}
		{#snippet trailing()}
			<Money valueInCents={Math.abs(f.betragCents)} kind={f.kind === 'ausgabe' ? 'ausgabe' : f.kind === 'spende' ? 'spende' : 'einnahme'} />
		{/snippet}
	</EntityRow>
{/snippet}

{#snippet continuationFull()}
	<ListContinuation
		total={snap.result.total}
		shown={snap.result.rows.length}
		{pageSize}
		page={snap.result.page}
		from={snap.result.from}
		hasMore={snap.result.hasMore}
		onMore={() => query.more()}
		pageHref={(n) => `?page=${n}`}
		onPage={(n) => query.setPage(n)}
		pageSizes={pageSizesOf(snap.def)}
		onPageSize={(n) => query.setPageSize(n)}
		{sizeSetter}
		{appendMore}
		{moreLabel}
		{pagerLabel}
		pending={snap.pending}
		form={continuation}
		noun={snap.def.noun}
	/>
{/snippet}

{#if loading}
	<EntityList label={nounForms(snap.def.noun).other} loading />
{:else if snap.result.total === 0}
	<NoResults
		def={snap.def}
		q={snap.state.q ?? ''}
		{items}
		result={snap.result}
		onRemove={(key) => (key === 'q' ? (query.setDraft(''), query.flushSearch()) : query.setFilter(key, null))}
		onReset={() => query.reset()}
		onRelax={(key) => query.setFilter(key, null)}
		yearHref={(y) => `?jahr=${y}`}
		size="page"
		headingLevel={2}
		underQueryRow
	/>
{:else if groupByMonth && kind === 'feed'}
	<GroupedList label={nounForms(snap.def.noun).other} sticky={false} data-testid="demo-list-months">
		{#each months as m, i (`${m.key}-${i}`)}
			{@const total = monthTotals[m.key]}
			<ListGroup
				title={m.earlier > 0 ? `${m.label} (Fortsetzung)` : m.label}
				description={total ? `${total.n} ${total.n === 1 ? 'Buchung' : 'Buchungen'}` : undefined}
				figure={total ? formatMoney(total.cents, 'always') : undefined}
			>
				{#if m.earlier > 0}
					<div role="listitem" class="px-(--card-pad) pb-2 text-meta text-ink-500" data-testid="demo-month-earlier">
						{m.earlier} {m.earlier === 1 ? 'Buchung' : 'Buchungen'} dieses Monats auf den Seiten davor; Anzahl und Summe gelten für den ganzen Monat.
					</div>
				{/if}
				{#each m.rows as row (row)}{@render feedRow(row)}{/each}
				{#if i === months.length - 1 && (m.rest > 0 || m.later > 0)}
					<!-- What of this month is not on screen: further down this page
					     (the frame's cap) and on the next page (list-continuation A's cut). -->
					<div role="listitem" class="px-(--card-pad) py-2 text-meta text-ink-500" data-testid="demo-month-cut">
						{m.rest + m.later} weitere {m.rest + m.later === 1 ? 'Buchung' : 'Buchungen'} dieses Monats{#if continuation === 'A' && m.later > 0 && m.rest > 0}, {m.later} davon auf Seite {snap.result.page + 1}{:else if continuation === 'A' && m.later > 0}&nbsp;auf Seite {snap.result.page + 1}{/if}.
					</div>
				{/if}
			</ListGroup>
		{/each}
	</GroupedList>
	{@render continuationFull()}
{:else}
	<EntityList label={nounForms(snap.def.noun).other} data-testid="demo-list">
		{#each rows as row (row)}
			{#if kind === 'members'}
				{@const m = row as unknown as LqMember}
				{@const hits = hidden(row, ['name', 'email'])}
				{#if selected}
					<!-- Selection mode: the row is the selection target, its box checked. -->
					<EntityRow title={m.name} role="listitem" class="row-interactive" data-selected={checked ? '' : undefined}>
						{#snippet leading()}<Checkbox {checked} label="{m.name} auswählen" boxProps={{ class: 'pointer-events-auto' }} />{/snippet}
						{#snippet titleContent()}<Highlight text={m.name} {tokens} {mark} />{/snippet}
						{#snippet meta()}{@render memberMeta(m, hits)}{/snippet}
						{#snippet trailing()}{@render memberStatus(m)}{/snippet}
					</EntityRow>
				{:else}
					<EntityRow title={m.name} href="#{m.id}" role="listitem">
						{#snippet titleContent()}<Highlight text={m.name} {tokens} {mark} />{/snippet}
						{#snippet meta()}{@render memberMeta(m, hits)}{/snippet}
						{#snippet trailing()}{@render memberStatus(m)}{/snippet}
					</EntityRow>
				{/if}
			{:else if kind === 'inbox'}
				{@const a = row as unknown as LqAuslage}
				{@const hits = hidden(row, ['bezeichnung', 'bezahltVonDisplay'])}
				<EntityRow title={a.bezeichnung} href="#{a.id}" role="listitem">
					{#snippet titleContent()}<Highlight text={a.bezeichnung} {tokens} {mark} />{/snippet}
					{#snippet meta()}
						<span class="tabular-nums">{a.businessId}</span>
						<span><Highlight text={a.bezahltVonDisplay} {tokens} {mark} /></span>
						<span class="tabular-nums">{day(a.submittedAt)}</span>
						{#if hits.length}<MatchNote {hits} {tokens} {mark} />{/if}
					{/snippet}
					{#snippet trailing()}
						<StatusPill tone={AUSLAGE[a.status].tone}>{AUSLAGE[a.status].label}</StatusPill>
						<Money valueInCents={a.betragCents} />
					{/snippet}
				</EntityRow>
			{:else}
				{@render feedRow(row)}
			{/if}
		{/each}
	</EntityList>
	{#if selected}
		<!-- A selection mode: the bar's count and its „Alle … Treffer
		     auswählen“ say the depth; „8 von 375“ here would be a fifth echo. -->
	{:else if !capNow || capNow >= snap.result.rows.length || continuation === 'A'}
		<!-- A's pager is the real one at any cap: the cap only keeps the
		     frame short, the pages and the size still work. -->
		{@render continuationFull()}
	{:else}
		<ListContinuation
			total={snap.result.total}
			shown={Math.min(capNow, snap.result.rows.length)}
			{pageSize}
			page={1}
			hasMore={snap.result.total > capNow}
			onMore={() => {
				grown += pageSize;
				if (capNow! > snap.result.rows.length) query.more();
			}}
			form={continuation}
			noun={snap.def.noun}
		/>
	{/if}
{/if}
