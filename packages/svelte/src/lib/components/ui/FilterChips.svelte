<script lang="ts" module>
	import type { ListMessages } from "./list-query/messages.js";
	/** `disabled` is read by `mode="multiple"` only (a locked on/off chip). */
	export type FilterChipOption = {
		value: string;
		label: string;
		count?: number;
		disabled?: boolean;
		/**
		 * Single rows: how this option looks while it is the selected one.
		 * `'pink'` (default) is a pick. For „Alle“, which is on while nothing
		 * narrows the list: `'rest'` keeps it at rest, so no lit chip means
		 * „nothing narrows“, as on a multiple row, and pink stays a real pick;
		 * `'quiet'` is the ink ring (`PILL_ON_QUIET`). The radio stays
		 * `aria-checked` in every look. The list query's row-layout knob picks one.
		 */
		selectedLook?: 'pink' | 'rest' | 'quiet';
	};
	/** `value` absent: a statement that is its own value (a flag, „Beleg fehlt“). */
	export type FilterChipItem = { key: string; label: string; value?: string };

	interface Common {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** Accessible name of the row; default: the list family's `filters` ("Filters" in English). */
		ariaLabel?: string;
		/**
		 * Testid namespace, defaulting to `filter-chip`, the value the app's tests were written against, so
		 * every existing caller keeps the testids it has.
		 *
		 * It exists because the contract assumed ONE chip row per page and a later screen
		 * puts a second one beside the first (Beitragsstatus and Mitgliedsart are
		 * two dimensions). The variable half of the testid is the option VALUE —
		 * unique inside a group but not across groups — and the "Alle" chip is the
		 * same in EVERY group by law, because the empty value is what deletes the
		 * param. Two rows on one page therefore render two `filter-chip-alle`
		 * nodes, which is not a cosmetic clash: `getByTestId` is strict, so the
		 * SECOND row silently breaks the FIRST row's locators (measured:
		 * `aurora-impl-c-portal.spec.ts` failed with "resolved to 2 elements"
		 * without that file being touched). A second dimension names its own space.
		 */
		testIdPrefix?: string;
		/** The reset's label (multiple and removable); default: the list family's `resetAll` ("Reset all" in English). */
		resetLabel?: string;
	}
	/** One active value out of a set, written to `?{paramName}=`. */
	interface SingleBase extends Common {
		mode?: 'single';
		/** `count`, when present, renders the counter badge after the label. */
		options: FilterChipOption[];
		/** The option that is on, read from the URL by the page. */
		active: string;
		/**
		 * `'md'` hides the counters below md — the escape hatch for a row of
		 * four options that would otherwise overflow a 375px screen. Measured:
		 * the Rechnungen row is 415px wide with its counters and 295.2 without,
		 * against 343px of usable width. It hides the PADDING with them
		 * (`pe-1.5` becomes `pe-[13px]`), otherwise the capsule keeps a
		 * lopsided end edge where the badge used to be.
		 */
		countsFrom?: 'md';
		/** With `allowFive`: run the scrolling row to the pane's end edge. A row that wraps has nothing to run on. */
		bleed?: boolean;
		/**
		 * A row that is allowed to be longer than its box. Adds the fade, snap
		 * points, and a one-off scroll of the active chip into view so a deep
		 * link to the last option does not land on a row scrolled to the start.
		 *
		 * Named for the shape that FIRST needed it — five counted options is
		 * where a row of short labels stops fitting a 375px screen — but what it
		 * means is "this row may be longer than its box", and that is a
		 * measurement rather than a count. Set by the transaction feed's Typ
		 * chips, the Jahresabschluss Buchungsliste's Art chips, and the
		 * Mitglieder Mitgliedsart row, which overflows on FOUR (456 of 343 at
		 * 375: the role plurals are long words). Every other row in the app
		 * fits, and a row that fits must not fade (`chip-row-class.ts`).
		 *
		 * `overflow` or `scrolls` is the honester name now that two of the three
		 * callsites are not about five of anything. Renaming it is polish rather
		 * than a condition, and A1 rebuilds these callsites regardless.
		 */
		allowFive?: boolean;
		value?: never;
		onValueChange?: never;
		layout?: never;
		showReset?: never;
		columns?: never;
		items?: never;
		onRemove?: never;
		onReset?: never;
		emptyFocus?: never;
		emptyLabel?: never;
	}
	/**
	 * A single row either writes the URL itself or hands the value over, and
	 * the type holds it to exactly one: with neither, a row would write `?=`.
	 */
	type SingleProps = SingleBase &
		(
			| {
					/** The URL param the row writes. */
					paramName: string;
					onSelect?: never;
			  }
			| {
					/**
					 * Hands the chosen value to the caller instead of writing
					 * `?{paramName}=` (the list query layer's quick row: its
					 * controller owns the URL, so a second writer would drop a
					 * pending search). The empty value still means „Alle“.
					 */
					onSelect: (value: string) => void;
					paramName?: never;
			  }
		);
	/** Independent on/off chips (aria-pressed): the absorbed TogglePill. */
	interface MultipleProps extends Common {
		/** Independent on/off chips. */
		mode: 'multiple';
		/** `layout="scroll"` only: run the row to the pane's end edge. */
		bleed?: boolean;
		options: FilterChipOption[];
		/** The pressed values; bindable. */
		value?: string[];
		/** Called with the selected values when they change. */
		onValueChange?: (value: string[]) => void;
		/**
		 * `wrap` (a filter row), `grid` (the month picker, `columns` wide) or
		 * `scroll` (a list's quick row: one line that scrolls with the edge
		 * fade below sm, as a single row with `allowFive` does).
		 */
		layout?: 'wrap' | 'grid' | 'scroll';
		/** With `layout="grid"`: how many chips per row (the month picker's 4 or 6). */
		columns?: number;
		/**
		 * The row's own reset. Off where the host draws one reset for the
		 * whole facet (a facet body's „Kategorie zurücksetzen“ footer).
		 * Default true.
		 */
		showReset?: boolean;
		active?: never;
		paramName?: never;
		onSelect?: never;
		countsFrom?: never;
		allowFive?: never;
		items?: never;
		onRemove?: never;
		onReset?: never;
		emptyFocus?: never;
		emptyLabel?: never;
	}
	/** The active filters as removable chips: the absorbed MultiselectChip. */
	interface RemovableProps extends Common {
		/** The active filters, each with its ×. */
		mode: 'removable';
		bleed?: never;
		/** The active filters: `key` for `onRemove`, the chip reads `label` and `value` (“Category: Seeds”). */
		items: FilterChipItem[];
		/** Called with a chip's key when its × is pressed. */
		onRemove: (key: string) => void;
		/** Clears every filter at once; the reset shows from two chips on. */
		onReset?: () => void;
		/**
		 * Where focus goes once the last chip is gone (the filter trigger or
		 * the search field): an element, or a selector for one. Without it,
		 * focus stays on the row, which then says `emptyLabel` instead of
		 * holding focus as an empty, zero-height group.
		 */
		emptyFocus?: HTMLElement | string | null;
		/** What an empty row says; default: the list family's `noFilters` ("No filters active" in English). */
		emptyLabel?: string;
		options?: never;
		active?: never;
		paramName?: never;
		onSelect?: never;
		countsFrom?: never;
		allowFive?: never;
		value?: never;
		onValueChange?: never;
		layout?: never;
		showReset?: never;
		columns?: never;
	}
	export type FilterChipsProps = SingleProps | MultipleProps | RemovableProps;
