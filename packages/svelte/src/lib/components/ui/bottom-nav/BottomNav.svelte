<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { NavItem, NavMark } from "../../../nav/index.js";
	import type { BottomNavMessages } from "./messages.js";

	/** How the centre action sits in the bar (`data-action-look`). */
	export type BottomNavActionVariant = "raised" | "seated" | "tint";
	/** What the centre action shows: its icon in a circle, or icon and word in a pill. */
	export type BottomNavActionContent = "icon" | "label";
	/** How the cells share the bar. */
	export type BottomNavCells = "equal" | "fit";

	export type BottomNavProps = WithElementRef<Omit<HTMLAttributes<HTMLElement>, "children">> & {
		/** The whole navigation tree; the bar shows the items named in `bottomItems`. */
		items: NavItem[];
		/** The ids of the items that get a cell, in order: 2 to 5, each with an href and an icon. */
		bottomItems: string[];
		/** The page the bar marks as current. Default: the URL of the Aurora context's router. */
		url?: URL;
		/** How the current cell is marked: `tint` (default) a soft brand surface behind the icon, `ink` a neutral surface with a coloured icon, `bar` a short line on the bar's top edge. */
		navMark?: NavMark;
		/** How the centre action sits: `tint` (default) a quiet brand tint, its icon on the line of the others, `raised` the primary button's own light, lifted out of the bar, `seated` the same light inside the bar. Beside a bar the page pins for its own action, every look wears the tint. With `actionContent="label"` the default is `seated`. */
		actionLook?: BottomNavActionVariant;
		/** What the centre action shows: `icon` (default) a circle with the icon alone, `label` a 44 px pill with icon and word, for an area with two places whose one task has to be read. Its word is the button's own text. `raised` has no such form and is drawn `seated`. Beside more than two cells the icon stands alone, and the word stays the button's name. */
		actionContent?: BottomNavActionContent;
		/** How the cells share the bar: `equal` (default) all equally wide, a long word is cut, `fit` equal until a word needs more and takes it from the shorter ones beside it. */
		cells?: BottomNavCells;
		/** Something outside the bar (a workspace switcher, footer content, an account) needs the More button. */
		hasExtra?: boolean;
		/** Called when the More button is pressed; inside an app shell it opens the drawer. */
		onMore?: () => void;
		/** Whether the panel the More button opens is open (its `aria-expanded`). */
		moreOpen?: boolean;
		/** The id of the panel the More button opens (its `aria-controls`). */
		moreControls?: string;
		/** The centre action, for example a "New" button, in its own cell in the middle of the bar. */
		action?: Snippet;
		/** Overrides the bar's own words. */
		messages?: Partial<BottomNavMessages>;
	};

	/** The element whose scroll a re-tap resets: the bar's own shell's main area, else the bar's nearest scrollable ancestor, else the document. */
	function scrollTarget(bar: Element | null): Element | null {
		let el: Element | null =
			bar?.closest('[data-slot="app-shell"]')?.querySelector("main") ?? bar?.parentElement ?? null;
		while (el) {
			const { overflowY } = getComputedStyle(el);
			if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) return el;
			el = el.parentElement;
		}
		return document.scrollingElement;
	}
</script>

