<script lang="ts" module>
	import type { Component, Snippet } from 'svelte';
	import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import type { Option, OptionKey } from '../../../engines/collection/index.js';
	import type { WithElementRef } from '../../../utils.js';
	import type { SegmentChip } from '../segmented-control/segment-chip.js';
	import type { TabItem } from './tab-items.js';

	/**
	 * `underline`: a strip under a page title, one brand rule under the active
	 * label. `soft`: the same strip, the active label on a filled shape in the
	 * selection tint. `segmented`: the recessed track for a few views inside a
	 * card, the same track SegmentedControl wears. `pill`: deprecated, the same
	 * as `segmented`.
	 *
	 * Tabs switch which content you look at. `ui/segmented-control` sets a
	 * property of the content you are already looking at. They look similar on
	 * purpose and must not be swapped: a segmented control belongs in a form, a
	 * tab never does.
	 */
	export type TabsVariant = 'underline' | 'soft' | 'segmented' | 'pill';

	/**
	 * A tablist needs a name, and the type says so: the native `aria-label` or
	 * `aria-labelledby`, or the deprecated alias.
	 */
	export type TabsName =
		| {
				'aria-label': string;
				/**
				 * The tablist's accessible name.
				 * @deprecated Use `aria-label`.
				 */
				ariaLabel?: string;
		  }
		| {
				'aria-labelledby': string;
				/**
				 * The tablist's accessible name.
				 * @deprecated Use `aria-label`.
				 */
				ariaLabel?: string;
		  }
		| {
				'aria-label'?: undefined;
				/**
				 * The tablist's accessible name.
				 * @deprecated Use `aria-label`.
				 */
				ariaLabel: string;
		  };

	/** What `itemProps` may set on one tab; its role, its state and its place in the tab order are the strip's. */
	export type TabAttributes = Omit<HTMLButtonAttributes, 'children' | 'disabled' | 'role' | 'tabindex' | 'type'>;
	/** What `panelProps` may set on one panel; whether it shows is the strip's. */
	export type TabPanelAttributes = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'hidden' | 'role'>;

	export interface TabsBaseProps<T, K extends string> {
		/** The active tab's key; bindable. Without it the first tab that is not off is active. */
		value?: NoInfer<K>;
		/** Called with the new tab's key after a person changed it; not on a press of the active tab, and not when a controlled caller refused. */
		onValueChange?: (value: K) => void;
		/** The item's identity: what `value` holds, and the base of the tab's and the panel's ids. Default `item.value`. */
		getKey?: (item: T) => K;
		/** The tab's visible text and accessible name; default `item.label`. */
		getLabel?: (item: T) => string;
		/** A number after the label, in the app's number format; part of the tab's name. */
		getCount?: (item: T) => number | undefined;
		/** What the count means ("4 open"): a screen reader hears it instead of the bare figure. */
		getCountLabel?: (item: T) => string | undefined;
		/** An icon component before the label, drawn at 16 px and hidden from a screen reader; the label always stays. */
		getIcon?: (item: T) => Component | undefined;
		/**
		 * Whether a tab is off. `true` takes it out of the arrow keys' way; a
		 * string is the reason: the tab then still takes focus and shows why, but
		 * never activates. Default `item.disabled`.
		 */
		getDisabled?: (item: T) => boolean | string;
		/** Attributes of one tab: a test id, a class, a handler, an `id` the panel then points at. */
		itemProps?: (item: T) => TabAttributes;
		/** The content of a tab, drawn in its panel right after the strip. For a panel elsewhere use `TabPanel`. */
		panel?: Snippet<[T]>;
		/** Attributes of one tab's panel, such as a class or `tabindex`. */
		panelProps?: (item: T) => TabPanelAttributes;
		/** With `panel`: every panel stays in the page, the others hidden, so they keep their state. Default: only the active one. */
		keepMounted?: boolean;
		/**
		 * `automatic` (default): an arrow key activates the tab it reaches.
		 * `manual`: it only moves focus, and Enter or Space activates; for
		 * contents that load when they are shown.
		 */
		activation?: 'automatic' | 'manual';
		/**
		 * How the tabs look: `underline` or `soft` for page sections, `segmented`
		 * for a few views inside a card. Default: the app's `tabsVariant`
		 * (`provideAurora`, `AuroraRoot`), else `underline`. `pill` is a
		 * deprecated spelling of `segmented`.
		 */
		variant?: TabsVariant;
		/**
		 * `underline` only: the active rule's colour. `brand` (default) for a
		 * strip that switches places; `selection` for one that selects data
		 * and should not look like a place.
		 */
		indicator?: 'brand' | 'selection';
		/**
		 * `underline` and `soft`: the hairline under the whole strip. Default: on
		 * for `underline`, whose rule stands on it, off for `soft`, whose filled
		 * shape is mark enough. Turn it off in a pinned header, where no line may
		 * stand on the edge that content runs under, or where the bar around it
		 * has its own.
		 */
		line?: boolean;
		/**
		 * `segmented` only: `stretch` (default) shares the width of the container
		 * among the tabs, `hug` keeps the track as wide as its labels.
		 */
		layout?: 'hug' | 'stretch';
		/**
		 * `segmented` only, the edge of the chosen tab: `edged` is the firm one,
		 * `plain` the faint one of its lift. Default: the app's `segmentChip`,
		 * else `edged`.
		 */
		chip?: SegmentChip;
		/**
		 * The active tab's id, held by the caller.
		 * @deprecated Use `value`.
		 */
		active?: NoInfer<K>;
		/**
		 * Called with the tab a person picks.
		 * @deprecated Use `onValueChange`.
		 */
		onSelect?: (id: K) => void;
	}

	/**
	 * `getKey` and `getLabel` are needed unless an item already reads
	 * `{ value, label }`. This stands in for the engine's `Accessors` (C-COLL-2),
	 * which states their types as well: beside the documented props of
	 * `TabsBaseProps`, and with `items` or `tabs` to choose from, a second
	 * statement leaves the parameter of a caller's `(item) => …` without a type.
	 * So this says only that the two are there and not `undefined`.
	 */
	type NeededAccessors<T> = [T] extends [Option<string>]
		? unknown
		: { getKey: NonNullable<unknown>; getLabel: NonNullable<unknown> };

	/** `items`, or the deprecated `tabs`; never both. */
	export type TabsItems<T> =
		| ({
				/** The tabs, in order. Anything but `{ value, label }` names `getKey` and `getLabel`. */
				items: readonly T[];
				/** Not beside `items`. */
				tabs?: undefined;
		  } & NeededAccessors<T>)
		| {
				/** Not beside `tabs`. */
				items?: undefined;
				/**
				 * The tabs as `{ id, label, count }`.
				 * @deprecated Use `items` with `getKey`, `getLabel` and `getCount`.
				 */
				tabs: TabItem[];
		  };

	export type TabsProps<T = TabItem, K extends string = OptionKey<T>> = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'role'>,
		HTMLDivElement
	> &
		TabsBaseProps<T, K> &
		TabsName &
		TabsItems<T>;
