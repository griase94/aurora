<script lang="ts" module>
	import type { ListMessages } from './messages.js';
	import type { Snippet } from 'svelte';
	import type { ListQueryController } from './controller.js';
	import type { CustomView } from './prefs.js';
	import type { ResultStatus } from './row-model.js';
	import type {
		AllChipLook,
		FilterRowAnatomy,
		QuickPhone,
		ResultLineForm,
		TriggerTone,
		ViewPlacement,
		ViewSharing
	} from './knobs.js';
	import type { QueryToken } from '../../../engines/query/tokens.js';
	import type { SumAtRest } from './ResultLine.svelte';
	import type { NarrowBy } from '../_shared/narrow-by.js';
	import type { FacetOption, ListQueryState } from '../../../engines/query/types.js';

	export interface QueryRowProps<T = unknown> {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** The list's query controller (`createListQuery`): the URL state the row reads and writes. */
		query: ListQueryController<T>;
		/** The page's year and today, for date presets and typed dates. */
		ctx?: import('../../../engines/query/types.js').ListQueryContext;
		/** Runtime enum options and entity labels, by facet key. */
		options?: Readonly<Record<string, readonly FacetOption[] | undefined>>;
		/** Entity facets: recent picks, by facet key. */
		recent?: Readonly<Record<string, readonly string[] | undefined>>;
		/** The phone sheet's live count for a draft (`?count=1` on a server list). */
		countFor?: (draft: ListQueryState) => number | Promise<number>;
		/** Exact business IDs open their record from the suggestions. */
		resolveId?: (token: QueryToken) => { label: string; href: string } | null;
		/** Where an “open” suggestion goes (the route's `goto`). */
		onOpen?: (href: string) => void;
		/** The person's saved views; save and delete go through the two callbacks below. */
		customViews?: readonly CustomView[];
		/** Called with the view to save when the person saves the current filters as a view. */
		onSaveView?: (view: CustomView) => void;
		/** Called with a custom view's id to delete it. */
		onDeleteView?: (id: string) => void;
		/** Before the search in the row: ListHead's Liste/Matrix switch. */
		lead?: Snippet;
		/** After sort in the row: ListHead's tiered actions and its ⋯. */
		tools?: Snippet;
		/** The page's sort control, per placement (“row” in the wide form, “bar” on a phone). */
		sort?: Snippet<[placement: 'row' | 'bar']>;
		/** Server lists: the last load failed, or the device is offline. */
		status?: ResultStatus;
		/** Called when the person retries after a failed load. */
		onRetry?: () => void;
		/** The retry is under way (its button turns busy). */
		retrying?: boolean;
		/** The honesty hint under the result line. */
		hint?: string;
		/** A link to the same question in another year. */
		yearHref?: (year: number) => string;
		/** The FacetRail is docked (PageShell `rail` at ≥ 2240): inline triggers hide there. */
		rail?: boolean;
		/**
		 * Render the search field in the row on a phone too. ListHead turns it
		 * off: its SearchMode puts the field into the title bar.
		 */
		phoneSearch?: boolean;
		/** The sheet's open state, when the page keeps it in history (shallow routing). */
		sheet?: { isOpen: () => boolean; open: () => void; close: () => void };
		/** The search input's testid (a list keeps its old one, `member-search`). */
		searchTestId?: string;
		/** The phone sheet's testid (a list keeps its old one, `member-filter-sheet`). */
		sheetTestId?: string;
		/** Where the filters open: `auto` (default) is a bottom sheet in a window under 40rem and a centred dialog from there, `docked` the bottom sheet at every width. */
		sheetPresentation?: 'auto' | 'docked';
		/** The search landmark's name, when a screen holds two lists (default: the `list` family's `searchList`, "Search expenses" in English). */
		searchLabel?: string;
		/**
		 * Layout knobs, for the Handbook only: the app ships the defaults.
		 * @studio
		 */
		anatomy?: FilterRowAnatomy;
		/**
		 * How the selected “All” chip looks: `a`, `b` or `c`.
		 * @studio
		 */
		allChip?: AllChipLook;
		/**
		 * How the quick filters sit on a phone: `scroll`, `legend` or `wrap`.
		 * @studio
		 */
		quickPhone?: QuickPhone;
		/**
		 * The filter trigger's tone: `a`, `b` or `c`.
		 * @studio
		 */
		tone?: TriggerTone;
		/**
		 * The form of the result line: `A`, `B` or `C`.
		 * @studio
		 */
		resultForm?: ResultLineForm;
		/**
		 * Where saved views sit: `A`, `B` or `C`.
		 * @studio
		 */
		viewPlacement?: ViewPlacement;
		/**
		 * Who sees a saved view: `a`, `b` or `c`.
		 * @studio
		 */
		viewSharing?: ViewSharing;
		/** The line under the active view, see ViewTabs' `indicator`. */
		viewIndicator?: 'brand' | 'selection';
		/** Everything visible but nothing operable yet (first load). */
		disabled?: boolean;
		/**
		 * The list head's meta line already states the total (“896 claims”):
		 * the unfiltered ResultLine keeps its height and stays silent.
		 */
		headCount?: boolean;
		/**
		 * A selection mode runs (ListHead's SelectionBar). In the wide form the bar takes
		 * line 1's place (`selectionBar`, Δy 0) while the views, the quick row
		 * and the ResultLine stay, so the count and the sum stay in sight;
		 * in the phone form the views and the quick row step aside, and in a window under
		 * 48rem, where the bar is the phone's foot, the ResultLine too (the head already
		 * reads „n ausgewählt“).
		 */
		selecting?: boolean;
		/** What stands in line 1's place while `selecting` (the SelectionBar). */
		selectionBar?: Snippet;
		/**
		 * `/` focuses the search. Opt-in: a page turns it on together with the
		 * setting that turns it off again (WCAG 2.1.4).
		 */
		slashShortcut?: boolean;
		/** The ResultLine's sum inset, so the sum ends on the list's amount column. */
		sumInset?: string;
		/**
		 * Unfiltered, the ResultLine still shows the scope's sum (“open
		 * €25,875.00”). ListHead turns it off where a KPI strip says it;
		 * `'md'` keeps it in the phone form only, `'lg'` up to a 64rem window.
		 */
		sumUnfiltered?: SumAtRest;
		/**
		 * The list's column heads, laid into the ResultLine's band in the wide form
		 * (`ResultLine` `heads`): the band is there at rest, so the first
		 * keystroke or chip moves no row.
		 */
		heads?: Snippet;
		/**
		 * The ResultLine keeps its count and drops its sum: ListHead sets it
		 * while a selection holds every match, so the amount is said once, by
		 * the SelectionBar beside the box that took it (“375 selected ·
		 * €25,875.00”), not again a line below. The bar's
		 * sum stays, so the box under the pointer does not move on the press.
		 */
		sumHidden?: boolean;
		/**
		 * The status is an error and no rows are on screen: the page shows
		 * the failure in the list's place, the ResultLine only announces it.
		 */
		errorInBody?: boolean;
		/**
		 * What decides between the phone form and the wide one. Unset, a row in a list
		 * head's body follows that head. What makes it narrow: the window under 48rem,
		 * itself under 34rem, or `either` of the two (default). As ListHead's `query` the
		 * row is the head's, which has the prop.
		 */
		narrowBy?: NarrowBy;
		/** Placed on the row's box. No container name: the row has its own; name one on a box around it. */
		class?: string;
	}

	/** In the phone form a selection's bar is the foot of a window under 48rem: what the head holds steps aside. */
	// kit-api-allow C-RESP-1: the foot is fixed to the window
	const FOOT = 'max-md:list-phone:hidden';
	/** A selection freezes its scope: in the phone form the views and the quick rows step aside in every window. */
	const FROZEN = 'list-phone:hidden';
	/** A docked bar comes before these in the DOM and stands under them on the page: no control of theirs stays there. */
	const DOCKED = 'list-phone:[[data-slot=query-row]:has([data-slot=selection-dock])_&]:hidden';
	const DOCKED_RESET =
		'list-phone:[[data-slot=query-row]:has([data-slot=selection-dock])_&]:[&_[data-testid=list-query-reset]]:hidden';