<script lang="ts">
	/**
	 * @component
	 * BottomNav: an app's main navigation as a bar of 2 to 5 cells on a
	 * phone, each an icon over a label, with an optional centre action and a
	 * More button for everything else. A `nav` of links (it changes pages), not
	 * a tablist. The bar is a normal block: the app shell decides whether it is
	 * fixed to the bottom of the screen or sits in the flow.
	 */
	import { DEV } from "esm-env";
	import Ellipsis from "@lucide/svelte/icons/ellipsis";
	import { cn } from "../../../utils.js";
	import {
		matchNav,
		moreSummary,
		navCurrentAttr,
		rollupBadge,
		splitBottomNav,
		type BottomCell,
	} from "../../../nav/index.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { navBadgeStyle, navBadgeText, type NavBadge } from "../_shared/nav-badge.js";
	import { spokenLabel } from "../_shared/soft-label.js";
	import { bottomNavMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		bottomItems,
		url,
		navMark = "tint",
		actionLook,
		actionContent = "icon",
		cells = "equal",
		hasExtra = false,
		onMore,
		moreOpen = false,
		moreControls,
		action,
		messages,
		...rest
	}: BottomNavProps = $props();

	const t = useMessages(bottomNavMessages, () => messages);
	const aurora = useAurora();

	const page = $derived(url ?? aurora.router.url);
	const match = $derived(matchNav(items, page));
	const split = $derived(
		splitBottomNav(items, { bottomItems, current: match.current, action: !!action, hasExtra }),
	);
	const summary = $derived(moreSummary(split, match.current));
	const label = $derived(rest["aria-label"] ?? (rest["aria-labelledby"] ? undefined : t.nav));
	const moreName = $derived(
		t.moreWith({ label: t.more, current: summary.currentLabel ? spokenLabel(summary.currentLabel) : undefined, count: summary.badgeCount }),
	);
	/** Both halves are equally wide, so the action stands on the bar's centre line whatever the words beside it need. */
	const columns = $derived(
		!action ? "minmax(0, 1fr)" : split.start.length > 0 ? "minmax(0, 1fr) auto minmax(0, 1fr)" : "auto",
	);
	/** The word needs the room of the cells beside it: more than one on a side leave none. */
	const content = $derived(actionContent === "label" && split.start.length <= 1 && split.end.length <= 1 ? "label" : "icon");
	const look = $derived(content === "icon" ? (actionLook ?? "tint") : actionLook === "tint" ? "tint" : "seated");
	/** The id of the cell that looks current; `"more"` for the More button. */
	const currentKey = $derived(split.moreCurrent && split.more ? "more" : split.currentCellId);

	/** `aria-current` of an item cell: navCurrentAttr's value, or "true" when the page lies below the cell. */
	function cellCurrent(it: NavItem): "page" | "true" | undefined {
		if (split.currentCellId !== it.id) return undefined;
		return navCurrentAttr(match, it) ?? "true";
	}

	function badgeOf(it: NavItem): NavBadge | null {
		return rollupBadge(it);
	}

	// Developer warnings about a bad `bottomItems` list, each said once.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping only, never rendered
	const warned = new Set<string>();
	$effect(() => {
		if (!DEV) return;
		for (const problem of split.problems) {
			if (warned.has(problem)) continue;
			warned.add(problem);
			console.warn(`BottomNav: ${problem}`);
		}
	});

	/** Re-tapping the page's own cell scrolls the page to the top instead of reloading it. */
	function onCellClick(it: NavItem, e: MouseEvent) {
		if (cellCurrent(it) !== "page") return;
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
		scrollTarget(ref)?.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
	}

	// ── Room for the words ────────────────────────────────────────────────

	let rowEl = $state<HTMLElement | null>(null);
	/** What had to give way for the words: the action (`close`), or the words too (`cut`). */
	let squeeze = $state<"close" | "cut">();

	/** The cells of a half are wider than the half. */
	function crowded(half: Element): boolean {
		const last = half.lastElementChild;
		if (!last) return false;
		const own = getComputedStyle(last);
		const box = half.getBoundingClientRect();
		const at = last.getBoundingClientRect();
		const over = own.direction === "rtl" ? box.left - at.left : at.right - box.right;
		// Beside the action a cell may reach under its curve: that much is its margin.
		return over + (parseFloat(own.marginInlineEnd) || 0) > 0.5;
	}

	/**
	 * Where the words do not fit, first the action gives way, then the words are cut as well. Each step is written to
	 * the row at once, because the next one is measured on it.
	 */
	function settle(row: HTMLElement) {
		const halves = [...row.querySelectorAll('[data-slot="bottom-nav-cells"]')];
		let step: typeof squeeze;
		delete row.dataset.squeeze;
		for (const next of ["close", "cut"] as const) {
			if (!halves.some(crowded)) break;
			row.dataset.squeeze = step = next;
		}
		squeeze = step;
	}

	/** Counts what moves the cells without a new prop: the bar's width, the text size, the font, a word of the action. */
	let settled = $state(0);

	$effect(() => {
		const row = rowEl;
		void [split, currentKey, look, content];
		if (!row) return;
		const fit = cells === "fit";
		if (fit) settle(row);
		else squeeze = undefined;
		// Equal cells are the grid's; only the line of `bar` still asks where they stand, and a word in the action moves them.
		if ((!fit && navMark !== "bar") || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() => {
			if (fit) settle(row);
			settled++;
		});
		observer.observe(row);
		const movers = fit ? '[data-slot="bottom-nav-action"], [data-slot="bottom-nav-label"]' : '[data-slot="bottom-nav-action"]';
		for (const el of row.querySelectorAll(movers)) observer.observe(el);
		return () => observer.disconnect();
	});

	// ── The sliding line of navMark="bar" ─────────────────────────────────

	/** Where the line's centre sits, in px from the bar's inline start; null before it is measured, and for the marks without a line. */
	let indicatorAt = $state<number | null>(null);

	$effect(() => {
		const nav = ref;
		const key = currentKey;
		void settled;
		void columns;
		if (!nav || key === null || navMark !== "bar") {
			indicatorAt = null;
			return;
		}
		const cell = nav.querySelector<HTMLElement>(`[data-cell="${CSS.escape(key)}"]`);
		if (!cell) {
			indicatorAt = null;
			return;
		}
		const box = nav.getBoundingClientRect();
		const at = cell.getBoundingClientRect();
		const rtl = getComputedStyle(nav).direction === "rtl";
		const centre = at.left + at.width / 2;
		indicatorAt = rtl ? box.right - centre : centre - box.left;
	});
