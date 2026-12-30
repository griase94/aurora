<script lang="ts" module>
	import { nounForms, type ListMessages, type ListNoun } from './messages.js';
	import type { ContinuationForm, MoreLabel, PageSizeSetter } from './knobs.js';

	export interface ListContinuationProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** Rows matching the query, across all depths. */
		total: number;
		/** Rows on screen now. */
		shown: number;
		/** Rows per page (A) or per step (B, C): `pageSizeOf(def, state)`. */
		pageSize: number;
		/** 1-based: the depth (B, C) or the last page shown (A). */
		page: number;
		/**
		 * A: the first page shown when “Show more” appended a run
		 * (`page=4-6`: from 4); absent, the page alone.
		 */
		from?: number;
		/** More rows exist past what is shown. */
		hasMore: boolean;
		/** One more step: B and C deepen, A appends the next page (`controller.more()`). */
		onMore?: () => void;
		/** A: a link per page (`?page=n`). */
		pageHref?: (page: number) => string;
		/** A: a plain click on a page link. */
		onPage?: (page: number) => void;
		/**
		 * A: the sizes “Entries per page” offers (`pageSizesOf(def)`). The
		 * setter shows with two or more of them, an `onPageSize`, and more
		 * rows than the smallest size holds.
		 */
		pageSizes?: readonly number[];
		/** A: a size was picked (`controller.setPageSize(n)`). */
		onPageSize?: (size: number) => void;
		/**
		 * A: how the page-size setter looks, or `false` to hide it on a list
		 * that should not offer one. Defaults to {@link PAGE_SIZE_SETTER}.
		 */
		sizeSetter?: PageSizeSetter | false;
		/**
		 * A: offer “Show more”, which appends the next page under the rows
		 * instead of replacing them (the URL then names the run, `page=4-5`).
		 * Off by default: a list opts in.
		 */
		appendMore?: boolean;
		/** A: the append button's words; defaults to {@link MORE_LABEL}. */
		moreLabel?: MoreLabel;
		/** A load for the next step is on its way. */
		pending?: boolean;
		/** How a long list goes on past its first page; defaults to {@link CONTINUATION}. */
		form?: ContinuationForm;
		/** The noun for the end line (“All 237 claims shown.”) and the announcements. */
		noun?: ListNoun;
		/**
		 * A: the pager's landmark name. Default: the `list` family's `pages`
		 * (“Pages” in English); a screen with two paged lists names each apart
		 * (“Pages of claims”).
		 */
		pagerLabel?: string;
	}
</script>

