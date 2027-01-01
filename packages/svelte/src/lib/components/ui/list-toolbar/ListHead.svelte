<script lang="ts" module>
	import { nounForms, type ListMessages } from '../list-query/messages.js';
	import type { Component, Snippet } from 'svelte';
	import type { ToolbarAction } from './tiers.js';
	import type { SegmentedOption } from '../segmented-control/index.js';
	import type { ListHeadSelection } from './selection.js';
	import type { QueryRowProps } from '../list-query/QueryRow.svelte';
	import type { SelectAllMatchingProps } from '../list-query/SelectAllMatching.svelte';
	import type { ListQueryParts } from '../list-query/parts.js';

	/**
	 * The list's query: a `createListQuery` controller and what the
	 * QueryRow needs beside it. ListHead keeps its shell (the sticky bar,
	 * `--list-head-h`, SearchMode, the selection mode) and hands row 1 and
	 * the state band to the QueryRow: search, facets, sort, views and the
	 * ResultLine. ListHead owns `sort` and the phone's search placement, so
	 * they are not part of this object; nor is `narrowBy`, which is the head's.
	 */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- ListHead is not generic over the row type; the controller's T only matters to the page.
	export type ListHeadQuery = Omit<QueryRowProps<any>, 'phoneSearch' | 'sort' | 'lead' | 'tools' | 'narrowBy' | 'class'> & {
		/**
		 * The query layer's components (`LIST_QUERY_PARTS` from
		 * `list-query/parts.js`). The page that queries hands them in, so
		 * ListHead itself imports none of the layer and the lists without a
		 * query do not load it.
		 */
		parts: ListQueryParts;
	};


	export interface ListHeadState {
		/** „N von M", when the page can say both. */
		resultCount?: number;
		totalCount?: number;
		/** Removable chips (wide). */
		chips?: Snippet;
		/** One-line reading for the phone band. */
		summaryText?: string;
		/** An extra fact the page owns — Rechnungen adds the filtered sum. */
		sumLabel?: string;
		/** Clears filters, lens AND `?q=`. One meaning: „show me everything". */
		onReset: () => void;
		/** Opens the filter surface from the phone band. */
		onEdit?: () => void;
	}

	/**
	 * The lens switch of a list that has two ways of LOOKING at the same rows —
	 * Liste and Beitrags-Matrix on Mitgliedern, and nothing else in the app.
	 *
	 * It is not a filter and it is not an action, which is why it sits ahead of the
	 * search in row 1 rather than among the tools: everything to its right narrows
	 * the set, and this changes the shape the set is drawn in.
	 *
	 * TWO OPTIONS, TWO SHAPES. In the wide form it is a `SegmentedControl size="row" iconOnly` —
	 * both destinations visible, the current one marked, which is what a 40px rail
	 * is for. In the phone form a segment would spend 80 of 343px in the title bar saying
	 * what one square can say: the toggle shows the glyph of the view you are NOT
	 * in, and its name is where it goes („Zur Beitrags-Matrix wechseln"). With
	 * anything other than exactly two options „the other one" has no meaning, so
	 * the segment is then used at every width instead — a degradation `ListHead`
	 * takes deliberately and `ListHead.test.ts` pins.
	 */
	/**
	 * The native `aria-label`, or the deprecated `ariaLabel` alias until
	 * the next major version. One of the two is required: the type rejects an
	 * object with neither,
	 * as SortButtonProps does.
	 */
	export type LabelOf =
		| { 'aria-label': string; /** @deprecated Use the native `aria-label`. */ ariaLabel?: string }
		| { 'aria-label'?: undefined; /** @deprecated Use the native `aria-label`. */ ariaLabel: string };

	interface ListHeadViewBase {
		options: SegmentedOption[];
		value: string;
		/**
		 * Glyph per option value: the segments show them (an option's own `icon`
		 * wins), and in the phone form the TARGET view's glyph is the toggle.
		 */
		glyphs: Record<string, Component>;
		/** Accessible name of the toggle, per TARGET value („Zur Liste wechseln"). */
		switchLabels: Record<string, string>;
	}
	export type ListHeadView = ListHeadViewBase &
		LabelOf &
		(
			| {
					/** Called with the chosen view (the current name). */
					onValueChange: (value: string) => void;
					/** @deprecated Use `onValueChange`. */
					onChange?: (value: string) => void;
			  }
			| {
					onValueChange?: undefined;
					/** @deprecated Use `onValueChange`. */
					onChange: (value: string) => void;
			  }
		);

	interface ListHeadSearchBase {
		/** The term. Derived from the URL by the page — this is not a store. */
		value: string;
		placeholder: string;
		/** The page's established testid, e.g. `feed-search`. */
		testId: string;
	}
	/** One handler is required: a search field without one is a dead field. */
	export type ListHeadSearch = ListHeadSearchBase &
		LabelOf &
		(
			| {
					/** Called on every keystroke with the field's value (the current name). */
					onValueChange: (value: string) => void;
					/** @deprecated Use `onValueChange`. */
					onInput?: (value: string) => void;
			  }
			| {
					onValueChange?: undefined;
					/** @deprecated Use `onValueChange`. */
					onInput: (value: string) => void;
			  }
		);

	/** The accessible name of a view or search object, whichever name it uses. */
	export function labelOf(o: LabelOf): string {
		return o['aria-label'] ?? o.ariaLabel ?? '';
	}

	export interface ListHeadProps<S extends ListHeadSelection = ListHeadSelection> {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/**
		 * The page's h1, on the title line that sticks while the list scrolls.
		 * Inside an AppShell the top bar shows it once the heading has gone under the bar, but on a
		 * phone not while this head's own line is pinned. Leave it out in a dialog or a second list.
		 * Omit it when the page already has its own header and h1: the head then
		 * renders no heading at all (the page owns its h1) and the rest of the
		 * head lays out as before.
		 */
		title?: string;
		/**
		 * @deprecated Renders nothing. A small capitals label above the
		 * H1 is a kicker, which the type roles ban (`text-kpi-label` never
		 * stands above a heading). The prop stays so a stale
		 * caller still compiles.
		 */
		eyebrow?: string;
		/** One quiet line under the title (the year, a count). */
		meta?: Snippet;
		/**
		 * The one primary action, on the title line in the wide form. In the phone form it stands
		 * where `primaryPlacement` says. Pages whose ⊕ tab already leads the
		 * same route pass nothing (or hide theirs in the phone form).
		 */
		primary?: Snippet;
		/**
		 * Where the primary stands in the phone form (HEADER_ACTION in
		 * toolbar-class.ts): "row", a full-width labelled
		 * button under the title and meta that scrolls away with the page, or
		 * "square", a 44px square on the stuck title line.
		 */
		primaryPlacement?: HeaderAction;
		/** Key figures. Between the hero and row 1 — the Kit owns that order. */
		kpi?: Snippet;
		/**
		 * `rail`: the key figures exist only where the rail docks (≥ 2240),
		 * for a page that shows them in its own column below that (the Inbox's
		 * QueueCockpit beside the list from lg): the rail column then holds the
		 * figures and the facets together, and below the rail nothing of the
		 * slot takes room. Default `always`.
		 */
		kpiFrom?: 'always' | 'rail';
		/** The Liste/Matrix switch. Ahead of the search: it re-shapes, it does not narrow. */
		view?: ListHeadView;
		/**
		 * @deprecated Pass `query`. A plain `?q=` field without
		 * suggestions, facets or a result line; it stays for the
		 * lists that have not moved to `list-query` yet. Ignored when `query`
		 * is set.
		 */
		search?: ListHeadSearch;
		/**
		 * The list query: search with suggestions, facet triggers, the
		 * phone's sheet, views, the ResultLine and, with `rail`, the docked
		 * FacetRail. With it, `search`, `lens`, `filter` and `state` are not
		 * rendered: the query row owns those places.
		 */
		query?: ListHeadQuery;
		/**
		 * Selection mode on a queried list: “Select all 37 results” once
		 * the visible rows are selected (`list-query-select-all-matching`).
		 */
		selectAll?: SelectAllMatchingProps | null;
		/** Exactly one `FilterChips` group: the identity of the list. */
		lens?: Snippet;
		/**
		 * Where the lens sits. `'row'` (default) puts it in row 1 beside the
		 * search; `'own'` gives it a line of its own under the row.
		 *
		 * This is the airbag — „bei lg fällt die Linse in Zeile 2,
		 * nicht die Suche unter 200" — taken because the built server asked for
		 * it, and taken further than the airbag foresaw. Measured on the feed,
		 * whose lens carries the ratified five counted options:
		 *
		 *     1024   row 1 wants 877px and had 720 (the 64px rail leaves
		 *            896, so it fits there now, by 19px)
		 *     1280   the search held a floor of 224 and the chips spilled 169px
		 *     1440   the row is at its cap; with the 1036 cap they spilled
		 *            109px, with the 1136 cap 9px
		 *
		 * The row width caps at 1136 (`min(viewport − 240, 1200) − 64`), so
		 * 1440 and 2560 are the same measurement — from 1280 up there is no
		 * width at which five counted chips, a search field, a filter and a
		 * sort segment share one 40px line. „Give it a line from 2xl" would
		 * have been a number picked to sound like a tier; „it has its own
		 * line" is what the ruler says.
		 *
		 * It is one NODE either way: the lens moves by `order` and `w-full`, not
		 * by a second copy behind a media query, so `filter-chip-*` never stands
		 * in the DOM twice.
		 */
		lensFrom?: 'row' | 'own';
		/**
		 * The filter surface, rendered twice with different placements: `'row'`
		 * for the desktop popover in row 1, `'bar'` for the phone's sheet
		 * trigger in the title bar. The caller renders exactly one carrier per
		 * placement, so the section content is never in the DOM twice. The head
		 * shows the carrier of the form it has and hides the other, by its
		 * form: neither needs a class for that.
		 */
		filter?: Snippet<[placement: 'row' | 'bar']>;
		/** The sort control, rendered per placement as `filter` is: `'row'` in row 1, `'bar'` in the phone's title bar. */
		sort?: Snippet<[placement: 'row' | 'bar']>;
		/** Secondary acts (export, print) as toolbar actions; past the room they fold into one overflow menu. */
		actions?: readonly ToolbarAction[];
		/** Row 2. `null` when nothing is filtered — the row then does not exist. */
		state?: ListHeadState | null;
		/**
		 * Bulk selection. `null` while the mode is off — the bar then does not exist
		 * at all, rather than existing empty.
		 *
		 * Active, it REPLACES row 1 in the wide form (Δy 0: both rows measure 40, so the list
		 * below does not jump when the mode opens). In the phone form it is the sticky
		 * foot, and the title bar becomes „✕ · n ausgewählt · ☑ Alle offenen".
		 *
		 * The window says who draws those three: under 48rem the head, in the title's
		 * place or, in the wide form, in row 1; from 48rem the bar, and the
		 * title stays.
		 *
		 * The lens row survives at both widths. The selection happens INSIDE the
		 * current filter — „Alle offenen" means all the open ones THIS lens is
		 * showing — so hiding the scope would be hiding what the checkbox means.
		 *
		 * ListHead reads the core fields (`ListHeadSelection`) for its phone
		 * head; the whole object goes to `selectionBar`.
		 */
		selection?: S | null;
		/**
		 * The bar the selection docks: the app's component for what a
		 * selection does (book, remind, exempt), given the whole `selection`
		 * object and, on a query list, the step to every match as `scope`.
		 * The reference app's is MemberBulkBar. Without it the mode keeps its
		 * phone head and docks no bar.
		 */
		selectionBar?: Component<S & { scope?: Snippet }>;
		/**
		 * Dock the KPI strip beside the list at ≥ 2240px. The list is a
		 * child of this component, so the dock is one grid rather than a
		 * wrapper the page has to remember to add in the right order.
		 */
		rail?: boolean;
		/** The title bar sticks to the top of the scroller in the phone form. In the wide one it scrolls away, in any shell. */
		sticky?: boolean;
		/**
		 * Where the title line pins inside an AppShell while the head has its phone form: in the wide one it does
		 * not pin at all, in any shell. "under-bar" (default): under the
		 * shell's top bar. "bar": below a 40rem shell (its `railFrom`) in the bar's place, with the title and the tools
		 * on one line; `meta` scrolls away with the page, and a long title is cut while it is pinned.
		 * What the bar holds is then away while the list is scrolled; keyboard focus brings it back.
		 * Without an AppShell, with `sticky={false}` or in a box of its own that scrolls, "bar" does nothing.
		 */
		pinAt?: 'under-bar' | 'bar';
		/**
		 * `"window"` keeps the form the head had before: the phone form in a window under
		 * 48rem, the wide one from there, at any width of the head. What stands inside the head follows it.
		 * @deprecated Drop it; a head answers to its own width.
		 */
		narrowBy?: 'window';
		/** The list itself: rows, empty state, pagination. */
		children: Snippet;
		/** Placed on the head's box. No container name: the head has its own; name one on a box around it. */
		class?: string;
	}

	/**
	 * What a mode takes from the head where it has the title's place: `box` is
	 * away, `rows` folds a band, `words` hides what is folded, `joined` puts the
	 * list's card under the state band that is its head.
	 */
	const FORM = {
		box: 'list-phone:hidden',
		rows: 'list-phone:grid-rows-[0fr]',
		words: 'list-phone:invisible',
		joined: 'list-phone:-mt-4 list-phone:[&>*:first-child]:rounded-t-none'
	};
	/** The same for a selection, whose bar is the window's foot under 48rem only; `line` is the head's own line. */
	const FOOT = {
		// kit-api-allow C-RESP-1: the foot is fixed to the window
		box: 'max-md:list-phone:hidden',
		// kit-api-allow C-RESP-1: the foot is fixed to the window
		rows: 'max-md:list-phone:grid-rows-[0fr]',
		// kit-api-allow C-RESP-1: the foot is fixed to the window
		words: 'max-md:list-phone:invisible',
		// kit-api-allow C-RESP-1: the foot is fixed to the window
		line: 'md:hidden',
		joined:
			// kit-api-allow C-RESP-1: the foot is fixed to the window
			'md:list-phone:-mt-4 md:list-phone:[&>*:first-child]:rounded-t-none'
	};
	/** A docked bar stands under what follows it in the DOM, so that steps aside in the phone's form at every window. */
	const DOCKED = 'list-phone:[[data-list-measure=head]:has([data-slot=selection-dock])_&]:hidden';
	// kit-api-allow C-RESP-1: the foot is fixed to the window
	const PROBE = 'h-px w-px list-wide:w-[2px] md:h-[2px]';