</script>

<script lang="ts" generics="T = TabItem, K extends string = OptionKey<T>">
	/**
	 * @component
	 * A strip of tabs that switches between contents of one subject, and the
	 * panel of the active one (`panel`). `ref`, `id` and every other attribute
	 * reach the tablist, `class` the frame around it.
	 *
	 * Keyboard follows WAI-ARIA: the arrow keys, Home and End move between the
	 * tabs and activate on the way, unless `activation="manual"`. The
	 * deprecated link tabs only take focus, because arrowing through them must
	 * not open a page on every step.
	 */
	import { untrack } from 'svelte';
	import { DEV } from 'esm-env';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lock from '@lucide/svelte/icons/lock';
	import { cn } from '../../../utils.js';
	import { useAurora } from '../_shared/aurora-context.js';
	import { SEGMENT_LABEL } from '../segmented-control/segment-class.js';
	import { isRtl, overflowFade, scrollFromStart, slidingIndicator } from '../segmented-control/sliding-indicator.js';
	import TabPanel from './TabPanel.svelte';
	import {
		entryTab,
		firstActive,
		nextStop,
		tabId,
		tabPanelId,
		tabsFromItems,
		tabsFromLegacy,
		warnTabLinks,
		type DrawnTab
	} from './tab-items.js';
	import { panelInPage } from './tab-panels.js';
	import { edgeState, restingScroll, type EdgeState, type TabLabelBox } from './tab-scroll.js';
	import { CHEVRON, frameClass, indicatorClass, LABEL_CAP, laneClass, markClass, REASON_ROW, reasonClass, stripClass, tabClass } from './tabs-class.js';
	import { SEGMENT_CHIP } from '../segmented-control/segment-chip.js';
	import { TABS_VARIANT } from './variant.js';

	let {
		ref = $bindable(null),
		class: className,
		id,
		items,
		tabs: legacyTabs,
		getKey = (item: T) => (item as Option<K>).value,
		getLabel = (item: T) => (item as Option).label,
		getCount,
		getCountLabel,
		getIcon,
		getDisabled = (item: T) => (item as Option).disabled ?? false,
		itemProps,
		panel,
		panelProps,
		keepMounted = false,
		activation = 'automatic',
		value = $bindable(),
		active: activeAlias,
		variant: variantProp,
		indicator = 'brand',
		line: lineProp,
		layout = 'stretch',
		chip,
		'aria-label': ariaLabelAttr,
		ariaLabel: ariaLabelAlias,
		onValueChange,
		onSelect,
		...rest
	}: TabsProps<T, K> = $props();

	const aurora = useAurora();
	const uid = $props.id();

	const tabs = $derived<DrawnTab<T, K>[]>(
		items
			? tabsFromItems(items, { getKey, getLabel, getCount, getCountLabel, getIcon, getDisabled })
			: tabsFromLegacy<T, K>(legacyTabs ?? [])
	);
	const active = $derived<K | undefined>(value ?? activeAlias ?? firstActive(tabs));
	const entry = $derived(entryTab(tabs, active));
	const look = $derived(
		variantProp === 'pill' ? 'segmented' : (variantProp ?? aurora.tabsVariant ?? TABS_VARIANT)
	);
	const line = $derived(lineProp ?? look === 'underline');
	const hug = $derived(layout === 'hug');
	const plain = $derived((chip ?? aurora.segmentChip ?? SEGMENT_CHIP) === 'plain');
	const rule = $derived(indicator === 'selection' ? 'bg-selection' : 'bg-primary');
	/** Changes when a tab is added, removed or moved, not when the caller passes an equal list. */
	const order = $derived(tabs.map((t) => t.key).join('\0'));

	/** Every id starts with the strip's, so two strips with equal keys share none. */
	const stripId = $derived(id ?? uid);
	/** A caller that draws its own panels for the deprecated `tabs` finds them by the ids it always had. */
	const byHand = $derived(items === undefined && !panel);
	const tabIdOf = (tab: DrawnTab<T, K>) =>
		itemProps?.(tab.item)?.id ?? tabId(tab.key, byHand ? undefined : stripId);

	/** What a tab controls: a panel that is in the page, else nothing. */
	function controlled(tab: DrawnTab<T, K>): string | undefined {
		const isActive = tab.key === active;
		if (tab.href) return undefined;
		if (byHand) return isActive ? tabPanelId(tab.key) : undefined;
		if (!panel) return panelInPage(stripId, tab.key);
		return isActive || keepMounted ? (panelProps?.(tab.item)?.id ?? tabPanelId(tab.key, stripId)) : undefined;
	}

	if (DEV) $effect(() => warnTabLinks(legacyTabs));

	function select(key: K) {
		if (activeAlias === undefined) {
			const before = active;
			value = key;
			// Read back: a controlled caller may have refused or changed the pick.
			if (active === before || active === undefined) return;
			onValueChange?.(active);
			onSelect?.(active);
			return;
		}
		// A caller on the deprecated `active` owns the selection. Writing the
		// local `value` here would shadow `active` for good, and the strip would
		// stop following its caller.
		onValueChange?.(key);
		onSelect?.(key);
	}

	function press(e: MouseEvent, tab: DrawnTab<T, K>, onclick: TabAttributes['onclick']) {
		if (onclick) {
			onclick(e as Parameters<typeof onclick>[0]);
			if (e.defaultPrevented) return;
		}
		// Safari gives a pressed button no focus, and the reason shows with it.
		if (tab.reason) {
			(e.currentTarget as HTMLElement).focus({ preventScroll: true });
			at = tab.key;
		} else if (!tab.href) select(tab.key);
	}

	/**
	 * The tab a person is at, by pointer or by focus. One that is off shows
	 * its reason meanwhile, in a bubble under it. Not a Tooltip: that never
	 * shows under a finger, and it would double the size of this entry.
	 */
	let at = $state<string | null>(null);
	/** Where the bubble starts, from the strip's inline start. */
	let reasonStart = $state(0);
	const reasonAt = $derived(tabs.findIndex((t) => t.reason && t.key === at));

	/** The pointer or focus came to `target`. Where that is no tab, the focused one counts. */
	function goTo(target: EventTarget | null) {
		const from = target instanceof Element ? target : null;
		if (from?.closest('[data-slot="tab-reason"]')) return;
		const focused = ref?.contains(document.activeElement) ? document.activeElement : null;
		const tab = from?.closest('[role="tab"]') ?? focused?.closest('[role="tab"]');
		at = (tab as HTMLElement | null | undefined)?.dataset['tabId'] ?? null;
	}

	// After the key press that got here has set the strip gliding: the bubble
	// stands where the tab will be.
	$effect(() => {
		const strip = ref;
		const tab = strip && tabElements(strip)[reasonAt];
		if (!strip || !tab) return;
		const start = isRtl(strip) ? strip.clientWidth - tab.offsetLeft - tab.offsetWidth : tab.offsetLeft;
		reasonStart = Math.max(0, start - (gliding ? restLeft : scrollFromStart(strip)));
	});

	// On the document: a mouse can open the bubble while focus is elsewhere,
	// and iOS leaves focus on the tab when a person taps beside it. Esc closes
	// the bubble alone, not the dialog the strip may stand in.
	$effect(() => {
		if (reasonAt < 0) return;
		const onkeydown = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			e.preventDefault();
			e.stopPropagation();
			at = null;
		};
		const onpointerdown = (e: PointerEvent) => {
			if (!ref?.parentElement?.contains(e.target as Node)) at = null;
		};
		document.addEventListener('keydown', onkeydown, true);
		document.addEventListener('pointerdown', onpointerdown, true);
		return () => {
			document.removeEventListener('keydown', onkeydown, true);
			document.removeEventListener('pointerdown', onpointerdown, true);
		};
	});

	/**
	 * Bring the active tab into the strip's view by scrolling the STRIP, and
	 * only sideways. `scrollIntoView` scrolls every scrolling ancestor too, so a
	 * strip below the fold would pull the page down. The first placement is
	 * instant; a change glides unless the person asked for reduced motion.
	 *
	 * WHERE it rests is restingScroll's (tab-scroll.ts): it scores what a
	 * person sees at each candidate position, by the label text inside each
	 * tab's padding, against the edge fade (OVERFLOW_FADE). It counts from the
	 * inline start; `measure`, `scrollFromStart` and `place` convert from and to
	 * the physical scrollLeft, so RTL needs no second set of rules.
	 *
	 * SCROLL CHEVRONS: every edge that content hides past gets one, on any
	 * pointer, because a mouse has no swipe and no visible scrollbar. It
	 * scrolls by one tab, is aria-hidden and takes no tab stop, since the arrow
	 * keys already reach every tab. It is exactly as wide as the fade's
	 * transparent run (HIDE_CHEVRON) and as tall as the strip, and has no touch
	 * hull: a hull would lie over the tab beside it, and a finger swipes.
	 */
	let edges = $state<{ start: EdgeState; end: EdgeState }>({ start: 'none', end: 'none' });
	const chevronStart = $derived(edges.start !== 'none');
	const chevronEnd = $derived(edges.end !== 'none');

	/**
	 * The fade's transparent part (plain, to judge a cue; under a chevron,
	 * which every hiding edge has) and its whole length, in rem.
	 */
	const HIDE = 0.75;
	const HIDE_CHEVRON = 1.75;
	const FADE_LEN = 3.5;

	interface Geometry {
		width: number;
		max: number;
		labels: TabLabelBox[];
		activeIndex: number;
		rem: number;
	}

	const tabElements = (strip: HTMLElement) => [...strip.querySelectorAll<HTMLElement>('[role="tab"]')];

	function measure(strip: HTMLElement): Geometry | null {
		const els = tabElements(strip);
		const activeIndex = els.findIndex((t) => t.getAttribute('aria-selected') === 'true');
		const max = strip.scrollWidth - strip.clientWidth;
		// A strip with no selected tab still measures: its edges still fade
		// and the arrow keys still bring a focused tab into view.
		if (max <= 1) return null;
		const width = strip.clientWidth;
		const rtl = isRtl(strip);
		return {
			width,
			max,
			activeIndex,
			rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
			labels: els.map((t) => {
				const cs = getComputedStyle(t);
				const start = rtl ? width - t.offsetLeft - t.offsetWidth : t.offsetLeft;
				return {
					start: start + (parseFloat(cs.paddingInlineStart) || 0),
					end: start + t.offsetWidth - (parseFloat(cs.paddingInlineEnd) || 0)
				};
			})
		};
	}

	/** Where the strip should be, and whether it is still on its way there. */
	let restLeft = Number.NaN;
	let gliding = false;
	let fadeStart = 0;
	let fadeEnd = 0;
	/** At rest, a leading transparent run that covers a cut label (restingScroll). */
	let clearStart = 0;

	/** The edges at `left`, and the custom properties that follow from them. */
	function settleEdges(strip: HTMLElement, g: Geometry | null, left: number) {
		if (!g) {
			edges = { start: 'none', end: 'none' };
			for (const p of ['--fade-start', '--fade-end', '--hide-start', '--hide-end'])
				strip.style.removeProperty(p);
			return;
		}
		// Any hidden content past an edge shows a chevron, whether or not a cut
		// label is still legible there.
		edges = edgeState({ width: g.width, max: g.max, left, labels: g.labels, hidden: HIDE * g.rem });
		const chev = { start: chevronStart, end: chevronEnd };
		for (const side of ['start', 'end'] as const) {
			const plain = (chev[side] ? HIDE_CHEVRON : HIDE) * g.rem;
			const hide = side === 'start' ? Math.max(plain, clearStart) : plain;
			const fade = side === 'start' ? fadeStart : fadeEnd;
			strip.style.setProperty(`--hide-${side}`, `${hide}px`);
			strip.style.setProperty(`--fade-${side}`, `${Math.max(fade, hide + 8)}px`);
		}
	}

	/**
	 * Tell the labels how wide the strip is, while it overflows (LABEL_CAP).
	 * Measured without the cap: in a strip that hugs its content, a cap taken
	 * from the capped width would shrink on every pass.
	 */
	function capLabels(strip: HTMLElement) {
		strip.style.removeProperty('--tabs-w');
		if (strip.scrollWidth - strip.clientWidth > 1)
			strip.style.setProperty('--tabs-w', `${strip.clientWidth}px`);
		// A cut label says its whole text on hover; one that fits needs no second one.
		for (const label of strip.querySelectorAll<HTMLElement>('[role="tab"] .truncate')) {
			if (label.scrollWidth > label.clientWidth) label.title = label.textContent ?? '';
			else label.removeAttribute('title');
		}
	}

	/**
	 * Rest the strip. `show` is the tab to bring into full view (a chevron's
	 * next tab); by default the active one.
	 */
	function place(strip: HTMLElement, glide: boolean, show?: number) {
		capLabels(strip);
		const g = measure(strip);
		if (!g) {
			restLeft = Number.NaN;
			clearStart = 0;
			settleEdges(strip, null, 0);
			return;
		}
		const current = scrollFromStart(strip);
		const target = show ?? g.activeIndex;
		if (target < 0) {
			// Nothing to bring into view: judge the edges where the strip is.
			restLeft = Number.NaN;
			clearStart = 0;
			settleEdges(strip, g, current);
			return;
		}
		const fullFade = FADE_LEN * g.rem;
		const resting = restingScroll({
			width: g.width,
			max: g.max,
			current,
			labels: g.labels,
			active: target,
			hidden: HIDE_CHEVRON * g.rem,
			fade: fullFade,
			chevrons: true
		});
		fadeStart = resting.fadeStart;
		fadeEnd = resting.fadeEnd;
		clearStart = resting.clearStart;
		restLeft = resting.left;
		// Judge the edges where the strip will be, so a chevron does not
		// flicker on the way there.
		settleEdges(strip, g, resting.left);
		if (Math.abs(resting.left - current) > 1) {
			const still = !glide || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			gliding = !still;
			strip.scrollTo({ left: isRtl(strip) ? -resting.left : resting.left, behavior: still ? 'instant' : 'smooth' });
		} else {
			gliding = false;
		}
	}

	/** A chevron: rest as if the next hidden tab in that direction were the one to show. */
	function scrollByTab(dir: 1 | -1) {
		const strip = ref;
		if (!strip) return;
		const g = measure(strip);
		if (!g) return;
		at = null;
		const left = scrollFromStart(strip);
		const index =
			dir > 0
				? g.labels.findIndex((l) => l.end > left + g.width - fadeEnd)
				: g.labels.findLastIndex((l) => l.start < left + fadeStart);
		if (index >= 0) place(strip, true, index);
	}

	/**
	 * Mount, and again when the tabs change: re-place on a resize of the
	 * strip or of any tab (a count, a label), once web fonts arrive if they
	 * have not yet, and when the primary pointer changes. Follow a swipe:
	 * when the person moves the strip away from its rest, the fades go back
	 * to full length (a shortened one only protected the active label at
	 * rest) and the edges are judged where it stopped.
	 *
	 * None of this may re-run when only the active tab changes: an already
	 * resolved `fonts.ready` would place the strip instantly right after the
	 * glide began, and cancel it.
	 */
	$effect(() => {
		const strip = ref;
		void order;
		if (!strip) return;
		let alive = true;
		const replace = () => alive && place(strip, gliding);
		const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(replace);
		ro?.observe(strip);
		for (const t of tabElements(strip)) ro?.observe(t);
		if (document.fonts && document.fonts.status !== 'loaded') {
			void document.fonts.ready.then(() => alive && place(strip, false));
		}

		let frame = 0;
		const onScroll = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				if (!alive) return;
				const left = scrollFromStart(strip);
				if (gliding && Math.abs(left - restLeft) <= 1) gliding = false;
				if (gliding) return;
				const g = measure(strip);
				if (g && !(Math.abs(left - restLeft) <= 1)) {
					const full = FADE_LEN * g.rem;
					fadeStart = full;
					fadeEnd = full;
					clearStart = 0;
					restLeft = Number.NaN;
				}
				settleEdges(strip, g, left);
			});
		};
		// A person taking hold of the strip ends a glide.
		const takeOver = (e: Event) => {
			gliding = false;
			// The bubble would stay behind while its tab scrolls away.
			if (e.type === 'wheel' || e.type === 'touchstart') at = null;
		};
		strip.addEventListener('scroll', onScroll, { passive: true });
		for (const type of ['wheel', 'touchstart', 'pointerdown'] as const)
			strip.addEventListener(type, takeOver, { passive: true });
		return () => {
			alive = false;
			ro?.disconnect();
			cancelAnimationFrame(frame);
			strip.removeEventListener('scroll', onScroll);
			for (const type of ['wheel', 'touchstart', 'pointerdown'] as const)
				strip.removeEventListener(type, takeOver);
		};
	});

	/** The active tab changed (or the strip mounted): rest it, gliding from the second time in the same strip (another look mounts a new one). */
	let placedIn: HTMLElement | null = null;
	$effect(() => {
		void active;
		// A new style of the caller's replaces the one the measured values are in.
		void rest.style;
		const strip = ref;
		if (!strip) return;
		untrack(() => place(strip, placedIn === strip));
		placedIn = strip;
	});

	/**
	 * Arrow keys walk the strip: the focused tab rests in full view, clear of
	 * the fades and the chevrons, as a chevron's next tab does. The
	 * browser's own focus scroll would stop it under an edge fade, its label
	 * and its inset ring half covered.
	 */
	function focusTab(strip: HTMLElement, index: number) {
		const tab = tabs[index];
		if (!tab) return;
		tabElements(strip)[index]?.focus({ preventScroll: true });
		place(strip, true, index);
		if (activation === 'automatic' && !tab.href && !tab.reason) select(tab.key);
	}

	function handleKeydown(e: KeyboardEvent) {
		// With a modifier the key is the browser's (Alt+Left is Back).
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		const strip = ref;
		const from = strip ? tabElements(strip).findIndex((t) => t.contains(e.target as Node)) : -1;
		if (!strip || from < 0) return;
		// The arrow that points the way the tabs run goes to the next one.
		const step = isRtl(strip) ? -1 : 1;
		switch (e.key) {
			case 'ArrowRight':
				e.preventDefault();
				focusTab(strip, nextStop(tabs, from, step));
				break;
			case 'ArrowLeft':
				e.preventDefault();
				focusTab(strip, nextStop(tabs, from, step === 1 ? -1 : 1));
				break;
			case 'Home':
				e.preventDefault();
				focusTab(strip, nextStop(tabs, -1, 1));
				break;
			case 'End':
				e.preventDefault();
				focusTab(strip, nextStop(tabs, tabs.length, -1));
				break;
			case ' ': {
				// A tab opens with Space as with Enter; on a link the browser would scroll the page instead.
				const link = (e.target as Element).closest<HTMLElement>('a[role="tab"]');
				if (!link) break;
				e.preventDefault();
				if (!e.repeat) link.click();
				break;
			}
		}
	}