</script>

<script lang="ts" generics="T">
	/**
	 * QueryRow: the list's one query row, laid out by tier and by width.
	 *
	 * Order, which is also the tab order: views, search, facet triggers,
	 * `+ Filter`, sort, the quick chip row, the result line (its reset), then
	 * the list. The tier comes from `totalAll` (Quiet shows nothing; Search adds
	 * the field and the quick row; Facets the triggers and sort; Full the views
	 * and the sum), so the layer grows with the data and never per screen.
	 *
	 * Two questions, two containers. "Phone or not" (`list-phone:`, `list-wide:`;
	 * what they ask is `narrowBy`, styles/list-variants.css) is answered by
	 * this row when it stands alone, and by ListHead's root when the head draws the
	 * row, because the head's title bar then holds the phone's search and the two
	 * must agree, also beside a rail that makes the row narrower than the head.
	 * `qr` is always this row: one line or two is a question of its own width.
	 *
	 * Width, measured rather than guessed: in the phone form a phone gets the quick
	 * row, `Filter (n)` and the FilterSheet, with the one-line summary; in the wide form
	 * the search shares the line with as many triggers as fit (a
	 * ResizeObserver over the row), the rest fold into `+ Filter`. The server
	 * render shows the first two primaries, so nothing jumps at hydration.
	 * With the rail docked (≥ 2240) the FacetRail holds the facets and only the
	 * search stays inline.
	 */
	import { tick, untrack } from 'svelte';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import FilterChips from '../FilterChips.svelte';
	import { PILL_CAP, PILL_HULL, PILL_OFF, PILL_COUNT } from '../pill-class.js';
	import { cn } from '../../../utils.js';
	import { homeState, isHome, matchView, narrowingFacets, quickAtHome, serialize, viewState } from '../../../engines/query/codec.js';
	import { atLeast } from './tier.js';
	import {
		allChipSelectedLook,
		FILTER_ROW,
		QUICK_ALL,
		QUICK_PHONE,
		RESULT_LINE,
		TRIGGER_TONE,
		VIEW_PLACEMENT,
		VIEW_SHARING
	} from './knobs.js';
	import { activeFilterItems, facetValueLabel, filterSummary, formatCount, joinFacts } from './labels.js';
	import { useListFormat } from './use-list-format.js';
	import {
		acceptSuggestion,
		deadFacets,
		fitTriggers,
		offersChoice,
		PRIMARY_SSR,
		rowFacets,
		searchNarrows,
		unsearchedReason
	} from './row-model.js';
	import { focusListSearch } from './focus-search.js';
	import '../_shared/list-forms.css'; // the row as a container, a sort that hides its carriers by the window
	import { shareNarrowBy, useNarrowBy } from '../_shared/narrow-by.js';
	import SearchField from './SearchField.svelte';
	import FacetPopover from './FacetPopover.svelte';
	import FacetTrigger from './FacetTrigger.svelte';
	import FacetMenu from './FacetMenu.svelte';
	import FilterSheet from './FilterSheet.svelte';
	import ActiveFilters from './ActiveFilters.svelte';
	import ViewTabs from './ViewTabs.svelte';
	import ResultLine from './ResultLine.svelte';
	import type { ListQuerySnapshot } from './controller.js';
	import type { FacetDef, FacetValue } from '../../../engines/query/types.js';

	let {
		query,
		ctx,
		options = {},
		recent = {},
		countFor,
		resolveId,
		onOpen,
		customViews = [],
		onSaveView,
		onDeleteView,
		lead,
		tools,
		sort,
		status = 'ok',
		onRetry,
		retrying = false,
		hint,
		yearHref,
		rail = false,
		phoneSearch = true,
		sheet,
		searchTestId,
		sheetTestId,
		sheetPresentation,
		searchLabel,
		anatomy = FILTER_ROW,
		allChip = QUICK_ALL,
		quickPhone = QUICK_PHONE,
		tone = TRIGGER_TONE,
		resultForm = RESULT_LINE,
		viewPlacement = VIEW_PLACEMENT,
		viewSharing = VIEW_SHARING,
		viewIndicator = 'brand',
		disabled = false,
		headCount = false,
		selecting = false,
		selectionBar,
		slashShortcut = false,
		sumInset,
		sumUnfiltered = true,
		sumHidden = false,
		errorInBody = false,
		heads,
		narrowBy: ownNarrowBy,
		class: className,
		messages: ownMessages,
	}: QueryRowProps<T> = $props();
	const narrowBy = useNarrowBy(() => ownNarrowBy);
	shareNarrowBy(narrowBy);
	/** The row asks its own width alone: what that form does its own way hangs on this. */
	const bySelf = $derived(narrowBy() === 'self');
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;

	let snap = $state.raw<ListQuerySnapshot<T>>(untrack(() => query.get()));
	$effect(() => query.subscribe((v) => (snap = v)));
	// The controller resolves `?ansicht=<custom>` and „geändert“ against the
	// custom views, so the prop is its one source: hand every change over.
	$effect(() => {
		const views = customViews;
		const key = (vs: readonly { id: string; params: string }[]) => JSON.stringify(vs.map((v) => [v.id, v.params]));
		if (key(views) !== key(untrack(() => query.customViews()))) query.setCustomViews(views);
	});

	/**
	 * Nothing here can answer yet (a first load) or at all (offline on a
	 * server list): every part goes inert AND looks it, the one disabled
	 * look (`INERT_LOOK`). While loading only the search was
	 * greyed, and offline the chips, triggers and quick row stayed live and
	 * then failed. The ResultLine stays live offline: it says why.
	 */
	const inertParts = $derived(disabled || status === 'offline');
	/** The one disabled look of an inert part: Button's (`disabled:opacity-50`). */
	const INERT_LOOK = 'opacity-50';
	const def = $derived(snap.def);
	const tier = $derived(snap.tier);
	const facetsShown = $derived(atLeast(tier, 'facets'));
	const full = $derived(atLeast(tier, 'full'));
	/** Facets with nothing to give in the quick row's scope (Kategorie under Offen). */
	const dead = $derived(deadFacets(def, snap.state, snap.scopeCounts));
	const parts = $derived(rowFacets(def, snap.state, anatomy, options, dead));
	/**
	 * Facets the search must not offer either: dead in the scope, or with
	 * nothing to choose (the rows and the sheet already leave them out).
	 */
	const noOffer = $derived(
		new Set(def.facets.filter((f) => dead.has(f.key) || !offersChoice(f, snap.state, options)).map((f) => f.key))
	);
	const counts = $derived(snap.result.facetCounts ?? {});
	/** Typed words that search nothing („Q“, „%“, „>100“) leave the list at home. */
	const qNarrows = $derived(searchNarrows(def, snap.live.q, ctx));
	const filtered = $derived(!isHome(def, qNarrows ? snap.live : { ...snap.live, q: '' }));
	const quickKeys = $derived(new Set(parts.quick.map((f) => f.key)));
	/**
	 * Something beyond the quick row narrows (the search, another facet): the
	 * line then says „1 von 65“, counted against the quick row's own scope.
	 * The quick row alone is the chips' answer: the line names the count
	 * („79 Auslagen“) with no reset of its own, the chips being the control.
	 */
	const narrowed = $derived(
		qNarrows || narrowingFacets(def, snap.state).some((k) => !quickKeys.has(k))
	);
	/** What the field holds that the list does not search (the line says so). */
	const unsearched = $derived(unsearchedReason(def, snap.draft, ctx, t));
	const scoped = $derived(filtered && !narrowed);
	/**
	 * Zero hits for a search alone: the answer's „Ohne Suche: N Treffer“ is
	 * the reset, so the line drops its own (two controls for one act,
	 * one of them a 12px link).
	 */
	const resetInAnswer = $derived(
		snap.result.total === 0 &&
			snap.state.q !== '' &&
			!narrowingFacets(def, snap.state).some((k) => !quickKeys.has(k)) &&
			(snap.result.search?.without ?? 0) > 0
	);
	const items = $derived(activeFilterItems(def, snap.state, options, { format: lf }));
	const nonQuickActive = $derived(
		Object.keys(snap.state.filters).filter((k) => !parts.quick.some((f) => f.key === k)).length
	);

	function change(key: string, value: FacetValue | null) {
		query.setFilter(key, value);
	}
	function removeItem(key: string) {
		if (key === 'q') {
			query.setDraft('');
			query.flushSearch();
		} else query.setFilter(key, null);
	}

	// ── measured fit ───────────────────────────────────────────────────────
	let rowEl = $state<HTMLElement | null>(null);
	let triggerArea = $state<HTMLElement | null>(null);
	let measureEl = $state<HTMLElement | null>(null);
	let menuEl = $state<HTMLElement | null>(null);
	let toolsEl = $state<HTMLElement | null>(null);
	/** Which inline triggers stand in the row (the rest fold into `+ Filter`). */
	let shownFlags = $state<boolean[] | null>(null);
	/** Between two triggers, in px: the `gap-2` of their box and of the twins. */
	const GAP = 8;

	/**
	 * The tools' widest width at this row width. A count in the tools („Er-
	 * innern 841“ while typing becomes „Erinnern 54“) never hands its room to
	 * the triggers: what folds into `+ Filter` follows the row's width and the
	 * triggers' own words, never a count beside them (a fourth trigger appeared and `+ Filter` jumped 143 px when a search matched nobody).
	 */
	let toolsReserve = { rowWidth: 0, width: 0 };

	function measure() {
		if (!triggerArea || !measureEl) return;
		const twins = [...measureEl.children].map((c) => (c as HTMLElement).getBoundingClientRect().width);
		const widths = twins.slice(0, parts.inline.length);
		const menuTwin = twins[parts.inline.length] ?? 0;
		const rowWidth = Math.round(rowEl?.getBoundingClientRect().width ?? 0);
		const toolsWidth = toolsEl?.getBoundingClientRect().width ?? 0;
		if (rowWidth !== toolsReserve.rowWidth) toolsReserve = { rowWidth, width: toolsWidth };
		else if (toolsWidth > toolsReserve.width) toolsReserve = { rowWidth, width: toolsWidth };
		const lent = toolsReserve.width - toolsWidth;
		const area = triggerArea.getBoundingClientRect().width - lent;
		const active = parts.inline.map((f) => snap.state.filters[f.key] !== undefined);
		// `+ Filter` stands only when it holds something: the preset's other
		// facets, or a trigger the row cannot hold. A row whose triggers all
		// fit has no menu, and its room is theirs.
		const menuW = menuTwin + GAP;
		const alone = fitTriggers(widths, active, parts.menu.length > 0 ? area - menuW : area, GAP);
		const next = alone.every(Boolean) ? alone : fitTriggers(widths, active, area - menuW, GAP);
		if (!shownFlags || next.some((v, k) => v !== shownFlags![k]) || next.length !== shownFlags.length) {
			shownFlags = next;
		}
	}

	$effect(() => {
		if (!triggerArea || !measureEl) return;
		// The fit changes what the row holds, which resizes it: measure in the
		// next frame, so one observation never loops inside its own delivery.
		let raf = 0;
		const ro = new ResizeObserver(() => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(measure);
		});
		ro.observe(triggerArea);
		ro.observe(measureEl);
		if (rowEl) ro.observe(rowEl);
		if (toolsEl) ro.observe(toolsEl);
		return () => {
			cancelAnimationFrame(raf);
			ro.disconnect();
		};
	});
	// Re-measure when the triggers' words change (a value set, a facet added).
	$effect(() => {
		void parts.inline.map((f) => `${f.key}:${labelOf(f)}`).join('|');
		queueMicrotask(measure);
	});

	// Before the first measure (the server render) the first two stand.
	const visibleInline = $derived(
		shownFlags && shownFlags.length === parts.inline.length
			? parts.inline.filter((_, i) => shownFlags![i])
			: parts.inline.slice(0, PRIMARY_SSR)
	);
	const foldedInline = $derived(parts.inline.filter((f) => !visibleInline.includes(f)));
	const menuFacets = $derived(
		anatomy === 'B' ? [...foldedInline, ...parts.menu] : parts.menu
	);
	/** A lead (the lens switch) or tools share the line (a data hook for specs). */
	const crowded = $derived(!!lead || !!tools);
	/**
	 * The search field in the wide form, capped at 22rem on every layout: on two lines
	 * it grows beside the lead up to the cap; from the one-line width it
	 * stands at a fixed width that depends on the row's width only (15rem,
	 * 18rem from 66rem of row, 22rem from 70rem), so typing, a count or a
	 * facet never resizes it. Uncapped, the two-line field ran about 1,100 px
	 * of empty box across a 1440 laptop (tf2 finish review). 15rem at a 1280
	 * laptop keeps room for one set facet („Mitgliedsart: Vorstand ×“) and
	 * `+ Filter 1` beside it, so a value the person just picked stays on its
	 * trigger rather than folding away.
	 */
	const oneLineField =
		'list-wide:@max-[60rem]/qr:basis-0 list-wide:@max-[60rem]/qr:max-w-[22rem] @[60rem]/qr:max-w-60 @[60rem]/qr:shrink-0 @[60rem]/qr:basis-60 @[66rem]/qr:max-w-72 @[66rem]/qr:basis-72 @[70rem]/qr:max-w-[22rem] @[70rem]/qr:basis-[22rem]';
	/**
	 * The line break that makes two lines, from the wide form up to the one-line width.
	 * One width for every row, crowded or not: 60rem of row is a 1280
	 * laptop with the sidebar open, where the switch, a 15rem field, one
	 * or two triggers with `+ Filter`, the sort, Erinnern and the ⋯ fit one
	 * line, and the measured fit folds the triggers that do not. Tools wider
	 * than about 25rem take a line of their own there. A crowded row used
	 * to wait for 72rem, so 1280 to 1500 got two lines (tf2 finish review).
	 */
	const twoLineBreak = 'list-wide:@max-[60rem]/qr:block';
	/** B shows `+ Filter` only while it holds a facet; A and C always have their button. */
	const showMenu = $derived(anatomy !== 'B' || menuFacets.length > 0);
	const menuActive = $derived(menuFacets.filter((f) => snap.state.filters[f.key] !== undefined).length);

	function labelOf(f: FacetDef): string {
		const v = snap.state.filters[f.key];
		return v ? facetValueLabel(f, v, options, lf) : '';
	}

	// ── sheet ──────────────────────────────────────────────────────────────
	let localSheet = $state(false);
	const sheetOpen = () => (sheet ? sheet.isOpen() : localSheet);
	function openSheet() {
		if (sheet) sheet.open();
		else localSheet = true;
	}
	function closeSheet() {
		if (sheet) sheet.close();
		else localSheet = false;
	}
	let filterBtn = $state<HTMLButtonElement | null>(null);

	// ── views ──────────────────────────────────────────────────────────────
	const showViews = $derived(full && ((def.views?.length ?? 0) > 0 || customViews.length > 0));
	/** A view is „geändert“ by its facets or sort; typing a search never is. */
	const viewsDirty = $derived(snap.viewDirty);
	/** The tab that lights: the URL's view, or the view the URL's question IS. */
	const activeView = $derived(matchView(def, snap.state, customViews));
	/**
	 * The home tab with facets set: the strip's „+“ offers to keep them as a
	 * view. A quick-row pick alone is not one: switching the queue's chip is
	 * moving through the list, not a question worth a name.
	 */
	const viewSaveable = $derived(
		!activeView && narrowingFacets(def, snap.state).some((k) => !quickKeys.has(k))
	);
	/** „Alle“ is the list's home in the current sort, as `setView(null)` commits it. */
	const home = $derived({
		...homeState(def),
		...(snap.state.sort && { sort: snap.state.sort, dir: snap.state.dir })
	});
	function hrefForView(id: string): string {
		if (!id) return query.hrefFor(home);
		const s = viewState(def, id, customViews);
		return query.hrefFor(s ?? home);
	}
	function currentParams(): string {
		return serialize(def, { ...snap.state, view: undefined, page: 1 }).toString();
	}

	const showResult = $derived(atLeast(tier, 'search'));
	/** The phone's one reading of the filters, carried by the ResultLine. */
	const phoneSummary = $derived(
		filterSummary(
			def,
			{
				...snap.state,
				// The quick row shows its own picks right above: the summary
				// reads what is set elsewhere only.
				filters: Object.fromEntries(
					Object.entries(snap.state.filters).filter(([k]) => !parts.quick.some((f) => f.key === k))
				)
			},
			options,
			lf
		)
	);
	/**
	 * The ResultLine has ONE home at every width: its own band under the
	 * quick row. In the wide form it used to share the quick row's line while
	 * „count · reset · sum“ fit and wrap to a band of its own when it did
	 * not, so the list jumped 36 px between keystrokes as the words changed
	 * width. An empty line (unfiltered, the count in the
	 * head) takes no height, so an unfiltered list keeps no dead band.
	 */
	/**
	 * In the wide form, the active facets the row folded into „+ Filter“: named in
	 * the ResultLine („· Projekt: Kinderferienprogramm“), because a folded
	 * value stands on no trigger and „Filter 1“ does not say which. B only: A's chip band and C's tokens name every filter.
	 * Where the FacetRail docks (≥ 2240) it names every facet itself, so
	 * the words hide there (the wrapper's `rail:` rule).
	 */
	const foldedSummary = $derived(
		anatomy === 'B' && facetsShown
			? joinFacts(
					menuFacets
						.filter((f) => snap.state.filters[f.key] !== undefined)
						.map((f) => items.find((i) => i.key === f.key)?.full ?? '')
				) || undefined
			: undefined
	);
	/**
	 * Quick rows' testids: the first keeps `filter-chip-*` (FilterChips' frozen
	 * value), every further one names its facet, so two rows never render two
	 * `filter-chip-alle`.
	 */
	function quickPrefix(index: number, key: string): string {
		return index === 0 ? 'filter-chip' : `filter-chip-${key}`;
	}

	/**
	 * In the phone form the sheet's „Filter (n)“ leads the quick row's line, so a
	 * phone spends one 44px line on both. With a lead (ListHead's
	 * Liste/Matrix toggle) it stays in the row beside it.
	 */
	const filterInQuick = $derived(facetsShown && parts.quick.length > 0 && !lead);
	/** In ListHead's phone layout the row has nothing left to show. */
	const phoneRowEmpty = $derived(!phoneSearch && !lead && (filterInQuick || !facetsShown));
	const fieldCount = $derived(
		resultForm === 'C'
			? filtered
				? t.ofTotal({ part: formatCount(snap.result.total, lf.locale), total: formatCount(snap.result.totalAll, lf.locale) })
				: formatCount(snap.result.totalAll, lf.locale)
			: undefined
	);