</script>

<script lang="ts" generics="S extends ListHeadSelection = ListHeadSelection">
	/**
	 * ListHead — the ONE owner of a list screen's head.
	 *
	 * It replaces `PageHeader` + `ListToolbar` on every list, and the merge is
	 * the point rather than a tidy-up. Both halves have to know the same two
	 * modes: the phone's search bar REPLACES the title, and the state band is a
	 * head of the list card rather than a line under the toolbar. Split across
	 * two components that is prop threading in both directions plus an effect
	 * that reads what the other one writes — two owners of one state, the shape to avoid.
	 *
	 * Anatomy, top to bottom (desktop, then mobile):
	 *
	 *   wide   Hero  [h1 / meta ................................... Primär 40]
	 *          KPI   tiles
	 *          Row 1 [Suche][Linse][⚲ Filter] ··· [⇅][Aktionen nach Stufe][⋯]
	 *          Row 2 [3 von 7][Chip ✕ …] ······················ Zurücksetzen
	 *
	 *   phone  T 44  [Titel ....................... ◯🔍 ◯⚲ ◯⋯ ▣+]   sticky
	 *          M 20  meta
	 *          K     KPI (compact strip)
	 *          L 44  [Alle][Offen 3][Überfällig 3] →
	 *          S 44  [3 von 7 · Helfer:innen ....... Zurücksetzen]  card head
	 *
	 * TWO FORMS, and the head's own width decides: the phone form under 34rem, else the
	 * wide one (the rule and its variants, `list-phone:` and `list-wide:`, stand in
	 * styles/list-variants.css). A narrow column of a laptop has the phone form, a
	 * small tablet the wide one. The root is the
	 * container, so what changes stands inside it, and its box has to be
	 * given its width from outside. A container of this kind contains the inline
	 * size only: the foot of a selection stays fixed to the window. (Before
	 * Chrome 129, Firefox 133 and Safari 18.4 any query container held a fixed
	 * box, the app shell's own included.) The query row asks the same container
	 * and not itself, so the title bar and the row never both hold the search,
	 * nor neither. Script follows the same answer (phone-form.ts) for what only
	 * script can do. Heights follow the window and the pointer.
	 *
	 * THE ORDER IS THE KIT'S, not the page's. Hero → KPI → toolbar → list holds
	 * for every consumer because it is written here once; the three booking
	 * lists used to put their toolbar between the hero and the KPI strip and
	 * nothing but habit kept the other six from drifting the same way.
	 *
	 * Not here, and deliberately: `view` (the Liste/Matrix segment) and
	 * `selection` (the bulk bar). Both exist on Mitgliedern only, both sit in
	 * files another change rewrites, and PR B does not touch a Mitglieder file. A1
	 * adds them to this component — the two slots are named in the spec's API
	 * sketch and nothing here forecloses them.
	 *
	 * Nor a back line: every list this owns is a top-level route. `PageHeader`
	 * keeps `backHref` for the detail routes that have a parent, and adding a
	 * second, untested copy of it here for nobody is how two back affordances
	 * drifted apart the first time.
	 */
	import { flushSync, onMount, untrack } from 'svelte';
	import { useAurora } from '../_shared/aurora-context.js';
	import { popEntry } from '../overlay/traversal.js';
	import Search from '@lucide/svelte/icons/search';
	import { Button } from '../button/index.js';
	import { SegmentedControl } from '../segmented-control/index.js';
	import { CONTROL_ROW_SCOPE } from '../_shared/control-size.js';
	import X from '@lucide/svelte/icons/x';
	import { Checkbox } from '../checkbox/index.js';
	import ListStateLine from './ListStateLine.svelte';
	import SearchMode from './SearchMode.svelte';
	import { allOpenMixed } from './selection.js';
	import { activeFilterItems, formatCount, formatListAmount } from '../list-query/labels.js';
	import { useListFormat } from '../list-query/use-list-format.js';
	import { closeRouterFlag } from '../bottom-sheet/legacy.js';
	import ToolbarActions from './ToolbarActions.svelte';
	import ToolbarOverflow from './ToolbarOverflow.svelte';
	import { HEADER_ACTION, TOOLBAR_CONTROL, type HeaderAction } from './toolbar-class.js';
	import { overflowClass } from './tiers.js'; import '../_shared/list-measure.css'; // the cap, --au-list-max-width
	import '../_shared/list-forms.css'; // the root as a container, the carriers of a form
	import { useNarrowBy } from '../_shared/narrow-by.js';
	import { watchBarPlace } from './bar-place.js';
	import { watchPhoneForm } from './phone-form.js';
	import { readPageAnchor } from '../_shared/page-anchor.js';
	import { stickyLine } from '../_shared/sticky-line.js';
	import { handPageTitle, type PageTitleClaim } from '../_shared/page-title.js';
	import { acceptSuggestion, deadFacets, offersChoice, rowFacets } from '../list-query/row-model.js';
	import { atLeast } from '../list-query/tier.js';
	import { handOffFocus } from '../_shared/hand-off-focus.js';
	import { FILTER_ROW } from '../list-query/knobs.js';
	import { SUGGEST_MAX_PHONE } from '../list-query/suggest.js';
	import type { ListQuerySnapshot } from '../list-query/controller.js';

	let {
		title,
		eyebrow: _eyebrow,
		meta,
		primary,
		primaryPlacement = HEADER_ACTION,
		kpi,
		kpiFrom = 'always',
		view,
		search: searchProp,
		query,
		selectAll = null,
		lens: lensProp,
		lensFrom = 'row',
		filter: filterProp,
		sort,
		actions = [],
		// The external prop is `state`; the local binding is renamed because a
		// variable called `state` turns every `$state(...)` in this file into
		// store-auto-subscription syntax (`$store`). The reference app's filter bar hit the same
		// wall with the same name.
		state: stateProp = null,
		selection = null,
		selectionBar: SelectionBar,
		rail: railProp = false,
		sticky = true,
		pinAt = 'under-bar',
		narrowBy: ownNarrowBy,
		children,
		class: className,
		messages: ownMessages,
	}: ListHeadProps<S> = $props();
	const narrowBy = useNarrowBy(() => ownNarrowBy);
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;

	/** Shallow history state for the phone's sheets and search mode. */
	const { router } = useAurora();

	// Docked rail: the page asks for it (`rail`), or the shell
	// composes every list with a KPI strip that way (ultrawide "rail").
	const anchor = readPageAnchor();
	const rail = $derived(railProp || (anchor() === 'rail' && !!kpi) || !!query?.rail);

	// ── the list query ──────────────────────────────────────────────
	// With `query` the query row owns search, lens, filter and the state
	// band; the old props are read only without it (deprecated aliases).
	const search = $derived(query ? undefined : searchProp);
	const lens = $derived(query ? undefined : lensProp);
	const filter = $derived(query ? undefined : filterProp);
	const listState = $derived(query ? null : stateProp);

	// The layer's components come with the query (`parts`), never from an
	// import here: a list without a query loads none of them.
	const QueryRow = $derived(query?.parts.QueryRow);
	const SearchField = $derived(query?.parts.SearchField);
	const FacetRail = $derived(query?.parts.FacetRail);
	const SelectAllMatching = $derived(query?.parts.SelectAllMatching);
	/** What the QueryRow takes: the query without its parts. */
	const rowQuery = $derived.by(() => {
		if (!query) return null;
		const { parts: _parts, ...rest } = query;
		return rest;
	});

	let qsnap = $state.raw<ListQuerySnapshot<unknown> | null>(untrack(() => query?.query.get() ?? null));
	$effect(() => {
		const q = query?.query;
		if (!q) return;
		return q.subscribe((v) => (qsnap = v));
	});
	const querySearch = $derived(!!qsnap && atLeast(qsnap.tier, 'search'));
	/** What the query narrows to, in words, for „Alle 375 Treffer für … sind ausgewählt“. */
	const queryScope = $derived(
		qsnap
			? activeFilterItems(qsnap.def, qsnap.state, query?.options ?? {}, { includeSearch: true, format: lf })
					.map((i) => i.full)
					.join(' · ') || undefined
			: undefined
	);
	const queryLabel = $derived(qsnap ? t.searchList(nounForms(qsnap.def.noun)) : '');

	/**
	 * Every match is selected when the host says so, and also when every
	 * match is on screen and ticked: five of five is „all“, never mixed.
	 */
	const everyMatch = $derived(
		!!selectAll && (selectAll.allMatching || (selectAll.total > 0 && selectAll.selected >= selectAll.total))
	);
	/**
	 * On a query list ONE control owns „all“: the bar's box becomes „Alle
	 * 375 Treffer“ (checked for every match, mixed for some), and the
	 * SelectAllMatching beside it only announces. Two controls with the same
	 * result („Alle offenen (2026)“ and „Alle 375 Treffer auswählen“) made a
	 * treasurer work out whether they differ before a bulk payment. The filters already say which ones („Offen“), so
	 * the box says how many.
	 */
	const barSelection = $derived.by(() => {
		if (!selection || !query || !selectAll) return selection;
		const all = selectAll;
		const every = everyMatch;
		// Zero matches leave nothing to take.
		return {
			...selection,
			allOpenLabel: t.allHits({ n: all.total, count: formatCount(all.total, lf.locale) }),
			allOpenChecked: every,
			allOpenIndeterminate: !every && all.selected > 0,
			allOpenDisabled: selection.allOpenDisabled || all.total === 0,
			onToggleAllOpen: () => (every ? all.onClear() : all.onSelectAll())
		};
	});

	/**
	 * The phone's title bar sticks over the list: a control that takes focus
	 * by Shift+Tab must scroll clear of it, not under it (WCAG 2.4.11). While the bar sticks (in the phone form) its scroller gets a
	 * `scroll-padding-top` down to the bar's lower edge, and its own value back after.
	 */
	$effect(() => {
		void stickyBox; // the box may change on resize, and the scroller with it
		if (!phone || !stickNow || !sentinel || barHeight <= 0 || typeof window === 'undefined') return;
		const scroller = scrollerOf(sentinel);
		const prev = scroller.style.scrollPaddingTop;
		const h = barHeight;
		// In the bar's place the root's inset is not what covers this line: the measured edge is.
		const page = scroller === document.documentElement ? 'var(--au-app-shell-inset-top, 0px)' : '0px';
		const top = takesBar ? `${pinTop}px` : page;
		scroller.style.scrollPaddingTop = `calc(${top} + ${h + 8}px)`;
		return () => {
			scroller.style.scrollPaddingTop = prev;
		};
	});

	/**
	 * The box the bar sticks in, null for the page. `overflow: hidden` makes one
	 * too (a rounded card, a dialog's body), though nobody scrolls it.
	 */
	function stickyBoxOf(el: HTMLElement): HTMLElement | null {
		for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
			if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) return p;
		}
		return null;
	}

	/** The nearest scrolling ancestor (AdminShell's <main>), else the page. */
	function scrollerOf(el: HTMLElement): HTMLElement {
		for (let p = el.parentElement; p; p = p.parentElement) {
			const oy = getComputedStyle(p).overflowY;
			if (oy === 'auto' || oy === 'scroll') return p;
		}
		return document.documentElement;
	}

	/**
	 * In a phone's window the selection's foot is `fixed` over the list's end:
	 * the list reserves the foot's measured height under its last row while the
	 * mode runs, so the last rows scroll clear of it and their boxes can be
	 * reached and unticked (WCAG 2.4.11). From a 48rem window it reserves nothing.
	 */
	let rootEl = $state<HTMLElement | null>(null);
	let footH = $state(0);
	const selecting = $derived(!!selection);
	/**
	 * Whether the bar is docked: the state band is away then (DOCKED), so the list's
	 * card keeps its top corners. Asked here, because a `:has()` rule on the list's
	 * first child, which has no name, would restyle the whole list with every change.
	 * Asked once when a selection starts or ends and when the head's or the window's
	 * form changes: a bar that docks later, while the selection runs, is not seen, and
	 * the card keeps the corners it had.
	 */
	let docked = $state(false);
	$effect(() => {
		void [handheld, phone];
		docked = selecting && !!rootEl?.querySelector('[data-slot="selection-dock"]');
	});
	$effect(() => {
		if (!selecting || !handheld || !rootEl || typeof ResizeObserver === 'undefined') return;
		const bar = rootEl.querySelector<HTMLElement>('[data-slot="sticky-action-bar"]');
		if (!bar) return;
		const read = () => {
			footH = getComputedStyle(bar).position === 'fixed' ? Math.round(bar.getBoundingClientRect().height) : 0;
		};
		const ro = new ResizeObserver(read);
		ro.observe(bar);
		window.addEventListener('resize', read);
		read();
		return () => {
			ro.disconnect();
			window.removeEventListener('resize', read);
			footH = 0;
		};
	});
	const railFacets = $derived(
		qsnap && query?.rail && atLeast(qsnap.tier, 'facets')
			? (() => {
					// The rail holds what the row holds: no facet with nothing to
					// give in the quick row's scope.
					const parts = rowFacets(
						qsnap.def,
						qsnap.state,
						query.anatomy ?? FILTER_ROW,
						query.options,
						deadFacets(qsnap.def, qsnap.state, qsnap.scopeCounts)
					);
					return [...parts.inline, ...parts.menu];
				})()
			: []
	);
	/** What the phone's search must not suggest: as the row's (dead, or no choice). */
	const phoneNoOffer = $derived.by(() => {
		const snap = qsnap;
		if (!snap || !query) return undefined;
		const dead = deadFacets(snap.def, snap.state, snap.scopeCounts);
		return new Set(
			snap.def.facets.filter((f) => dead.has(f.key) || !offersChoice(f, snap.state, query.options)).map((f) => f.key)
		);
	});
	let queryInput = $state<HTMLInputElement | null>(null);

	/** The search's change handler: the name, else the old alias. */
	function searchInput(value: string): void {
		(search?.onValueChange ?? search?.onInput)?.(value);
	}

	/**
	 * The head's form for script; the server and the first paint have the
	 * stylesheet's alone. `true` until the head has been measured, so a phone
	 * opened on `?q=` gets its field from the server.
	 */
	let phone = $state(true);
	let formProbe = $state<HTMLElement | null>(null);
	/**
	 * Whether the window is under 48rem. The WINDOW alone says who draws a
	 * selection's exit, count and select-all: under 48rem the head, because the bar
	 * is the window's foot; from there the bar. Where the head draws them is its
	 * form's: the title's place in the phone form, line 1's in the wide one.
	 */
	let handheld = $state(true);
	/** Until script has measured, both places are there and the stylesheet shows the right one; then one is. */
	let measured = $state(false);
	/** The one search field that is drawn: the row's in the wide form, the title bar's in the phone's. */
	const searchFieldOf = (inBar: boolean) =>
		rootEl?.querySelector<HTMLInputElement>(
			inBar
				? '[data-testid="list-head-search-bar"] input'
				: '[data-slot="toolbar-row"] [data-slot="search-field"] input, [data-slot="toolbar-row-find"] input'
		);
	onMount(() => {
		if (!formProbe) return;
		return watchPhoneForm(formProbe, (now, foot) => {
			handheld = foot;
			const first = !measured;
			measured = true;
			if (now === phone) return;
			// A box that grows or shrinks past 34rem under a person who types: the
			// other form's field takes over, with the caret where it was.
			const field = first ? null : searchFieldOf(phone);
			const typing = !!field && document.activeElement === field;
			const caret = typing ? [field.selectionStart, field.selectionEnd] : null;
			// So does the other place's exit or select-all, for the one that has the focus.
			const held = first ? null : heldInSelectionHead();
			if (typing && now) searchRequested = true;
			phone = now;
			if (!typing && !held) return;
			flushSync();
			if (held) return rootEl?.querySelector<HTMLElement>(held)?.focus({ preventScroll: true });
			const next = searchFieldOf(now);
			next?.focus({ preventScroll: true });
			if (caret) next?.setSelectionRange(caret[0]!, caret[1]!);
		});
	});
	/** The control of the head's selection line that has the focus, as a selector. */
	function heldInSelectionHead(): string | null {
		const id = document.activeElement?.closest('[data-slot="selection-head"] [data-testid]')?.getAttribute('data-testid');
		return id && rootEl?.contains(document.activeElement) ? `[data-slot="selection-head"] [data-testid="${id}"]` : null;
	}

	/**
	 * Search is a MODE in the phone form. It is open while the user asked for it OR
	 * while a term is active — arriving on `?q=hub` from a link must show the
	 * field that explains why the list is short, not a title bar that hides it.
	 */
	let searchRequested = $state(false);
	let searchBar = $state<ReturnType<typeof SearchMode> | null>(null);
	/**
	 * The phone's filter sheet keeps its open state in history (shallow
	 * routing, like the ⋯ and sort sheets): Back closes the sheet instead of
	 * leaving the list, and an applied batch replaces that entry.
	 */
	const querySheet = {
		isOpen: () => router.state.listQuerySheet === true,
		open: () => router.pushState('', { ...router.state, listQuerySheet: true }),
		// Back over the sheet's own entry, as SortButton and ToolbarOverflow
		// close theirs: rewriting it left a dead „sheet closed“ entry, so the
		// first Back after a dismiss did nothing. Until the router has added
		// that entry, Back would leave the page.
		close: () => {
			if (router.state.listQuerySheet !== true) return;
			closeRouterFlag(router, 'listQuerySheet');
		}
	};

	const searchOpen = $derived(
		query
			? querySearch && (searchRequested || (qsnap?.draft ?? '') !== '')
			: !!search && (searchRequested || search.value !== '')
	);

	/**
	 * Both modes fold the same two bands away. The meta and the KPI strip are
	 * context for a list you are READING; in search and in selection the question
	 * has narrowed to one row at a time. Folding them is what buys the phone the
	 * ~90px that puts the first card back above the fold.
	 *
	 * They fold where the mode takes the title's line: a search in the phone's
	 * form, a selection there too, but only in a window under 48rem (see
	 * `handheld`). The stylesheet says it, so the first paint is right.
	 */
	const fold = $derived(selection ? FOOT : searchOpen ? FORM : null);
	const folded = $derived(selection ? handheld : searchOpen);

	/**
	 * The phone's search mode is a history entry of its own (query lists):
	 * Back closes the mode instead of leaving the list (Back from „Em“ went to /app). Typing rewrites that entry (the controller's shallow
	 * replace) and keeps its place in history, so Back from a typed search
	 * comes back to the list as it was before the mode, with no search.
	 */
	let searchEntry: number | null = null;
	const historyIndex = () => router.historyIndex();
	$effect(() => {
		if (!query) return;
		const onPop = () => {
			// Any step through history while the mode is open closes it; the
			// controller reads the entry's question (no search) itself.
			if (searchEntry === null) return;
			searchEntry = null;
			searchRequested = false;
		};
		window.addEventListener('popstate', onPop);
		return () => window.removeEventListener('popstate', onPop);
	});

	function openSearch(): void {
		if (query && searchEntry === null) {
			router.pushState('', { ...router.state, listQuerySearch: true });
			searchEntry = historyIndex();
		}
		searchRequested = true;
		// `flushSync` mounts the field NOW, inside the click handler: iOS raises the
		// keyboard only for a focus of the user's gesture, and `await tick()` is too late.
		// A line that sticks is in view, but above the scroll padding it sets itself: to
		// "reveal" a focus in it the browser would scroll the list back to its start.
		flushSync();
		// WebKit reveals a field focused straight after it was mounted all the same: the place is read
		// before (which lays the field out) and put back after.
		const scroller = stickNow ? (stickyBox ?? document.scrollingElement) : null;
		const place = scroller?.scrollTop ?? 0;
		if (query) queryInput?.focus({ preventScroll: stickNow });
		else searchBar?.focus({ preventScroll: stickNow });
		if (scroller) scroller.scrollTop = place;
	}

	/** The title bar's search button: where focus returns when the mode closes. */
	let searchButton = $state<HTMLButtonElement | null>(null);

	function cancelSearch(): void {
		// Still on the mode's own entry (typing rewrote it in place): Back is
		// the way out, and leaves no dead entry behind.
		if (query && searchEntry !== null && historyIndex() === searchEntry) {
			searchEntry = null;
			searchRequested = false;
			popEntry(router);
			flushSync();
			searchButton?.focus({ preventScroll: stickNow });
			return;
		}
		searchEntry = null;
		searchRequested = false;
		if (query) {
			query.query.setDraft('');
			query.query.flushSearch();
		} else searchInput('');
		// The field unmounts under the focus: mount the title bar again now and
		// hand focus back to the button that opened the mode (WCAG 2.4.3).
		flushSync();
		searchButton?.focus({ preventScroll: stickNow });
	}

	/**
	 * Does the title bar currently stick? Purely cosmetic: the opaque fill and
	 * the fade are the answer to „this bar is over content now", and painting
	 * them at rest puts a divider under a title that has nothing above it.
	 *
	 * A 1px sentinel above the bar and an IntersectionObserver — no scroll
	 * handler, no `getBoundingClientRect` per frame. This is a STATE
	 * observation, not a runtime layout measurement, which stays ruled out (mask, tiers
	 * and overflow stay static classes).
	 *
	 * The observer's root is the box the bar sticks in, less its padding and what
	 * is pinned over its top (`--list-head-top`), so the sentinel leaves it at the moment
	 * the bar comes to rest under an app shell's bar. Against the window it
	 * stayed „intersecting" behind that bar, and the fill arrived late or never.
	 */
	let sentinel = $state<HTMLElement | null>(null);
	let stuck = $state(false);
	/**
	 * The box the head sticks in when that is not the page: the shell's bar is
	 * not over it, so nothing of its height is kept free there. The server
	 * assumes the page.
	 */
	let stickyBox = $state.raw<HTMLElement | null>(null);
	/** What the shell has pinned over the head, in px: the sentinel's scroll margin carries it. */
	let pinTop = $state(0);
	/** The padding of the box the head sticks in: a sticky `top` counts from inside it. */
	let boxPad = $state(0);
	onMount(() => {
		// Asked again on resize: a pane may scroll by itself from a wider window only.
		const read = () => (stickyBox = sentinel && stickyBoxOf(sentinel));
		read();
		window.addEventListener('resize', read);
		return () => window.removeEventListener('resize', read);
	});
	$effect(() => {
		const el = sentinel;
		const box = stickyBox;
		void takesBar; // the shell moves the edge with it
		if (!el) return;
		const read = () => {
			pinTop = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
			boxPad = box ? stickyLine(el, 'top', box) : 0;
		};
		read();
		// The shell writes its measured inset on the root element: a banner that comes or goes.
		const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(read);
		mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
		window.addEventListener('resize', read);
		return () => {
			mo?.disconnect();
			window.removeEventListener('resize', read);
		};
	});
	// Where a head of the list below may pin (a MonthGroup's, EntityList's
	// columns), published as --list-head-h: under the shell's bar at every
	// width, and under this bar too where it sticks (in the phone form).
	let barHeight = $state(0);
	/**
	 * The phone's fixed chrome, the sticky title bar and the selection's
	 * foot together, may take at most 40 % of the window under the shell's bar; past that the bar
	 * scrolls with the page like any heading. At 200 % text the selection
	 * head and foot took two thirds of an 844px phone; WCAG 1.4.10
	 * advises against sticky chrome that eats the reflowed viewport. At
	 * normal text it is a 44 to 60px bar over a 121px foot, and it sticks.
	 */
	let viewH = $state(0);
	onMount(() => {
		const read = () => (viewH = window.innerHeight);
		read();
		window.addEventListener('resize', read);
		return () => window.removeEventListener('resize', read);
	});
	/*
	 * The line in the place of the shell's top bar (pinAt="bar"). `barLine` is
	 * that place's height, 0 while there is none: then nothing below differs
	 * from "under-bar". Whether it is too tall is asked of its height at rest
	 * and of the room under the bar, neither of which changes with the answer:
	 * the shell moves its inset as soon as the line takes the place.
	 */
	let barPlace = $state(0);
	let underBar = $state(0);
	$effect(() => {
		const scope = rootEl;
		if (pinAt !== 'bar' || !sticky || !scope) return;
		const stop = watchBarPlace(scope, stickyBox, (place) => {
			barPlace = place?.line ?? 0;
			underBar = place?.under ?? 0;
		});
		return () => {
			stop();
			barPlace = 0;
		};
	});
	/**
	 * Whether the line has anything to show. A selection hides the tools, and draws its own
	 * controls here only where the bar is the window's foot.
	 */
	const filled = $derived.by(() => !!title || (!!primary && !primaryRow) || (selection ? handheld : hasTools));
	/** An empty line would only hide the bar. */
	const barLine = $derived(phone && filled ? barPlace : 0);
	/** Nor does an empty line pin over the rows. At rest the meta alone is worth it, under a selection's empty room it is not. */
	const pins = $derived(sticky && (filled || (!!meta && !selection)));
	let barEl = $state<HTMLElement | null>(null);
	let barWidth = $state(0);
	/** The gap under the hero, 1rem tall in the phone form: its box says when the text size changes. */
	let gap = $state<DOMRectReadOnly>();
	/** The box of the tools and the square primary: one that arrives late may send them to a line of their own. */
	let tools = $state<DOMRectReadOnly>();
	/**
	 * What the title line's height before the cut hangs on. The cut itself changes none of it: the title gives
	 * way before the tools do, so their box is the same either way.
	 */
	const restFor = $derived(`${barWidth} ${barLine} ${gap?.height} ${tools?.width}x${tools?.height} ${title}`);
	/** That height, px, and what it was measured for. Search and selection are one height, pinned or not. */
	let rest = $state.raw<{ for: string; px: number } | null>(null);
	/** Its height once cut, px: the bar's, until it has been measured. */
	let cutHeight = $state(0);
	const stickNow = $derived(
		pins &&
			!(
				viewH > 0 &&
				(barLine ? Math.max(barHeight, folded ? 0 : (rest?.px ?? 0), barLine) : barHeight) + footH >
					(viewH - (barLine ? underBar : pinTop)) * 0.4
			)
	);
	const takesBar = $derived(stickNow && barLine > 0);
	/**
	 * Pinned there the title keeps to one line and gives way before the tools do. A title that comes for the
	 * first time in a pinned line, out of a search, is drawn whole and measured first, before anything is painted,
	 * and again after a turn of the phone, another text size, another title or another tool.
	 */
	const cut = $derived(takesBar && stuck && !folded && rest?.for === restFor);
	$effect(() => {
		void barHeight;
		const now = restFor;
		if (!barLine || folded || !barEl) return;
		if (cut) cutHeight = barEl.clientHeight;
		else rest = { for: now, px: barEl.clientHeight };
	});
	/**
	 * What the cut line gives up stays as room under it, in the same step: a page shorter for a moment would
	 * lose its place at the end of a short list.
	 */
	const heldRoom = $derived(cut ? Math.max(0, (rest?.px ?? 0) - (cutHeight || barLine)) : 0);
	$effect(() => {
		if (!sentinel || typeof IntersectionObserver === 'undefined') return;
		const io = new IntersectionObserver(([entry]) => (stuck = !entry!.isIntersecting), {
			root: stickyBox ?? document,
			rootMargin: `${-(pinTop + boxPad)}px 0px 0px 0px`
		});
		io.observe(sentinel);
		return () => io.disconnect();
	});

	/*
	 * The shell's bar names the list once this heading has gone under it, as it
	 * does for PageHeader's. In the phone form this head names it itself while its line is
	 * pinned, and in search and selection the line is about something else: then
	 * the bar has no title, not even with `titleInBar="always"`.
	 */
	const handTitle = handPageTitle();
	let heading = $state<HTMLElement | null>(null);
	const namesItself = $derived(phone && ((stickNow && stuck) || folded));
	let claim: PageTitleClaim | undefined;
	$effect(() => {
		if (!handTitle || !heading) return;
		claim = handTitle(heading, untrack(() => title ?? ''));
		return () => {
			claim?.leave();
			claim = undefined;
		};
	});
	$effect(() => {
		const words = title ?? '';
		claim?.rename(words);
	});
	$effect(() => {
		void heading; // a new heading is a new claim
		const held = namesItself;
		claim?.hold(held);
	});

	const hasTools = $derived(
		!!search || querySearch || !!filter || !!sort || overflowClass(actions) !== null
	);
	const hasRow1 = $derived(
		!!view || !!search || !!lens || !!filter || !!sort || actions.length > 0
	);
	/** The phone's live count beside the term: what the search answers so far. */
	const overflowLabel = $derived(title ? t.moreActions(title) : t.moreActionsUntitled);

	/**
	 * The phone's view toggle needs another option to point AT, and that only
	 * exists for exactly two. With three, a single square would have to pick a
	 * winner among the two it is not showing, so the segment renders at every
	 * width instead — the degradation is deliberate and pinned.
	 */
	const switchTarget = $derived(
		view && view.options.length === 2
			? (view.options.find((o) => o.value !== view.value) ?? null)
			: null
	);

	/** The switch shows glyphs alone, so an option without its own `icon` gets the view's glyph. */
	const viewOptions = $derived(
		view?.options.map((o) => (o.icon || !view.glyphs[o.value] ? o : { ...o, icon: viewGlyph })) ?? []
	);

	/** The primary on a line of its own in the phone form (header-action "row"). */
	const primaryRow = $derived(!!primary && primaryPlacement === 'row');