</script>

<script lang="ts">
	import { listMessages } from './list-query/messages.js';
	/**
	 * FilterChips — Aurora filter chip row, a FROZEN contract. The behaviour API is frozen and stays so:
	 * `options`/`active`/`paramName`, the testids `filter-chip-<value>`, and
	 * writing `?{paramName}=` through `goto keepFocus`.
	 *
	 * (Parts of this doc block predate the switch to English repo artifacts and
	 * are translated as they are touched; text added since is English.)
	 *
	 * `testIdPrefix` is additive and changes none of that: the default IS
	 * `filter-chip`, and only a SECOND row on the same page names its own space —
	 * see the prop doc below.
	 *
	 * Behavioral law: the empty-value chip ("Alle") DELETES
	 * the param instead of setting it empty, and ANY chip change deletes
	 * ?page= — the result set changes, so pagination resets.
	 *
	 * ── SEMANTICS (CHARAKTER, owner decision, 26.08) ──────────────────────────────────
	 * Before: a `<div role="group">` of buttons carrying `aria-current`.
	 * `aria-current` is a NAVIGATION role ("the page you are currently on");
	 * this is a single-select. Now: a `radiogroup` of `role="radio"` +
	 * `aria-checked`, a roving tabindex (the group is ONE tab stop, not five)
	 * and arrow keys where the selection follows the focus — what a radio
	 * group is expected to do. Its twin `TogglePill` keeps `aria-pressed`: it
	 * is an independent on/off switch, not a choice out of a set.
	 *
	 * ── LOOK: not here any more ─────────────────────────────────────
	 * Three paragraphs used to stand at this spot arguing the edge, the
	 * counter and the focus ring of THIS component. The look is now one
	 * primitive shared with `TogglePill` — see `ui/pill-class.ts` for the
	 * anatomy and for why the hairline is ornament while the label and the
	 * fill carry 1.4.11. Anything about how a pill LOOKS belongs there; this
	 * file owns the URL contract and the keyboard.
	 *
	 * ── ONE COMPONENT FOR MULTI-FILTER ──────────────────────
	 * FilterChips absorbs TogglePill and MultiselectChip; both remain as thin
	 * deprecated wrappers over the same parts until the next major version. Three modes, one look:
	 *  - `single` (default): the frozen URL radiogroup above.
	 *  - `multiple`: independent on/off chips (`aria-pressed`) with the one
	 *    value API, `value` + `onValueChange`; `layout="grid"` for the month
	 *    picker. „Alle zurücksetzen" appears once a chip is on.
	 *  - `removable`: the active filters as „Label · Wert ×" chips; Backspace
	 *    or Delete removes the focused one, focus then moves to its neighbour
	 *    (never to <body>); „Alle zurücksetzen" from two chips on, where one
	 *    × no longer clears everything.
	 */
	import { tick, untrack } from 'svelte';
	import { useAurora, useMessages } from './_shared/aurora-context.js';
	import { cutTitle } from './_shared/cut-title.js';
	import { untilKeyup } from './_shared/until-keyup.js';
	import FilterChipToggle from './toggle-pill/FilterChipToggle.svelte';
	import FilterChipRemovable from './multiselect-chip/FilterChipRemovable.svelte';
	import { OVERFLOW_FADE } from './segmented-control/segment-class.js';
	import { inlineEdges, isRtl, overflowFade, OVERFLOW_FADE_RTL } from './segmented-control/sliding-indicator.js';
	import { CHIP_GAP, CHIP_ROW } from './chip-row-class.js';
	import {
		PILL_CAP,
		PILL_COUNT,
		PILL_HULL,
		PILL_OFF,
		PILL_OFF_ZERO,
		PILL_ON,
		PILL_ON_QUIET,
		pillCountClass
	} from './pill-class.js';

	let {
		mode = 'single',
		options = [],
		active = '',
		paramName = '',
		onSelect,
		testIdPrefix = 'filter-chip',
		ariaLabel: ariaLabelProp,
		countsFrom,
		bleed = false,
		allowFive = false,
		value = $bindable([]),
		onValueChange,
		layout = 'wrap',
		columns = 4,
		items = [],
		onRemove,
		onReset,
		emptyFocus = null,
		emptyLabel: emptyLabelProp,
		resetLabel: resetLabelProp,
		showReset = true,
		messages: ownMessages,
	}: FilterChipsProps = $props();
	const t = useMessages(listMessages, () => ownMessages);
	const emptyLabel = $derived(emptyLabelProp ?? t.noFilters);
	const ariaLabel = $derived(ariaLabelProp ?? t.filters);
	const resetLabel = $derived(resetLabelProp ?? t.resetAll);

	/** The URL and navigation of the app (AuroraContext router). */
	const aurora = useAurora();
	const { router } = aurora;

	let buttons: HTMLButtonElement[] = $state([]);

	/**
	 * The roving tabindex. When `active` matches no option (a deep link to a
	 * value this row does not carry), the first option takes the tab stop;
	 * otherwise the group could not be reached by keyboard at all.
	 */
	const focusIndex = $derived(
		Math.max(
			0,
			options.findIndex((o) => o.value === active)
		)
	);

	function select(value: string): void {
		if (onSelect) {
			onSelect(value);
			return;
		}
		const u = new URL(router.url);
		if (value === '') u.searchParams.delete(paramName);
		else u.searchParams.set(paramName, value);
		// The result set changes → pagination resets.
		u.searchParams.delete('page');
		void router.goto(u.pathname + u.search, { keepFocus: true, noScroll: true });
	}

	/** Selection follows focus: the norm for a radio group. */
	function moveTo(index: number): void {
		const opt = options[index];
		if (!opt) return;
		buttons[index]?.focus();
		select(opt.value);
	}

	/**
	 * The handler sits on the radios, not on the group: a `radiogroup` that
	 * listens to keys itself would need a tabindex of its own, and the row
	 * would then have two tab stops instead of one.
	 */
	function onKeydown(event: KeyboardEvent, current: number): void {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const last = options.length - 1;
		// Left and Right follow the writing direction; Up and Down do not.
		const rtl = isRtl(event.currentTarget as Element);
		switch (event.key) {
			case rtl ? 'ArrowLeft' : 'ArrowRight':
			case 'ArrowDown':
				event.preventDefault();
				moveTo(current === last ? 0 : current + 1);
				break;
			case rtl ? 'ArrowRight' : 'ArrowLeft':
			case 'ArrowUp':
				event.preventDefault();
				moveTo(current === 0 ? last : current - 1);
				break;
			case 'Home':
				event.preventDefault();
				moveTo(0);
				break;
			case 'End':
				event.preventDefault();
				moveTo(last);
				break;
		}
	}

	/**
	 * A chip row WRAPS at 390 unless it is explicitly a scroller,
	 * and a scroller says so at the edge it hides content behind. Once
	 * both were broken: the plain row scrolled with no cue and cut the last
	 * capsule flat, and the `allowFive` row's static right-hand mask
	 * (`scroll-hint-x`) left „Ordentliche Mitglieder" cut at the LEFT with no
	 * fade once it had scrolled. So the plain row wraps, and the scroller
	 * swaps that static mask for the measured one (`overflowFade`, the Tabs
	 * strip's fade), which fades whichever edge hides a chip and nothing when
	 * the row fits. `px-1 -mx-1` is room for the 2px-gap focus outline and the
	 * capsule's glow, which a scroller clips at its own edge.
	 *
	 * The scroller's end padding IS the fade width (2.5rem, OVERFLOW_FADE's
	 * own number): the active chip is scrolled clear of it, and round 2's
	 * 24px clearance left the end of the chip, its count „31", inside the
	 * 40px fade. Composed from CHIP_ROW, never by editing another constant's
	 * string (a rename there silently kept the old mask).
	 */
	const CHIP_ROW_SCROLL = `${CHIP_ROW} max-sm:pe-10 max-sm:scroll-pe-10 max-sm:ps-1 max-sm:-ms-1 ${OVERFLOW_FADE} ${OVERFLOW_FADE_RTL}`;
	/**
	 * A scrolling row that bleeds: it runs on under the page gutter to the
	 * screen's edge, where the measured fade (not the gutter) ends it. The
	 * 2.5rem end padding stays the fade's, so the active chip still scrolls
	 * clear of it. The end edge only: before the row may stand a control (a
	 * view toggle), and a leading bleed would pull the first chip under it.
	 */
	const CHIP_ROW_BLEED_SCROLL = 'max-sm:-me-4 max-sm:snap-x max-sm:snap-proximity max-sm:[&>*]:snap-start';
	const rowClass = $derived(
		[
			// In a grid or a flex row too, the row gives way and its chips cut
			// their labels; without it the longest label set the column's width.
			'min-w-0',
			allowFive ? CHIP_ROW_SCROLL : `${CHIP_ROW} max-sm:flex-wrap max-sm:overflow-visible`,
			bleed && allowFive ? `${CHIP_ROW_BLEED_SCROLL} scroll-ps-1 overscroll-x-contain` : '',
			// A scroll comes to rest on a chip's start, so its word is whole.
			allowFive && 'max-sm:[&>*]:snap-start'
		]
			.filter(Boolean)
			.join(' ')
			.trim()
	);

	/** Below md the counter and the padding it occupies go together. */
	const countHidden = $derived(countsFrom === 'md');

	/**
	 * Bring the selected chip into view — ONCE per selection, on the rows that
	 * can overflow. A deep link to `?typ=beitraege` otherwise lands on a row
	 * scrolled to "Alle" with the active chip off-screen.
	 *
	 * IT MOVES THE ROW'S OWN SCROLLER AND NOTHING ELSE. This used to be
	 * `scrollIntoView({ block: 'nearest' })`, argued as "the chip is vertically
	 * in view already, so only the horizontal scroller moves" — which is a
	 * premise about the CALLSITE, not a property of the API. `block: 'nearest'`
	 * still scrolls every ancestor when the element is NOT in view, and the
	 * Mitgliedsart row sits below the fold at 375: measured, adding this
	 * behaviour to it pushed `#main-content` to `scrollTop` 150 on EVERY visit,
	 * deep link or not, because the effect runs for the default selection too
	 * (M2). The page opened halfway down its own list.
	 *
	 * Writing `scrollLeft` cannot do that. The clearance comes from the row's
	 * own computed end padding (CHIP_ROW_SCROLL's `max-sm:pe-10`, the fade
	 * width), read rather than repeated here, so the number lives in one place
	 * and is 0 above `sm`, where there is no mask and no scroller. The same
	 * clearance holds at the start edge, which fades too once the row scrolled.
	 *
	 * Still no observer: the effect reads `active` through `focusIndex` plus the
	 * button refs, and writes no reactive state.
	 */
	$effect(() => {
		if (mode !== 'single' || !allowFive) return;
		const target = buttons[focusIndex];
		const row = target?.parentElement;
		if (!target || !row) return;
		const rtl = isRtl(row);
		const chip = inlineEdges(target.getBoundingClientRect(), rtl);
		const box = inlineEdges(row.getBoundingClientRect(), rtl);
		const forward = rtl ? -1 : 1;
		const clearance = parseFloat(getComputedStyle(row).paddingInlineEnd) || 0;
		const overEnd = chip.end + clearance - box.end;
		const overStart = box.start + (row.scrollLeft !== 0 ? clearance : 0) - chip.start;
		if (overEnd > 0) row.scrollLeft += forward * (overEnd + wholeChipAtStart(box, chip, overEnd, clearance, rtl));
		else if (overStart > 0) row.scrollLeft -= forward * overStart;
	});

	type Edges = ReturnType<typeof inlineEdges>;
	/**
	 * The scroll that brings the chosen chip clear of the end fade can leave
	 * the chip before it cut down to its count („745" at 390), and a numeral
	 * without its label reads as a wrong number. When less than a word of the
	 * label would be left, scroll on until that chip sits in the fade's
	 * transparent edge (OVERFLOW_FADE's `--hide-start`, 0.75rem), as long as
	 * the chosen chip stays clear of the start fade. A chip that still shows
	 * its words stays: it says that the row goes on.
	 */
	function wholeChipAtStart(box: Edges, chosen: Edges, shift: number, clearance: number, rtl: boolean): number {
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
		const edge = box.start + 0.75 * rem;
		for (const b of buttons) {
			if (!b) continue;
			const r = inlineEdges(b.getBoundingClientRect(), rtl);
			if (r.start - shift >= edge || r.end - shift <= edge) continue;
			const count = b.querySelector('[data-slot="chip-count"]')?.getBoundingClientRect();
			// A hidden count (`countsFrom`) has no box: the words run to the chip's end.
			const words = count?.width ? inlineEdges(count, rtl).start : r.end;
			if (words - shift - box.start >= 2.5 * rem) return 0;
			const extra = r.end - shift - edge;
			return chosen.start - shift - extra >= box.start + clearance ? extra : 0;
		}
		return 0;
	}

	// ── multiple and removable ─────────────────────────────────────────────
	let groupEl = $state<HTMLElement | null>(null);

	function setValue(next: string[]): void {
		value = next;
		onValueChange?.(next);
	}

	function toggleValue(v: string): void {
		setValue(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
	}

	/**
	 * What „Alle zurücksetzen" may clear: the chips a person can toggle. A
	 * locked chip (disabled) keeps its state, on or off, because the person
	 * could not have set it and cannot set it back.
	 */
	const lockedOn = $derived(
		value.filter((v) => options.find((o) => o.value === v)?.disabled)
	);
	const resettable = $derived(showReset && value.length > lockedOn.length);

	/** The reset disappears with its own click: focus goes to the row, not <body>. */
	async function resetMultiple(): Promise<void> {
		setValue(lockedOn);
		await tick();
		groupEl?.querySelector<HTMLElement>('button')?.focus();
	}

	/**
	 * Where focus goes after a removal or a reset, resolved once the row has
	 * actually shrunk. A parent may drop the chip later than the click (a
	 * `goto` that rewrites the URL): reading the row right after `tick()`
	 * still found the removed button, which kept focus until it unmounted
	 * and dropped it on <body>. So the request waits for
	 * `items` to get shorter than it was, then reads the live row.
	 */
	let pendingFocus = $state<{ index: number; from: number } | null>(null);
	$effect(() => {
		const count = items.length;
		untrack(() => {
			const p = pendingFocus;
			if (!p || count >= p.from) return;
			pendingFocus = null;
			// Only where focus is still the row's to place: on <body> (the
			// removed button unmounted) or inside the row. A shrink that comes
			// after the person moved on must not pull focus back.
			const now = document.activeElement;
			if (now && now !== document.body && !groupEl?.contains(now)) return;
			const left = groupEl?.querySelectorAll<HTMLButtonElement>(
				'[data-slot="filter-chip-remove"]'
			);
			if (left && left.length > 0) left[Math.min(p.index, left.length - 1)]?.focus();
			else focusEmpty();
		});
	});

	/**
	 * The row is empty: focus goes to `emptyFocus` (the trigger that adds a
	 * filter) when the caller named one, else to the row, which then says
	 * `emptyLabel` (a focused empty group drew its ring as a 2px pink bar and announced nothing).
	 */
	function focusEmpty(): void {
		const target =
			typeof emptyFocus === 'string'
				? document.querySelector<HTMLElement>(emptyFocus)
				: emptyFocus;
		(target ?? groupEl)?.focus();
	}

	function resetRemovable(): void {
		pendingFocus = { index: 0, from: items.length };
		onReset?.();
	}

	/**
	 * A removed chip takes its button with it: focus moves to the chip that
	 * now holds its place (the next one), else the one before, else (an empty
	 * row) `emptyFocus` or the row. The buttons are read from the live DOM
	 * once the parent re-rendered: an index-bound ref array inside a keyed
	 * each kept the destroyed button in the removed slot.
	 */
	/** A press or key outside the row ends a pending focus request. */
	function dropStaleFocus(e: Event): void {
		if (pendingFocus && !(e.target instanceof Node && groupEl?.contains(e.target)))
			pendingFocus = null;
	}

	function removeItem(index: number): void {
		const key = items[index]?.key;
		if (key === undefined) return;
		pendingFocus = { index, from: items.length };
		onRemove?.(key);
	}
</script>

<svelte:window onpointerdown={dropStaleFocus} onkeydown={dropStaleFocus} />

{#if mode === 'multiple'}
	<div
		class={['flex min-w-0 flex-col gap-1', layout === 'scroll' ? 'items-stretch' : 'items-start']}
		data-slot="filter-chips"
		data-mode="multiple"
	>
		<div
			bind:this={groupEl}
			role="group"
			aria-label={ariaLabel}
			class={layout === 'grid'
				? `grid w-full ${CHIP_GAP}`
				: layout === 'scroll'
					? `${CHIP_ROW_SCROLL} ${bleed ? CHIP_ROW_BLEED_SCROLL : 'max-w-full'}`
					: `${CHIP_ROW} max-sm:flex-wrap max-sm:overflow-visible`}
			style:grid-template-columns={layout === 'grid' ? `repeat(${columns}, minmax(0, 1fr))` : undefined}
			use:overflowFade={{ tail: '[data-slot="chip-count"]' }}
		>
			{#each options as opt (opt.value)}
				<FilterChipToggle
					label={opt.label}
					count={opt.count}
					pressed={value.includes(opt.value)}
					disabled={opt.disabled}
					onToggle={() => toggleValue(opt.value)}
					data-testid={`${testIdPrefix}-${opt.value || 'alle'}`}
				/>
			{/each}
			{#if layout !== 'grid' && resettable}
				<!-- Its padding is hit area: wrapped onto a line of its own, the word
				     starts on the chips' edge. A scrolling row keeps it clear of the last chip. -->
				{@render reset(resetMultiple, layout === 'scroll' ? '' : '-ms-2')}
			{/if}
		</div>
		{#if layout === 'grid' && resettable}
			<!-- Under a grid the link starts flush with the chips: its padding is
			     hit area, so it is spent outside the column. -->
			{@render reset(resetMultiple, '-ms-2')}
		{/if}
	</div>
{:else if mode === 'removable'}
	<div
		bind:this={groupEl}
		role="group"
		aria-label={ariaLabel}
		tabindex="-1"
		class="flex min-w-0 flex-wrap items-center gap-2 rounded-control focus-visible:focus-ring"
		data-slot="filter-chips"
		data-mode="removable"
	>
		{#each items as item, i (item.key)}
			<FilterChipRemovable
				label={item.label}
				value={item.value}
				onRemove={() => removeItem(i)}
				data-testid={`${testIdPrefix}-${item.key}`}
			/>
		{:else}
			<!-- An empty row is never a bare focused group: it says so, at the
			     chips' height, so the ring frames words instead of a 2px bar. -->
			<span
				class="inline-flex h-[34px] items-center px-1 text-body text-ink-500 pointer-fine:h-[30px]"
				data-slot="filter-chips-empty">{emptyLabel}</span
			>
		{/each}
		{#if items.length > 1 && onReset}
			<!-- Its padding is hit area, spent outside the chip column: wrapped
			     onto a line of its own, the word starts on the chips' edge. -->
			{@render reset(resetRemovable, '-ms-2')}
		{/if}
	</div>
{:else}
	<div class={rowClass} role="radiogroup" aria-label={ariaLabel} data-slot="filter-chips" data-mode="single" use:overflowFade={{ tail: '[data-slot="chip-count"]' }}>
		{#each options as opt, i (opt.value)}
			{@const isActive = opt.value === active}
			{@const isZero = opt.count === 0}
			<button
				bind:this={buttons[i]}
				type="button"
				role="radio"
				aria-checked={isActive}
				tabindex={i === focusIndex ? 0 : -1}
				data-testid={`${testIdPrefix}-${opt.value || 'alle'}`}
				onclick={() => select(opt.value)}
				onkeydown={(event) => onKeydown(event, i)}
				class={[PILL_HULL, 'max-w-full min-w-11 justify-center']}
			>
				<span
					class={[
						PILL_CAP,
						'min-w-0',
						isActive && opt.selectedLook !== 'rest'
							? opt.selectedLook === 'quiet'
								? PILL_ON_QUIET
								: PILL_ON
							: isZero
								? PILL_OFF_ZERO
								: PILL_OFF,
						opt.count === undefined ? 'pe-[13px]' : 'pe-1.5',
						opt.count !== undefined && countHidden && 'max-md:pe-[13px]'
					]}
					><span class="min-w-0 truncate" {@attach cutTitle(opt.label)}>{opt.label}</span>{#if opt.count !== undefined}<span
							data-slot="chip-count"
							class={[PILL_COUNT, 'flex-none', pillCountClass(isActive && opt.selectedLook !== 'rest', isZero, opt.selectedLook === 'quiet'), countHidden && 'max-md:hidden']}
							>{opt.count.toLocaleString(aurora.locale)}</span
						>{/if}</span
				>
			</button>
		{/each}
	</div>
{/if}

{#snippet reset(onclick: () => void, extra: string = '')}
	<!-- Quiet, not a chip: it acts on the row instead of being one of its
	     values. 34/30 tall like the chips beside it, a 44px touch target. -->
	<button
		type="button"
		{onclick}
		onkeydown={(e) => {
			// Focus moves to a chip or the filter button while the key is down.
			if (e.key === 'Enter' && !e.repeat) untilKeyup('Enter');
		}}
		data-slot="filter-chips-reset"
		data-testid={`${testIdPrefix}-reset`}
		class="hit-area inline-flex h-[34px] flex-none items-center rounded-full px-2 text-body font-medium text-ink-700 underline decoration-1 underline-offset-2 transition-colors duration-(--dur-fast) hover:text-ink-900 hover:decoration-2 focus-visible:focus-ring pointer-fine:h-[30px] {extra}"
	>
		{resetLabel}
	</button>
{/snippet}
