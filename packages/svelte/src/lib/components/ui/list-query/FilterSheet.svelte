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
		/** BottomSheet's open contract: a getter, and how to close without history. */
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
		portalProps?: BottomSheetProps['portalProps'];
		/** Props for the sheet's content element, such as a test id. */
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
	 * FilterSheet: the phone host for the facet bodies, one section per facet.
	 *
	 * It batches: changes collect in a draft and nothing moves behind the
	 * sheet until „N Treffer anzeigen“ (real-time result flicker under a
	 * thumb is the anti-pattern; Baymard, Carbon). The count on that one pink
	 * button is live for the draft. With zero hits it reads „Keine Treffer“
	 * and stays enabled: applying shows the no-results answer with its relax
	 * offers, which is more help than a dead button. An amount or a date that
	 * a field refuses is the exception: the sheet stays open and focuses it, and
	 * the button names no number until the field is read.
	 *
	 * An entity facet (a member out of 2,000) drills in INSIDE the sheet with
	 * a back arrow; sheets never stack. The quick row's facets (`exclude`)
	 * live outside: the draft, the reset and „Zurücksetzen“'s enabled state
	 * see only the sheet's own facets, while the live count still applies the
	 * quick row's committed values, because the list will.
	 * BottomSheet brings the rest: shallow
	 * routing so Back closes it, focus trapped while open and returned to
	 * `Filter (n)`, the spring, a visible close button, the safe area.
	 */
	import { flushSync } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { BottomSheet } from '../bottom-sheet/index.js';
	import { closeOverRouterEntry, passPortalProps } from '../bottom-sheet/legacy.js';
	import { useAurora } from '../_shared/aurora-context.js';
	import { Button } from '../button/index.js';
	import { cn } from '../../../utils.js';
	import FacetBody from './FacetBody.svelte';
	import { facetValueLabel, formatCount } from './labels.js';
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
		portalProps,
		contentProps,
		testId = 'list-query-sheet',
		messages: ownMessages,
	}: FilterSheetProps = $props();
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;

	const { router } = useAurora();
	passPortalProps(() => portalProps);
	const uid = $props.id();
	const open = $derived(isOpen());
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
	/** Something was typed in an amount or a date since the sheet opened or was reset. */
	let typed = $state(false);
	/** A text is being typed and not read yet: the draft does not know it. */
	let unread = $state(false);
	/** A field shows a refusal. */
	let refused = $state(false);
	/** Counts the resets: each one builds the sections anew, refused texts gone. */
	let resets = $state(0);
	$effect.pre(() => {
		if (open && !wasOpen) {
			draft = own(committed.filters);
			drilled = openFacet;
			typed = false;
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

	/** The sections scrolled under the header: a hairline marks its edge. */
	let scrolled = $state(false);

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
			return;
		}
		hits = 'pending';
		r.then(
			(n) => {
				if (mine === ticket) hits = n;
			},
			() => {
				if (mine === ticket) hits = 'unknown';
			}
		);
	});

	/** "Show 37 results" in its three runs: [lead, noun, tail]. */
	const showRuns = (n: number) => t.showHits({ n, count: formatCount(n, lf.locale) });
	/** While a field holds a text the draft does not, no number is promised: it would count another filter. */
	const uncounted = $derived(refused || unread);
	const applyLabel = $derived(
		uncounted || hits === 'unknown'
			? t.show
			: hits === 'pending'
				? t.countingHits
				: hits === 0
					? t.hits({ n: 0, count: formatCount(0, lf.locale) })
					: ((r) => `${r[0]} ${r[1]}${r[2]}`)(showRuns(hits))
	);
	/**
	 * The apply button's runs: the noun is what a narrow foot drops ("Show
	 * 2,000"), never the count.
	 */
	const counted = $derived(
		!uncounted && typeof hits === 'number' && hits > 0 ? showRuns(hits) : null
	);

	function set(key: string, v: FacetValue | null) {
		const next = { ...draft };
		if (v) next[key] = v;
		else delete next[key];
		draft = next;
	}

	// ── what a range field holds that the draft does not ───────────────────
	let typedIn: Element | null = null;
	const REFUSED = '[aria-invalid="true"]';

	$effect(() => {
		const el = sectionsEl;
		if (!el) return;
		const look = () => (refused = el.querySelector(REFUSED) !== null);
		const onInput = (e: Event) => {
			if (!(e.target instanceof Element)) return;
			if (!e.target.closest('[data-slot="money-range-facet"], [data-slot="date-range-facet"]')) return;
			typedIn = e.target;
			typed = unread = true;
		};
		const read = () => (unread = false);
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Enter') read();
		};
		const watch = new MutationObserver(look);
		watch.observe(el, { subtree: true, childList: true, attributeFilter: ['aria-invalid'] });
		el.addEventListener('input', onInput);
		el.addEventListener('focusout', read);
		el.addEventListener('keydown', onKey);
		look();
		return () => {
			watch.disconnect();
			el.removeEventListener('input', onInput);
			el.removeEventListener('focusout', read);
			el.removeEventListener('keydown', onKey);
			refused = unread = false;
		};
	});

	/** A phone leaves the focus in a field while a button is pressed: what is typed there is read first. */
	function readTyped() {
		const typing = document.activeElement;
		if (typing instanceof HTMLInputElement && rootEl?.contains(typing)) typing.blur();
	}

	/**
	 * Whether the draft holds all that the fields show. A refused text is not
	 * in it: applying, or drilling in, would drop the text and its message
	 * without a word. So the refused field (the one typed in last, if it is
	 * one) gets the focus, and its message is brought above the foot.
	 *
	 * It waits one task: a date judges its text in the task after the focus
	 * has left it, and a tap's click can come before that.
	 */
	async function settled(): Promise<boolean> {
		readTyped();
		await new Promise((next) => setTimeout(next));
		if (!isOpen()) return false;
		flushSync();
		const fields = [...(rootEl?.querySelectorAll<HTMLElement>(REFUSED) ?? [])];
		const field = fields.find((f) => f === typedIn) ?? fields[0];
		if (!field) return true;
		field.focus();
		const message = field.getAttribute('aria-describedby')?.split(' ')[0];
		if (message) document.getElementById(message)?.scrollIntoView({ block: 'nearest' });
		return false;
	}

	/** One press at a time: a second one during the wait is the same press. */
	let pressed = false;
	function onceSettled(act: () => void) {
		// Nothing typed and nothing refused (a calendar can reverse a range too): at once.
		if (!typed && !refused) return act();
		if (pressed) return;
		pressed = true;
		void settled().then((ok) => {
			pressed = false;
			if (ok) act();
		});
	}

	function apply() {
		onceSettled(() => onApply(draft));
	}

	function reset() {
		readTyped();
		draft = {};
		typed = unread = false;
		resets += 1;
	}

	const current = $derived(drilled ? facets.find((f) => f.key === drilled) ?? null : null);
	let sectionsEl = $state<HTMLElement | null>(null);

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
	function drill(key: string) {
		onceSettled(() => {
			paneMin = rootEl ? Math.round(rootEl.getBoundingClientRect().height) : null;
			drilled = key;
		});
	}
	$effect(() => {
		if (!drilled) paneMin = null;
	});

	function back() {
		const key = drilled;
		drilled = null;
		queueMicrotask(() => sectionsEl?.querySelector<HTMLButtonElement>(`[data-drill="${key}"]`)?.focus());
	}