</script>

<!-- `pointerdown` is prevented so a click does not move focus onto an aria-hidden control. -->
{#snippet chevron(side: 'start' | 'end', show: boolean)}
	<button
		type="button"
		tabindex="-1"
		aria-hidden="true"
		data-slot="tabs-scroll"
		data-side={side}
		hidden={!show}
		onpointerdown={(e) => e.preventDefault()}
		onclick={() => scrollByTab(side === 'end' ? 1 : -1)}
		class={cn(CHEVRON, side === 'end' ? 'end-0' : 'start-0')}
	>
		<span
			class={cn(
				'grid size-6 place-items-center rounded-full transition-colors duration-(--dur-fast)',
				look === 'segmented' ? 'group-hover/chevron:bg-card' : 'group-hover/chevron:bg-secondary'
			)}
		>
			{#if side === 'end'}
				<ChevronRight class="size-4 rtl:-scale-x-100" />
			{:else}
				<ChevronLeft class="size-4 rtl:-scale-x-100" />
			{/if}
		</span>
	</button>
{/snippet}

<!-- A tab's content. A label that turns 600 sits in a box that reserves that
     width (SEGMENT_LABEL's hidden twin), so no tab changes its width as the
     selection moves; in `soft` from the start edge: centred, a regular label
     would move by a pixel as it turns bold. -->
{#snippet face(tab: DrawnTab<T, K>)}
	{@const Icon = tab.icon}
	{#if Icon}<Icon class="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />{/if}
	{#if look === 'underline'}
		<span class={cn('min-w-0 truncate', LABEL_CAP)}>{tab.label}</span>
	{:else}
		<span
			data-slot="segment-label"
			data-label={tab.label}
			class={cn(SEGMENT_LABEL, look === 'soft' ? 'items-start after:font-semibold' : 'items-center', LABEL_CAP, 'after:max-w-full')}
			><span class="max-w-full truncate">{tab.label}</span></span
		>
	{/if}
	{#if tab.count !== undefined}
		<span
			aria-hidden={tab.countLabel ? 'true' : undefined}
			class={cn('text-micro font-semibold tabular-nums', look === 'underline' && !tab.locked && !tab.reason && 'text-ink-500')}
			>{tab.count.toLocaleString(aurora.locale)}</span
		>
		{#if tab.countLabel}<span class="sr-only">{tab.countLabel}</span>{/if}
	{/if}
	<!-- A finger has no hover: at rest the lock says that this tab has something to say. -->
	{#if tab.reason}<Lock data-slot="tab-lock" class="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />{/if}
{/snippet}

<!-- Another look is a new strip: its tabs have other widths, and the mark measures on mount. -->
{#key look}
	<div
		data-slot="tabs"
		data-variant={look}
		data-orientation="horizontal"
		class={cn(frameClass(look, line, hug, plain), className)}
	>
		<div
			role="presentation"
			class={laneClass(look, line)}
			onpointerover={(e) => e.pointerType === 'mouse' && goTo(e.target)}
			onpointerleave={(e) => e.pointerType === 'mouse' && goTo(null)}
			onfocusin={(e) => goTo(e.target)}
			onfocusout={() => (at = null)}
		>
			{@render chevron('start', chevronStart)}
			{@render chevron('end', chevronEnd)}
			<div
				bind:this={ref}
				use:slidingIndicator={{ selected: '[aria-selected="true"]', key: rest.style ? `${active} ${rest.style}` : active }}
				use:overflowFade
				aria-label={ariaLabelAttr ?? ariaLabelAlias}
				{...rest}
				{id}
				role="tablist"
				data-slot="tabs-list"
				data-variant={look}
				data-orientation="horizontal"
				class={stripClass(look)}
				onkeydown={(e) => {
					rest.onkeydown?.(e);
					handleKeydown(e);
				}}
			>
				<!-- The mark travels: the active tab's own mark hands over to it once
				     the strip is measured, and forced colours keep the tab's own. -->
				<span
					data-slot={look === 'segmented' ? 'segment-indicator' : 'tab-indicator'}
					aria-hidden="true"
					class={indicatorClass(look, rule)}
				></span>
				{#each tabs as tab, i (tab.key)}
					{@const own = itemProps?.(tab.item)}
					{@const isActive = tab.key === active}
					{@const disabled = tab.locked || !!tab.reason}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<svelte:element
						this={tab.href ? 'a' : 'button'}
						data-testid={tab.testId}
						{...own}
						role="tab"
						id={tabIdOf(tab)}
						href={tab.href}
						type={tab.href ? undefined : 'button'}
						disabled={tab.locked ? true : undefined}
						aria-disabled={tab.reason ? 'true' : undefined}
						aria-describedby={[own?.['aria-describedby'], tab.reason && `${tabIdOf(tab)}-reason`].filter(Boolean).join(' ') ||
							undefined}
						aria-selected={isActive}
						aria-controls={controlled(tab)}
						aria-current={tab.href && isActive ? 'page' : undefined}
						tabindex={tab.key === entry ? 0 : -1}
						data-tab-id={tab.key}
						data-active={isActive}
						data-state={isActive ? 'active' : 'inactive'}
						data-disabled={disabled ? '' : undefined}
						onclick={(e: MouseEvent) => press(e, tab, own?.onclick)}
						class={cn(tabClass(look, { active: isActive, disabled, first: i === 0, hug, counted: tab.count !== undefined && !tab.reason }), own?.class)}
					>
						{@render face(tab)}
						{#if isActive && look !== 'segmented'}
							<span aria-hidden="true" class={markClass(look, rule)}></span>
						{/if}
					</svelte:element>
				{/each}
			</div>
			<!-- Outside the tablist, which holds tabs only. The empty span pushes the
			     bubble under its tab and gives way when the bubble needs the room. -->
			{#each tabs as tab, i (tab.key)}
				{#if tab.reason}
					<div hidden={i !== reasonAt} class={REASON_ROW}>
						<span class="min-w-0 shrink" style:width={i === reasonAt ? `${reasonStart}px` : undefined}></span>
						<span id="{tabIdOf(tab)}-reason" data-slot="tab-reason" class={reasonClass(look)}>{tab.reason}</span>
					</div>
				{/if}
			{/each}
		</div>
	</div>
{/key}

{#if panel}
	{#each tabs as tab (tab.key)}
		{@const isActive = tab.key === active}
		{#if isActive || keepMounted}
			<TabPanel tabs={stripId} value={tab.key} aria-labelledby={tabIdOf(tab)} {...panelProps?.(tab.item)} hidden={!isActive}>
				{@render panel(tab.item)}
			</TabPanel>
		{/if}
	{/each}
{/if}
