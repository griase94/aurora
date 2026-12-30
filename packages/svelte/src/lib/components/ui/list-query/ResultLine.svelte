<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type { ListQueryDef, ListQueryResult } from '../../../engines/query/types.js';
	import type { ResultLineForm } from './knobs.js';
	import type { FormBy } from '../_shared/form-by.js';

	import type { ResultStatus } from './row-model.js';
	import type { Snippet } from 'svelte';

	/**
	 * Where the unfiltered sum stands: everywhere (`true`), nowhere (`false`),
	 * or only while the list is narrow (`'md'`: in the phone form;
	 * `'lg'`: up to a 64rem window) where no KPI or column head already says it.
	 */
	export type SumAtRest = boolean | 'md' | 'lg';

	export interface ResultLineProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The list's query definition: its facets, noun and sum. */
		def: Pick<ListQueryDef, 'noun' | 'sum'>;
		/** The query result: totals, the filtered sum and the scope. */
		result: Pick<ListQueryResult<unknown>, 'total' | 'totalAll' | 'totalScope' | 'sumCents' | 'scopeElsewhere'>;
		/**
		 * Something narrows the list beyond its quick row (the search, a facet):
		 * “1 of 65”, counted against the quick row's scope (`totalScope`), with
		 * the reset.
		 */
		filtered: boolean;
		/**
		 * Only the quick row stands away from its home (an inbox on “All”,
		 * a directory on “Open”): the line names the count (“79 claims”) and
		 * the sum, and leaves the reset to the chips, which are the control.
		 */
		scoped?: boolean;
		/** Called to drop every filter. */
		onReset?: () => void;
		/** The last load failed, or the device is offline (server lists). */
		status?: ResultStatus;
		/** Called when the person retries after a failed load. */
		onRetry?: () => void;
		/** The retry is under way: its button turns busy and keeps the focus. */
		retrying?: boolean;
		/** A query is on its way: the 2px line appears after 1 s. */
		pending?: boolean;
		/**
		 * The honesty hint: what the filter leaves out and why (“Invoices have
		 * no status, so they are hidden”).
		 */
		hint?: string;
		/** A link to the same question in another year. */
		yearHref?: (year: number) => string;
		/** How the count and the sum are worded; defaults to {@link RESULT_LINE}. */
		form?: ResultLineForm;
		/**
		 * The typed words ask nothing the list can search (one character
		 * below a server list's minimum, punctuation alone, a `>100` that is
		 * an amount): the line keeps its unfiltered reading and says so in
		 * its slot, instead of a count that looks like an answer.
		 */
		unsearched?: string;
		/**
		 * No rows are on screen while the status is an error: the page shows
		 * the failure in the list's place (a body with its retry), so the
		 * line carries only the announcement, never “the last state” over
		 * nothing.
		 */
		errorInBody?: boolean;
		/**
		 * The sum's right inset, so it ends on the amount column's right edge.
		 * By default it follows an EntityRow ledger inside the QueryRow's
		 * container: the row's 1rem padding, plus the 44/40px chevron or
		 * kebab column once the row stands in one band (from 30rem). A list
		 * whose rows carry no trailing control passes `1rem`.
		 */
		sumInset?: string;
		/** The announcement waits this long after the last change. Default 500. */
		announceDelayMs?: number;
		/**
		 * The list head already states the total (“896 claims” in its meta
		 * line): unfiltered, the line keeps its height and says nothing, so the
		 * same number never stands twice within one glance.
		 */
		headCount?: boolean;
		/**
		 * In the phone form: the active filters in one reading (“Open · Customer ·
		 * 2026”) after the count. One block instead of a summary line plus a
		 * count line, so a phone's head stays short; “Filter (n)” right above
		 * opens the sheet, and in the wide form the triggers say it.
		 */
		summary?: string;
		/**
		 * In the wide form: the active facets the query row folded into “Add filter”
		 * (“Project: Website relaunch”), after the count. A folded value
		 * stands on no trigger, and its number alone does not say which.
		 */
		foldedSummary?: string;
		/**
		 * Unfiltered, the line still states the scope's sum on the right
		 * (“open €25,875.00”): the answer in the ledger's own numbers before
		 * anything narrows. Off where a KPI strip already says it (ListHead
		 * with `kpi`); `'md'` keeps it in the phone form only, `'lg'` up to a
		 * 64rem window (an inbox: from there its cockpit says it). Default true.
		 */
		sumUnfiltered?: SumAtRest;
		/**
		 * What the line holds on its trailing side in the wide form while it shows no
		 * sum: the list's column heads (“Fee 2026 · unpaid”). The
		 * heads then share the line's band instead of a row of their own, so
		 * the band is there at rest and the first keystroke or chip moves no
		 * row (CLS 0). Laid over the line's full width (aria-hidden, no
		 * pointer), so a head can sit on its column's own grid track.
		 */
		heads?: Snippet;
		/**
		 * What decides between the phone form and the wide one while the line stands
		 * alone. Unset it is `"window"`: the phone form in a window under 48rem, and in
		 * a line under 34rem. `"width"` asks the line's own 34rem alone. In a query row it
		 * follows that.
		 */
		formBy?: FormBy;
	}
