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
	import { overflowFade, slidingIndicator } from '../segmented-control/sliding-indicator.js';
	import { edgeState, restingScroll, type EdgeState, type TabLabelBox } from './tab-scroll.js';
	import { untrack } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	/**
	 * `underline` is the workspace anatomy: a strip under a page title, one
	 * pink rule under the active label. `segmented` is the recessed track for
	 * a few views inside a card, the same track SegmentedControl wears (the old `lens` of SegmentedControl and Tabs `pill` both became this).
	 * `pill` is a deprecated alias of `segmented`, removed in the next major version.
	 *
	 * Tabs are NAVIGATION — they switch which content you look at.
	 * `ui/segmented-control` is a VALUE CHOICE — it sets a property of the
	 * content you are already looking at (a lens, a mode, a theme). They look
	 * similar on purpose and must not be swapped: a segmented control belongs
	 * in a form, a tab never does.
	 */
	export type TabsVariant = 'underline' | 'segmented' | 'pill';

	export interface TabItem {
		id: string;
		label: string;
		/** Present ⇒ the tab is a real link (own URL, middle-click, back button). */
		href?: string;
		/** Optional trailing count. Announced as part of the tab, so no CountBadge. */
		count?: number;
		'data-testid'?: string;
	}

	/**
	 * A tablist needs a name, and the type says so (main required `ariaLabel`, and making both spellings optional let an unnamed tablist
	 * compile). Either the native `aria-label` or, until the next major version, the alias.
	 */
	export type TabsName =
		| { 'aria-label': string; ariaLabel?: string }
		| { 'aria-label'?: undefined; ariaLabel: string };

	export type TabsProps = TabsBaseProps & TabsName;

	export interface TabsBaseProps {
		/** The tabs, in order, each with its value and label. */
		tabs: TabItem[];
		/**
		 * The active tab's id; bindable (the kit's one value API). For link tabs
		 * the route decides; pass it in.
		 */
		value?: string;
		/** @deprecated Use `value`. Removed in the next major version. */
		active?: string;
		/** How the tabs look: `underline` (default) for page sections, `segmented` for a short switch of views in one control, `pill` for a row of filter-like choices. */
		variant?: TabsVariant;
		/**
		 * `underline` only: the active rule's colour. `brand` (default) is the
		 * workspace strip under a page title; `selection` draws it in Control
		 * Indigo, for a strip that selects data rather than a place (the list
		 * query's saved views, where pink is spent on the filters).
		 */
		indicator?: 'brand' | 'selection';
		/** Button tabs only — link tabs navigate instead. */
		onValueChange?: (id: string) => void;
		/** @deprecated Use `onValueChange`. Removed in the next major version. */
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
	 * Tabs — the ONE tab strip.
	 *
	 * Six anatomies drew tabs before this: three indicator techniques (absolute
	 * pink rule / gradient rule / border-b-2), three activation models (route
	 * link / local state / `?tab=` replaceState), and three levels of
	 * correctness — one had full roving-tabindex keyboard support, four had
	 * `role="tab"` with no keyboard at all, and the Projekte strip used
	 * `aria-pressed`, which announces six toggle buttons instead of a tablist.
	 *
	 * Keyboard follows WAI-ARIA, with one deliberate split: button tabs
	 * activate on arrow (automatic activation, the pattern's default), link
	 * tabs only MOVE focus — arrowing through a link strip must not navigate
	 * away five times on the way to the tab you wanted.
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

	const active = $derived(value ?? activeAlias ?? tabs[0]?.id ?? '');
	/**
	 * A strip whose value names no tab (a list whose question is no view)
	 * keeps one Tab stop: the first tab, so the tablist stays reachable.
	 */
	const entryId = $derived(tabs.some((t) => t.id === active) ? active : tabs[0]?.id);
	const ariaLabel = $derived(ariaLabelAttr ?? ariaLabelAlias);
	const variant = $derived(variantProp === 'pill' ? 'segmented' : variantProp);

	let listEl = $state<HTMLElement | null>(null);

	function select(id: string) {
		// A caller on the deprecated `active` owns the selection: it changes
		// `active` from onSelect, and may also change it from elsewhere (the
		// Projekte „alle Buchungen" link). Writing the local `value` here would
		// shadow `active` for good after the first click, so the strip would
		// stop following its caller. Only an uncontrolled or
		// `bind:value` strip keeps the pick itself.
		if (activeAlias === undefined) value = id;
		onValueChange?.(id);
		onSelect?.(id);
	}

	/**
	 * Bring the active tab into the strip's view by scrolling the STRIP, and
	 * only sideways. `scrollIntoView` scrolls every scrolling
	 * ancestor too, so a strip below the fold pulled the page down on mount
	 * and on every tab change. Setting the strip's own scrollLeft cannot move
	 * the page. The first placement is instant; a change glides unless the
	 * person asked for reduced motion.
	 *
	 * WHERE it rests is restingScroll's (tab-scroll.ts): it scores what a
	 * person sees at each candidate position, by the label text inside each
	 * tab's padding, against the edge fade (OVERFLOW_FADE). Rounds 1 to 3 each
	 * patched one edge case with a pixel rule and opened another („dge 4",
	 * „daten", an empty well).
	 *
	 * SCROLL CHEVRONS (at 1440 the Overflow strip hid a whole tab with nothing at the edge, and a mouse could reach it only by
	 * shift-wheel). Every edge that content hides past gets a chevron, on any
	 * pointer: one measured rule, so two strips never disagree about the same
	 * state (on touch the „bare“-only rule left „Meine P…“ cut with no chevron beside a strip that had one). The chevron scrolls by one
	 * tab, is aria-hidden and takes no tab stop, since the arrow keys already
	 * reach every tab. Under a chevron the fade's transparent part widens to
	 * 1.75rem, so the chevron sits on nothing. `edgeState` still tells a
	 * legible cue from a bare edge (its tests pin both); this strip reads
	 * only whether content hides past the edge.
	 *
	 * The chevron's 44px touch hull (`hit-area`) is wider than the gap
	 * between the glyph and the strip's edge, so both wrappers clip on x
	 * (`overflow-x-clip`; y stays visible). Without it a strip that bleeds
	 * to the screen edge on a phone (`-mx-4`, the Jahresabschluss workspace
	 * tabs) pushed the page 8px wider than 390, and the phone zoomed the
	 * whole page out. The clipped part lies past the strip, so no finger
	 * loses anything it could reach.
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
		return {
			width: strip.clientWidth,
			max,
			activeIndex,
			rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
			labels: items.map((t) => {
				const cs = getComputedStyle(t);
				return {
					start: t.offsetLeft + (parseFloat(cs.paddingInlineStart) || 0),
					end: t.offsetLeft + t.offsetWidth - (parseFloat(cs.paddingInlineEnd) || 0)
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
		// Only „does content hide past this edge“ decides (a chevron);
		// whether a cut label is still legible there no longer does.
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
	 * Rest the strip. `show` is the tab to bring into full view (a chevron's
	 * next tab); by default the active one.
	 */
	function place(strip: HTMLElement, glide: boolean, show?: number) {
		const g = measure(strip);
		if (!g) {
			restLeft = Number.NaN;
			clearStart = 0;
			settleEdges(strip, null, 0);
			return;
		}
		const target = show ?? g.activeIndex;
		if (target < 0) {
			// Nothing to bring into view: judge the edges where the strip is.
			restLeft = Number.NaN;
			clearStart = 0;
			settleEdges(strip, g, strip.scrollLeft);
			return;
		}
		const fullFade = FADE_LEN * g.rem;
		const rest = restingScroll({
			width: g.width,
			max: g.max,
			current: strip.scrollLeft,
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
		if (Math.abs(rest.left - strip.scrollLeft) > 1) {
			const still = !glide || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			gliding = !still;
			strip.scrollTo({ left: rest.left, behavior: still ? 'instant' : 'smooth' });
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
		const left = strip.scrollLeft;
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
	 * None of this may re-run on a tab change: r3 hooked `fonts.ready` into
	 * the active effect, and the already resolved promise placed the strip
	 * instantly a microtask after the glide began, cancelling it.
	 */
	$effect(() => {
		const strip = listEl;
		void tabs.length;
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
				if (gliding && Math.abs(strip.scrollLeft - restLeft) <= 1) gliding = false;
				if (gliding) return;
				const g = measure(strip);
				if (g && !(Math.abs(strip.scrollLeft - restLeft) <= 1)) {
					const full = FADE_LEN * g.rem;
					fadeStart = full;
					fadeEnd = full;
					clearStart = 0;
					restLeft = Number.NaN;
				}
				settleEdges(strip, g, strip.scrollLeft);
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
		switch (e.key) {
			case 'ArrowRight':
				e.preventDefault();
				focusTab(index + 1);
				break;
			case 'ArrowLeft':
				e.preventDefault();
				focusTab(index - 1);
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

	/** A scrolling strip fades the edge content hides behind (overflowFade). */
	const FADE = OVERFLOW_FADE;

	/**
	 * The scroll chevron: a 24px glyph button over the fade's transparent
	 * part, ink-500 stepping to ink-900 under the pointer, with the 44px
	 * hit-area wherever a finger may press it. `pointerdown` is prevented so a
	 * click does not move focus onto an aria-hidden control.
	 */
	const CHEVRON =
		'hit-area absolute top-1/2 z-10 grid size-6 -translate-y-1/2 place-items-center rounded-full text-ink-500 ' +
		'transition-colors duration-(--dur-fast) hover:text-ink-900 forced-colors:text-[ButtonText]';
</script>

{#snippet chevron(side: 'start' | 'end', show: boolean, at: string)}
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
		{#if side === 'end'}
			<ChevronRight class="size-4 rtl:-scale-x-100" />
		{:else}
			<ChevronLeft class="size-4 rtl:-scale-x-100" />
		{/if}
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
		class={cn(SEGMENT_TRACK_SURFACE, 'relative flex min-h-11 min-w-0 overflow-x-clip px-1 pointer-fine:min-h-10', className)}
	>
		{@render chevron('start', chevronStart, 'start-1.5 hover:bg-card')}
		{@render chevron('end', chevronEnd, 'end-1.5 hover:bg-card')}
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
					aria-controls={tab.href ? undefined : tabPanelId(tab.id)}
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
					<span data-slot="segment-label" data-label={tab.label} class={SEGMENT_LABEL}>{tab.label}</span>
					{#if tab.count !== undefined}
						<span class="text-micro font-semibold tabular-nums">{tab.count}</span>
					{/if}
				</svelte:element>
			{/each}
		</div>
	</div>
{:else}
	<div class={cn('relative flex overflow-x-clip border-b border-border/60', className)} data-slot="tabs-underline">
		{@render chevron('start', chevronStart, 'start-0.5 hover:bg-secondary')}
		{@render chevron('end', chevronEnd, 'end-0.5 hover:bg-secondary')}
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
			     once the strip is measured, and it moves on `translate`. It sits at
			     `left-0` in both directions on purpose: `--ind-x` is an offsetLeft, from the left edge. -->
			<span
				data-slot="tab-indicator"
				aria-hidden="true"
				class="pointer-events-none absolute bottom-0 ltr:left-0 rtl:left-0 hidden h-0.5 w-[calc(var(--ind-w)-1rem)] translate-x-[calc(var(--ind-x)+0.5rem)] rounded-full {indicator === 'selection' ? 'bg-selection' : 'bg-primary'} transition-[translate,width] duration-(--dur-fast) ease-(--ease-out) group-data-[indicator=placing]/track:block group-data-[indicator=placing]/track:transition-none group-data-[indicator=ready]/track:block motion-reduce:transition-none forced-colors:hidden"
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
					aria-controls={tab.href ? undefined : tabPanelId(tab.id)}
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
					<!-- A label longer than the strip can show between its two
					     chevron runs (a saved view's own name, up to 60 letters,
					     on a phone) ends in an ellipsis instead of under a fade:
					     the cap is the nearest container's width less both
					     chevron runs and their shortest gradients, so the active
					     label always finds a resting place clear of both
					     (restingScroll's floor: 1.75rem run + 0.5rem gradient a
					     side). -->
					<span class="min-w-0 max-w-[calc(100cqw-4.5rem)] truncate">{tab.label}</span>
					{#if tab.count !== undefined}
						<span class="text-micro font-semibold tabular-nums text-ink-500">{tab.count}</span>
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