</script>

{#snippet icon(Icon: NavItem["icon"], badge: NavBadge | null, dot: boolean, label = "")}
	<span data-slot="bottom-nav-icon" aria-hidden="true">
		{#if Icon}<Icon />{:else}<span data-slot="bottom-nav-initial">{label.slice(0, 1)}</span>{/if}
		{#if badge && dot}
			<span data-slot="bottom-nav-badge" data-variant="dot" data-tone={badge.tone} style={navBadgeStyle(badge.tone)}></span>
		{:else if badge}
			<span data-slot="bottom-nav-badge" data-variant="count" data-tone={badge.tone} style={navBadgeStyle(badge.tone)}>{navBadgeText(badge.count)}</span>
		{/if}
	</span>
{/snippet}

{#snippet cell(c: BottomCell)}
	{#if c.kind === "item"}
		{@const it = c.item}
		{@const badge = badgeOf(it)}
		{@const shown = spokenLabel(it.shortLabel || it.label)}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included (NavItem.href) -->
		<a
			data-slot="bottom-nav-cell"
			data-cell={it.id}
			href={it.href}
			aria-current={cellCurrent(it)}
			data-current={currentKey === it.id ? "" : undefined}
			onclick={(e) => onCellClick(it, e)}
		>
			{@render icon(it.icon, badge, false, it.shortLabel || it.label)}
			<!-- The full label is the cell's name; the short one is for the eye alone. data-label holds the room of the
			     bolder word, so no cell moves as it becomes current. -->
			<span data-slot="bottom-nav-label" data-label={shown} aria-hidden={it.shortLabel ? "true" : undefined}>{shown}</span>
			{#if it.shortLabel}<span class="sr-only">{spokenLabel(it.label)}</span>{/if}
			{#if badge}<span class="sr-only"> {t.badge({ count: badge.count, meaning: badge.label })}</span>{/if}
		</a>
	{:else}
		{@const dot = summary.tone ? { count: summary.badgeCount, tone: summary.tone } : null}
		<button
			type="button"
			data-slot="bottom-nav-cell"
			data-cell="more"
			data-more=""
			data-current={currentKey === "more" ? "" : undefined}
			aria-label={moreName}
			aria-haspopup="dialog"
			aria-expanded={moreOpen}
			aria-controls={moreControls}
			onclick={() => onMore?.()}
		>
			{@render icon(Ellipsis, dot, true)}
			<span data-slot="bottom-nav-label" data-label={t.more}>{t.more}</span>
		</button>
	{/if}
{/snippet}

{#snippet half(list: BottomCell[])}
	{#if list.length > 0}
		<div data-slot="bottom-nav-cells">
			{#each list as c (c.kind === "item" ? c.item.id : "more")}
				{@render cell(c)}
			{/each}
		</div>
	{/if}
{/snippet}

<nav
	bind:this={ref}
	data-slot="bottom-nav"
	data-nav-mark={navMark}
	data-has-action={action ? "" : undefined}
	data-action-look={action ? look : undefined}
	data-action-content={action ? content : undefined}
	data-action-word={action && actionContent !== content ? "hidden" : undefined}
	data-cells={cells}
	data-indicator={indicatorAt === null ? undefined : "live"}
	aria-label={label}
	class={cn("bottom-nav", className)}
	{...rest}
>
	<div bind:this={rowEl} data-slot="bottom-nav-row" data-squeeze={squeeze} style="grid-template-columns: {columns}">
		{@render half(split.start)}
		{#if action}
			<div data-slot="bottom-nav-action">{@render action()}</div>
		{/if}
		{@render half(split.end)}
	</div>
	{#if indicatorAt !== null}
		<span data-slot="bottom-nav-indicator" aria-hidden="true" style="--_at: {indicatorAt}px"></span>
	{/if}
</nav>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.bottom-nav {
			/* A shell hands in the fill of its bars (--_shell-bar). */
			--_surface: var(--_shell-bar, var(--au-app-shell-nav-surface, var(--au-surface-raised)));
			/* At rest a cell is quieter than a row of the sidebar: every one of them stands beside the current one. */
			--_ink: var(--au-app-shell-nav-ink-muted, var(--au-app-shell-nav-ink, var(--au-ink-3)));
			--_ink-strong: var(--au-app-shell-nav-ink, var(--au-ink-1));
			--_hover: var(--au-app-shell-nav-hover-fill, var(--au-state-hover));
			--_press: var(--au-app-shell-nav-press-fill, var(--au-state-press));
			--_ring: var(--au-app-shell-nav-focus-ring, var(--au-focus-ring));
			--_radius: var(--au-app-shell-nav-radius, 9999px);
			--_mark: var(--au-app-shell-nav-indicator, var(--au-current-indicator));
			--_active: var(--au-app-shell-nav-active-fill, var(--au-selected-tint));
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--au-selected-text));
			--_active-icon: var(--_active-ink);
			--_height: var(--au-bottom-nav-height, 3.5rem);
			position: relative;
			display: block;
			box-sizing: border-box;
			inline-size: 100%;
			min-inline-size: 0;
			padding-block-end: env(safe-area-inset-bottom, 0px);
			/* Pinned chrome: opaque; its one line is at the row's upper edge (forced colours add a real one below). */
			background: var(--_surface);
			color: var(--_ink);
			container: bottom-nav / inline-size;
		}
		.bottom-nav[data-nav-mark="ink"] {
			--_active: var(--au-app-shell-nav-active-fill, light-dark(var(--au-surface-sunken), color-mix(in oklab, var(--au-surface-sunken), var(--au-ink-1) 5%)));
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--_ink-strong));
			--_active-icon: var(--au-app-shell-nav-indicator, var(--au-selected-text));
		}
		.bottom-nav[data-nav-mark="bar"] {
			--_active: var(--au-app-shell-nav-active-fill, transparent);
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--_ink-strong));
		}
		.bottom-nav[data-nav-mark="bar"] [data-slot="bottom-nav-badge"] {
			--_badge-ground: var(--_surface);
			--_badge-fill: initial;
		}

		[data-slot="bottom-nav-row"] {
			display: grid;
			align-items: stretch;
			justify-content: center;
			block-size: var(--_height);
			min-block-size: 56px;
			/* A phone's bar and its centre action stand over the page's own cards: a hairline parts the two, and the
			   action's ring cuts it. A shell takes it away where an action bar rests on this one. */
			background:
				linear-gradient(var(--_nav-pinned-line, transparent) 0 0) top / 100% var(--_nav-pinned-size, 0px) no-repeat,
				linear-gradient(var(--_nav-line, var(--au-bottom-nav-edge, var(--au-edge-hairline))) 0 0) top / 100% calc(1px - var(--_nav-pinned-size, 0px)) no-repeat;
		}

		/* Fitted, the words of the outer cells keep off the window's edge at 320 px. */
		:where([data-cells="fit"]) [data-slot="bottom-nav-row"] {
			padding-inline: 0.25rem;
		}

		/* ── The cells of the bar, or of one side of the action: equal, or with `fit` until a word needs more ── */
		[data-slot="bottom-nav-cells"] {
			display: grid;
			grid-auto-flow: column;
			grid-auto-columns: minmax(0, 1fr);
			min-inline-size: 0;
		}
		[data-cells="fit"] [data-slot="bottom-nav-cells"] {
			grid-auto-columns: minmax(auto, 1fr);
		}
		[data-cells="fit"] [data-slot="bottom-nav-row"] {
			--_action-col: 3.75rem;
		}
		/* A short word keeps its room; what is missing is cut from the longest. */
		[data-cells="fit"] [data-squeeze="cut"] > [data-slot="bottom-nav-cells"] {
			grid-auto-columns: minmax(0, max-content);
			justify-content: space-between;
		}

		/* ── A cell: icon over label ── */
		[data-slot="bottom-nav-cell"] {
			position: relative;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			box-sizing: border-box;
			min-inline-size: 0;
			min-block-size: 56px;
			margin: 0;
			padding-block: 0.25rem;
			padding-inline: 0.125rem;
			border: 0;
			border-radius: 0;
			background: transparent;
			color: inherit;
			font: inherit;
			text-decoration: none;
			cursor: pointer;
			-webkit-tap-highlight-color: transparent;
		}
		[data-cells="fit"] [data-slot="bottom-nav-cell"] {
			min-inline-size: min-content;
		}
		[data-cells="fit"] [data-squeeze="cut"] [data-slot="bottom-nav-cell"] {
			min-inline-size: 0;
		}
		[data-squeeze] [data-slot="bottom-nav-cell"] {
			padding-inline: 0.0625rem;
		}
		[data-slot="bottom-nav-cell"]:focus-visible {
			outline: 2px solid var(--_ring);
			outline-offset: -2px;
		}

		/* The icon stands in a 48 by 32 px pill that wears the hover, the press and the current fill: narrower
		   than the round action beside it, so the two do not read as a pair. */
		[data-slot="bottom-nav-icon"] {
			position: relative;
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: min(3rem, 100%);
			block-size: 2rem;
			border-radius: var(--_radius);
			transition: background-color var(--dur-fast) var(--ease-out);
		}
		/* A short word's cell gives room to a long one, down to a finger's width. */
		@container bottom-nav (inline-size >= 19rem) {
			[data-cells="fit"] [data-slot="bottom-nav-icon"] {
				min-inline-size: var(--au-hit-min);
			}
		}
		[data-slot="bottom-nav-icon"] > :global(svg) {
			inline-size: 1.375rem;
			block-size: 1.375rem;
			stroke-width: 1.75;
			transition: scale var(--dur-fast) var(--ease-out);
		}
		/* An item without an icon, as in the rail: its first letter. */
		[data-slot="bottom-nav-initial"] {
			font-size: 1.0625rem;
			font-weight: 600;
			line-height: 1;
		}
		@media (hover: hover) {
			[data-slot="bottom-nav-cell"]:hover > [data-slot="bottom-nav-icon"] {
				background: var(--_hover);
			}
		}
		[data-slot="bottom-nav-cell"]:active > [data-slot="bottom-nav-icon"] {
			background: var(--_press);
			transition-duration: var(--dur-instant);
		}
		[data-slot="bottom-nav-cell"]:active > [data-slot="bottom-nav-icon"] > :global(svg) {
			scale: 0.96;
			transition-duration: var(--dur-instant);
		}

		[data-slot="bottom-nav-label"] {
			max-inline-size: 100%;
			overflow: hidden;
			font-size: 0.6875rem;
			font-weight: 500;
			line-height: 1rem;
			text-align: center;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		[data-cells="fit"] [data-slot="bottom-nav-label"]::after {
			content: attr(data-label);
			display: block;
			block-size: 0;
			overflow: hidden;
			font-weight: 600;
			visibility: hidden;
		}

		/* ── Current: the pill, a heavier icon and word. The cell's width is the
		   grid's, so the heavier word moves nothing ── */
		[data-slot="bottom-nav-cell"][data-current] {
			color: var(--_active-ink);
		}
		[data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-label"] {
			font-weight: 600;
		}
		[data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-icon"] {
			background: var(--_active);
			color: var(--_active-icon);
			/* The badge is cut out of the pill, not out of the bar, and stands on the raised surface: a tint would
			   melt into the pill. */
			--_badge-ground: var(--_active);
			--_badge-fill: var(--au-surface-raised);
		}
		[data-slot="bottom-nav-cell"][data-current]:active > [data-slot="bottom-nav-icon"] {
			background: linear-gradient(var(--_press), var(--_press)), var(--_active);
		}
		[data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-icon"] > :global(svg) {
			stroke-width: 2.25;
		}
		/* navMark="bar": a line on the bar's top edge that slides between the cells.
		   Before the bar is measured (server render, no script) the current cell draws its own. */
		.bottom-nav[data-nav-mark="bar"]:not([data-indicator]) [data-slot="bottom-nav-cell"][data-current]::before,
		[data-slot="bottom-nav-indicator"] {
			content: "";
			position: absolute;
			inset-block-start: 0;
			inline-size: 1.5rem;
			block-size: 3px;
			border-end-start-radius: 3px;
			border-end-end-radius: 3px;
			background: var(--_mark);
		}
		.bottom-nav[data-nav-mark="bar"]:not([data-indicator]) [data-slot="bottom-nav-cell"][data-current]::before {
			inset-inline-start: calc(50% - 0.75rem);
		}
		[data-slot="bottom-nav-indicator"] {
			inset-inline-start: 0;
			transform: translateX(calc(var(--_at) - 0.75rem));
			transition: transform var(--dur-fast) var(--ease-out);
			pointer-events: none;
		}
		/* [dir] rather than :dir(): the build lowers :dir() to a list of :lang() selectors. */
		:global([dir="rtl"]) [data-slot="bottom-nav-indicator"],
		.bottom-nav[dir="rtl"] [data-slot="bottom-nav-indicator"] {
			transform: translateX(calc(0.75rem - var(--_at)));
		}

		/* ── Badges: a count pill on the icon's top end corner, a dot on More ── */
		[data-slot="bottom-nav-badge"] {
			position: absolute;
			/* Over the icon's corner (22 px wide, centred) by 3 px, so the icon can still be read. */
			inset-block-start: -0.125rem;
			inset-inline-start: calc(50% + 0.5rem);
			display: inline-grid;
			place-items: center;
			box-sizing: border-box;
			min-inline-size: 1.125rem;
			block-size: 1.125rem;
			padding-inline: 0.25rem;
			border-radius: 9999px;
			background: var(--_badge-fill, var(--_badge-tint));
			color: var(--_badge-ink);
			box-shadow: 0 0 0 2px var(--_badge-ground, var(--_surface));
			font-size: 0.6875rem;
			font-weight: 600;
			font-variant-numeric: tabular-nums;
			line-height: 1;
		}
		[data-slot="bottom-nav-badge"][data-variant="dot"] {
			inset-block-start: 0.1875rem;
			min-inline-size: 0;
			inline-size: 0.5rem;
			block-size: 0.5rem;
			padding: 0;
			background: var(--_badge-mark);
		}

		/* ── The centre action: its place and its light (actionLook); each hook wins over the look ──
		   The primary button's own tokens, so the action follows the brand and the
		   depth preset. The lift is measured from the centred position, so a lift
		   of 0 puts the button back in the middle of the bar. */
		[data-slot="bottom-nav-action"] {
			--_action-size: var(--au-bottom-nav-action-size, 3.5rem);
			--_action-block: var(--_action-size);
			--_action-above: 1.25rem;
			--_action-lift: var(
				--au-bottom-nav-action-lift,
				calc((max(var(--_height), 56px) - var(--_action-block)) / 2 + var(--_action-above))
			);
			--_action-icon: 1.5rem;
			--_action-stroke: 2.25;
			--_action-fill: var(--au-bottom-nav-action-fill, var(--au-button-primary-fill));
			--_action-fill-hover: var(--_action-fill);
			--_action-ink: var(--au-bottom-nav-action-ink, var(--au-primary-on));
			--_action-light: var(--au-button-primary-elev);
			--_action-light-hover: var(--au-button-primary-elev-hover);
			--_action-light-press: var(--au-button-primary-press);
			/* Cut out of the bar: a ring in the bar's own fill, last in the list so the drop falls on it. */
			--_action-cut: 0 0 0 4px var(--_surface);
			display: grid;
			/* One track the row's height, not the button's: a button taller than the
			   row stays centred on it instead of growing the track from its top. */
			grid-template-rows: minmax(0, 1fr);
			place-items: center;
			inline-size: max(var(--_action-col, 4rem), calc(var(--_action-size) + 0.5rem));
			block-size: max(var(--_height), 56px);
			translate: 0 calc(-1 * var(--_action-lift));
		}
		[data-action-look="seated"] [data-slot="bottom-nav-action"] {
			/* A size of your own makes it as tall as it is wide. */
			--_action-block: var(--au-bottom-nav-action-size, 2.5rem);
			--_action-above: calc((var(--_action-block) - max(var(--_height), 56px)) / 2);
			--_action-icon: 1.375rem;
			--_action-light: var(--au-button-primary-lip), var(--au-elev-1-drop);
			--_action-light-hover: var(--_action-light);
			--_action-cut: 0 0 #0000;
		}
		[data-action-look="tint"] [data-slot="bottom-nav-action"] {
			--_action-size: var(--au-bottom-nav-action-size, 3.25rem);
			/* Its icon stands on the line of the icons beside it: half the row, less what the label under them takes. */
			--_action-label: 0.5rem;
			--_action-above: calc((var(--_action-block) - max(var(--_height), 56px)) / 2 + var(--_action-label));
			--_action-stroke: 2;
		}
		/* One lit thing per view: while the page in main has a primary button or pins an action of its own,
		   every look wears the tint. Only the colours change, so nothing moves. A closed dock stays in the
		   page, without data-open: neither it nor the button in it counts. */
		[data-action-look="tint"] [data-slot="bottom-nav-action"],
		:global([data-slot="app-shell"]:has([data-slot="app-shell-main"] :is([data-slot="button"][data-variant="primary"]:not([data-slot="selection-dock"] *), [data-slot="sticky-action-bar"], [data-sticky-footer], [data-slot="selection-dock"][data-open]))) [data-slot="bottom-nav-action"] {
			--_action-fill: var(--au-bottom-nav-action-fill, var(--au-primary-tint));
			--_action-fill-hover: var(--au-bottom-nav-action-fill, var(--au-primary-tint-hover));
			--_action-ink: var(--au-bottom-nav-action-ink, var(--au-primary-on-tint));
			--_action-light: inset 0 0 0 1px var(--au-primary-edge);
			--_action-light-hover: var(--_action-light);
			--_action-light-press: var(--_action-light);
		}

		/* ── The words need more room than equal halves leave: the action gives way, and the word beside it reaches
		   under its curve, no further than its ring ── */
		[data-slot="bottom-nav-row"][data-squeeze] {
			padding-inline: 0.125rem;
		}
		[data-action-content="icon"][data-action-look="tint"] [data-squeeze] > [data-slot="bottom-nav-action"],
		[data-action-content="icon"][data-action-look="seated"] [data-squeeze] > [data-slot="bottom-nav-action"] {
			--_action-size: var(--au-bottom-nav-action-size, var(--au-hit-min));
			inline-size: calc(var(--_action-size) + 0.25rem);
		}
		/* As narrow as a finger the seated pill is a circle. */
		[data-action-content="icon"][data-action-look="seated"] [data-squeeze] > [data-slot="bottom-nav-action"] {
			--_action-block: var(--_action-size);
		}
		[data-action-content="icon"][data-action-look="tint"] > [data-squeeze] {
			--_under: 0.375rem;
		}
		[data-action-look="raised"] > [data-squeeze] {
			--_under: 1rem;
		}
		[data-squeeze]:has(> [data-slot="bottom-nav-action"]) > [data-slot="bottom-nav-cells"]:first-child > :last-child {
			margin-inline-end: calc(-1 * var(--_under, 0px));
		}
		[data-squeeze]:has(> [data-slot="bottom-nav-action"]) > [data-slot="bottom-nav-cells"]:last-child > :first-child {
			margin-inline-start: calc(-1 * var(--_under, 0px));
		}

		/* ── Narrow bar: every label leaves together, never half the bar labelled, and a count becomes a dot: "99+"
		   would reach over the icon beside it ── */
		@container bottom-nav (inline-size < 19rem) {
			[data-slot="bottom-nav-label"] {
				position: absolute;
				inline-size: 1px;
				block-size: 1px;
				margin: -1px;
				padding: 0;
				overflow: hidden;
				clip-path: inset(50%);
				white-space: nowrap;
				border: 0;
			}
			[data-action-look="tint"] [data-slot="bottom-nav-action"] {
				--_action-label: 0rem;
			}
			[data-slot="bottom-nav-badge"] {
				inset-block-start: 0.1875rem;
				inset-inline-start: calc(50% + 0.375rem);
				min-inline-size: 0;
				inline-size: 0.5rem;
				block-size: 0.5rem;
				padding: 0;
				overflow: hidden;
				background: var(--_badge-mark);
				color: transparent;
				font-size: 0;
			}
		}

		/* ── A phone zoomed to 200 %: a cell is hardly wider than its icon. The centre action gives way to 44 px,
		   so nothing covers its neighbour or runs out of the bar ── */
		@container bottom-nav (inline-size < 15rem) {
			[data-slot="bottom-nav-row"] {
				padding-inline: 0;
			}
			/* The dot moves onto the icon's corner, so the last one is whole at the bar's end. */
			[data-slot="bottom-nav-badge"] {
				inset-inline-start: calc(50% + 0.1875rem);
			}
			/* The current pill is hardly wider than its icon: the dot stands inside it, and the ring around the dot,
			   in the pill's own colour, ends at the pill's edge instead of standing out as a second shape. */
			[data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-icon"] {
				overflow: clip;
			}
			[data-slot="bottom-nav-cell"][data-current] [data-slot="bottom-nav-badge"] {
				inset-block-start: 0.25rem;
				inset-inline-start: calc(50% + 0.125rem);
			}
			[data-slot="bottom-nav-action"] {
				/* The ring ends with the action's own column, or it would cut the pill beside it. */
				--_action-cut: 0 0 0 2px var(--_surface);
				--_action-size: var(--au-bottom-nav-action-size, var(--au-hit-min)) !important;
				inline-size: calc(var(--_action-size) + 0.25rem);
			}
		}

		@media (prefers-reduced-motion: reduce) {
			[data-slot="bottom-nav-indicator"] {
				transition: none;
			}
			[data-slot="bottom-nav-icon"] > :global(svg) {
				transition: none;
			}
			[data-slot="bottom-nav-cell"]:active > [data-slot="bottom-nav-icon"] > :global(svg) {
				scale: none;
			}
		}

		@media (forced-colors: active) {
			/* Forced colours drop the fill that parts the bar from the page: an edge. */
			.bottom-nav {
				border-block-start: 1px solid CanvasText;
			}
			/* The rail's own marks: the pill in Highlight, or the line with an underlined word. */
			[data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-icon"] {
				forced-color-adjust: none;
				background: Highlight;
				color: HighlightText;
			}
			[data-nav-mark="bar"] [data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-icon"] {
				background: Canvas;
				color: CanvasText;
			}
			[data-nav-mark="bar"] [data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-label"] {
				text-decoration: underline;
			}
			[data-slot="bottom-nav-cell"]:focus-visible {
				outline-color: CanvasText;
			}
			[data-slot="bottom-nav-indicator"],
			.bottom-nav[data-nav-mark="bar"]:not([data-indicator]) [data-slot="bottom-nav-cell"][data-current]::before {
				forced-color-adjust: none;
				background: Highlight;
			}
			[data-slot="bottom-nav-badge"] {
				border: 1px solid CanvasText;
			}
			[data-slot="bottom-nav-badge"][data-variant="dot"] {
				forced-color-adjust: none;
				border: 0;
				background: CanvasText;
			}
		}

		/* ── The caller's button in the action cell ──
		   `!important` where a kit Button dresses itself in utilities: its own size, corners, fill and shadow
		   would win otherwise. Never on motion or the focus ring, so reduced motion and the kit's ring hold. */
		[data-slot="bottom-nav-action"] > :global(:is(button, a)) {
			position: relative;
			display: inline-grid;
			place-items: center;
			box-sizing: border-box;
			inline-size: var(--_action-size) !important;
			min-inline-size: var(--_action-size) !important;
			block-size: var(--_action-block) !important;
			min-block-size: var(--_action-block) !important;
			padding: 0 !important;
			border: 0 !important;
			border-radius: var(--au-bottom-nav-action-radius, 9999px) !important;
			-webkit-tap-highlight-color: transparent;
			transition:
				background-color var(--dur-fast) var(--ease-out),
				background-position var(--dur-fast) var(--ease-out),
				box-shadow var(--dur-fast) var(--ease-out),
				scale var(--dur-fast) var(--ease-out);
		}
		/* A button that waits or is off keeps the look it has for that. The cell takes its border away, so one
		   that waits keeps its ground where `data-aurora-gated="outline"` draws an edge instead. */
		[data-slot="bottom-nav-action"] > :global(:is(button, a)[data-gate]) {
			--au-gated-ground: 100%;
		}
		[data-slot="bottom-nav-action"] > :global(:is(button, a):not(:disabled, [aria-disabled="true"], [data-gate])) {
			background: var(--_action-fill) 0 0 / 200% 100% !important;
			color: var(--_action-ink) !important;
			box-shadow: var(--au-bottom-nav-action-elevation, var(--_action-light), var(--_action-cut)) !important;
		}
		@media (hover: hover) {
			[data-slot="bottom-nav-action"] > :global(:is(button, a):not(:disabled, [aria-disabled="true"], [data-gate]):hover) {
				background: var(--_action-fill-hover) var(--au-button-primary-shift) 0 / 200% 100% !important;
				box-shadow: var(--au-bottom-nav-action-elevation, var(--_action-light-hover), var(--_action-cut)) !important;
			}
		}
		[data-slot="bottom-nav-action"] > :global(:is(button, a):not(:disabled, [aria-disabled="true"], [data-gate]):active) {
			background: var(--_action-fill-hover) var(--au-button-primary-shift) 0 / 200% 100% !important;
			box-shadow: var(--au-bottom-nav-action-elevation, var(--_action-light-press), var(--_action-cut)) !important;
			transition-duration: var(--dur-instant);
		}
		[data-slot="bottom-nav-action"] > :global(:is(button, a):focus-visible) {
			outline: 2px solid var(--_ring);
			outline-offset: 2px;
		}
		/* The seated pill is 40 px tall: a press just above or below it counts too. */
		[data-action-look="seated"] [data-slot="bottom-nav-action"] > :global(:is(button, a)::after) {
			content: "";
			position: absolute;
			inset-inline: 0 !important;
			inset-block: calc((100% - max(100%, var(--au-hit-min))) / 2) !important;
		}
		[data-slot="bottom-nav-action"] > :global(:is(button, a) svg) {
			inline-size: var(--_action-icon) !important;
			block-size: var(--_action-icon) !important;
			stroke-width: var(--_action-stroke) !important;
		}
		/* ── The labelled action: icon and word in a pill as high as a finger, in the middle of the row ── */
		[data-action-content="label"] [data-slot="bottom-nav-action"] {
			--_action-block: var(--au-hit-min) !important;
			--_action-label: 0rem !important;
			--_action-above: calc((var(--_action-block) - max(var(--_height), 56px)) / 2) !important;
			--_action-cut: 0 0 #0000;
			--_action-icon: 1.25rem;
			inline-size: auto;
			max-inline-size: 45cqi;
			padding-inline: 0.25rem;
		}
		[data-action-content="label"] [data-slot="bottom-nav-action"] > :global(:is(button, a)) {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: 0.375rem;
			inline-size: auto !important;
			min-inline-size: var(--au-hit-min) !important;
			max-inline-size: 100%;
			padding-inline: 1rem 1.25rem !important;
			overflow: hidden;
			font-size: 0.875rem;
			font-weight: 600;
			white-space: nowrap;
		}
		[data-action-content="label"] [data-squeeze] > [data-slot="bottom-nav-action"] > :global(:is(button, a)) {
			padding-inline: 0.75rem !important;
		}
		/* The word leaves with those of the cells, and stays the button's name. */
		@container bottom-nav (inline-size < 19rem) {
			[data-action-content="label"] [data-slot="bottom-nav-action"] > :global(:is(button, a)) {
				gap: 0 !important;
				padding-inline: 0 !important;
				font-size: 0 !important;
			}
		}
		[data-action-word="hidden"] [data-slot="bottom-nav-action"] > :global(:is(button, a)) {
			gap: 0 !important;
			font-size: 0 !important;
		}
		@media (prefers-reduced-motion: no-preference) {
			/* What opens from the button is placed against it, so a popup's trigger holds still. */
			[data-slot="bottom-nav-action"]
				> :global(:is(button, a):not(:disabled, [aria-disabled="true"], [data-gate], [aria-haspopup]:not([aria-haspopup="false"])):active) {
				scale: 0.96;
			}
		}
		@media (forced-colors: active) {
			[data-slot="bottom-nav-action"] > :global(:is(button, a):not(:disabled, [aria-disabled="true"], [data-gate])),
			[data-slot="bottom-nav-action"] > :global(:is(button, a):not(:disabled, [aria-disabled="true"], [data-gate]):is(:hover, :active)) {
				border: 2px solid ButtonText !important;
				background: ButtonFace !important;
				color: ButtonText !important;
				box-shadow: none !important;
			}
			[data-slot="bottom-nav-action"] > :global(:is(button, a):focus-visible) {
				outline-color: CanvasText;
			}
		}
	}
</style>
