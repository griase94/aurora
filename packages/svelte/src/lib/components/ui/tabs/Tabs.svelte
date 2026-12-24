<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import {
		SEGMENT_BASE,
		SEGMENT_CORNER,
		SEGMENT_INDICATOR,
		SEGMENT_LABEL,
		OVERFLOW_FADE,
		SEGMENT_OFF,
		SEGMENT_ON,
		SEGMENT_SIZE,
		SEGMENT_TRACK_GROUP,
		SEGMENT_TRACK_SHAPE,
		SEGMENT_TRACK_SURFACE
	} from '../segmented-control/segment-class.js';
	import {
		isRtl,
		overflowFade,
		OVERFLOW_FADE_RTL,
		scrollFromStart,
		slidingIndicator
	} from '../segmented-control/sliding-indicator.js';
	import { edgeState, restingScroll, type EdgeState, type TabLabelBox } from './tab-scroll.js';
	import { TABS_VARIANT } from './variant.js';
	import { useAurora } from '../_shared/aurora-context.js';
	import { untrack } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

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

	export interface TabItem {
		/** Names the tab: the strip's `value`, and the base of the tab's and the panel's element ids. */
		id: string;
		/** The visible text and accessible name. */
		label: string;
		/** Present ⇒ the tab is a real link (own URL, middle-click, back button). */
		href?: string;
		/** A number after the label, in the app's number format. Read as part of the tab's name. */
		count?: number;
		'data-testid'?: string;
	}

	/**
	 * A tablist needs a name, and the type says so: the native `aria-label`, or
	 * the deprecated alias.
	 */
	export type TabsName =
		| {
				'aria-label': string;
				/** @deprecated Use `aria-label`. */
				ariaLabel?: string;
		  }
		| {
				'aria-label'?: undefined;
				/** @deprecated Use `aria-label`. */
				ariaLabel: string;
		  };

	export type TabsProps = TabsBaseProps & TabsName;

	export interface TabsBaseProps {
		/** The tabs, in order, each with its value and label. */
		tabs: TabItem[];
		/**
		 * The active tab's id; bindable (the kit's one value API). For link tabs
		 * the route decides; pass it in.
		 */
		value?: string;
		/** @deprecated Use `value`. */
		active?: string;
		/**
		 * How the tabs look: `underline` or `soft` for page sections, `segmented`
		 * for a few views inside a card. Default: the app's `tabsVariant`
		 * (`provideAurora`, `AuroraRoot`), else `underline`. `pill` is a
		 * deprecated spelling of `segmented`.
		 */
		variant?: TabsVariant;
		/**
		 * `underline` only: the active rule's colour. `brand` (default) for a
		 * strip that switches places; `selection` for one that selects data,
		 * such as saved views of a list.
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
		/** Called with the new tab's id when a person changes it. Button tabs only: link tabs navigate. */
		onValueChange?: (id: string) => void;
		/** @deprecated Use `onValueChange`. */
		onSelect?: (id: string) => void;
		class?: string;
		'data-testid'?: string;
	}

	/** The panel a tab controls. Callsites use these two on the panel element. */
	export const tabId = (id: string) => `tab-${id}`;
	export const tabPanelId = (id: string) => `tab-panel-${id}`;
</script>

