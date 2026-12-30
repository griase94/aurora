<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type {
		FacetOption,
		FacetValue,
		ListQueryContext,
		ListQueryDef,
		ListQueryState
	} from '../../../engines/query/types.js';
	import type { BottomSheetProps } from '../bottom-sheet/index.js';

	export interface FilterSheetProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The list's query definition: its facets, noun and sum. */
		def: ListQueryDef;
		/** The committed state the sheet opens on. */
		committed: ListQueryState;
		/** The open state as a getter: the caller owns it, and the history entry behind it. */
		isOpen: () => boolean;
		/** Called when the sheet closes without applying. */
		onclose?: () => void;
		/** Commits the batch (`controller.setFilters`). The sheet closes after. */
		onApply: (filters: Record<string, FacetValue>) => void;
		/**
		 * The live count for a draft: instant on a client list, a count-only
		 * request (`?count=1`) on a server list. A promise shows „…“ meanwhile;
		 * `null`, or a request that fails, leaves the count unknown and the
		 * button reads „Anzeigen“.
		 */
		count: (draft: ListQueryState) => number | Promise<number> | null;
		/** Per-option result counts, by facet key and then option value. */
		counts?: Readonly<Record<string, Readonly<Record<string, number>>>>;
		/**
		 * The per-option counts for a draft, where the list can say them at
		 * once (a client list's index). Then the chips count what the draft
		 * would show (each facet with its own pick left out), as the button
		 * does: „Ausgetreten“ picked, „Mitglieder 779“ beside „1 Treffer
		 * anzeigen“ read as two answers. Without it the committed counts
		 * stand.
		 */
		countsFor?: (draft: ListQueryState) => Readonly<Record<string, Readonly<Record<string, number>>>> | null;
		/** The options of entity and enum facets that load at run time, by facet key. */
		options?: Readonly<Record<string, readonly FacetOption[] | undefined>>;
		/** Recently used values per facet, by facet key. */
		recent?: Readonly<Record<string, readonly string[] | undefined>>;
		/** The list query's context: the scope year and today's date. */
		ctx?: ListQueryContext;
		/** Facets the sheet leaves out (the quick row's, which applies instantly). */
		exclude?: readonly string[];
		/** Open straight into one entity facet's picker. */
		openFacet?: string | null;
		/**
		 * Where it opens: `auto` (default) is a bottom sheet in a window under
		 * 40rem and a centred dialog from there; `docked` is the bottom sheet at
		 * every width, 40rem wide at most.
		 */
		presentation?: 'auto' | 'docked';
		portalProps?: BottomSheetProps['portalProps'];
		/** Props for the overlay's content element (Dialog.Content), such as a test id or `returnFocus`. */
		contentProps?: BottomSheetProps['contentProps'];
		/**
		 * The sheet's testid: by default data-testid="list-query-sheet", or a
		 * list's own established one when its tests already select by it.
		 */
		testId?: string;
	}
</script>