</script>

<script lang="ts">
	/**
	 * ResultLine: the answer in the ledger's own numbers.
	 *
	 * „1.482 Mitglieder“ unfiltered; „37 von 1.482“ filtered, and on a money
	 * list the filtered sum, tabular and right-aligned to the amount column
	 * („offen 1.284,50 €“). A mixed list (Transaktionen) shows its two signs
	 * apart in their money roles, never one net figure. Never pink.
	 *
	 * - Phone or not is the answer of the query row around it; alone the line
	 *   asks for itself (`formBy`).
	 * - One always-mounted line with reserved height: the count changing never
	 *   shifts the list (CLS 0). The figures crossfade in 150 ms; no digit roll.
	 * - Announced politely through its own status region, 500 ms after the
	 *   last change („37 Treffer“, „Keine Treffer“): never per keystroke and
	 *   never on first load.
	 * - It carries the honesty hint and the year offer („2 Treffer in 2025
	 *   ansehen“), and turns into a warn callout when a server query failed,
	 *   or says so when the device is offline (then without its reset).
	 * - Its „Zurücksetzen“ is the screen's one reset: NoResults and the view
	 *   strip do not repeat it.
	 */
	import { onDestroy } from 'svelte';
	import { LQ_LINK, LQ_LINK_BOX } from './link-class.js';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import WifiOff from '@lucide/svelte/icons/wifi-off';
	import { formatListAmount } from './labels.js';
	import { cn } from '../../../utils.js';
	import { RESULT_LINE } from './knobs.js';
	import { countNoun as countNounIn, formatCount, hitsLabel } from './labels.js';
	import { useListFormat } from './use-list-format.js';
	import { handOffFocus } from '../_shared/hand-off-focus.js';
	import { useFormBy } from '../_shared/form-by.js';
	import '../_shared/list-forms.css'; // the container of the line that stands alone

	let {
		def,
		result,
		filtered,
		onReset,
		status = 'ok',
		onRetry,
		retrying = false,
		pending = false,
		hint,
		yearHref,
		form = RESULT_LINE,
		sumInset,
		announceDelayMs = 500,
		headCount = false,
		summary,
		foldedSummary,
		sumUnfiltered = true,
		scoped = false,
		unsearched,
		errorInBody = false,
		heads,
		formBy: ownFormBy,
		messages: ownMessages,
	}: ResultLineProps = $props();
	const formBy = useFormBy(() => ownFormBy);
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;
	const countNoun = (n: number, noun: ListQueryDef['noun']) => countNounIn(n, noun, lf);
	const ofTotal = (part: number, whole: number) =>
		t.ofTotal({ part: formatCount(part, lf.locale), total: formatCount(whole, lf.locale) });

	/** The „von“: the quick row's scope when the list has one, else the collection. */
	const denominator = $derived(result.totalScope ?? result.totalAll);
	/**
	 * One wording for every narrowing: „66 von 1.007“ for a search, and
	 * „1.002 von 1.007“ for a quick-row pick too, so the line never echoes
	 * the chip („1.002 Mitglieder“) beside the head's own total. A pick
	 * counts against the whole collection, a search against the pick's
	 * scope. „79 von 79“ says nothing a count does not: when the narrowing
	 * keeps every row, the line names the count alone.
	 */
	const countText = $derived(
		filtered
			? result.total === denominator
				? countNoun(result.total, def.noun)
				: ofTotal(result.total, denominator)
			: scoped
				? result.total === result.totalAll
					? countNoun(result.total, def.noun)
					: ofTotal(result.total, result.totalAll)
				: headCount
					? ''
					: // At home `total` is what the list shows: the whole scope, or
						// the home value's share of it (the Inbox's „Offen“).
						countNoun(result.total, def.noun)
	);
	/** Offline nothing can be reloaded: the reset would promise what it cannot do. */
	const canReset = $derived(filtered && !!onReset && status !== 'offline');

	const sum = $derived(result.sumCents);
	const sumLabel = $derived(def.sum && 'label' in def.sum ? def.sum.label : undefined);
	/** Two named debts (the Inbox): positive figures in ink, each with its noun. */
	const sideLabels = $derived(def.sum && 'split' in def.sum ? def.sum.labels : undefined);
	/**
	 * The sum answers „how much?“ after a filter or a quick-row pick, and at
	 * home it states the scope's total unless a KPI strip already does
	 * (`sumUnfiltered`). A single figure of 0,00 € says nothing (only
	 * rejected or settled rows, which count in no sum): it stays away.
	 */
	const showSum = $derived(
		form === 'B' &&
			(filtered || scoped || sumUnfiltered !== false) &&
			sum !== undefined &&
			result.total > 0 &&
			(typeof sum === 'number' ? sum !== 0 : sum.plus !== 0 || sum.minus !== 0)
	);
	/** At rest the sum stands below this width only (`sumUnfiltered: 'md' | 'lg'`). */
	const sumUntil = $derived(
		!filtered && !scoped && (sumUnfiltered === 'md' || sumUnfiltered === 'lg') ? sumUnfiltered : null
	);
	/**
	 * Narrowed, the sum is a part of the whole the head and the KPI name:
	 * „davon offen 1.284,50 €“, so one phrase never names two figures on
	 * one screen („warten auf Freigabe“ stood over 161.478,33 € in the
	 * cockpit and over 152.647,57 € in the line). A scope alone (a chip)
	 * keeps the bare phrase: the line then IS that scope's whole.
	 */
	const partOf = $derived(filtered ? t.partOf : '');

	/**
	 * The year offer for few hits; at zero hits NoResults makes it (one offer
	 * on screen, never two).
	 */
	const offer = $derived(result.total > 0 ? result.scopeElsewhere?.[0] : undefined);
	/**
	 * Nothing to show (unfiltered, the count in the head, no sum): the line
	 * takes no height and the QueryRow gives its gap back, so an unfiltered
	 * list has no dead band above it. It stays mounted for its status region.
	 */
	const quietStatus = $derived(status === 'ok' || (status === 'error' && errorInBody));
	/**
	 * The heads stand in the band in the wide form wherever no sum takes their place:
	 * a sum at rest that stands in the phone form only leaves the band to them there.
	 */
	const showHeads = $derived(!!heads && form !== 'C' && quietStatus && (!showSum || sumUntil !== null));
	/** Where the heads give way to the sum (`sumUnfiltered: 'lg'`: the wide form up to lg). */
	const headsHidden = $derived(showSum && sumUntil === 'lg' ? 'max-lg:hidden list-phone:hidden' : 'list-phone:hidden');
	/** The line holds words at every width (the sum at rest may not). */
	const lineFull = $derived(!!countText || canReset || !!summary || (!!unsearched && status === 'ok'));
	/**
	 * Where the band has nothing to show, it gives its height back (and the
	 * QueryRow its gap): the phone form, the wide one up to lg, from lg. An unfiltered
	 * list with its count in the head and no sum keeps no dead band; one
	 * with its sum or its heads at rest keeps the band, so the first
	 * keystroke moves no row.
	 */
	const emptyAt = $derived.by<('sm' | 'md' | 'lg')[]>(() => {
		if (!quietStatus || hint || (offer && yearHref)) return [];
		if (form === 'C') return ['sm', 'md', 'lg'];
		if (lineFull) return [];
		const at: ('sm' | 'md' | 'lg')[] = [];
		if (!showSum) at.push('sm');
		if (!(showSum && sumUntil !== 'md') && !(showHeads && !(showSum && sumUntil === 'lg'))) at.push('md');
		if (!(showSum && !sumUntil) && !showHeads) at.push('lg');
		return at;
	});
	const empty = $derived(emptyAt.length === 3);

	/** The count line's classes for the widths where it has nothing to show. */
	const lineHidden = $derived(
		cn(emptyAt.includes('sm') && 'list-phone:hidden', emptyAt.includes('md') && 'list-wide:max-lg:hidden', emptyAt.includes('lg') && 'list-wide:lg:hidden')
	);

	// ── the announcement ───────────────────────────────────────────────────
	let said = $state('');
	let timer: ReturnType<typeof setTimeout> | null = null;
	let first = true;
	/**
	 * What the status region says: the count, and a failure or going
	 * offline too (WCAG 4.1.3): the visible line is no live region
	 * of its own, so a failed search read as the old rows' answer.
	 */
	const announcement = $derived(
		status === 'error'
			? t.notUpdated
			: status === 'offline'
				? t.offlineSaid
				: filtered
					? hitsLabel(result.total, lf)
					: countNoun(result.total, def.noun)
	);
	$effect(() => {
		const text = announcement;
		if (first) {
			first = false;
			return;
		}
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			said = text;
		}, announceDelayMs);
	});
	onDestroy(() => {
		if (timer) clearTimeout(timer);
	});

	// ── the slow line ──────────────────────────────────────────────────────
	let slow = $state(false);
	let slowTimer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		if (slowTimer) clearTimeout(slowTimer);
		slow = false;
		if (pending) slowTimer = setTimeout(() => (slow = true), 1000);
		return () => {
			if (slowTimer) clearTimeout(slowTimer);
		};
	});
