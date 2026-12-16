<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { NavItem } from "../../../nav/index.js";
	import type { Tone } from "../../../styles/tone.js";
	import type { BottomNavMessages } from "./messages.js";

	export type BottomNavProps = WithElementRef<Omit<HTMLAttributes<HTMLElement>, "children">> & {
		/** The whole navigation tree; the bar shows the items named in `bottomItems`. */
		items: NavItem[];
		/** The ids of the items that get a cell, in order: 3 to 5, each with an href and an icon. */
		bottomItems: string[];
		/** The page the bar marks as current. Default: the URL of the Aurora context's router. */
		url?: URL;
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

	/** A badge as drawn: the count, its tone and what it means. */
	interface Badge {
		count: number;
		tone: Tone;
		label?: string;
	}

	/** The colour roles a badge reads, per tone: its tint, the text on it, and the mark a dot draws. */
	const BADGE_ROLES: Record<Tone, readonly [string, string, string]> = {
		neutral: ["--au-neutral-tint", "--au-neutral-on-tint", "--au-ink-3"],
		open: ["--au-open-tint", "--au-open-on-tint", "--au-open-mark"],
		info: ["--au-info-tint", "--au-info-on-tint", "--au-info-mark"],
		success: ["--au-success-tint", "--au-success-on-tint", "--au-success-mark"],
		warn: ["--au-warn-tint", "--au-warn-on-tint", "--au-warn-mark"],
		critical: ["--au-critical-tint", "--au-critical-on-tint", "--au-critical-mark"],
		brand: ["--au-primary-tint", "--au-primary-on-tint", "--au-primary-fill"],
	};

	/** The custom properties a badge of `tone` paints with. */
	function badgeStyle(tone: Tone): string {
		const [tint, ink, mark] = BADGE_ROLES[tone];
		return `--_badge-tint: var(${tint}); --_badge-ink: var(${ink}); --_badge-mark: var(${mark})`;
	}

	/** The largest count a badge shows in digits. */
	const BADGE_CAP = 99;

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
	 * BottomNav: an app's main navigation as a bar of 3 to 5 equal cells on a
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
	import { bottomNavMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		bottomItems,
		url,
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
		t.moreWith({ label: t.more, current: summary.currentLabel ?? undefined, count: summary.badgeCount }),
	);
	/** Cells per half: both halves hold equally many when there is an action. */
	const half = $derived(split.start.length);
	const columns = $derived(
		action
			? half > 0
				? `repeat(${half}, minmax(0, 1fr)) auto repeat(${split.end.length}, minmax(0, 1fr))`
				: "auto"
			: `repeat(${Math.max(split.start.length, 1)}, minmax(0, 1fr))`,
	);
	/** The id of the cell that looks current; `"more"` for the More button. */
	const currentKey = $derived(split.moreCurrent && split.more ? "more" : split.currentCellId);

	/** `aria-current` of an item cell: navCurrentAttr's value, or "true" when the page lies below the cell. */
	function cellCurrent(it: NavItem): "page" | "true" | undefined {
		if (split.currentCellId !== it.id) return undefined;
		return navCurrentAttr(match, it) ?? "true";
	}

	function badgeOf(it: NavItem): Badge | null {
		return rollupBadge(it);
	}

	const shown = (n: number) => (n > BADGE_CAP ? `${BADGE_CAP}+` : String(n));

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

	// ── The sliding indicator ─────────────────────────────────────────────

	/** Where the indicator's centre sits, in px from the bar's inline start; null before it is measured. */
	let indicatorAt = $state<number | null>(null);
	let barWidth = $state(0);

	$effect(() => {
		const nav = ref;
		const key = currentKey;
		void barWidth;
		void columns;
		if (!nav || key === null) {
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

	$effect(() => {
		const nav = ref;
		if (!nav || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() => (barWidth = nav.clientWidth));
		observer.observe(nav);
		return () => observer.disconnect();
	});
</script>

{#snippet icon(Icon: NavItem["icon"], badge: Badge | null, dot: boolean)}
	<span data-slot="bottom-nav-icon" aria-hidden="true">
		{#if Icon}<Icon />{/if}
		{#if badge && dot}
			<span data-slot="bottom-nav-badge" data-variant="dot" data-tone={badge.tone} style={badgeStyle(badge.tone)}></span>
		{:else if badge}
			<span data-slot="bottom-nav-badge" data-variant="count" data-tone={badge.tone} style={badgeStyle(badge.tone)}>{shown(badge.count)}</span>
		{/if}
	</span>
{/snippet}

{#snippet cell(c: BottomCell)}
	{#if c.kind === "item"}
		{@const it = c.item}
		{@const badge = badgeOf(it)}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included (NavItem.href) -->
		<a
			data-slot="bottom-nav-cell"
			data-cell={it.id}
			href={it.href}
			aria-current={cellCurrent(it)}
			data-current={currentKey === it.id ? "" : undefined}
			onclick={(e) => onCellClick(it, e)}
		>
			{@render icon(it.icon, badge, false)}
			<span data-slot="bottom-nav-label">{it.label}</span>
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
			<span data-slot="bottom-nav-label">{t.more}</span>
		</button>
	{/if}
{/snippet}

<nav
	bind:this={ref}
	data-slot="bottom-nav"
	data-has-action={action ? "" : undefined}
	data-indicator={indicatorAt === null ? undefined : "live"}
	aria-label={label}
	class={cn("bottom-nav", className)}
	{...rest}
>
	<div data-slot="bottom-nav-row" style="grid-template-columns: {columns}">
		{#each split.start as c (c.kind === "item" ? c.item.id : "more")}
			{@render cell(c)}
		{/each}
		{#if action}
			<div data-slot="bottom-nav-action">{@render action()}</div>
		{/if}
		{#each split.end as c (c.kind === "item" ? c.item.id : "more")}
			{@render cell(c)}
		{/each}
	</div>
	{#if indicatorAt !== null}
		<span data-slot="bottom-nav-indicator" aria-hidden="true" style="--_at: {indicatorAt}px"></span>
	{/if}
</nav>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.bottom-nav {
			--_surface: var(--au-app-shell-nav-surface, var(--au-surface-raised));
			--_ink: var(--au-app-shell-nav-ink, var(--au-ink-2));
			--_press: var(--au-app-shell-nav-press-fill, var(--au-state-press));
			--_ring: var(--au-app-shell-nav-focus-ring, var(--au-focus-ring));
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--au-current-ink));
			--_height: var(--au-bottom-nav-height, 3.5rem);
			position: relative;
			display: block;
			box-sizing: border-box;
			inline-size: 100%;
			min-inline-size: 0;
			padding-block-end: env(safe-area-inset-bottom, 0px);
			/* Pinned chrome: opaque, no edge of its own (forced colours add one below). */
			background: var(--_surface);
			color: var(--_ink);
			container: bottom-nav / inline-size;
		}

		[data-slot="bottom-nav-row"] {
			display: grid;
			align-items: stretch;
			justify-content: center;
			block-size: var(--_height);
			min-block-size: 56px;
		}

		/* ── A cell: icon over label, its width from the grid, never from the label ── */
		[data-slot="bottom-nav-cell"] {
			position: relative;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 0.125rem;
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
		[data-slot="bottom-nav-cell"]:focus-visible {
			outline: 2px solid var(--_ring);
			outline-offset: -2px;
		}
		[data-slot="bottom-nav-cell"]:active {
			background: var(--_press);
		}
		[data-slot="bottom-nav-cell"]:active > [data-slot="bottom-nav-icon"] {
			scale: 0.96;
		}

		[data-slot="bottom-nav-icon"] {
			position: relative;
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: 1.375rem;
			block-size: 1.375rem;
		}
		[data-slot="bottom-nav-icon"] > :global(svg) {
			inline-size: 100%;
			block-size: 100%;
			stroke-width: 1.75;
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

		/* ── Current: heavier icon, active ink, the indicator on the top edge ── */
		[data-slot="bottom-nav-cell"][data-current] {
			color: var(--_active-ink);
		}
		[data-slot="bottom-nav-cell"][data-current] > [data-slot="bottom-nav-icon"] > :global(svg) {
			stroke-width: 2;
		}
		/* Before the bar is measured (server render, no script) the current cell draws its own indicator. */
		.bottom-nav:not([data-indicator]) [data-slot="bottom-nav-cell"][data-current]::before,
		[data-slot="bottom-nav-indicator"] {
			content: "";
			position: absolute;
			inset-block-start: 0;
			inline-size: 1.5rem;
			block-size: 3px;
			border-end-start-radius: 3px;
			border-end-end-radius: 3px;
			background: var(--_active-ink);
		}
		.bottom-nav:not([data-indicator]) [data-slot="bottom-nav-cell"][data-current]::before {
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
			inset-block-start: -0.3125rem;
			inset-inline-start: calc(100% - 0.375rem);
			display: inline-grid;
			place-items: center;
			box-sizing: border-box;
			min-inline-size: 1.125rem;
			block-size: 1.125rem;
			padding-inline: 0.25rem;
			border-radius: 9999px;
			background: var(--_badge-tint);
			color: var(--_badge-ink);
			box-shadow: 0 0 0 2px var(--_surface);
			font-size: 0.6875rem;
			font-weight: 600;
			font-variant-numeric: tabular-nums;
			line-height: 1;
		}
		[data-slot="bottom-nav-badge"][data-variant="dot"] {
			inset-block-start: -0.125rem;
			inset-inline-start: calc(100% - 0.375rem);
			min-inline-size: 0;
			inline-size: 0.5rem;
			block-size: 0.5rem;
			padding: 0;
			background: var(--_badge-mark);
		}

		/* ── The centre action: the caller's button, sized and coloured through the hooks ──
		   Raised by default: the button's top edge rises a third of its size above
		   the bar's top edge, ringed in the bar's surface so it reads as cut out of
		   the bar. The lift is measured from the centred position, so a lift of 0
		   puts the button back in the middle of the bar. */
		[data-slot="bottom-nav-action"] {
			--_action-size: var(--au-bottom-nav-action-size, 3.625rem);
			--_action-lift: var(
				--au-bottom-nav-action-lift,
				calc((max(var(--_height), 56px) - var(--_action-size)) / 2 + var(--_action-size) / 3)
			);
			display: grid;
			/* One track the row's height, not the button's: a button taller than the
			   row stays centred on it instead of growing the track from its top. */
			grid-template-rows: minmax(0, 1fr);
			place-items: center;
			inline-size: max(4rem, calc(var(--_action-size) + 0.75rem));
			block-size: max(var(--_height), 56px);
			translate: 0 calc(-1 * var(--_action-lift));
		}
		[data-slot="bottom-nav-action"] > :global(:is(button, a)) {
			display: inline-grid;
			place-items: center;
			box-sizing: border-box;
			inline-size: var(--_action-size);
			min-inline-size: var(--_action-size);
			block-size: var(--_action-size);
			min-block-size: var(--_action-size);
			padding: 0;
			border: 0;
			border-radius: var(--au-bottom-nav-action-radius, 9999px);
			background: var(--au-bottom-nav-action-fill, var(--au-primary-tint));
			color: var(--au-bottom-nav-action-ink, var(--au-primary-on-tint));
			box-shadow: var(
				--au-bottom-nav-action-elevation,
				inset 0 0 0 1px var(--au-primary-edge, transparent),
				0 0 0 4px var(--_surface),
				0 2px 6px -1px color-mix(in oklab, var(--au-ink-1) 22%, transparent),
				0 6px 16px -6px color-mix(in oklab, var(--au-ink-1) 18%, transparent)
			);
		}
		[data-slot="bottom-nav-action"] > :global(:is(button, a) svg) {
			inline-size: 1.25rem;
			block-size: 1.25rem;
		}

		/* ── Narrow bar: every label leaves together, never half the bar labelled ── */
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
		}

		@media (prefers-reduced-motion: reduce) {
			[data-slot="bottom-nav-indicator"] {
				transition: none;
			}
			[data-slot="bottom-nav-cell"]:active > [data-slot="bottom-nav-icon"] {
				scale: none;
			}
		}

		@media (forced-colors: active) {
			/* Forced colours drop the fill that parts the bar from the page: an edge. */
			.bottom-nav {
				border-block-start: 1px solid CanvasText;
			}
			[data-slot="bottom-nav-cell"][data-current] {
				forced-color-adjust: none;
				background: Highlight;
				color: HighlightText;
			}
			[data-slot="bottom-nav-cell"]:focus-visible {
				outline-color: CanvasText;
			}
			[data-slot="bottom-nav-cell"][data-current]:focus-visible {
				outline-color: HighlightText;
			}
			[data-slot="bottom-nav-indicator"],
			.bottom-nav:not([data-indicator]) [data-slot="bottom-nav-cell"][data-current]::before {
				forced-color-adjust: none;
				background: CanvasText;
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
	}
</style>