</script>

{#snippet filterButton()}
	<button
		bind:this={filterBtn}
		type="button"
		class={cn(PILL_HULL, 'list-wide:hidden')}
		onclick={openSheet}
		aria-label={nonQuickActive > 0 ? t.filterActive({ label: t.filter, n: nonQuickActive }) : t.filter}
		data-testid="list-query-filter-button"
	>
		<span class={cn(PILL_CAP, PILL_OFF, nonQuickActive > 0 ? 'pe-1.5' : 'pe-[13px]', 'ps-2.5')}>
			<ListFilter class="size-3.5" aria-hidden="true" strokeWidth={2} />
			{t.filter}
			{#if nonQuickActive > 0}
				<span class={cn(PILL_COUNT, 'bg-(--pill-count) text-ink-700')}>{nonQuickActive}</span>
			{/if}
		</span>
	</button>
{/snippet}

{#snippet quickRow(facet: FacetDef, qi: number)}
	{@const v = snap.state.filters[facet.key]}
	{@const values = v?.kind === 'enum' ? v.values : []}
	{@const opts = facet.kind === 'enum' && facet.options !== 'runtime' ? facet.options : (options[facet.key] ?? [])}
	{@const fc = counts[facet.key]}
	{@const legendFilter = qi === 0 && filterInQuick && quickPhone !== 'scroll'}
	<!-- In the phone form a selection hides the quick rows: it freezes its scope,
	     and a foot reached before the head's chips is the WCAG 2.4.3 order defect.
	     The bar or the head still reads „n ausgewählt“, the ResultLine what of. -->
	<div
		class={cn(
			// In the wide form the chips may wrap: the label, as high as a chip, stands on their first line,
			// or where an app says (--au-list-quick-align, list-forms.css).
			'flex min-w-0 items-center gap-2 list-wide:[align-items:var(--au-list-quick-align,flex-start)]',
			// TF2-quick-phone „legend“ and „wrap“: the label on its own line
			// in the phone form, the chips take the whole width under it.
			quickPhone !== 'scroll' && 'list-phone:flex-wrap list-phone:gap-y-1',
			selecting && FROZEN,
			inertParts && INERT_LOOK
		)}
		inert={inertParts}
		data-quick-phone={quickPhone}
	>
		{#if qi === 0 && filterInQuick && !legendFilter && !selecting}<div class="shrink-0 list-wide:hidden">{@render filterButton()}</div>{/if}
		<!-- The row names what it asks („Beitrag 2026“, „Status“): the chips
		     alone said „Offen 1.002“ without saying of what, beside a Matrix of
		     three years. Visible words for the eye; the radio group
		     carries the same name for a screen reader, so this one is hidden
		     from it rather than read twice. -->
		<span
			class={cn(
				'shrink-0 text-meta font-semibold whitespace-nowrap text-ink-500 list-wide:flex list-wide:min-h-control-row list-wide:items-center',
				quickPhone !== 'scroll' && (legendFilter ? 'list-phone:flex-1' : 'list-phone:basis-full')
			)}
			aria-hidden="true"
			data-testid="list-query-quick-label-{facet.key}">{facet.label}</span
		>
		<!-- On a phone the sheet's „Filter“ ends the legend's line, so the
		     legend costs no line of its own (the lone Filter pushed the Inbox's first row 68 px down). -->
		{#if legendFilter && !selecting}<div class="shrink-0 list-wide:hidden">{@render filterButton()}</div>{/if}
		<div class={cn('min-w-0 flex-1', legendFilter && 'list-phone:basis-full')} data-testid="list-query-quick-{facet.key}">
			{#if facet.kind === 'enum' && facet.multiple === false}
				<!-- „Alle“ is the radio that is on while nothing narrows. row-layout:
				     at rest by default, so pink belongs to a real pick only and
				     no lit chip reads „nothing narrows“, as on the multiple row.
				     A facet with a home value of its own (the Inbox opens on
				     „Offen“) makes „Alle“ a pick like any other: away from home
				     it wears the pick's pink (a checked „Alle“ that looked unchosen in place of the Offen queue it had replaced). -->
				<FilterChips
					options={[
						{ value: '', label: t.all, selectedLook: facet.kind === 'enum' && facet.default?.length ? 'pink' : allChipSelectedLook(allChip) },
						...opts.map((o) => ({ value: o.value, label: o.label, count: fc ? (fc[o.value] ?? 0) : undefined }))
					]}
					active={values[0] ?? ''}
					onSelect={(nv) => change(facet.key, nv ? { kind: 'enum', values: [nv] } : null)}
					ariaLabel={facet.label}
					testIdPrefix={quickPrefix(qi, facet.key)}
					allowFive={quickPhone !== 'wrap'}
					bleed={quickPhone !== 'wrap'}
				/>
			{:else}
				<FilterChips
					mode="multiple"
					options={opts.map((o) => ({ value: o.value, label: o.label, count: fc ? (fc[o.value] ?? 0) : undefined }))}
					value={[...values]}
					onValueChange={(nv) => change(facet.key, nv.length ? { kind: 'enum', values: nv } : null)}
					ariaLabel={facet.label}
					resetLabel={t.all}
					testIdPrefix={quickPrefix(qi, facet.key)}
					layout={quickPhone === 'wrap' ? undefined : 'scroll'}
					bleed={quickPhone !== 'wrap'}
				/>
			{/if}
		</div>
	</div>
{/snippet}

{#snippet resultLine()}
	<!-- An empty line (unfiltered, the count already in the head, no sum)
	     gives its row gap back; it stays mounted for its status region. -->
	<div
		class={cn(
			'min-w-0 has-[>[data-slot=result-line][data-empty]]:-mt-2',
			// A band with nothing to show at this width gives its gap back too.
			'list-phone:has-[>[data-slot=result-line][data-empty-at~=sm]]:-mt-2',
			'list-wide:max-lg:has-[>[data-slot=result-line][data-empty-at~=md]]:-mt-2',
			'list-wide:lg:has-[>[data-slot=result-line][data-empty-at~=lg]]:-mt-2',
			rail && 'rail:[&_[data-testid=list-query-folded]]:hidden',
			selecting && [FOOT, DOCKED_RESET],
			disabled && INERT_LOOK
		)}
		inert={disabled}
	>
		<ResultLine
			def={full ? def : { ...def, sum: undefined }}
			result={full && !sumHidden ? snap.result : { ...snap.result, sumCents: undefined }}
			filtered={narrowed}
			{scoped}
			onReset={resetInAnswer
				? undefined
				: () => {
						// The reset unmounts with the narrowing: focus goes to the search.
						query.reset();
						void tick().then(() => focusListSearch(rowEl ?? triggerArea));
					}}
			{status}
			{onRetry}
			{retrying}
			pending={snap.pending}
			{hint}
			{yearHref}
			form={resultForm}
			{headCount}
			{sumInset}
			{sumUnfiltered}
			summary={facetsShown && phoneSummary ? phoneSummary : undefined}
			{foldedSummary}
			unsearched={disabled ? undefined : unsearched}
			{errorInBody}
			heads={selecting ? undefined : heads}
		/>
	</div>
{/snippet}

{#if tier !== 'quiet'}
	<!-- `disabled` (a first load) makes each part inert and the row busy,
	     never the root: the SelectionBar inside stays usable and its live
	     count announced while the list reloads. -->
	<div
		class={cn('flex min-w-0 flex-col gap-2', className)}
		data-narrow-by={narrowBy()}
		data-slot="query-row"
		data-anatomy={anatomy}
		data-tier={tier}
	>
		{#if showViews}
			<!-- In the phone form a selection freezes its scope: the views, like the quick
			     rows and the filter button, step aside while the foot is up. -->
			<div class={cn('min-w-0', selecting && FROZEN, inertParts && INERT_LOOK)} inert={inertParts}>
				<ViewTabs
					views={def.views ?? []}
					custom={customViews}
					active={activeView}
					homeLabel={def.homeLabel}
					homeActive={!def.homeLabel || quickAtHome(def, snap.state)}
					dirty={viewsDirty}
					saveable={viewSaveable}
					hrefFor={hrefForView}
					onSelect={(id) => query.setView(id)}
					onSave={onSaveView}
					onDiscard={() => query.setView(snap.state.view ?? null)}
					onDelete={onDeleteView}
					{currentParams}
					placement={viewPlacement}
					sharing={viewSharing}
					indicator={viewIndicator}
				/>
			</div>
		{/if}

		<!--
			Line 1, by the row's own width (container queries, so the server
			render and the client agree and nothing moves at hydration):
			- the phone form: ListHead's layout (the field is the title bar's);
			- the wide form up to the one-line width: two lines, the search beside the lead
			  on the first, the triggers, `+ Filter`, the sort and the tools on
			  the second, in tab order (at 768 two triggers truncated to „Mitglieds…“ and the sort stood alone on a line under them);
			- from the one-line width: one line, the search at a width that
			  depends on the row's width only, never on what the triggers say.
			A row goes to one line at 60rem, crowded (a lead, or tools of up to
			about 25rem) or not; the triggers' area may shrink to 11rem before it
			wraps, and the fit folds what it cannot hold into `+ Filter`. With
			the FacetRail docked (≥ 2240) the triggers live in the rail and the
			field takes 25rem.
		-->
		<!-- In the wide form the SelectionBar and line 1 share one grid cell: the row
		     stays laid out (invisible, inert) under the bar, so a two-line row
		     keeps its height and the band below does not move (Δy 0). -->
		<div class={cn(selecting && selectionBar && 'list-wide:grid')}>
		<div
			bind:this={rowEl}
			class={cn(
				// 16px between the search, the filters and the tools, 8px inside each.
				'relative flex min-w-0 flex-wrap items-center gap-2 list-wide:gap-x-4',
				// C's token field grows to two lines: the controls beside it
				// stay on its FIRST line, never between the lines. One line of
				// it is as high as they are, 40px with a mouse and 44 on touch.
				anatomy === 'C' && 'items-start',
				phoneRowEmpty && 'list-phone:hidden',
				// In the wide form the SelectionBar takes this line; in the phone form it is the
				// foot, and the line's scope controls step aside with the rest.
				selecting && selectionBar && 'list-phone:hidden list-wide:invisible list-wide:[grid-area:1/1]',
				// The field wears its own disabled look; every other part dims.
				inertParts && '[&>*:not([data-slot=search-field])]:opacity-50'
			)}
			data-testid="list-query-row"
			data-crowded={crowded || undefined}
			inert={inertParts || (selecting && !!selectionBar)}
			aria-busy={disabled || undefined}
		>
			{#if lead}{@render lead()}{/if}
			<SearchField
				class={cn(
					'min-w-0 basis-full grow',
					// With a lead (the Liste/Matrix switch) the field shares its
					// line instead of leaving the switch alone on one.
					lead && 'basis-48',
					facetsShown && oneLineField,
					// Before there are facets the field has the line to itself and sends the tools
					// to one of their own; a row by its own width lets them share it up to the one-line width.
					bySelf && !facetsShown && tools && 'list-wide:@max-[60rem]/qr:basis-0 list-wide:@max-[60rem]/qr:max-w-[22rem]',
					rail && 'rail:max-w-[25rem] rail:shrink-0 rail:basis-[25rem]',
					// A wide row in a small window: as high as the sort and the tools beside it.
					bySelf && 'list-wide:[&>div]:min-h-control-row',
					!phoneSearch && 'list-phone:hidden'
				)}
				{def}
				value={snap.draft}
				onValueChange={(v) => query.setDraft(v)}
				onSubmit={() => query.flushSearch()}
				onAccept={(s) => acceptSuggestion(query, s, onOpen)}
				suggestOptions={{ options, resolveId, exclude: noOffer, scopeCounts: snap.scopeCounts }}
				{ctx}
				queryState={snap.state}
				pending={snap.pending}
				matches={status !== 'ok' ? undefined : snap.pending ? 'pending' : snap.result.total}
				settled={!snap.pending && (status !== 'ok' || snap.draft === snap.state.q)}
				trailingCount={fieldCount}
				tokens={anatomy === 'C' ? items : undefined}
				onRemoveToken={removeItem}
				inputTestId={searchTestId}
				shortcut={slashShortcut}
				label={searchLabel}
				disabled={inertParts}
			/>

			{#if facetsShown}
				<!-- Two lines: the search's line ends here (the wide form up to one line). -->
				<span aria-hidden="true" class={cn('hidden h-0 basis-full', twoLineBreak, rail && 'rail:hidden')}></span>
				<!-- In the wide form: triggers and the menu (popovers). -->
				<div
					bind:this={triggerArea}
					class={cn(
						// 11rem holds `+ Filter` and a short trigger: at 1280 a crowded
						// row with „Erinnern 2026“ still keeps one line.
						'flex min-w-0 flex-1 basis-44 items-center gap-2 list-phone:hidden',
						rail && 'rail:hidden'
					)}
					data-testid="list-query-triggers"
				>
					{#each visibleInline as facet (facet.key)}
						<FacetPopover
							{facet}
							value={snap.state.filters[facet.key]}
							valueLabel={labelOf(facet)}
							onChange={(v) => change(facet.key, v)}
							counts={counts[facet.key]}
							options={options[facet.key]}
							recent={recent[facet.key]}
							{ctx}
							{tone}
						/>
					{/each}
					<span bind:this={menuEl} class={cn('inline-flex', !showMenu && 'hidden')}>
						<FacetMenu
							facets={menuFacets}
							values={snap.state.filters}
							onChange={change}
							{counts}
							{options}
							{recent}
							{ctx}
							label={anatomy === 'B' ? t.addFilter : t.filter}
							activeCount={anatomy === 'B' ? menuActive : nonQuickActive}
						/>
					</span>
				</div>
				<!-- What every trigger would measure, for the fit; the last child
				     is `+ Filter`, measured even while it is not shown. -->
				<div
					bind:this={measureEl}
					aria-hidden="true"
					inert
					class="pointer-events-none invisible absolute top-0 start-0 flex h-0 gap-2 overflow-hidden"
				>
					{#each parts.inline as facet (facet.key)}
						<FacetTrigger
							facetKey="measure-{facet.key}"
							label={facet.label}
							value={labelOf(facet)}
							active={snap.state.filters[facet.key] !== undefined}
							onClear={() => {}}
							{tone}
						/>
					{/each}
					<span class={cn(PILL_CAP, PILL_OFF, 'pe-[13px] ps-2.5')}>
						<span class="size-3.5"></span>{anatomy === 'B' ? t.addFilter : t.filter}
						{#if menuActive > 0}<span class={PILL_COUNT}>{menuActive}</span>{/if}
					</span>
				</div>

				<!-- In the phone form: one button for the sheet (beside the quick row when
				     there is one, see below). -->
				{#if !filterInQuick}{@render filterButton()}{/if}
			{/if}

			{#if (sort && facetsShown) || tools}
				<!-- One group of boxes of one height: the sort (`look="box"`) and
				     the page's actions. A pill in this row is a filter. -->
				<div bind:this={toolsEl} class="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
					{#if sort && facetsShown}
						<div class="list-phone:hidden" data-form-slot="wide">{@render sort('row')}</div>
						<div class="list-wide:hidden" data-form-slot="phone">{@render sort('bar')}</div>
					{/if}
					{#if tools}<div class="flex min-w-0 items-center gap-2 empty:hidden" data-slot="query-row-tools">{@render tools()}</div>{/if}
				</div>
			{/if}
		</div>

		<!-- Outside line 1's wrapper on purpose: in the phone form the SelectionBar is
		     position: fixed, and a hidden ancestor would take it along. -->
		<!-- In the wide form the bar stands in the query row's line (40px, 44 on touch or in a
		     small window), so the rows under it do not move when the mode opens (Δy 0). Over a
		     row of two lines it stands on the first; with `narrowBy="self"` on their middle. -->
		{#if selecting && selectionBar}<div class={['list-wide:flex list-wide:min-h-11 list-wide:items-center list-wide:md:pointer-fine:min-h-10 list-wide:[grid-area:1/1] list-wide:[&>*]:flex-1', bySelf ? 'list-wide:self-center' : 'list-wide:self-start']}>{@render selectionBar()}</div>{/if}
		</div>

		{#each parts.quick as facet, qi (facet.key)}{@render quickRow(facet, qi)}{/each}

		{#if facetsShown && items.length > 0 && anatomy === 'A'}
			<!-- In the wide form the chips (A only: in B every active facet is its own
			     trigger, in C a token). The phone reads the same facts as the
			     ResultLine's summary below. -->
			<div class={cn('list-phone:hidden', inertParts && INERT_LOOK)} inert={inertParts}>
				<!-- The ResultLine under it holds the screen's one reset (form A
				     and B): the band's own would be a second, 37px apart. -->
				<ActiveFilters {items} onRemove={removeItem} onReset={() => query.reset()} form="band" showReset={!showResult || resultForm === 'C'} />
			</div>
		{/if}
		{#if facetsShown && items.length > 0 && (!showResult || resultForm === 'C')}
			<!-- No ResultLine to carry it: the phone's summary stands alone. -->
			<div class={cn('list-wide:hidden', selecting && [FOOT, DOCKED], inertParts && INERT_LOOK)} inert={inertParts}>
				<ActiveFilters {items} onRemove={removeItem} onReset={() => query.reset()} form="summary" onEdit={openSheet} />
			</div>
		{/if}
		{#if showResult}{@render resultLine()}{/if}

		{#if facetsShown}
			<FilterSheet
				{def}
				committed={snap.state}
				isOpen={sheetOpen}
				onclose={closeSheet}
				onApply={(filters) => {
					// Quick facets live outside the sheet; keep theirs.
					const kept = { ...filters };
					for (const f of parts.quick) {
						const v = snap.state.filters[f.key];
						if (v) kept[f.key] = v;
					}
					if (sheet) {
						// The sheet's open state is a history entry: the batch
						// replaces it, so one Back undoes the batch and no dead
						// „sheet closed“ entry is left between. An unchanged batch
						// navigates nowhere, so the sheet closes itself.
						if (!query.setFilters(kept, { replace: true })) closeSheet();
					} else {
						query.setFilters(kept);
						closeSheet();
					}
				}}
				count={countFor ?? ((draft) => query.countFor(draft) ?? null)}
				countsFor={(draft) => query.countsFor(draft) ?? null}
				{counts}
				{options}
				{recent}
				{ctx}
				exclude={def.facets.filter((f) => parts.quick.includes(f) || noOffer.has(f.key)).map((f) => f.key)}
				testId={sheetTestId}
				presentation={sheetPresentation}
			/>
		{/if}
	</div>
{:else if lead || tools}
	<!-- Quiet shows no query, but the line's other tenants stay: the view
	     switch that leads it and the tools that close it (Matrix, Erinnern,
	     ⋯ with „Auswählen“). A Verein of seven still draws its Matrix. -->
	<div
		class={cn('flex min-w-0 flex-col gap-2', className)}
		data-narrow-by={narrowBy()}
		data-slot="query-row"
		data-tier={tier}
	>
		<div
			class={cn('flex min-w-0 flex-wrap items-center gap-2', selecting && selectionBar && 'list-wide:hidden')}
			data-testid="list-query-row"
		>
			{#if lead}{@render lead()}{/if}
			{#if tools}
				<div class="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2">{@render tools()}</div>
			{/if}
		</div>
		{#if selecting && selectionBar}{@render selectionBar()}{/if}
	</div>
{:else if selecting && selectionBar}
	<!-- Quiet shows no query row, but a selection still needs its bar: its
	     count, its commit and its way out. -->
	{@render selectionBar()}
{/if}