</script>

<div
	class="flex w-full min-w-0 flex-col gap-2"
	data-form-by={formBy()}
	data-slot="result-line"
	data-form={form}
	data-empty={empty || undefined}
	data-empty-at={emptyAt.length > 0 ? emptyAt.join(' ') : undefined}
>
	<!-- The status region is always there, so a change is announced; the
	     visible line is aria-hidden-free text a reader can also reach. -->
	<p role="status" class="sr-only" data-testid="list-query-announce">{said}</p>

	{#if form !== 'C' && status !== 'ok' && !(status === 'error' && errorInBody)}
		<!-- A failed answer or no network: ONE line in the line's own slot, so
		     the rows under it do not move (CLS 0, a boxed callout pushed the list 120 px). The rows and the count above them are the last
		     good answer; the words say so without naming a cause the line
		     cannot know (a chip or a search). Offline it says only what comes
		     back: the shell's banner already says „offline“. -->
		<div
			class="flex min-h-7 min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-body"
			data-testid={status === 'error' ? 'list-query-error' : 'list-query-offline'}
		>
			<p class={cn('inline-flex min-w-0 items-center gap-1.5', status === 'error' ? 'text-severity-warn-text' : 'text-ink-700')}>
				{#if status === 'error'}
					<TriangleAlert class="size-4 shrink-0" aria-hidden="true" strokeWidth={2} />
					<!-- „Du siehst“: „Sie zeigt“ read as the formal address in a du
					     product. -->
					<span><span class="font-semibold">{t.notUpdated}</span> {t.lastState}</span>
				{:else}
					<WifiOff class="size-4 shrink-0" aria-hidden="true" strokeWidth={2} />
					<span>{t.offline}</span>
				{/if}
			</p>
			{#if status === 'error' && onRetry}
				<button
					type="button"
					class={cn(LQ_LINK_BOX, 'list-phone:-ms-1')}
					aria-busy={retrying || undefined}
					onclick={onRetry}
					{@attach handOffFocus()}
					data-testid="list-query-retry"
				>
					<!-- Busy but enabled: a disabled button drops the focus the
					     press put on it. -->
					{t.retry}
				</button>
			{/if}
		</div>
	{:else if form !== 'C' && !empty}
		<div
			class={cn('relative flex min-h-7 min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-body', lineHidden)}
			data-testid="list-query-result"
		>
			{#if showHeads && heads}
				<!-- The column heads, on the list's own grid across the band's
				     full width: the count stays left of them, in the empty
				     name and meta tracks. -->
				<div class={cn('pointer-events-none absolute inset-0', headsHidden)} data-testid="list-query-heads">
					{@render heads()}
				</div>
			{/if}
			<!-- An empty count (the head already says „896 Auslagen“) still
			     carries a baseline (the zero-width space): on the shared lg line
			     the sum stood 4px low against the chips without one. -->
			<!-- One reading order at every width: the count, what narrows it,
			     its reset, then the sum on the amount column. On a phone the
			     sum takes the second line when the first is full, so the reset
			     never stands alone under the count. -->
			<p class="relative min-w-0 text-ink-700">
				<!-- Count and summary touch (no whitespace between them): the „ · “
				     carries its own equal space on both sides. -->
				{#if !countText}&#8203;{/if}{#key countText}<span class="lq-fade font-medium tabular-nums text-ink-900">{countText}</span>{/key}{#if summary}<span
						class="list-wide:hidden"
						data-testid="list-query-summary"
						><span aria-hidden="true">&nbsp;·&nbsp;</span><span class="sr-only">{t.activeFiltersPrefix}&nbsp;</span>{summary}</span
					>{/if}{#if foldedSummary}<span
						class="list-phone:hidden"
						data-testid="list-query-folded"
						><span aria-hidden="true">&nbsp;·&nbsp;</span><span class="sr-only">{t.alsoFilteredPrefix}&nbsp;</span>{foldedSummary}</span
					>{/if}
			</p>
			{#if unsearched && status === 'ok'}
				<!-- What the field holds asks nothing yet: said in the line's own
				     band, so the unfiltered count is not read as its answer
				     and the rows move once, not twice, as a question starts.
				     Ink 700: it can sit in a popover's shadow (4.12:1). -->
				<p class="relative min-w-0 text-meta text-ink-700" data-testid="list-query-unsearched">{unsearched}</p>
			{/if}
			{#if canReset}
				<button
					type="button"
					class={cn(LQ_LINK_BOX, 'relative list-phone:-ms-1')}
					onclick={() => onReset?.()}
					data-testid="list-query-reset"
				>
					{t.reset}
				</button>
			{/if}
			{#if showSum && sum !== undefined}
				<!-- Each name stays with its figure: „warten auf Freigabe“ never
				     ends a line with its amount on the next. -->
				<p
					class={cn(
						'ms-auto min-w-0 text-end tabular-nums',
						!sumInset && 'pe-4 @[30rem]/qr:pe-16',
						sumUntil === 'md' && 'list-wide:hidden',
						sumUntil === 'lg' && 'list-wide:lg:hidden'
					)}
					style:padding-inline-end={sumInset}
					data-testid="list-query-sum"
				>
					{#key JSON.stringify(sum)}
						<span class="lq-fade">
							{#if typeof sum === 'number'}
								<!-- A figure always has a name: the def's („offen“), or „Summe“
								     for a reader when the def gives none. -->
								<span class="whitespace-nowrap"
									>{#if sumLabel}<span class="text-ink-500">{partOf}{sumLabel}</span>{:else}<span class="sr-only">{t.sumPrefix} </span>{/if}
									<span class="font-semibold text-ink-900">{formatListAmount(sum, lf)}</span></span
								>
							{:else if sideLabels}
								<!-- Two debts, each named, each shown only when it holds
								     money: „warten auf Freigabe“ under Offen, „zu erstatten“
								     under Freigegeben, both under Alle. -->
								{#if sum.plus !== 0}
									<span class="whitespace-nowrap"
										><span class="text-ink-500">{partOf}{sideLabels.plus}</span>
										<span class="font-semibold text-ink-900">{formatListAmount(Math.abs(sum.plus), lf)}</span></span
									>
								{/if}
								{#if sum.plus !== 0 && sum.minus !== 0}<span class="text-ink-300" aria-hidden="true"> · </span>{/if}
								{#if sum.minus !== 0}
									<span class="whitespace-nowrap"
										><span class="text-ink-500">{sum.plus !== 0 ? '' : partOf}{sideLabels.minus}</span>
										<span class="font-semibold text-ink-900">{formatListAmount(Math.abs(sum.minus), lf)}</span></span
									>
								{/if}
							{:else}
								<!-- A side that is zero says nothing: „0,00 € Einnahmen“ in green
								     would read as income that is not there. -->
								{#if sum.plus !== 0}
									<span class="font-semibold text-(--einnahme-text)">{formatListAmount(Math.abs(sum.plus), lf, 'always')}</span>
									<span class="text-ink-500"> {t.income}</span>
								{/if}
								{#if sum.plus !== 0 && sum.minus !== 0}<span class="text-ink-300" aria-hidden="true"> · </span>{/if}
								{#if sum.minus !== 0 || sum.plus === 0}
									<span class="font-semibold text-money-expense-text">{formatListAmount(-Math.abs(sum.minus), lf)}</span>
									<span class="text-ink-500"> {t.expenses}</span>
								{/if}
							{/if}
						</span>
					{/key}
				</p>
			{/if}
			<!-- The 2px indeterminate line: only after a second of waiting. -->
			<span
				aria-hidden="true"
				class={cn(
					'lq-busy-line pointer-events-none absolute inset-x-0 -bottom-px h-0.5 overflow-hidden rounded-full',
					slow ? 'opacity-100' : 'opacity-0'
				)}
				data-testid="list-query-busy-line"
			></span>
		</div>
	{/if}

	{#if hint}
		<p class="text-meta text-ink-500" data-testid="list-query-hint">{hint}</p>
	{/if}
	{#if offer && yearHref}
		<p class="text-body text-ink-700" data-testid="list-query-year-offer">
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a class={LQ_LINK} href={yearHref(offer.year)}>{t.seeHitsIn({ hits: hitsLabel(offer.count, lf), year: offer.year })}</a>
		</p>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.lq-fade {
			animation: lq-fade var(--dur-fast) var(--ease-out);
		}
		.lq-busy-line {
			background: color-mix(in oklab, var(--ink-500) 18%, transparent);
			transition: opacity var(--dur-fast) var(--ease-out);
		}
		.lq-busy-line::after {
			content: '';
			position: absolute;
			inset-block: 0;
			width: 30%;
			border-radius: inherit;
			background: var(--ink-500);
			animation: lq-slide 1.2s var(--ease-out) infinite;
		}
	}
	@keyframes lq-fade {
		from {
			opacity: 0.35;
		}
	}
	@keyframes lq-slide {
		from {
			translate: -100% 0;
		}
		to {
			translate: 340% 0;
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			/* A static bar instead of a moving one: the line still says „busy“. */
			.lq-busy-line::after {
				animation: none;
				width: 100%;
				opacity: 0.5;
			}
		}
		@media (forced-colors: active) {
			.lq-busy-line,
			.lq-busy-line::after {
				background: CanvasText;
			}
		}
	}
</style>