<script lang="ts">
	/**
	 * FilterSheet: the facet bodies in one overlay, one section per facet.
	 *
	 * One surface, two places: a Dialog that docks at the bottom edge in a
	 * window under 40rem and stands centred, 30rem wide, from there. The
	 * overlay family decides (`overlayPresentation().compact`, read by
	 * Dialog.Content), and everything here follows the `data-presentation` it
	 * stamps. A tablet turned while it is open keeps the element, and with it
	 * the draft, the drilled facet, half-typed text and the focus.
	 *
	 * It batches: changes collect in a draft and nothing moves behind the
	 * sheet until „N Treffer anzeigen“ (real-time result flicker under a
	 * thumb is the anti-pattern; Baymard, Carbon). The count on that one pink
	 * button is live for the draft. With zero hits it reads „Keine Treffer“
	 * and stays enabled: applying shows the no-results answer with its relax
	 * offers, which is more help than a dead button.
	 *
	 * An entity facet (a member out of 2,000) drills in INSIDE the sheet with
	 * a back arrow; sheets never stack. The quick row's facets (`exclude`)
	 * live outside: the draft, the reset and „Zurücksetzen“'s enabled state
	 * see only the sheet's own facets, while the live count still applies the
	 * quick row's committed values, because the list will.
	 * Dialog brings the rest: focus trapped while open and returned to
	 * `Filter (n)`, the spring, a visible close button, the grabber where it
	 * is docked. The open state is the caller's (`isOpen`): with a history
	 * entry behind it, closing goes Back over that entry.
	 */
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import * as Dialog from '../dialog/index.js';
	import { closeOverRouterEntry } from '../bottom-sheet/legacy.js';
	import { useAurora } from '../_shared/aurora-context.js';
	import { Button } from '../button/index.js';
	import { scrollEdge } from '../sticky-action-bar/edges.js';
	import { cn } from '../../../utils.js';
	import FacetBody from './FacetBody.svelte';
	import { facetValueLabel, formatCount } from './labels.js';
	import { tick, untrack } from 'svelte'; import { ignoreHeldEnter } from '../_shared/hand-off-focus.js';
	import { useListFormat } from './use-list-format.js';

	let {
		def,
		committed,
		isOpen,
		onclose,
		onApply,
		count,
		counts: committedCounts = {},
		countsFor,
		options = {},
		recent = {},
		ctx,
		exclude = [],
		openFacet = null,
		presentation = 'auto',
		portalProps,
		contentProps,
		testId = 'list-query-sheet',
		messages: ownMessages,
	}: FilterSheetProps = $props();
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;

	const { router } = useAurora();
	const uid = $props.id();
	const open = $derived(isOpen());
	/** A selector's element, kept past the close: a new target would remount the surface and cut its exit off. */
	let found: HTMLElement | undefined;
	/** Dialog's `portal` for the old shape; a selector is looked up when it opens. */
	const portal = $derived.by(() => {
		if (portalProps?.disabled) return null;
		const to = portalProps?.to;
		if (typeof to !== 'string') return to ?? undefined;
		if (open && typeof document !== 'undefined') found = document.querySelector<HTMLElement>(to) ?? undefined;
		return found;
	});
	const facets = $derived(def.facets.filter((f) => !exclude.includes(f.key)));

	/** The sheet's own share of a filter set: the quick row's facets left out. */
	function own(filters: Readonly<Record<string, FacetValue>>): Record<string, FacetValue> {
		const out: Record<string, FacetValue> = {};
		for (const [k, v] of Object.entries(filters)) if (!exclude.includes(k)) out[k] = v;
		return out;
	}

	let draft = $state<Record<string, FacetValue>>({});
	let drilled = $state<string | null>(null);
	let wasOpen = false;
	/** The sections scrolled under the header: a hairline marks its edge. */
	let scrolled = $state(false);
	/** The largest count seen since it opened, and whether counts are requests: what the centred button keeps room for. */
	let most = $state(0);
	let asked = $state(false);
	$effect.pre(() => {
		if (open && !wasOpen) {
			draft = own(committed.filters);
			drilled = openFacet;
			scrolled = false;
			most = 0;
			asked = false;
		}
		wasOpen = open;
	});

	/** The quick row's committed values: outside the sheet, still applied. */
	const kept = $derived.by(() => {
		const out: Record<string, FacetValue> = {};
		for (const [k, v] of Object.entries(committed.filters)) if (exclude.includes(k)) out[k] = v;
		return out;
	});
	/** What the list will show on apply: the quick row's values plus the draft. */
	const draftState = $derived<ListQueryState>({ ...committed, filters: { ...kept, ...draft }, page: 1 });
	const dirtyCount = $derived(Object.keys(draft).length);
	/** The chips' counts for the draft where the list can say them, else the committed ones. */
	const counts = $derived((open && countsFor?.(draftState)) || committedCounts);

	// ── live count ─────────────────────────────────────────────────────────
	/** A number, `pending` while a request runs, or `unknown` (no count, or it failed). */
	let hits = $state<number | 'pending' | 'unknown'>('unknown');
	let ticket = 0;
	$effect(() => {
		if (!open) return;
		const s = draftState;
		const mine = ++ticket;
		let r: ReturnType<typeof count>;
		try {
			r = count(s);
		} catch {
			r = null;
		}
		if (r === null) {
			hits = 'unknown';
			return;
		}
		if (typeof r === 'number') {
			hits = r;
			seen(r);
			return;
		}
		hits = 'pending';
		asked = true;
		r.then(
			(n) => {
				if (mine !== ticket) return;
				hits = n;
				seen(n);
			},
			() => {
				if (mine === ticket) hits = 'unknown';
			}
		);
	});

	function seen(n: number) {
		most = Math.max(untrack(() => most), n);
	}

	/** "Show 37 results" in its three runs: [lead, noun, tail]. */
	const showRuns = (n: number) => t.showHits({ n, count: formatCount(n, lf.locale) });
	const wordsOf = (n: number) => ((r) => `${r[0]} ${r[1]}${r[2]}`)(showRuns(n));
	const noHits = $derived(t.hits({ n: 0, count: formatCount(0, lf.locale) }));
	const applyLabel = $derived(
		hits === 'pending'
			? t.countingHits
			: hits === 'unknown'
				? t.show
				: hits === 0
					? noHits
					: wordsOf(hits)
	);
	/**
	 * Every line the button may say while this is open, one per row: centred it
	 * is as wide as the widest, so no tick of the count moves it. Three digits
	 * at least; a larger count widens it once.
	 */
	const reserve = $derived([wordsOf(Math.max(most, 888)), noHits, ...(asked ? [t.countingHits] : [])].join('\n'));
	/**
	 * The apply button's runs: the noun is what a narrow foot drops ("Show
	 * 2,000"), never the count.
	 */
	const counted = $derived(
		typeof hits === 'number' && hits > 0 ? showRuns(hits) : null
	);

	function set(key: string, v: FacetValue | null) {
		const next = { ...draft };
		if (v) next[key] = v;
		else delete next[key];
		draft = next;
	}

	function apply() {
		onApply(draft);
	}

	const current = $derived(drilled ? facets.find((f) => f.key === drilled) ?? null : null);
	/** What scrolls now: the sections, or the drilled facet. */
	let scrollerEl = $state<HTMLElement | null>(null);

	/**
	 * Opening focuses the sheet itself (its title and description are read),
	 * never the first row: a tap left a full focus ring on „Mitglied“ that
	 * read as selected. The next Tab reaches the first control, as in
	 * FacetPopover. The sheet's own outline is transparent, so no ring shows.
	 */
	let rootEl = $state<HTMLElement | null>(null);

	/**
	 * The sheet keeps its height while a facet is drilled into: the Mitglied
	 * pane is short until a name is typed, and the sheet jumped from about
	 * 640 to 290 px and back on every visit. The header keeps its
	 * description in a drilled pane too (it is as true there: the same foot
	 * applies), so the title block does not lose a line and drop the sheet's
	 * top edge by 38 px.
	 */
	let paneMin = $state<number | null>(null);
	/** The pressed row goes with the sections: focus goes to „back“, as in FacetMenu. */
	let backEl = $state<HTMLButtonElement | null>(null);
	async function drill(key: string) {
		paneMin = rootEl ? Math.round(rootEl.getBoundingClientRect().height) : null;
		drilled = key;
		scrolled = false;
		await tick();
		backEl?.focus({ preventScroll: true }); ignoreHeldEnter();
	}
	$effect(() => {
		if (!drilled) paneMin = null;
	});

	async function back() {
		const key = drilled;
		drilled = null;
		scrolled = false;
		await tick();
		rootEl?.querySelector<HTMLButtonElement>(`[data-drill="${key}"]`)?.focus();
	}

	/**
	 * A press on the foot takes the focus from a field, and a refusal that
	 * opens its row then would move the act away between press and release.
	 * The height waits until the press has had its click.
	 */
	let held = $state<number | null>(null);
	let release: ReturnType<typeof setTimeout> | undefined;
	function hold() {
		clearTimeout(release);
		held = rootEl ? rootEl.getBoundingClientRect().height : null;
	}
	function letGo() {
		if (held === null) return;
		clearTimeout(release);
		// A finger's click follows its release.
		release = setTimeout(() => (held = null), 350);
	}
	$effect(() => () => clearTimeout(release));

	/**
	 * Docked it is BottomSheet to the pixel: its header padding (the X follows
	 * the title), its height, its foot. Centred, Dialog's own measures stand.
	 */
	const SURFACE = cn(
		// Its parts ask this group for the place, never a dialog around it.
		'group/filters',
		// The size in plain utilities, so a caller's `max-w-*` or `max-h-*` replaces them; the variants set the numbers only.
		'[--filters-w:30rem] max-w-[var(--filters-w)] data-[presentation=docked]:mx-auto data-[presentation=docked]:[--filters-w:40rem]',
		// By the box it stands in (an OverlayScope can be lower than the window) and by what the keyboard leaves.
		'[--filters-gap:4rem] max-h-[calc(min(100%,var(--vv-h,100%))-var(--filters-gap))]',
		'data-short:[--filters-gap:2rem] data-keyboard:[--filters-gap:2rem]',
		'data-[presentation=docked]:[--filters-gap:max(3rem,15%)]',
		'data-[presentation=docked]:data-keyboard:not-data-short:[--filters-gap:3rem]',
		'data-[presentation=docked]:data-short:[--filters-gap:1rem]',
		'data-[presentation=docked]:[--dialog-pad:1.25rem] data-[presentation=docked]:pt-6 data-[presentation=docked]:pb-0',
		'data-[presentation=docked]:data-short:gap-4',
		'data-[presentation=docked]:not-data-short:[&>[data-slot=dialog-close-anchor]]:translate-y-1',
		'data-[presentation=docked]:data-short:[&>[data-slot=dialog-close-anchor]]:translate-none'
	);
	/** What only the old BottomSheet knew: taken back, or it would stand on the element as an attribute. */
	const SHEET_ONLY = {
		icon: undefined, tone: undefined, leading: undefined, closeButton: undefined,
		srOnlyHeader: undefined, titleLevel: undefined, description: undefined
	};
	const WORDS = 'hyphens-auto [hyphenate-limit-chars:10_4_4]';
	/** The room `reserve` asks for, as text only the layout sees. */
	const RESERVED = cn(
		'group-data-[presentation=centered]/filters:after:block group-data-[presentation=centered]/filters:after:h-0',
		'group-data-[presentation=centered]/filters:after:overflow-hidden group-data-[presentation=centered]/filters:after:whitespace-pre',
		"group-data-[presentation=centered]/filters:after:content-[attr(data-reserve)_/_'']"
	);