<script lang="ts">
	/**
	 * @component
	 * A strip of tabs that switches between contents of one subject. The caller
	 * renders the panel, with `tabPanelId` and `tabId`.
	 *
	 * Keyboard follows WAI-ARIA, with one deliberate split: button tabs
	 * activate on arrow (automatic activation, the pattern's default), link
	 * tabs only move focus, because arrowing through a link strip must not
	 * navigate on every step.
	 */
	let {
		tabs,
		value = $bindable(),
		active: activeAlias,
		variant: variantProp,
		indicator = 'brand',
		line: lineProp,
		layout = 'stretch',
		'aria-label': ariaLabelAttr,
		ariaLabel: ariaLabelAlias,
		onValueChange,
		onSelect,
		class: className,
		'data-testid': testId
	}: TabsProps = $props();

	const aurora = useAurora();

	const active = $derived(value ?? activeAlias ?? tabs[0]?.id ?? '');
	/**
	 * A strip whose value names no tab (a list whose question is no view)
	 * keeps one Tab stop: the first tab, so the tablist stays reachable.
	 */
	const entryId = $derived(tabs.some((t) => t.id === active) ? active : tabs[0]?.id);
	const ariaLabel = $derived(ariaLabelAttr ?? ariaLabelAlias);
	const variant = $derived(
		variantProp === 'pill' ? 'segmented' : (variantProp ?? aurora.tabsVariant ?? TABS_VARIANT)
	);
	const line = $derived(lineProp ?? variant === 'underline');
	/** Changes when a tab is added, removed or moved, not when the caller passes an equal list. */
	const order = $derived(tabs.map((t) => t.id).join('\0'));

	let listEl = $state<HTMLElement | null>(null);

	function select(id: string) {
		if (activeAlias === undefined) {
			const before = active;
			value = id;
			// Read back: a controlled caller may have refused or changed the pick.
			if (active === before) return;
			onValueChange?.(active);
			onSelect?.(active);
			return;
		}
		// A caller on the deprecated `active` owns the selection. Writing the
		// local `value` here would shadow `active` for good, and the strip would
		// stop following its caller.
		onValueChange?.(id);
		onSelect?.(id);
	}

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

	function measure(strip: HTMLElement): Geometry | null {
		const items = [...strip.querySelectorAll<HTMLElement>('[role="tab"]')];
		const activeIndex = items.findIndex((t) => t.getAttribute('aria-selected') === 'true');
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
			labels: items.map((t) => {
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
		const rest = restingScroll({
			width: g.width,
			max: g.max,
			current,
			labels: g.labels,
			active: target,
			hidden: HIDE_CHEVRON * g.rem,
			fade: fullFade,
			chevrons: true
		});
		fadeStart = rest.fadeStart;
		fadeEnd = rest.fadeEnd;
		clearStart = rest.clearStart;
		restLeft = rest.left;
		// Judge the edges where the strip will be, so a chevron does not
		// flicker on the way there.
		settleEdges(strip, g, rest.left);
		if (Math.abs(rest.left - current) > 1) {
			const still = !glide || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			gliding = !still;
			strip.scrollTo({ left: isRtl(strip) ? -rest.left : rest.left, behavior: still ? 'instant' : 'smooth' });
		} else {
			gliding = false;
		}
	}

	/** A chevron: rest as if the next hidden tab in that direction were the one to show. */
	function scrollByTab(dir: 1 | -1) {
		const strip = listEl;
		if (!strip) return;
		const g = measure(strip);
		if (!g) return;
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
		const strip = listEl;
		void order;
		if (!strip) return;
		let alive = true;
		const replace = () => alive && place(strip, gliding);
		const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(replace);
		ro?.observe(strip);
		for (const t of strip.querySelectorAll('[role="tab"]')) ro?.observe(t);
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
		const takeOver = () => (gliding = false);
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
		const strip = listEl;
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
	function focusTab(index: number) {
		const items = listEl?.querySelectorAll<HTMLElement>('[role="tab"]');
		if (!items || items.length === 0) return;
		const wrapped = (index + items.length) % items.length;
		items[wrapped]?.focus({ preventScroll: true });
		if (listEl) place(listEl, true, wrapped);
		// Automatic activation for button tabs; link tabs would navigate.
		const target = tabs[wrapped];
		if (target && !target.href) select(target.id);
	}

	function handleKeydown(e: KeyboardEvent, index: number) {
		// With a modifier the key is the browser's (Alt+Left is Back).
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		// The arrow that points the way the tabs run goes to the next one.
		const step = listEl && isRtl(listEl) ? -1 : 1;
		switch (e.key) {
			case 'ArrowRight':
				e.preventDefault();
				focusTab(index + step);
				break;
			case 'ArrowLeft':
				e.preventDefault();
				focusTab(index - step);
				break;
			case 'Home':
				e.preventDefault();
				focusTab(0);
				break;
			case 'End':
				e.preventDefault();
				focusTab(tabs.length - 1);
				break;
		}
	}

	// `text-body`, the same type role as the segmented variant: one strip,
	// one size, whichever anatomy (never a raw 14px text-sm here).
	const ITEM_BASE =
		'relative inline-flex min-h-control-md shrink-0 items-center justify-center gap-1.5 whitespace-nowrap text-body ' +
		'font-medium transition-[color,background-color,scale] duration-(--dur-fast) focus-visible:focus-ring-inset pointer-coarse:min-w-11';

	/**
	 * The strip reaches outside its frame by one tab's padding, so the first LABEL
	 * stands on the edge of the title above it. Only at the start: at the end it
	 * would widen a page without a gutter. The frame keeps its column, so a
	 * caller's margin, padding and width mean what they say.
	 */
	const BLEED = { underline: '-ms-2', soft: '-ms-3.5' };
	/** The frame's hairline. The strip lies over it (`-mb-px`), so the active rule covers it instead of standing on it. */
	const LINE = 'border-b border-(--au-edge-hairline)';

	/**
	 * The rule stands on the strip's edge. While its own tab holds the focus it
	 * moves inside the ring, which would lie on it: the ring says where the focus
	 * is, the rule which tab is open, and on a strip of links the two differ.
	 * The strip says it through a property: a `group-has-*` on the rule would be
	 * checked again for everything in the strip.
	 */
	const RULE = 'bottom-(--rule-lift,0px) h-0.5 rounded-full';
	const RULE_LIFT = 'has-[[data-active=true]:focus-visible]:[--rule-lift:0.25rem]';

	/** A press answers on the tab itself: on touch there is no hover before it. */
	const UNDERLINE_PRESS =
		'active:bg-[color-mix(in_oklab,currentColor_8%,transparent)] active:duration-(--dur-instant)';
	/** Under the pointer an inactive tab shows where its rule would be. */
	const UNDERLINE_OFF =
		'text-ink-500 hover:text-foreground ' +
		'after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-(--au-edge-hairline) after:opacity-0 ' +
		'after:transition-opacity after:duration-(--dur-fast) hover:after:opacity-100';

	/**
	 * What both page-section looks share of the travelling indicator: its place
	 * from the inline start and its width, once the strip is measured. The
	 * forced-colours form is important because the group variants outrank it;
	 * there the active tab keeps its own mark.
	 */
	const INDICATOR =
		'pointer-events-none absolute hidden translate-x-(--ind-start) ' +
		'transition-[translate,width] duration-(--dur-base) ease-(--ease-out-expo) motion-reduce:transition-none ' +
		'group-data-[indicator=placing]/track:block group-data-[indicator=placing]/track:transition-none ' +
		'group-data-[indicator=ready]/track:block forced-colors:hidden!';

	/**
	 * `soft`: every tab is a 4px margin around its shape, so the shapes keep
	 * 4px of air to the strip and 8px between each other, and the tab's
	 * focus ring (control corner) runs parallel to the shape (inner corner).
	 * Hover and press lay a neutral fill where the shape would be.
	 */
	const SOFT_OFF =
		'press-scale text-ink-500 hover:text-foreground ' +
		'before:absolute before:inset-1 before:-z-10 before:rounded-inner before:bg-secondary before:opacity-0 ' +
		'before:transition-opacity before:duration-(--dur-fast) hover:before:opacity-100 active:before:opacity-100';
	const SOFT_ON =
		'font-semibold text-(--au-selected-text) forced-colors:forced-color-adjust-none forced-colors:text-[HighlightText]';

	/**
	 * A scrolling strip fades the edge content hides behind (overflowFade).
	 * Forced colours drop the fade: text stays full strength, and the chevron
	 * says that there is more.
	 */
	const FADE = `${OVERFLOW_FADE} ${OVERFLOW_FADE_RTL} forced-colors:[mask-image:none]!`;

	/**
	 * A label longer than the strip can show between its two chevron runs ends
	 * in an ellipsis instead of under a fade: the strip's width (the nearest
	 * container's until it is measured) less both runs and their shortest
	 * gradients (1.75rem + 0.5rem a side), so the active label always finds a
	 * resting place clear of both.
	 */
	const LABEL_CAP = 'max-w-[calc(var(--tabs-w,100cqw)-4.5rem)]';

	/**
	 * The scroll chevron: a button over the fade's transparent run, and on it a
	 * 24px round that lights up under the pointer. `pointerdown` is prevented
	 * so a click does not move focus onto an aria-hidden control.
	 */
	const CHEVRON =
		'group/chevron absolute inset-y-0 z-10 grid w-7 place-items-center text-ink-500 ' +
		'press-scale [--press-scale:0.96] transition-[color,scale] duration-(--dur-fast) hover:text-ink-900 forced-colors:text-[ButtonText]';
</script>

{#snippet chevron(side: 'start' | 'end', show: boolean, at: string, hover: string)}
	<button
		type="button"
		tabindex="-1"
		aria-hidden="true"
		data-slot="tabs-scroll"
		data-side={side}
		hidden={!show}
		onpointerdown={(e) => e.preventDefault()}
		onclick={() => scrollByTab(side === 'end' ? 1 : -1)}
		class={cn(CHEVRON, at)}
	>
		<span class={cn('grid size-6 place-items-center rounded-full transition-colors duration-(--dur-fast)', hover)}>
			{#if side === 'end'}
				<ChevronRight class="size-4 rtl:-scale-x-100" />
			{:else}
				<ChevronLeft class="size-4 rtl:-scale-x-100" />
			{/if}
		</span>
	</button>
{/snippet}

<!-- The tablist of the two page-section looks: the same tabs, one mark each.
     The mark travels: the active tab's own mark hands over to the indicator
     once the strip is measured, and forced colours keep the tab's own. -->
{#snippet strip(look: 'underline' | 'soft')}
	{@const soft = look === 'soft'}
	{@const rule = indicator === 'selection' ? 'bg-selection' : 'bg-primary'}
	{@render chevron('start', chevronStart, 'start-0', 'group-hover/chevron:bg-secondary')}
	{@render chevron('end', chevronEnd, 'end-0', 'group-hover/chevron:bg-secondary')}
	<div
		bind:this={listEl}
		use:slidingIndicator={{ selected: '[aria-selected="true"]', key: active }}
		use:overflowFade
		role="tablist"
		aria-label={ariaLabel}
		data-slot="tabs"
		data-variant={look}
		data-testid={testId}
		class={cn('group/track scroll-x-quiet relative isolate flex min-w-0', soft ? 'gap-0' : ['gap-2', RULE_LIFT], FADE)}
	>
		<span
			data-slot="tab-indicator"
			aria-hidden="true"
			class={cn(
				INDICATOR,
				soft
					? 'inset-y-1 start-1 -z-10 w-[calc(var(--ind-w)-0.5rem)] rounded-inner bg-(--au-selected-tint)'
					: ['start-2 w-[calc(var(--ind-w)-1rem)]', RULE, rule]
			)}
		></span>
		{#each tabs as tab, i (tab.id)}
			{@const isActive = tab.id === active}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<svelte:element
				this={tab.href ? 'a' : 'button'}
				role="tab"
				id={tabId(tab.id)}
				href={tab.href}
				type={tab.href ? undefined : 'button'}
				aria-selected={isActive}
				aria-controls={isActive && !tab.href ? tabPanelId(tab.id) : undefined}
				aria-current={tab.href && isActive ? 'page' : undefined}
				tabindex={tab.id === entryId ? 0 : -1}
				data-testid={tab['data-testid']}
				data-tab-id={tab.id}
				data-active={isActive}
				onclick={tab.href ? undefined : () => select(tab.id)}
				onkeydown={(e: KeyboardEvent) => handleKeydown(e, i)}
				class={cn(
					ITEM_BASE,
					// A short first label keeps the title's edge in its 44px target.
					i === 0 && 'pointer-coarse:justify-start',
					soft
						? ['rounded-control px-3.5', isActive ? SOFT_ON : SOFT_OFF]
						: ['rounded-inner px-2', UNDERLINE_PRESS, isActive ? 'text-foreground' : UNDERLINE_OFF]
				)}
			>
				{#if soft}
					<!-- From the start edge: centred, a regular label would stand a
					     pixel off the title and move as it turns bold. -->
					{@render boldLabel(tab.label, 'items-start after:font-semibold')}
				{:else}
					<span class={cn('min-w-0 truncate', LABEL_CAP)}>{tab.label}</span>
				{/if}
				{#if tab.count !== undefined}
					<span class={cn('text-micro font-semibold tabular-nums', !soft && 'text-ink-500')}
						>{tab.count.toLocaleString(aurora.locale)}</span
					>
				{/if}
				{#if isActive}
					<span
						aria-hidden="true"
						class={cn(
							'absolute group-data-[indicator]/track:opacity-0 forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:group-data-[indicator]/track:opacity-100',
							soft
								? 'inset-1 -z-10 rounded-inner bg-(--au-selected-tint)'
								: ['inset-x-2', RULE, rule]
						)}
					></span>
				{/if}
			</svelte:element>
		{/each}
	</div>
{/snippet}

<!-- A label box that reserves the chosen width (SEGMENT_LABEL's hidden
     twin), so no tab changes its width as the selection moves. -->
{#snippet boldLabel(label: string, align = 'items-center')}
	<span data-slot="segment-label" data-label={label} class={cn(SEGMENT_LABEL, align, LABEL_CAP, 'after:max-w-full')}
		><span class="max-w-full truncate">{label}</span></span
	>
{/snippet}

{#if variant === 'segmented'}
	<!-- Two boxes: the FRAME is the well (edge, fill, radius) and stays whole;
	     the STRIP inside it scrolls and carries the edge fade, so a strip that
	     overflows at 390 fades its segments and keeps its own right edge. The
	     frame grows round the strip; in a row scope the frame is the row height
	     border-box and the segments stretch into it.
	     `overflow-y-hidden`: a segment's 44px touch region (hit-area) is taller
	     than the strip, and an overflow-x scroller would otherwise scroll it
	     vertically under touch. -->
	<div
		data-slot="tabs-track"
		class={cn(SEGMENT_TRACK_SURFACE, SEGMENT_TRACK_SHAPE.md, 'relative flex min-w-0 px-1', layout === 'hug' && 'w-fit max-w-full', className)}
	>
		{@render chevron('start', chevronStart, 'start-1', 'group-hover/chevron:bg-card')}
		{@render chevron('end', chevronEnd, 'end-1', 'group-hover/chevron:bg-card')}
		<div
			bind:this={listEl}
			use:slidingIndicator={{ selected: '[aria-selected="true"]', key: active }}
			use:overflowFade
			role="tablist"
			aria-label={ariaLabel}
			data-slot="tabs"
			data-variant="segmented"
			data-testid={testId}
			class={cn(
				SEGMENT_TRACK_GROUP,
				// -my-px lays the scroller over the frame's 1px border, so it is the
				// frame's full height and clips no segment's touch region on a
				// phone (the border would eat a pixel each side); py-[5px]
				// keeps the segments exactly where py-1 inside the border had them.
				'scroll-x-quiet -my-px flex min-w-0 flex-1 gap-1 overflow-y-hidden overscroll-x-contain py-[5px]',
				FADE
			)}
		>
			<!-- A chip that travels the strip takes the ladder's longer step. -->
			<span
				data-slot="segment-indicator"
				aria-hidden="true"
				class={cn(SEGMENT_INDICATOR, SEGMENT_CORNER.md, 'duration-(--dur-base) ease-(--ease-out-expo)')}
			></span>
			{#each tabs as tab, i (tab.id)}
				{@const isActive = tab.id === active}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<svelte:element
					this={tab.href ? 'a' : 'button'}
					role="tab"
					id={tabId(tab.id)}
					href={tab.href}
					type={tab.href ? undefined : 'button'}
					aria-selected={isActive}
					aria-controls={isActive && !tab.href ? tabPanelId(tab.id) : undefined}
					aria-current={tab.href && isActive ? 'page' : undefined}
					tabindex={tab.id === entryId ? 0 : -1}
					data-testid={tab['data-testid']}
					data-tab-id={tab.id}
					data-active={isActive}
					data-state={isActive ? 'on' : 'off'}
					onclick={tab.href ? undefined : () => select(tab.id)}
					onkeydown={(e: KeyboardEvent) => handleKeydown(e, i)}
					class={cn(
						SEGMENT_BASE,
						SEGMENT_SIZE.md,
						// `flex-1` spreads the track evenly AS LONG AS the labels fit;
						// past that the TRACK scrolls (scroll-x-quiet + the edge fade),
						// never the page. `shrink-0` keeps a label whole.
						'shrink-0 transition-[color,background-color,box-shadow,scale]',
						layout === 'stretch'
							? 'flex-1 px-2 in-data-[control-scope=row]:px-2'
							: 'in-data-[control-scope=row]:px-4',
						isActive ? SEGMENT_ON : cn(SEGMENT_OFF, 'press-scale')
					)}
				>
					{@render boldLabel(tab.label)}
					{#if tab.count !== undefined}
						<span class="text-micro font-semibold tabular-nums">{tab.count.toLocaleString(aurora.locale)}</span>
					{/if}
				</svelte:element>
			{/each}
		</div>
	</div>
{:else}
	{@const look = variant === 'soft' ? 'soft' : 'underline'}
	<!-- Another look is a new strip: its tabs have other widths, and the mark measures on mount. -->
	{#key look}
		<div class={cn('flex min-w-0', line && LINE, className)} data-slot={look === 'soft' ? 'tabs-soft' : 'tabs-underline'}>
			<div class={cn('relative flex min-w-0 flex-1', BLEED[look], line && '-mb-px')}>
				{@render strip(look)}
			</div>
		</div>
	{/key}
{/if}