<script lang="ts">
	/**
	 * ListContinuation: how a long list goes on past its first rows.
	 *
	 * - `A` (default, the owner's pick) „Seiten“: one page of rows at a time, page
	 *   links with numbers (1-based), „1–50 von 1.482“, and „Einträge pro
	 *   Seite“ (`pageSizes`, `onPageSize`; `sizeSetter={false}` hides it).
	 *   A list may add „Mehr anzeigen“ (`appendMore`): the next page appends
	 *   under the rows, the URL names the run (`page=4-5`), Back and reload
	 *   return to it. A page link after a run shows that page alone.
	 *   From a 66rem container the bar is one line (range · pager · size,
	 *   the pager centred on the list); narrower, the pager leads and the
	 *   range and size share the line under it (the size's label shortens
	 *   to „Pro Seite“ below 34rem); below 28rem the pager compresses to
	 *   „‹ 4 von 15 ›“.
	 * - `B` „100 von 1.482 · Weitere 100 anzeigen“: the rows stay, the next
	 *   step appends, month groups and their sums stay continuous. `page=n`
	 *   holds the depth, so Back and reload return to it.
	 * - `C` „Fortlaufend“: the next step loads when its sentinel scrolls into
	 *   view, with a position pill while scrolling; a button stays for the
	 *   keyboard, so nothing depends on a scroll.
	 *
	 * A page link that replaces the rows brings the new page's first row into
	 * view and gives it the focus, and says „Seite 5 von 30“ politely: the
	 * pager sits under the rows, so its press would otherwise leave the
	 * person at the END of the new page. No row stagger and no skeleton: the
	 * new rows simply appear.
	 */
	import { onDestroy, tick, untrack } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { Button } from '../button/index.js';
	import { SegmentedControl } from '../segmented-control/index.js';
	import { Select } from '../select/index.js';
	import { cn } from '../../../utils.js';
	import { CONTINUATION, MORE_LABEL, PAGE_SIZE_SETTER } from './knobs.js';
	import { formatCount as formatCountIn } from './labels.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from './messages.js';

	let {
		total,
		shown,
		pageSize,
		page,
		from,
		hasMore,
		onMore,
		pageHref,
		onPage,
		pageSizes = [],
		onPageSize,
		sizeSetter = PAGE_SIZE_SETTER,
		appendMore = false,
		moreLabel = MORE_LABEL,
		pending = false,
		form = CONTINUATION,
		noun,
		pagerLabel: pagerLabelProp,
		messages: ownMessages,
	}: ListContinuationProps = $props();
	const t = useMessages(listMessages, () => ownMessages);
	const aurora = useAurora();
	const formatCount = (n: number) => formatCountIn(n, aurora.locale);
	const pagerLabel = $derived(pagerLabelProp ?? t.pages);

	const uid = $props.id();
	const next = $derived(Math.min(pageSize, Math.max(0, total - shown)));
	const pages = $derived(Math.max(1, Math.ceil(total / pageSize)));
	/** A: the first page on screen (a run starts before `page`). */
	const first = $derived(from !== undefined && from >= 1 && from < page ? from : page);
	const inRun = (n: number) => n >= first && n <= page;
	/** A: what the next append adds (the last page may be short). */
	const nextPageRows = $derived(Math.min(pageSize, Math.max(0, total - page * pageSize)));

	/**
	 * 1 … 4 5 6 … 30: the first, the last, the pages on screen with a
	 * neighbour each side. A run longer than three pages shows its ends with
	 * a gap between, so the bar keeps its width.
	 */
	const pageItems = $derived.by<(number | 'gap')[]>(() => {
		const want = [1, pages, first - 1, page + 1, first, page];
		if (page - first <= 2) for (let n = first; n <= page; n++) want.push(n);
		const out: (number | 'gap')[] = [];
		let last = 0;
		const pick = want.filter((n, i) => n >= 1 && n <= pages && want.indexOf(n) === i).sort((a, b) => a - b);
		for (const n of pick) {
			if (n - last > 1) out.push('gap');
			out.push(n);
			last = n;
		}
		return out;
	});
	/** "4–6" or "4" in the context's locale: the locale's own range form, no dash of ours. */
	function span(a: number, b: number): string {
		if (a === b) return formatCount(a);
		return new Intl.NumberFormat(aurora.locale).formatRange(a, b);
	}
	const rangeText = $derived(
		t.ofTotal({ part: span((first - 1) * pageSize + 1, Math.min(total, page * pageSize)), total: formatCount(total) })
	);
	/** "Page 4 of 15", "Pages 4–6 of 15": the pack orders the runs. */
	const position = $derived(t.pagePosition({ run: first < page, range: span(first, page), total: formatCount(pages) }));

	/** A: the setter shows only where it changes something. */
	const sizes = $derived(pageSizes.filter((n, i) => pageSizes.indexOf(n) === i).sort((a, b) => a - b));
	const setterShown = $derived(
		form === 'A' && sizeSetter !== false && !!onPageSize && sizes.length > 1 && total > (sizes[0] ?? Infinity)
	);
	const appendShown = $derived(form === 'A' && appendMore && !!onMore && page < pages);
	const barShown = $derived(form === 'A' && (pages > 1 || setterShown));
	/** The rows' noun in all its forms; the pack picks one for a count. */
	const nouns = $derived(noun ? nounForms(noun) : t.entries);

	/**
	 * The last step removes the button that has the focus. Then focus moves to
	 * the end line (B, C) or the range (A), which says where the list stands,
	 * instead of falling to the page (WCAG 2.4.3). Steps before that keep the
	 * same button, so focus simply stays.
	 */
	let endLine = $state<HTMLElement | null>(null);
	let rangeEl = $state<HTMLElement | null>(null);
	let moreEl = $state<HTMLElement | null>(null);
	let moreFocused = false;
	let stepped = $state(false);
	const moreGone = $derived(form === 'A' ? !appendShown : !hasMore);
	// Read the focus BEFORE the DOM changes: Chromium fires `blur`
	// synchronously while it removes the focused button, so a flag kept by
	// focus/blur handlers is already false when an effect looks.
	$effect.pre(() => {
		if (moreGone) {
			const at = document.activeElement;
			if (moreEl && at && moreEl.contains(at)) moreFocused = true;
		}
	});
	$effect(() => {
		if (moreGone && moreFocused) {
			moreFocused = false;
			(form === 'A' ? rangeEl : endLine)?.focus();
		}
	});

	/**
	 * A step adds rows where the eye is not: it says so, politely, once the
	 * rows have settled („50 weitere Auslagen geladen, 100 von 745“), so a
	 * screen reader hears what the press did (WCAG 4.1.3). Rows
	 * that grow in idle steps speak once, after the last. A page link says
	 * the page it shows („Seite 5 von 30, 201–250 von 1.482“).
	 */
	let said = $state('');
	let saidFrom = untrack(() => shown);
	/** A press asked for rows and they have not been said yet. */
	let asked = $state(false);
	let sayTimer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		const now = shown;
		const all = total;
		const where = rangeText;
		if (pending) return;
		if (!asked) {
			saidFrom = now;
			return;
		}
		if (sayTimer) clearTimeout(sayTimer);
		sayTimer = setTimeout(() => {
			sayTimer = null;
			const added = now - saidFrom;
			saidFrom = now;
			asked = false;
			if (added <= 0) return;
			const tail = form === 'A' ? where : t.ofTotal({ part: formatCount(now), total: formatCount(all) });
			said = t.moreLoaded({ n: added, count: formatCount(added), noun: nouns, where: tail });
		}, 400);
	});
	onDestroy(() => {
		if (sayTimer) clearTimeout(sayTimer);
	});

	let root = $state<HTMLElement | null>(null);
	/** A page asked for by a pager link, until its rows are on screen. */
	let landing = $state<number | null>(null);
	$effect(() => {
		const want = landing;
		if (want === null || pending || page !== want || first !== want) return;
		landing = null;
		said = t.pageShown({ page: formatCount(page), pages: formatCount(pages), range: rangeText });
		void tick().then(() => showPageTop());
	});

	/**
	 * The new page's first row: in view (only when it is not), and focused,
	 * so the next Tab walks the page that just arrived. The list is what
	 * precedes this bar inside the nearest ancestor that holds rows.
	 */
	function showPageTop() {
		let scope: HTMLElement | null = root?.parentElement ?? null;
		let row: HTMLElement | null = null;
		while (scope && !row) {
			row = firstRowControl(scope);
			if (!row) scope = scope.parentElement;
		}
		if (!row) return;
		const r = row.getBoundingClientRect();
		const off = r.top < 0 || r.bottom > window.innerHeight;
		row.focus({ preventScroll: true });
		if (off) {
			const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			row.scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' });
		}
	}
	function firstRowControl(scope: HTMLElement): HTMLElement | null {
		const candidates = scope.querySelectorAll<HTMLElement>(
			'[role="listitem"] a[href], [role="listitem"] button:not([disabled]), [role="row"] [tabindex="0"], [role="row"] a[href], tbody tr[tabindex="0"], tbody a[href], tbody button:not([disabled]), tbody input:not([disabled])'
		);
		for (const el of candidates) {
			// Only rows above this bar: never a control of the bar itself.
			if (root && (root.contains(el) || !(root.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING))) continue;
			if (el.getClientRects().length === 0) continue;
			return el;
		}
		return null;
	}

	function pageClick(e: MouseEvent, n: number) {
		if (!onPage || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		landing = n;
		onPage(n);
	}

	function pickSize(value: string) {
		const n = Number(value);
		if (!Number.isInteger(n) || n === pageSize) return;
		onPageSize?.(n);
	}

	// ── C: the sentinel and the position pill ──────────────────────────────
	let sentinel = $state<HTMLElement | null>(null);
	let scrolling = $state(false);
	let scrollTimer: ReturnType<typeof setTimeout> | null = null;
	$effect(() => {
		if (form !== 'C' || !sentinel || !hasMore || !onMore) return;
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting) || pending) return;
				asked = true;
				onMore?.();
			},
			{ rootMargin: '0px 0px 240px 0px' }
		);
		io.observe(sentinel);
		return () => io.disconnect();
	});
	function onScroll() {
		if (form !== 'C') return;
		scrolling = true;
		if (scrollTimer) clearTimeout(scrollTimer);
		scrollTimer = setTimeout(() => (scrolling = false), 900);
	}
	onDestroy(() => {
		if (scrollTimer) clearTimeout(scrollTimer);
	});

	const LINK =
		'hit-area inline-flex min-h-11 items-center rounded-control text-body focus-visible:focus-ring pointer-fine:min-h-10';