</script>

<!-- A turned tablet, a keyboard that takes height off the window: the height kept for the drilled pane was the other window's. -->
<svelte:window onresize={() => paneMin && (paneMin = null)} onpointerup={letGo} onpointercancel={letGo} />

<Dialog.Root
	{open}
	onOpenChange={(next) => {
		if (!next && isOpen()) closeOverRouterEntry(router, onclose);
	}}
>
<Dialog.Content
	{presentation}
	closeOnBack={false}
	data-testid={testId}
	initialFocus="none"
	{portal}
	{...contentProps}
	{...SHEET_ONLY}
	class={cn(SURFACE, contentProps?.['class'] as string | undefined)}
>
	<Dialog.Header>
		<Dialog.Title class={cn(WORDS, 'group-data-[presentation=docked]/filters:text-title-s!')}>{current ? current.label : t.filters}</Dialog.Title>
		<Dialog.Description class={WORDS}>{t.sheetDescription}</Dialog.Description>
	</Dialog.Header>
	<Dialog.Body class="gap-0 px-0 group-data-[presentation=docked]/filters:mb-0 group-data-[presentation=docked]/filters:pb-[max(env(safe-area-inset-bottom),1rem)]">
	<!-- In a low window the whole sheet scrolls, so nothing in it does. The
	     height kept for a drilled pane goes while the keyboard is open: the
	     surface is lower then, and the foot would lie over the rows. -->
	<div
		bind:this={rootEl}
		class="flex max-h-[min(78dvh,44rem)] h-[var(--held,auto)] min-h-[var(--pane-min,0px)] flex-col in-data-keyboard:min-h-0 in-[[data-slot=dialog-content][data-short]]:h-auto in-[[data-slot=dialog-content][data-short]]:max-h-none"
		style:--pane-min={drilled && paneMin ? `${paneMin}px` : undefined}
		style:--held={held ? `${held}px` : undefined}
	>
		<!-- The header's edge, once the sections scroll under it (chips slid under the subtitle with nothing between them). -->
		<div aria-hidden="true" class={cn('h-px shrink-0 transition-colors duration-(--dur-fast)', scrolled ? 'bg-hairline' : 'bg-transparent')} data-testid="list-query-sheet-edge"></div>
		{#if current}
			<div bind:this={scrollerEl} class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain in-[[data-slot=dialog-content][data-short]]:overflow-visible px-(--dialog-pad) pt-3 pb-4 group-data-[presentation=centered]/filters:pt-1" onscroll={(e) => (scrolled = e.currentTarget.scrollTop > 0)}>
				<button
					bind:this={backEl}
					type="button"
					class="hit-area -ms-2 mb-3 inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-body font-medium text-ink-700 hover:bg-muted focus-visible:focus-ring"
					onclick={back}
					data-testid="list-query-sheet-back"
				>
					<ChevronLeft class="size-4 rtl:-scale-x-100" aria-hidden="true" strokeWidth={2} />
					{t.allFilters}
				</button>
				<FacetBody
					facet={current}
					value={draft[current.key]}
					onChange={(v) => set(current.key, v)}
					counts={counts[current.key]}
					options={options[current.key]}
					recent={recent[current.key]}
					{ctx}
					idPrefix="{uid}-{current.key}"
					host="sheet"
				/>
			</div>
		{:else}
			<div bind:this={scrollerEl} class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain in-[[data-slot=dialog-content][data-short]]:overflow-visible px-(--dialog-pad) pt-2 pb-4 group-data-[presentation=centered]/filters:pt-1 group-data-[presentation=centered]/filters:pb-0" onscroll={(e) => (scrolled = e.currentTarget.scrollTop > 0)}>
				{#each facets as facet, i (facet.key)}
					{@const v = draft[facet.key]}
					<!-- A flag's own row already says its words („Beleg fehlt“): it
					     gets no heading, its group is named instead. -->
					<div
						role="group"
						class={cn('py-4', i > 0 ? 'border-t border-hairline' : 'group-data-[presentation=centered]/filters:pt-0')}
						aria-labelledby={facet.kind === 'flag' ? undefined : `${uid}-${facet.key}-h`}
						aria-label={facet.kind === 'flag' ? facet.label : undefined}
						data-slot="sheet-section"
						data-testid="list-query-sheet-section-{facet.key}"
					>
						{#if facet.kind === 'entity'}
							<h3 id="{uid}-{facet.key}-h" class="sr-only">{facet.label}</h3>
							<button
								type="button"
								data-drill={facet.key}
								class="flex min-h-11 w-full items-center gap-3 rounded-control text-start focus-visible:focus-ring"
								onclick={() => drill(facet.key)}
							>
								<span class="min-w-0 flex-1">
									<span class="block text-body font-semibold text-ink-900">{facet.label}</span>
									<span class="block truncate text-meta {v ? 'text-ink-700' : 'text-ink-500'}">
										{v ? facetValueLabel(facet, v, options, lf) : t.all}
									</span>
								</span>
								<ChevronRight class="size-4 shrink-0 text-ink-500 rtl:-scale-x-100" aria-hidden="true" strokeWidth={2} />
							</button>
						{:else}
							{#if facet.kind !== 'flag'}
								<h3 id="{uid}-{facet.key}-h" class="mb-3 text-body font-semibold text-ink-900">{facet.label}</h3>
							{/if}
							<FacetBody
								{facet}
								value={v}
								onChange={(nv) => set(facet.key, nv)}
								counts={counts[facet.key]}
								options={options[facet.key]}
								recent={recent[facet.key]}
								{ctx}
								idPrefix="{uid}-{facet.key}"
								host="sheet"
							/>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
		<!-- (The scrollers are `relative`: an sr-only legend or heading inside
		     them is clipped with its section instead of escaping the scroll
		     box to its static place over the footer.) -->
		<!-- The footer stays put while the sections scroll, above the home
		     indicator (the Body pads the safe area under it). No fill of its
		     own: it stands on the sheet's surface, which differs from the page
		     in Dark (a `bg-background` foot read as a black band). Centred, its
		     line shows only while sections run on under it. -->
		<!-- Side by side down to a 320 phone: below 21rem of content the
		     primary drops its word „Treffer“ („2.000 anzeigen“), so the reset
		     keeps its word („Zurücksetzen“; a lone ↺ read as „undo“) beside it and the sections keep their height (at 320 the stacked pair took 125 of 640 px). Only below 15rem (large
		     text) do they stack, the reset above the count. DOM order is
		     reading order at both shapes. Centred, the reset starts on the
		     sections' edge and the act is as wide as its words. -->
		<div
			use:scrollEdge={scrollerEl}
			onpointerdown={(e) => e.button === 0 && hold()}
			role="presentation"
			class="@container/sheet-foot sticky bottom-0 shrink-0 border-t border-hairline px-(--dialog-pad) pt-3 in-[[data-slot=dialog-content][data-short]]:static group-data-[presentation=centered]/filters:not-data-scrolled:border-transparent"
			data-slot="sheet-foot"
		>
			<div class="flex items-center gap-3 @max-[15rem]/sheet-foot:flex-col @max-[15rem]/sheet-foot:items-stretch @max-[15rem]/sheet-foot:gap-2">
				<Button
					variant="ghost"
					size="cta"
					class="shrink-0 px-3 group-data-[presentation=centered]/filters:-ms-3"
					disabled={dirtyCount === 0}
					onclick={() => (draft = {})}
					data-testid="list-query-sheet-reset"
				>
					{t.reset}
				</Button>
				<Button
					size="cta"
					class="min-w-0 flex-1 whitespace-nowrap group-data-[presentation=centered]/filters:ms-auto group-data-[presentation=centered]/filters:flex-initial"
					onclick={apply}
					aria-live="polite"
					data-testid="list-query-sheet-apply"
				>
					{#if counted}
						<span class={cn('min-w-0 truncate tabular-nums', RESERVED)} data-reserve={reserve}>{counted[0]}<span class="@max-[21rem]/sheet-foot:hidden">&nbsp;{counted[1]}</span>{counted[2]}</span>
					{:else}
						<span class={cn('min-w-0 truncate tabular-nums', RESERVED)} data-reserve={reserve}>{applyLabel}</span>
					{/if}
				</Button>
			</div>
		</div>
	</div>
	</Dialog.Body>
</Dialog.Content>
</Dialog.Root>