</script>

<BottomSheet
	{open}
	onOpenChange={(next) => {
		if (!next && isOpen()) closeOverRouterEntry(router, onclose);
	}}
	closeOnBack={false}
	title={current ? current.label : t.filters}
	description={t.sheetDescription}
	data-testid={testId}
	initialFocus="none"
	{...contentProps}
>
	<div
		bind:this={rootEl}
		class="flex max-h-[min(78dvh,44rem)] min-h-0 flex-col"
		style:min-height={drilled && paneMin ? `${paneMin}px` : undefined}
	>
		<!-- The header's edge, once the sections scroll under it (chips slid under the subtitle with nothing between them). -->
		<div aria-hidden="true" class={cn('h-px shrink-0 transition-colors duration-(--dur-fast)', scrolled ? 'bg-hairline' : 'bg-transparent')} data-testid="list-query-sheet-edge"></div>
		{#if current}
			<div class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-4" onscroll={(e) => (scrolled = e.currentTarget.scrollTop > 0)}>
				<button
					type="button"
					class="hit-area -ms-2 mb-3 inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-body font-medium text-ink-700 hover:bg-muted focus-visible:focus-ring"
					onclick={back}
					data-testid="list-query-sheet-back"
				>
					<ChevronLeft class="size-4" aria-hidden="true" strokeWidth={2} />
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
			<div bind:this={sectionsEl} class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-4" onscroll={(e) => (scrolled = e.currentTarget.scrollTop > 0)}>
				{#key resets}
				{#each facets as facet, i (facet.key)}
					{@const v = draft[facet.key]}
					<!-- A flag's own row already says its words („Beleg fehlt“): it
					     gets no heading, its group is named instead. -->
					<div
						role="group"
						class={cn('py-4', i > 0 && 'border-t border-hairline')}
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
								class="flex min-h-11 w-full items-center gap-3 rounded-control text-left focus-visible:focus-ring"
								onclick={() => drill(facet.key)}
							>
								<span class="min-w-0 flex-1">
									<span class="block text-body font-semibold text-ink-900">{facet.label}</span>
									<span class="block truncate text-meta {v ? 'text-ink-700' : 'text-ink-500'}">
										{v ? facetValueLabel(facet, v, options, lf) : t.all}
									</span>
								</span>
								<ChevronRight class="size-4 shrink-0 text-ink-500" aria-hidden="true" strokeWidth={2} />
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
				{/key}
			</div>
		{/if}
		<!-- (The scrollers are `relative`: an sr-only legend or heading inside
		     them is clipped with its section instead of escaping the scroll
		     box to its static place over the footer.) -->
		<!-- The footer stays put while the sections scroll, above the home
		     indicator (BottomSheet pads the safe area under it). No fill of its
		     own: it stands on the sheet's surface, which differs from the page
		     in Dark (a `bg-background` foot read as a black band). -->
		<!-- Side by side down to a 320 phone: below 21rem of content the
		     primary drops its word „Treffer“ („2.000 anzeigen“), so the reset
		     keeps its word („Zurücksetzen“; a lone ↺ read as „undo“) beside it and the sections keep their height (at 320 the stacked pair took 125 of 640 px). Only below 15rem (large
		     text) do they stack, the reset above the count. DOM order is
		     reading order at both shapes. -->
		<div class="@container/sheet-foot shrink-0 border-t border-hairline px-5 pt-3" data-slot="sheet-foot">
			<div class="flex items-center gap-3 @max-[15rem]/sheet-foot:flex-col @max-[15rem]/sheet-foot:items-stretch @max-[15rem]/sheet-foot:gap-2">
				<Button
					variant="ghost"
					size="cta"
					class="shrink-0 px-3"
					disabled={dirtyCount === 0 && !typed && !refused}
					onclick={reset}
					data-testid="list-query-sheet-reset"
				>
					{t.reset}
				</Button>
				<Button
					size="cta"
					class="min-w-0 flex-1 whitespace-nowrap"
					onclick={apply}
					aria-live="polite"
					data-testid="list-query-sheet-apply"
				>
					{#if counted}
						<span class="min-w-0 truncate tabular-nums">{counted[0]}<span class="@max-[21rem]/sheet-foot:hidden">&nbsp;{counted[1]}</span>{counted[2]}</span>
					{:else}
						<span class="min-w-0 truncate tabular-nums">{applyLabel}</span>
					{/if}
				</Button>
			</div>
		</div>
	</div>
</BottomSheet>