</script>

<svelte:window onscroll={onScroll} />

<p role="status" class="sr-only" data-testid="list-query-more-announce">{said}</p>

{#snippet sizeControl()}
	<!-- „Einträge pro Seite“: a value of the list, so a value control (the
	     segmented track or a select), never a second pager. -->
	<div class="flex shrink-0 items-center gap-2" data-slot="list-page-size" data-setter={sizeSetter}>
		<span class="text-meta whitespace-nowrap text-ink-500" aria-hidden="true">
			<span class="@max-[34rem]/pg:hidden">{t.perPage}</span><span class="hidden @max-[34rem]/pg:inline">{t.perPageShort}</span>
		</span>
		<span id="{uid}-size-name" class="sr-only">{t.perPage}</span>
		{#if sizeSetter === 'select'}
			<div class="w-22 shrink-0">
				<Select
					aria-labelledby="{uid}-size-name"
					value={String(pageSize)}
					onchange={(e) => pickSize((e.currentTarget as HTMLSelectElement).value)}
					class="tabular-nums"
					data-testid="list-query-page-size"
				>
					{#each sizes as n (n)}<option value={String(n)}>{n}</option>{/each}
				</Select>
			</div>
		{:else}
			<SegmentedControl
				aria-labelledby="{uid}-size-name"
				size="sm"
				options={sizes.map((n) => ({ value: String(n), label: String(n), testId: `list-query-page-size-${n}` }))}
				value={String(pageSize)}
				onValueChange={pickSize}
				class="tabular-nums"
				data-testid="list-query-page-size"
			/>
		{/if}
	</div>
{/snippet}

{#if form === 'A'}
	{#if barShown || appendShown}
		<div
			bind:this={root}
			class="@container/pg flex w-full flex-col items-center gap-3 py-2"
			data-slot="list-continuation"
			data-form="A"
		>
			{#if appendShown}
				<div bind:this={moreEl} class="contents">
					<!-- hit-area: 44px under a finger at every width, the drawn
					     40px button unchanged for a mouse. -->
					<Button
						variant="secondary"
						size="row"
						class="hit-area"
						loading={pending}
						onclick={() => {
							asked = true;
							onMore?.();
						}}
						data-testid="list-query-more"
					>
						{moreLabel === 'plain' ? t.showMore : t.showMoreCount(formatCount(nextPageRows))}
					</Button>
				</div>
			{/if}
			{#if barShown}
				<!-- Wide: range · pager · size on one line, the pager centred on
				     the list. Narrow: the pager leads, range and size share the
				     line under it (the range is no control, so focus order is
				     the same at every width). From 34rem a long range wraps in its
				     place beside the size; narrower, the size takes a line of
				     its own where the two do not fit. -->
				<div
					class="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1"
					data-slot="list-page-bar"
				>
					<p
						bind:this={rangeEl}
						tabindex="-1"
						class="rounded-control text-meta text-ink-500 tabular-nums focus-visible:focus-ring @min-[34rem]/pg:min-w-min @min-[34rem]/pg:flex-[1_1_12rem] @min-[66rem]/pg:flex-1 @min-[66rem]/pg:whitespace-nowrap"
						data-testid="list-query-range"
					>
						{rangeText}
					</p>
					{#if pages > 1}
						<nav
							aria-label={pagerLabel}
							class="order-first flex basis-full flex-wrap items-center justify-center gap-1 @min-[66rem]/pg:order-none @min-[66rem]/pg:basis-auto"
							data-testid="list-query-pager"
						>
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							{#if first > 1 && pageHref}
								<a
									href={pageHref(first - 1)}
									class={cn(LINK, 'gap-1 px-3 font-medium text-ink-700 hover:bg-muted')}
									onclick={(e) => pageClick(e, first - 1)}
									data-testid="list-query-page-prev"
								>
									<ChevronLeft class="size-4 rtl:-scale-x-100" aria-hidden="true" strokeWidth={2} /><span class="@max-[28rem]/pg:sr-only">{t.previous}</span>
								</a>
							{:else}
								<!-- The compressed pager keeps „‹ 1 von 15 ›“ centred: an empty
								     slot where page 1 has no Zurück. -->
								<span class="hidden min-h-11 w-10 @max-[28rem]/pg:inline-block" aria-hidden="true"></span>
							{/if}
							{#each pageItems as item, i (i)}
								{#if item === 'gap'}
									<span class="px-1 text-ink-500 @max-[28rem]/pg:hidden" aria-hidden="true">…</span>
								{:else if pageHref}
									<a
										href={pageHref(item)}
										aria-current={inRun(item) ? 'page' : undefined}
										aria-label={t.page(item)}
										class={cn(
											LINK,
											'min-w-11 justify-center px-2 tabular-nums pointer-fine:min-w-10 @max-[28rem]/pg:hidden',
											inRun(item) ? 'bg-secondary font-semibold text-ink-900' : 'text-ink-700 hover:bg-muted'
										)}
										onclick={(e) => pageClick(e, item)}
										data-testid="list-query-page-{item}">{item}</a
									>
								{/if}
							{/each}
							<!-- Below 28rem the page links give way to this line, so it is the
							     position a screen reader hears too ("Page 4 of 15"). The
							     page word is for readers of a screen only, as it always was: the
							     rendered line stays "4 of 15". <bdi>: the range keeps its order in
							     a right-to-left page. -->
							<span class="hidden px-2 text-body font-medium text-ink-900 tabular-nums @max-[28rem]/pg:inline" data-testid="list-query-page-position"
								><span class="sr-only">{position[0]}</span><bdi>{position[1]}</bdi>{position[2]}</span
							>
							{#if page < pages && pageHref}
								<a
									href={pageHref(page + 1)}
									class={cn(LINK, 'gap-1 px-3 font-medium text-ink-700 hover:bg-muted')}
									onclick={(e) => pageClick(e, page + 1)}
									data-testid="list-query-page-next"
								>
									<span class="@max-[28rem]/pg:sr-only">{t.next}</span><ChevronRight class="size-4 rtl:-scale-x-100" aria-hidden="true" strokeWidth={2} />
								</a>
							{:else}
								<span class="hidden min-h-11 w-10 @max-[28rem]/pg:inline-block" aria-hidden="true"></span>
							{/if}
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</nav>
					{/if}
					<!-- Always there: as wide as the range's side, it keeps the pager in the middle. -->
					<div class="flex justify-end @min-[66rem]/pg:flex-1">
						{#if setterShown}{@render sizeControl()}{/if}
					</div>
				</div>
			{/if}
		</div>
	{/if}
{:else if hasMore}
	<div bind:this={moreEl} class="flex flex-col items-center gap-2 py-3" data-slot="list-continuation" data-form={form}>
		{#if form === 'C'}
			<span bind:this={sentinel} aria-hidden="true" class="h-px w-full"></span>
		{/if}
		<p class="text-meta text-ink-500 tabular-nums">{t.ofTotal({ part: formatCount(shown), total: formatCount(total) })}</p>
		<!-- hit-area: 44px under a finger at every width, the drawn 40px
		     button unchanged for a mouse. -->
		<Button
			variant="secondary"
			size="row"
			class="hit-area"
			loading={pending}
			onclick={() => {
				stepped = true;
				asked = true;
				onMore?.();
			}}
			data-testid="list-query-more"
		>
			{t.showMoreCount(formatCount(next))}
		</Button>
	</div>
	{#if form === 'C'}
		<p
			aria-hidden="true"
			class={cn(
				'pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+5rem)] left-1/2 z-30 -translate-x-1/2 rounded-full bg-popover px-3 py-1.5 text-meta font-medium text-ink-900 shadow-elev-3 tabular-nums md:bottom-6',
				'transition-opacity duration-(--dur-fast)',
				scrolling ? 'opacity-100' : 'opacity-0'
			)}
			data-testid="list-query-position"
		>
			{t.ofTotal({ part: formatCount(shown), total: formatCount(total) })}
		</p>
	{/if}
{:else if (total > pageSize && noun) || stepped}
	<p
		bind:this={endLine}
		tabindex="-1"
		class="rounded-control py-3 text-center text-meta text-ink-500 tabular-nums focus-visible:focus-ring"
		data-slot="list-continuation"
		data-form={form}
		data-testid="list-query-end"
	>
		{t.allShown({ n: total, total: formatCount(total), noun: noun ? nounForms(noun) : undefined })}
	</p>
{/if}
