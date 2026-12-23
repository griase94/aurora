<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import {
		SEGMENT_BASE,
		SEGMENT_INDICATOR,
		SEGMENT_LABEL,
		OVERFLOW_FADE,
		SEGMENT_OFF,
		SEGMENT_ON,
		SEGMENT_SIZE,
		SEGMENT_TRACK_GROUP,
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
	import { useAurora } from '../_shared/aurora-context.js';
	import { untrack } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	/**
	 * `underline`: a strip under a page title, one brand rule under the active
	 * label. `segmented`: the recessed track for a few views inside a card, the
	 * same track SegmentedControl wears. `pill`: deprecated, the same as
	 * `segmented`.
	 *
	 * Tabs switch which content you look at. `ui/segmented-control` sets a
	 * property of the content you are already looking at. They look similar on
	 * purpose and must not be swapped: a segmented control belongs in a form, a
	 * tab never does.
	 */
	export type TabsVariant = 'underline' | 'segmented' | 'pill';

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
		/** How the tabs look: `underline` (default) for page sections, `segmented` for a few views inside a card. `pill` is a deprecated spelling of `segmented`. */
		variant?: TabsVariant;
		/**
		 * `underline` only: the active rule's colour. `brand` (default) for a
		 * strip that switches places; `selection` for one that selects data,
		 * such as saved views of a list.
		 */
		indicator?: 'brand' | 'selection';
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
		variant: variantProp = 'underline',
		indicator = 'brand',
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
	const variant = $derived(variantProp === 'pill' ? 'segmented' : variantProp);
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

	/** The active tab changed (or the strip mounted): rest it, gliding after the first time. */
	let placed = false;
	$effect(() => {
		void active;
		const strip = listEl;
		if (!strip) return;
		untrack(() => place(strip, placed));
		placed = true;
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
		'relative inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap text-body ' +
		'font-medium transition-colors duration-(--dur-fast) focus-visible:focus-ring-inset md:min-h-10 pointer-coarse:min-h-11';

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
		'transition-colors duration-(--dur-fast) hover:text-ink-900 forced-colors:text-[ButtonText]';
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

{#if variant === 'segmented'}
	<!-- Two boxes: the FRAME is the well (edge, fill, radius) and stays whole;
	     the STRIP inside it scrolls and carries the edge fade, so a strip that
	     overflows at 390 fades its segments and keeps its own right edge. The
	     frame is border-box 44/40 (the row canon), the strip its content box.
	     `overflow-y-hidden`: a segment's 44px touch region (hit-area) is taller
	     than the strip, and an overflow-x scroller would otherwise scroll it
	     vertically under touch. -->
	<div
		data-slot="tabs-track"
		class={cn(SEGMENT_TRACK_SURFACE, 'relative flex min-h-11 min-w-0 px-1 pointer-fine:min-h-10', className)}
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
				// frame's full 44px tall and clips no segment's touch region on a
				// phone (42, the border ate a pixel each side); py-[5px]
				// keeps the segments exactly where py-1 inside the border had them.
				// From md the frame is 40 and so is a coarse-pointer target there.
				'scroll-x-quiet -my-px flex min-w-0 flex-1 gap-1 overflow-y-hidden overscroll-x-contain py-[5px]',
				FADE
			)}
		>
			<span data-slot="segment-indicator" aria-hidden="true" class={SEGMENT_INDICATOR}></span>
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
						'flex-1 shrink-0 px-2 sm:px-4',
						isActive ? SEGMENT_ON : SEGMENT_OFF
					)}
				>
					<!-- The label box reserves the selected 600 width (SEGMENT_LABEL's
					     hidden twin), so a tab that scrolls in a strip keeps its
					     width as the selection moves. -->
					<span data-slot="segment-label" data-label={tab.label} class={cn(SEGMENT_LABEL, LABEL_CAP, 'after:max-w-full')}
						><span class="max-w-full truncate">{tab.label}</span></span
					>
					{#if tab.count !== undefined}
						<span class="text-micro font-semibold tabular-nums">{tab.count.toLocaleString(aurora.locale)}</span>
					{/if}
				</svelte:element>
			{/each}
		</div>
	</div>
{:else}
	<div class={cn('relative flex min-w-0 border-b border-border/60', className)} data-slot="tabs-underline">
		{@render chevron('start', chevronStart, 'start-0', 'group-hover/chevron:bg-secondary')}
		{@render chevron('end', chevronEnd, 'end-0', 'group-hover/chevron:bg-secondary')}
		<div
			bind:this={listEl}
			use:slidingIndicator={{ selected: '[aria-selected="true"]', key: active }}
			use:overflowFade
			role="tablist"
			aria-label={ariaLabel}
			data-slot="tabs"
			data-variant="underline"
			data-testid={testId}
			class={cn('group/track scroll-x-quiet relative flex min-w-0 gap-1 sm:gap-2', FADE)}
		>
			<!-- The sliding rule: the active tab's rule hands over to this one
			     once the strip is measured, and it moves on `translate`, by its
			     distance from the inline start. -->
			<span
				data-slot="tab-indicator"
				aria-hidden="true"
				class="pointer-events-none absolute start-0 bottom-0 hidden h-0.5 w-[calc(var(--ind-w)-1rem)] translate-x-[calc(var(--ind-start)+0.5rem)] rtl:translate-x-[calc(var(--ind-start)-0.5rem)] rounded-full {indicator === 'selection' ? 'bg-selection' : 'bg-primary'} transition-[translate,width] duration-(--dur-fast) ease-(--ease-out) group-data-[indicator=placing]/track:block group-data-[indicator=placing]/track:transition-none group-data-[indicator=ready]/track:block motion-reduce:transition-none forced-colors:hidden"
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
						'shrink-0 rounded-t px-3',
						isActive ? 'text-foreground' : 'text-ink-500 hover:text-foreground'
					)}
				>
					<span class={cn('min-w-0 truncate', LABEL_CAP)}>{tab.label}</span>
					{#if tab.count !== undefined}
						<span class="text-micro font-semibold tabular-nums text-ink-500">{tab.count.toLocaleString(aurora.locale)}</span>
					{/if}
					{#if isActive}
						<!-- The tab's own rule until the sliding one has measured
						     (server render, no JS); forced colours keep this one. -->
						<span
							aria-hidden="true"
							class="absolute inset-x-2 bottom-0 h-0.5 rounded-full {indicator === 'selection' ? 'bg-selection' : 'bg-primary'} group-data-[indicator]/track:opacity-0 forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:group-data-[indicator]/track:opacity-100"
						></span>
					{/if}
				</svelte:element>
			{/each}
		</div>
	</div>
{/if}