</script>

<div
	bind:this={rootEl}
	data-testid="list-head-scope" data-list-measure="head" data-narrow-by={narrowBy()}
	class={[
		'flex min-w-0 flex-col',
		'[--list-head-h:var(--list-head-top)]',
		stickyBox && !barLine ? '[--list-head-top:0px]' : '[--list-head-top:var(--au-app-shell-inset-top,0px)]',
		className
	]}
	style:--list-head-bar-h={phone && stickNow && barHeight ? `${barHeight}px` : undefined}
	style:--list-head-air={barLine ? `max(0px, (${barLine}px - 2.75rem) / 2)` : undefined}
	data-has-state={listState ? 'true' : undefined}
>
	<!--
		THE HERO IS `display: contents` IN THE PHONE FORM, AND THAT IS THE STICKY.

		A `position: sticky` element only sticks inside its containing block, and
		this `<header>` is 81px tall — sentinel, bar, spacer. So the bar stuck to
		the top of an 81px box and scrolled away with it: measured at `y −104`
		after `main.scrollTop = 200`, while the sentinel still reported
		`data-stuck` and painted glass on a bar that was already gone. Ruling 22
		says the title bar sticks; it did not.

		`contents` takes the header out of the box tree in the phone form, so the bar's
		containing block becomes `list-head-scope`, which is as tall as the page.
		In the wide form it is an ordinary flex column again — the desktop hero has no
		sticky and wants a real box. The header keeps its landmark role either
		way; `list-head` names the BAR, which is what the spec means by
		„T / Kopf-Container" and what a test wants to measure.
	-->
	<!--
		With the primary on a row of its own in the phone form ("row"), the primary is a
		sibling of the bar, not a part of it: in the phone form the header is `contents`,
		so it stands under the bar and scrolls away while the bar sticks; in the wide form
		the header is a two-column grid and the primary takes the bar's right
		column, centred on title and meta, exactly where "square" puts it.
	-->
	<header
		data-slot="list-head-hero"
		class={[
			'contents',
			primaryRow
				? 'list-wide:grid list-wide:min-w-0 list-wide:grid-cols-[minmax(0,1fr)_auto] list-wide:gap-x-4'
				: 'list-wide:flex list-wide:min-w-0 list-wide:flex-col'
		]}
	>

		<!-- The sentinel that tells the bar whether it is over content. -->
		<div
			bind:this={sentinel}
			aria-hidden="true"
			class={[
				'h-px w-full shrink-0 scroll-mt-(--list-head-top) list-wide:col-span-2',
				// The taller line reaches up into the page's room: the title stays where it was.
				barLine > 0 && '-mt-(--list-head-air)'
			]}
		>
			<!-- Two pixels wide in the wide form, two high from a 48rem window, else one: what script reads (phone-form.ts). -->
			<div bind:this={formProbe} class={PROBE}></div>
		</div>

		<div
			data-testid="list-head"
			data-slot="list-head-bar"
			bind:this={barEl}
			bind:clientHeight={barHeight}
			bind:clientWidth={barWidth}
			data-stuck={phone && stickNow && stuck ? 'true' : undefined}
			data-takes-bar={takesBar ? '' : undefined}
			style:margin-block-end={heldRoom ? `${heldRoom}px` : undefined}
			class={[
				'list-head-bar flex min-w-0 flex-col list-wide:col-start-1',
				// z-30, and the scale says why. The shell
				// reads: 10 in-card affordances · 20 a card's own controls, above
				// its `absolute inset-0` link · 30 shell chrome that STICKS
				// (Topbar, MemberShell) · 40 fixed bars (tab bar, action foot) ·
				// 50 overlays. At z-20 this bar tied with the card kebabs
				// (`EntityRow` and the old phone invoice card) and lost to them on DOM
				// order — a tap on the middle of `new-invoice` hit
				// `invoice-card-kebab` while the bar was stuck. It is sticking
				// shell chrome, so it belongs on the Topbar's tier, not the
				// cards'.
				// The page's own gutter, never past the window. A narrow column of a wide window has
				// neighbours there instead of a gutter: the line is as wide as the column. In the place of the
				// shell's bar it is as wide as the bar in any window: a shell that narrow has one column.
				sticky &&
					(barLine
						? 'list-phone:-mx-[var(--au-page-pad,var(--page-pad,1rem))] list-phone:px-[var(--au-page-pad,var(--page-pad,1rem))]'
						: 'max-md:list-phone:-mx-[var(--au-page-pad,var(--page-pad,1rem))] max-md:list-phone:px-[var(--au-page-pad,var(--page-pad,1rem))]'),
				stickNow && 'list-phone:sticky list-phone:top-(--list-head-top) list-phone:z-30',
				// Pinned chrome in the phone form: opaque, no line, no blur. The 1px edge is
				// reserved at rest (transparent), so sticking moves no row by a
				// pixel, and `data-aurora-pinned="line"` draws its line on it; the rows fade into the bar while they run beneath it.
				stickNow && (barLine ? 'pinned-fade-below' : 'list-phone:border-b border-transparent list-phone:pinned-fade-below [--_pinned-border:1px]'),
				// An empty line keeps that 1px: the rows stay where they are when a selection empties it.
				sticky && !pins && 'list-phone:border-b border-transparent',
				// As tall as the shell's bar, its content on the middle of that height.
				barLine > 0 && 'justify-center py-(--list-head-air)',
				phone && stickNow && stuck && 'list-phone:chrome-pinned',
				// The room the scroller keeps free for this line (scroll-padding) is where its controls stand: to reveal
				// one that Tab reaches, the browser would scroll the list back. Their reveal box lies below that room.
				stickNow && stuck && phone && '[&_:is(a,button,input,select,textarea,summary,[tabindex])]:[scroll-margin-block:calc(-1*(var(--list-head-bar-h)+8px))_calc(var(--list-head-bar-h)+8px)]'
			]}
		>
			{#if selection}
				<!-- Here for the phone's form, in line 1 of a wide head (`selectionStand`),
				     and nowhere from a 48rem window (`handheld`). -->
				{#if handheld && (phone || !measured)}<div class={['flex list-wide:hidden', FOOT.line]}>{@render selectionHead()}</div>{/if}
			{:else if searchOpen && phone && query && qsnap && SearchField}
				<!-- Mounted in the phone's form only: in the wide one it would be a second
				     field built on the first keystroke (its own suggestions, its own
				     measure), paid for on every list that types. -->
				<!-- The query's SearchMode: the same field as the desk's, with its
				     suggestions (five on a phone) and the live count, in the bar. -->
				<!-- Wraps only at large text on a narrow phone: „Abbrechen“ then
				     takes a line under the field instead of pushing its clear
				     button out (320 at 200 %). The field's basis is
				     9rem, so a 320 phone at 100 % keeps both on one line (12rem sent „Abbrechen“ under the field there). -->
				<div class="list-wide:hidden flex min-h-11 w-full flex-wrap items-center gap-x-2" data-testid="list-head-search-bar">
					<SearchField
						bind:ref={queryInput}
						class="min-w-0 flex-[1_1_9rem]"
						def={qsnap.def}
						value={qsnap.draft}
						onValueChange={(v) => query.query.setDraft(v)}
						onSubmit={() => query.query.flushSearch()}
						onAccept={(s) => {
							acceptSuggestion(query.query, s, query.onOpen);
							// A filter taken from the field (an amount from „>100“) keeps the
							// mode: the question goes on, its chip under the field, until
							// Abbrechen or Back (the head re-expanded and the list jumped 104 px). Opening a record leaves the list anyway.
							if (s.kind === 'open') searchRequested = false;
						}}
						suggestOptions={{
							options: query.options,
							resolveId: query.resolveId,
							exclude: phoneNoOffer,
							scopeCounts: qsnap.scopeCounts
						}}
						ctx={query.ctx}
						queryState={qsnap.state}
						pending={qsnap.pending}
						matches={qsnap.pending ? 'pending' : qsnap.result.total}
						maxSuggestions={SUGGEST_MAX_PHONE}
						shortcut={false}
						label={query.searchLabel}
						inputTestId="list-head-search-input"
						clearTestId="list-head-search-clear"
						onEscapeEmpty={cancelSearch}
					/>
					<button
						type="button"
						data-testid="list-head-search-cancel"
						onclick={cancelSearch}
						class="flex h-11 shrink-0 items-center rounded-control px-2 text-sm font-medium text-primary-text focus-visible:focus-ring"
					>
						{t.cancel}
					</button>
				</div>
			{:else if searchOpen && !query}
				<!-- The bar IS the search field while the mode is on (Δy 0). -->
				<div class="list-wide:hidden">
					<SearchMode
						bind:this={searchBar}
						value={search!.value}
						placeholder={search!.placeholder}
						ariaLabel={labelOf(search!)}
						testId="list-head-search-input"
						onInput={searchInput}
						onCancel={cancelSearch}
					/>
				</div>
			{/if}

			<!-- In the phone form a mode (search, selection) takes the title bar's place,
			     and the h1 must not leave the page with it (axe
			     page-has-heading-one): the name stays, for assistive tech only.
			     In the wide form the visible h1 below is the one. -->
			{#if title && folded}<h1 class={['sr-only list-wide:hidden', selection && FOOT.line]}>{title}</h1>{/if}

			<!--
				In the phone form the title line is a WRAPPING flex row, not a grid („Mitglie…" at 320, „Transaktio…" at 360). The title asks for its
				whole width; when the title and the tools do not fit side by side,
				the tools step down to a line of their own under the title instead
				of cutting it. The name is never truncated at any width, except on a line
				pinned in the bar's place (pinAt="bar"): there it gives way first.
			-->
			<div
				class={[
					'min-w-0 list-phone:flex list-phone:flex-wrap list-phone:items-center list-phone:gap-x-2',
					primaryRow
						? 'list-wide:grid list-wide:grid-cols-[minmax(0,1fr)] list-wide:items-center'
						: 'list-wide:grid list-wide:grid-cols-[minmax(0,1fr)_auto] list-wide:items-center list-wide:gap-x-4',
					fold?.box
				]}
			>
				<div
					data-slot="list-head-title-line"
					class={[
						'flex min-w-0 flex-col justify-center',
						cut ? 'flex-[1_1_4.5rem]' : 'list-phone:flex-[1_1_auto]',
						title && 'list-phone:min-h-11'
					]}
				>
					<!-- ONE text node: two spans behind a media query would put the
					     name in the accessible tree twice („Ausgaben Ausgaben"). -->
					{#if title}
						<h1
							bind:this={heading}
							class={[
								'text-display font-semibold',
								cut ? 'truncate' : 'text-balance',
								'text-ink-900 hyphens-auto [hyphenate-limit-chars:12_6_4] [overflow-wrap:break-word] max-[22.5rem]:text-title-s'
							]}
						>
							{title}
						</h1>
					{/if}
				</div>

				<!-- Tools (phone) + the "square" primary, on the title line at every
				     width. In the phone form they may wrap among themselves, the primary last
				     and on the right: at 200% text four 88px controls did not fit a
				     390 phone, and the primary sat behind the right edge. At a
				     normal size they are one 44px line, as before. A "row" primary
				     stands outside the bar (below). -->
				<div
					data-slot="list-head-tools"
					bind:contentRect={tools}
					class={[
						'flex shrink-0 items-center gap-2 list-phone:ms-auto list-phone:min-w-0 list-phone:shrink list-phone:flex-wrap list-phone:justify-end list-wide:row-span-2 list-wide:self-center',
						primaryRow && 'list-wide:hidden',
						(title || hasTools || (primary && !primaryRow)) && 'list-phone:min-h-11'
					]}
				>
					{#if hasTools}
						<!-- Gap 8, pitch 52. `gap-1` measured 48 and the
						     plate stands on 52 — with 44px targets it is the rhythm that
						     differs, not the reach. While a selection's bar draws
						     its controls the title keeps its line, and these keep their room only:
						     the scope is frozen, as line 1's is in the wide form. -->
						<div class={['list-wide:hidden flex items-center gap-2', selection && 'invisible']}>
							{#if search || querySearch}
								<Button
									bind:ref={searchButton}
									variant="ghost"
									size="icon-toolbar"
									data-testid="list-head-search"
									aria-label={search ? labelOf(search) : queryLabel}
									onclick={openSearch}
								>
									<Search class="size-5" aria-hidden="true" />
								</Button>
							{/if}
							{#if filter}<div class="contents" data-form-slot="phone">{@render filter('bar')}</div>{/if}
							{#if sort}<div class="contents" data-form-slot="phone">{@render sort('bar')}</div>{/if}
							<ToolbarOverflow {actions} label={overflowLabel} placement="bar" />
						</div>
					{/if}
					{#if primary && !primaryRow}<div data-slot="list-head-primary" data-primary-placement="square" class="contents">{@render primary()}</div>{/if}
				</div>

				<!--
					Meta: its own line in the phone form, the third hero row in the wide form.

					`list-phone:col-span-2` is not decoration. Column 2
					holds the tools in row 1 and is EMPTY in row 2 — but it keeps the
					tools' width, so the meta had 195 of 343px on a phone and every
					list truncated: „6 Buchungen · Buchungsja…", „7 Projekte · 6 aktiv
					· Sa…". The text was never the problem — the longest of the eight
					needs 244px and had 343 to work with. Spanning both columns in row
					2 gives the line the width the grid always had.
				-->
				{#if !barLine}{@render metaBand()}{/if}
			</div>
		</div>

		{#snippet metaBand()}
			{#if meta}
				<div
					class={[
						'min-w-0 text-sm text-pretty text-ink-500 list-phone:basis-full list-wide:col-start-1',
						'grid transition-[grid-template-rows,visibility] duration-(--dur-base) ease-(--ease-out)',
						'motion-reduce:transition-none',
						'grid-rows-[1fr]',
						fold?.rows
					]}
				>
					<!-- The meta WRAPS: a cut ate the last fact, and the last
					     fact is usually the one that scopes the list („Buchungsjahr
					     2026"). A second line costs 17px on a phone; a wrong reading
					     of the year costs a booking in the wrong year. -->
					<!--
						INVISIBLE WHILE FOLDED, not merely clipped.

						A `grid-rows-[0fr]` + `overflow-clip` fold hides a band reliably and
						takes NOTHING out of the tab ring. On every other list that is
						harmless, because nothing focusable lives in these two bands; on
						Mitgliedern the Kasse door does, so tabbing on from „Abbrechen" in
						the search mode landed on a link at y 160 inside an ancestor under
						2px tall (WCAG 2.4.7, 2.4.11).

						`visibility`, not `inert`, and the reason is the breakpoint:
						`inert` is an attribute, so it cannot be `list-phone:`, and the fold is
						phone-only — an `inert` keyed on `folded` would have taken the
						desktop's KPI band out of the tab ring while it was plainly visible.
						`visibility: hidden` takes descendants out of focus, the pointer and
						the accessibility tree exactly as `inert` does, and it carries a
						variant. `StatCardStrip` reached the same answer for its own fold
 — this is that fix, one level up.
					-->
					<div
						class={[
							'min-h-0 overflow-clip text-pretty',
							fold?.words
						]}
					>
						<!-- Facts: give each fact its own `data-meta-fact` element and
						     the line draws the „ · " at each fact's start, so a wrap
						     never leaves one dangling at a line's end. Without them
						     the meta renders as written. -->
						<div data-slot="list-head-meta">
							{@render meta()}
						</div>
					</div>
				</div>
			{/if}
		{/snippet}

		<!-- In the bar's place the line holds the title and the tools: the meta
		     stands under it and scrolls away with the page. -->
		{#if barLine}{@render metaBand()}{/if}

		{#if primaryRow}
			<!-- The "row" primary: in the phone form a full-width labelled button under
			     the title and meta, outside the sticky bar, so a stuck bar stays
			     one title line tall; it folds away with the meta in search and
			     selection. In the wide form it is the bar's right column, as "square"
			     draws it. The margin sits on the button, so a primary that is
			     itself `list-phone:hidden` (the ⊕ tab leads that route) leaves no
			     gap. -->
			<div
				data-slot="list-head-primary"
				data-primary-placement="row"
				class={[
					'flex min-w-0 list-phone:*:mt-3 list-phone:*:w-full list-wide:col-start-2 list-wide:row-start-2 list-wide:items-center list-wide:self-center',
					fold?.box
				]}
			>
				{@render primary!()}
			</div>
		{/if}

		<!-- The gap under the hero. It is on a spacer rather than a margin so the
		     sticky bar above keeps a flush bottom edge when it is stuck. -->
		<div
			bind:contentRect={gap}
			class={[
				'h-4 shrink-0 list-wide:col-span-2 list-wide:h-6',
				// Less what the taller line adds under the title: the rows stay where they were.
				barLine > 0 && 'mt-[calc(1px_-_min(var(--list-head-air),0.5rem))]'
			]}
			aria-hidden="true"
		></div>
	</header>

	<div
		class={[
			'grid min-w-0 gap-5 list-phone:gap-4',
			// Where a head in the list may pin: under this line too, where it sticks.
			stickNow && 'list-phone:[--list-head-h:calc(var(--list-head-top)+var(--list-head-bar-h,0px))]',
			rail && 'rail:grid-cols-[minmax(0,1fr)_320px] rail:items-start',
			// Figures above docked facets: the list column spans both rows, and
			// its height goes to the second (flexible) one, so the facets start
			// right under the figures instead of after the whole list.
			rail && kpi && railFacets.length > 0 && 'rail:grid-rows-[auto_1fr]'
		]}
		data-list-rail={rail ? '' : undefined}
	>
		{#if railFacets.length > 0 && qsnap && query && FacetRail}
			<!-- The docked FacetRail (≥ 2240): every facet open, counted, in the
			     rail column under the KPI strip. Below the rail breakpoint it
			     does not exist; the row's triggers hold the facets there. -->
			<!-- Sticky (as the KPI strip is) and never taller than the window: on
			     a long list the facets stay at hand and scroll on their own. No
			     „Alle zurücksetzen“ here: the ResultLine holds the one reset. -->
			<div
				class={[
					'hidden min-w-0 rail:col-start-2 rail:block rail:self-start',
					// With a KPI strip the strip is the column's sticky part; the
					// facets follow it in the flow.
					// Under figures the facets are the column's sticky part: the
					// figures scroll away, the facets stay at hand down the list.
					kpi ? 'rail:row-start-2 rail:sticky rail:top-8' : 'rail:row-start-1 rail:sticky rail:top-8'
				]}
			>
				<FacetRail
					class="max-h-[calc(100dvh-4rem)]"
					facets={railFacets}
					values={qsnap.state.filters}
					onChange={(k, v) => query.query.setFilter(k, v)}
					counts={qsnap.result.facetCounts}
					options={query.options}
					recent={query.recent}
					ctx={query.ctx}
				/>
			</div>
		{/if}
		{#if kpi}
			<div
				class={[
					'min-w-0',
					kpiFrom === 'rail' && 'max-rail:hidden',
					rail && 'rail:col-start-2 rail:row-start-1 rail:self-start',
					rail && railFacets.length === 0 && 'rail:sticky rail:top-8',
					// A strip the page did not build for a rail (the shell docked it)
					// stands as a column there all the same, as orientation="rail" does.
					rail &&
						'rail:[&_[data-slot=stat-card-strip]]:flex-col rail:[&_[data-slot=stat-card-strip]>*]:flex-none rail:[&_.kpi-cq]:[--_kpis-box:none]',
					'grid transition-[grid-template-rows,visibility] duration-(--dur-base) ease-(--ease-out) motion-reduce:transition-none',
					'grid-rows-[1fr]',
					fold?.rows
				]}
			>
				<!-- Same fold, same rule: what is folded is out of the tab
				     ring, and `visibility` is what can say that per width. -->
				<div class={['min-h-0 min-w-0 overflow-clip', fold?.words]}>
					{@render kpi()}
				</div>
			</div>
		{/if}

		<div
			class={[
				'flex min-w-0 flex-col gap-4',
				rail && 'rail:col-start-1 rail:row-start-1',
				rail && !!query?.rail && 'rail:row-span-2'
			]}
		>
			{#if rowQuery && QueryRow}
				<!--
					Row 1 IS the query row. The view switch leads it, the
					tiered actions close it; the sort renders here only in the wide form (the
					phone's sort is a tool in the title bar). The ResultLine inside
					it takes over the state band's count (ListStateLine's job).
				-->
				<!-- In a selection mode only line 1 gives way, to the SelectionBar
				     (Δy 0); views, the quick row and the ResultLine stay, so
				     the count and the sum stay in sight. In the phone form they step aside
				     where the bar is the phone's foot, as the band does. -->
				<div class="flex min-w-0 flex-col" data-slot="toolbar-row" data-testid="toolbar-row">
					<QueryRow
						{...rowQuery}
						sheet={querySheet}
						sumUnfiltered={rowQuery.sumUnfiltered ?? !kpi}
						phoneSearch={false}
						sort={sort ? rowSort : undefined}
						lead={view ? viewLead : undefined}
						tools={actions.length > 0 ? rowTools : undefined}
						selecting={!!selection}
						selectionBar={selection ? querySelection : undefined}
						sumHidden={!!selection && everyMatch}
					/>
				</div>
			{:else if hasRow1}
				<!--
					Row 1 is two groups: view and search, then lens, filter and
					tools. They share a line where both fit with the search at its
					floor. Where they do not (a tablet, a narrow column, 200% text),
					the second group takes the next line and the search
					fills the first: no field shrinks to a stub, and the tools stay
					with the lens. In the phone form the groups have no box and the row
					holds the lens alone — everything else moved into the title bar —
					and the 12px vertical gap is load-bearing: the lens row extends
					its own box 12px up and down so a focus ring and the active
					pill's glow are not clipped by its scroll container, and a
					neighbour closer than that would lose the top of its touch area
					to it (measured 4px on the feed's search field).
				-->
				<div class={selection && SelectionBar ? 'contents list-wide:grid' : 'contents'}>
				<div
					data-testid="toolbar-row"
					data-slot="toolbar-row"
					class={[
						// Between the search's line and the filters' where they wrap: 16px, as in QueryRow (--au-list-line-gap, list-forms.css).
						'flex min-w-0 flex-wrap items-center gap-2 list-phone:my-1 list-wide:gap-y-(--_list-line-gap)',
						// In the wide form the selection STANDS HERE instead, in the row's own cell: the
						// row keeps its height under it, one line or two, so the list below does
						// not move when the mode opens (Δy 0). In the phone form the row keeps its
						// lens, because the selection happens inside that scope and the foot
						// is somewhere else entirely.
						selection && (SelectionBar ? 'list-wide:invisible list-wide:[grid-area:1/1]' : 'list-wide:hidden'),
						// In the phone form the row holds the lens and the view toggle and nothing
						// else — search is a mode of the title bar, filter/sort/⋯ are tools
						// in it. With neither the row would be an empty 8px band between the
						// KPI and the list, which is 8px of nothing on the narrowest screen.
						!lens && !switchTarget && 'list-phone:hidden'
					]}
				>
					{#if view || search}
					<div
						data-slot="toolbar-row-find"
						class={[
							'flex min-w-0 items-center gap-2 list-phone:contents',
							// The cap (a field of 20rem) holds in a row wider than 90rem. In a narrower
							// one the bound is a very large number: there the group may have the line to
							// itself, in a page column on a very wide window too, and fills it.
							search && (view
								? 'grow max-w-[max(26.5rem,(90rem_-_100%)*999)]'
								: 'grow max-w-[max(20rem,(90rem_-_100%)*999)]')
						]}
					>
					{#if view}
						<!--
							Row 1 opens with the lens switch at BOTH widths, and that is where
							the phone's toggle belongs too (plate `.lens`).

							It was in the title bar for one render. With the search, the filter,
							the ⋯ and the primary already there, five 44px controls plus their
							gaps took 252 of 343px and the h1 was left with 91: „Mitgl…". The
							spec's „≤ 3 Ghost-Werkzeuge" is not a style rule, it is that budget.

							It is also the right place on its own terms: everything to the right
							of it narrows the set, and this changes the shape the set is drawn
							in — so the reading runs „which view · which rows", left to right.
						-->
						<div class="list-phone:hidden shrink-0">
							<SegmentedControl
								size="row"
								iconOnly
								items={viewOptions}
								value={view.value}
								onValueChange={(v) => (view.onValueChange ?? view.onChange)?.(v)}
								aria-label={labelOf(view)}
							/>
						</div>
						{#if switchTarget}
							{@const Glyph = view.glyphs[switchTarget.value]}
							<!--
								The glyph is the DESTINATION, not the current state, and the label
								says so („Zur Beitrags-Matrix wechseln"). So there is no
								`aria-pressed`: this is a one-way door, not a switch that is on or
								off, and announcing „pressed" for a control whose picture shows
								where you are NOT is two contradictions in one button.
							-->
							<Button
								variant="outline"
								size="icon-toolbar"
								class="list-wide:hidden shadow-(--pill-edge-ring)"
								data-testid="toolbar-view-{switchTarget.value}"
								aria-label={view.switchLabels[switchTarget.value] ?? switchTarget.label}
								onclick={() => (view.onValueChange ?? view.onChange)?.(switchTarget.value)}
							>
								{#if Glyph}<Glyph class="size-5" aria-hidden="true" />{/if}
							</Button>
						{/if}
					{/if}
					{#if search}
						<!-- The search is row 1's SHOCK ABSORBER: it takes
						     what is free and gives way to the stated floor under
						     pressure, 200px. On a shared line
						     it takes only a fifth of the spare room (the second group
						     grows four times as fast): with all of it the lens stood
						     at the far right of the row, where it read as a second
						     action group instead of as the control next to the
						     search. -->
						<!-- THE FLOOR BELONGS TO THE WRAPPER, NOT TO THE INPUT. It sat on
						     the input, and the wrapper (`flex-1 min-w-0`) then shrank
						     below it: the field overflowed its own flex item and the
						     lens beside it was laid out from the shrunken box, so the
						     chips painted straight over the search. Measured on the
						     feed at 1280 — and invisible to a `scrollWidth ===
						     clientWidth` check, because an overflow that is VISIBLE
						     does not scroll. -->
						<div
							class="list-phone:hidden w-50 min-w-50 grow"
						>
							<input
								type="search"
								data-testid={search.testId}
								value={search.value}
								placeholder={search.placeholder}
								aria-label={labelOf(search)}
								autocomplete="off"
								class="search-bare w-full {TOOLBAR_CONTROL}"
								oninput={(e) => searchInput(e.currentTarget.value)}
								onkeydown={(e) => {
									// Escape clears the term in the wide form too, as the keymap
									// says and the phone's SearchMode does: Chromium's
									// native clear fired no `input`, so the list stayed
									// filtered under an empty field (the Keyboard play's
									// known failure).
									if (e.key !== 'Escape' || e.currentTarget.value === '') return;
									e.preventDefault();
									e.currentTarget.value = '';
									searchInput('');
								}}
							/>
						</div>
					{/if}
					</div>
					{/if}
					<div
						data-slot="toolbar-row-narrow"
						class="flex min-w-0 grow-4 flex-wrap items-center gap-2 list-phone:contents"
					>
					{#if lens && lensFrom === 'row'}
						<!-- `max-w-full` on the lens in the wide form: a call site's chip row
						     keeps its width (`list-wide:shrink-0`) beside the search, but on a
						     line of its own (large text) it never runs past the edge.
						     In the phone form the chip row bleeds to the screen edge on purpose
						     (`-mr-4`), unclamped. A row scope: it shares this line. -->
						<div class="flex min-w-0 list-wide:[&>*]:max-w-full" data-slot="toolbar-lens" {...CONTROL_ROW_SCOPE.attrs}>{@render lens()}</div>
					{/if}
					{#if filter}<div class="contents list-phone:hidden" data-form-slot="wide">{@render filter('row')}</div>{/if}
					<!-- The tools may wrap among themselves (right-aligned) when the
					     text is large (200%) or the row narrow: they never push
					     the page sideways (WCAG 1.4.4). At 100% they fit one line. -->
					<div class="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2 list-phone:*:hidden">
						{#if sort}
							<div class="contents" data-slot="toolbar-sort" data-form-slot="wide" {...CONTROL_ROW_SCOPE.attrs}>{@render sort('row')}</div>
						{/if}
						<ToolbarActions {actions} />
						<ToolbarOverflow {actions} label={overflowLabel} placement="row" />
					</div>
					</div>
					{#if lens && lensFrom === 'own'}
						<!--
							The DOM follows the EYE, not `order`.

							A lens on its own line used to get there with `order-last`,
							which moves the box and leaves the tab order where it was:
							Suche → Chips (line 2) → Filter (line 1) → Sortieren, so focus
							jumped down a line and back up (WCAG 2.4.3). Two `{#if}`
							branches over the same snippet render exactly ONE node either
							way — one before the action group when the lens shares the row,
							one after it when the lens owns the line below.

							In the phone form the lens is the only thing in this row, so the branch
							is the same node in the same place.
						-->
						<!-- 8px under the filters, whatever stands between the search and them. -->
						<div class="flex w-full min-w-0 list-wide:mt-[calc(0.5rem_-_var(--_list-line-gap))] list-wide:[&>*]:max-w-full" data-slot="toolbar-lens-line">{@render lens()}</div>
					{/if}
				</div>
				{@render legacySelection()}
				</div>
			{:else}
				{@render legacySelection()}
			{/if}

			{#snippet legacySelection()}
			{#if selection && !query}
				<!--
					OUTSIDE anything a width hides, and that is load-bearing: in a phone's
					window this is `position: fixed`, and a `display: none` ancestor takes a
					fixed child with it. So the bar is always in the flow here and decides for
					itself what it is — the window's foot, or this row. Fixed, it leaves the
					row to the head's own line.

					BEFORE the state line, because in the wide form this IS row 1 and row 1 is above
					the state band („Zeile 1 wird SelectionBar … Δy 0"). Round 1
					moved it below to repair the phone's tab ring and broke that at the desk:
					measured at 1280 and 1440 with `?filter=offen`, entering the mode lifted
					the band 56px onto row 1's line (383.3 → 327.3) and set the bar 46px
					under it. The comment that stood here claimed the one position
					was right at both widths. It was reasoned, not measured, and it was wrong.
				-->
				<div
					class={[
						'contents',
						// Over a row of two lines it stands on the last, next to the list (list-forms.css).
						SelectionBar &&
							'list-wide:flex list-wide:w-full list-wide:min-w-0 list-wide:items-center list-wide:[align-self:var(--au-list-selection-align,flex-end)] list-wide:[grid-area:1/1] list-wide:[&>*]:flex-1'
					]}
				>
					{@render selectionStand()}
				</div>
			{/if}
			{/snippet}
			{#if selection && !query && selectAll && SelectAllMatching}<SelectAllMatching {...selectAll} />{/if}

			{#if listState}
				<!--
					THE BAND STEPS ASIDE FOR A PHONE'S FOOT WHILE A SELECTION RUNS, and that is
					what lets one node each satisfy both widths.

					The two orders genuinely disagree: in the wide form the bar must come BEFORE the
					band (it is row 1), in the phone form it must come AFTER it (it is a fixed foot,
					and a foot reached before the head chrome is the WCAG 2.4.3 defect M1
					was about). No single DOM order satisfies both, and `list-wide:order-*` only
					moves the non-monotonicity to the desk. The way out is not
					a second bar — that would turn „exactly one control in this document
					writes `member_beitrags` rows" from a `toHaveCount(1)` into a claim about
					visibility, and split the commit's own state across two nodes. It is that
					the BAND has nothing to say on a phone mid-selection: the head already
					reads „n ausgewählt", the lens chip still shows the filter, and the one
					thing the band adds is a „Zurücksetzen" that would widen the very scope
					the mode has frozen.

					So: hidden in the phone form while selecting, in the DOM after the bar at every
					width. From a 48rem window it stays there too: the bar is no foot, and the
					band says what „all“ means, unless the bar is docked: then its reset would
					come after a bar it stands above. One `SelectionBar`, one
					`ListStateLine`, and each width gets the order it needs.
				-->
				<div class={['contents', selection && [FOOT.box, DOCKED]]}>
					<ListStateLine
						resultCount={listState.resultCount}
						totalCount={listState.totalCount}
						chips={listState.chips}
						summaryText={listState.summaryText}
						sumLabel={listState.sumLabel}
						onReset={listState.onReset}
						onEdit={selection ? undefined : listState.onEdit}
					/>
				</div>
			{/if}

			<!-- The list. In the phone form the state band is the card's head, so the card
			     gives up its own top corners and the gap between them goes — but only
			     while the band is actually there. Over a phone's foot it is not (see
			     above), and a card with squared-off top corners under nothing at all is
			     the kind of detail that reads as a rendering fault. -->
			<div
				data-slot="list-body"
				class={[
					'flex min-w-0 flex-col gap-4',
					listState && (selection ? !docked && FOOT.joined : FORM.joined)
				]}
			>
				{@render children()}
				{#if footH > 0}
					<!-- The fixed foot's own height, under the last row (see footH). -->
					<div aria-hidden="true" class="shrink-0" style:height="{footH}px" data-slot="list-foot-spacer"></div>
				{/if}
			</div>
		</div>
	</div>
</div>

{#snippet selectionHead()}
	{#if selection}
		<!--
			The head's own line while the mode is on: in the phone's form it is the
			title bar (Δy 0), in the wide one it stands in line 1 where the bar is the
			window's foot (`handheld`). Three
			controls, none of which commits anything: leave, how many, take all
			the open ones. What WRITES lives in the foot, one node, once.

			They carry phone names (`selection-*`) because the desktop bar has its
			OWN copies under the established `members-bulk-*` names. Two anatomies
			with two names beats one name resolving to two elements — a strict
			locator cannot tell the widths apart, and a reader of the test cannot
			either.
		-->
		<!-- `min-h-11` and wrapping, not `h-11`: at 200 % text the box and its
		     label take a line of their own instead of running off the phone
		     (WCAG 1.4.4 / 1.4.10). At 100 % it is one 44px line. -->
		<!-- The exit stands apart from the wrapping group: when the box
		     takes a line of its own (a 320 phone, a four-digit count,
		     large text) it starts on the title's edge, never floating
		     right under nothing. On one line the spacer
		     takes the free room and the box ends on the right. -->
		<div class="flex min-h-11 min-w-0 flex-1 items-center gap-x-2" data-slot="selection-head">
			<Button
				variant="ghost"
				size="icon-toolbar"
				data-testid="selection-exit"
				aria-label={t.endSelection}
				onclick={selection.onExit} {@attach handOffFocus()}
			>
				<X class="size-5" aria-hidden="true" />
			</Button>
			<div class="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-2" data-slot="selection-head-group">
				<!-- The count is the mode's only status line (aria-live): it never
				     gives way. The select-all label does instead, wrapping to two
				     lines on a narrow phone („Alle offenen / (2026)"). -->
				<!-- With a sum the count takes two lines inside the bar's 44px
				     („8 ausgewählt“ / „552,00 €“), so the box keeps its line. -->
				<!-- No nowrap: at 200 % text on a 320 phone „375 ausgewählt“
				     beside the exit ran 57px past the screen; it may
				     break between the number and the word there instead. -->
				<span
					class="flex min-w-0 flex-col text-base leading-tight font-semibold text-ink-900 tabular-nums"
					aria-live="polite"
					aria-atomic="true"
					data-testid="selection-count"
				>
					<span>{t.selectedCount(String(selection.count))}</span>
					{#if selection.sumCents !== undefined && selection.count > 0}<span class="text-meta font-medium text-ink-500"
							><span class="sr-only">{t.together}&nbsp;</span>{formatListAmount(selection.sumCents, lf)}</span
						>{/if}
				</span>
				<span aria-hidden="true" class="flex-1"></span>
				<Checkbox
					size="md"
					checked={barSelection!.allOpenChecked}
					indeterminate={allOpenMixed(barSelection!)}
					onchange={barSelection!.onToggleAllOpen}
					disabled={barSelection!.allOpenDisabled}
					data-testid="selection-all-open"
					class="min-h-11 min-w-0 max-w-full px-1 text-sm leading-tight font-medium text-balance text-ink-700"
				>
					{barSelection!.allOpenLabel}
				</Checkbox>
			</div>
		</div>
	{/if}
{/snippet}

{#snippet querySelection()}
	{#if selection}
		{@render selectionStand()}
	{/if}
{/snippet}

{#snippet selectionStand()}
	<!-- Where the head's own line stands in line 1, the bar's box comes after it: the
	     bar is the window's foot there, or takes a line of its own. No box
	     in the phone form, nor without a bar: around a fixed foot alone, or around nothing, it
	     would be an empty item that takes a gap. -->
	<div class={['contents', SelectionBar && 'list-wide:flex list-wide:min-w-0 list-wide:flex-col list-wide:gap-2']}>
		{#if handheld && (!phone || !measured)}<div class={['flex w-full min-w-0 list-phone:hidden', FOOT.line]}>{@render selectionHead()}</div>{/if}
		{#if SelectionBar && barSelection}
			<!-- The step to every match lives IN the bar (one band, not two), and
			     on a phone in its foot, right above the commit it widens. -->
			<SelectionBar {...barSelection} scope={query && selectAll ? querySelectAll : undefined} />
		{/if}
	</div>
{/snippet}

{#snippet querySelectAll()}
	{#if selectAll && SelectAllMatching}<SelectAllMatching {...selectAll} scope={selectAll.scope ?? queryScope} form="status" />{/if}
{/snippet}

{#snippet rowSort(placement: 'row' | 'bar')}
	{#if placement === 'row'}
		<div class="contents" data-slot="toolbar-sort" data-form-slot="wide" {...CONTROL_ROW_SCOPE.attrs}>{@render sort?.('row')}</div>
	{/if}
{/snippet}

{#snippet viewGlyph(value: string)}
	{@const Glyph = view?.glyphs[value]}
	{#if Glyph}<Glyph class="size-5" aria-hidden="true" />{/if}
{/snippet}

{#snippet viewLead()}
	{#if view}
		<!-- The query row's lead is the same two-segment switch at every
		     width. The phone's one-way door (the glyph of the view you are
		     NOT in) was made for the title bar, where 80 px was dear; here
		     the switch shares the Filter line under the KPI, which has the
		     room, and a lone pressed-looking grid square above a list read
		     as „Matrix is on“ (tf2 finish review). Both views visible, the
		     current one marked, one anatomy, one testid per view. -->
		<div class="shrink-0" data-testid="list-head-view-switch">
			<SegmentedControl
				size="row"
				iconOnly
				items={viewOptions}
				value={view.value}
				onValueChange={(v) => (view.onValueChange ?? view.onChange)?.(v)}
				aria-label={labelOf(view)}
			/>
		</div>
	{/if}
{/snippet}

{#snippet rowTools()}
	<!-- An action's own step is the window's: the phone's form holds them all in the title bar's ⋯. -->
	<div class="contents list-phone:hidden">
		<ToolbarActions {actions} />
		<ToolbarOverflow {actions} label={overflowLabel} placement="row" />
	</div>
{/snippet}
