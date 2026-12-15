<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { NavItem, NavItemState, NavLayout } from "../../../nav/index.js";
	import type { Tone } from "../../../styles/tone.js";
	import type { SideNavMessages } from "./messages.js";

	/** `expanded` is the full list, `rail` the slim icon column with flyouts, `drawer` the full list inside a panel. */
	export type SideNavLayout = NavLayout;
	/** When a rail shows its labels under the icons. */
	export type SideNavRailLabels = "touch" | "always" | "never";

	export type SideNavProps<T extends NavItem = NavItem> = WithElementRef<
		Omit<HTMLAttributes<HTMLElement>, "children">
	> & {
		/** The navigation tree: links, groups and section headings. */
		items: T[];
		/** The page the navigation marks as current. Default: the URL of the Aurora context's router. */
		url?: URL;
		/** How the items are laid out; default `expanded`. Set per instance, never inherited. */
		layout?: SideNavLayout;
		/**
		 * When a rail shows its labels under the icons: `always` (default),
		 * `touch` (under a coarse pointer only) or `never` (the label is still
		 * the link's accessible name). The default becomes `touch` once the kit
		 * has a Tooltip to name an icon on hover.
		 */
		railLabels?: SideNavRailLabels;
		/** The ids of the groups the user opened. A group that holds the current item is open as well. */
		openGroups?: string[];
		/** Called with the new ids when the user opens or closes a group. */
		onOpenGroupsChange?: (ids: string[]) => void;
		/** Overrides the navigation's own words. */
		messages?: Partial<SideNavMessages>;
		/** Renders an item's icon and label; the link, its badge and its state stay the SideNav's. */
		item?: Snippet<[T, NavItemState]>;
	};

	/** A badge as drawn: the count, its tone and what it means. */
	interface Badge {
		count: number;
		tone: Tone;
		label?: string;
	}

	/** The colour roles a badge reads, per tone: its tint, the text on it, and the mark a rail dot draws. */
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
</script>

<script lang="ts" generics="T extends NavItem = NavItem">
	/**
	 * @component
	 * SideNav: an app's main navigation as a list of links, groups and
	 * sections, laid out expanded, as a rail of icons with flyouts, or inside
	 * a drawer. One link carries `aria-current`: the one `matchNav` finds for
	 * the page. Groups are disclosures (a linked parent gets its own toggle
	 * beside the link); in the rail a parent opens a flyout beside it.
	 */
	import { tick } from "svelte";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import { cn } from "../../../utils.js";
	import { matchNav, navCurrentAttr, rollupBadge } from "../../../nav/index.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { sideNavMessages } from "./messages.js";
	import { FLYOUT_CLOSE_DELAY_MS, FLYOUT_OPEN_DELAY_MS } from "./timing.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		url,
		layout = "expanded",
		railLabels = "always",
		openGroups = $bindable([]),
		onOpenGroupsChange,
		messages,
		item,
		...rest
	}: SideNavProps<T> = $props();

	const uid = $props.id();
	const t = useMessages(sideNavMessages, () => messages);
	const aurora = useAurora();

	const rail = $derived(layout === "rail");
	const page = $derived(url ?? aurora.router.url);
	const match = $derived(matchNav(items, page));
	const currentId = $derived(match.current?.id ?? null);
	const trailIds = $derived(new Set(match.trail.map((it) => it.id)));
	const mainItems = $derived(items.filter((it) => it.placement !== "footer"));
	const footItems = $derived(items.filter((it) => it.placement === "footer"));
	const label = $derived(
		rest["aria-label"] ?? (rest["aria-labelledby"] ? undefined : t.nav),
	);

	const childrenId = (it: NavItem) => `${uid}-children-${it.id}`;
	const sectionId = (it: NavItem) => `${uid}-section-${it.id}`;
	const triggerId = (it: NavItem) => `${uid}-trigger-${it.id}`;
	const flyoutId = (it: NavItem) => `${uid}-flyout-${it.id}`;
	const hasKids = (it: NavItem) => (it.children?.length ?? 0) > 0;

	/** Groups the user closed while they held the current item; forgotten when the page changes. */
	let released = $state<{ page: string | null; ids: string[] }>({ page: null, ids: [] });
	const isReleased = (id: string) =>
		released.page === currentId && released.ids.includes(id);
	const isOpen = (it: NavItem) =>
		hasKids(it) &&
		(it.collapsible === false ||
			(openGroups ?? []).includes(it.id) ||
			(trailIds.has(it.id) && !isReleased(it.id)));

	function commit(next: string[]) {
		const prev = openGroups;
		openGroups = next; // a function binding may refuse: read it back
		if (openGroups === prev) return;
		onOpenGroupsChange?.(openGroups ?? []);
	}

	function toggle(it: NavItem) {
		const list = openGroups ?? [];
		const kept = released.page === currentId ? released.ids : [];
		if (isOpen(it)) {
			if (trailIds.has(it.id)) released = { page: currentId, ids: [...kept, it.id] };
			if (list.includes(it.id)) commit(list.filter((id) => id !== it.id));
		} else {
			released = { page: currentId, ids: kept.filter((id) => id !== it.id) };
			if (!list.includes(it.id)) commit([...list, it.id]);
		}
	}

	function ownBadge(it: NavItem): Badge | null {
		if (!it.badge || it.badge <= 0) return null;
		return { count: it.badge, tone: it.badgeTone ?? "neutral", label: it.badgeLabel };
	}

	const shown = (n: number) => (n > BADGE_CAP ? `${BADGE_CAP}+` : String(n));

	function stateOf(it: NavItem, index: number, depth: number, open: boolean): NavItemState {
		return {
			current: it.id === currentId,
			inTrail: trailIds.has(it.id) && it.id !== currentId,
			disabled: false,
			index,
			depth,
			layout,
			open,
		};
	}

	// ── Rail flyouts ──────────────────────────────────────────────────────

	/** The id of the item whose flyout is open; one at a time. */
	let flyout = $state<string | null>(null);
	/** How the open flyout was opened: a hover closes again when the pointer leaves. */
	let openedBy: "hover" | "pointer" | "keyboard" = "pointer";
	let openTimer: ReturnType<typeof setTimeout> | undefined;
	let closeTimer: ReturnType<typeof setTimeout> | undefined;

	const byId = (id: string) => (typeof document === "undefined" ? null : document.getElementById(id));
	const isRtl = () => !!ref && getComputedStyle(ref).direction === "rtl";
	/** The links and buttons a key can reach: not those in a closed nested group (inert) or hidden. */
	const focusables = (panel: HTMLElement) =>
		Array.from(panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")).filter(
			(el) => !el.closest("[inert]") && el.getClientRects().length > 0,
		);

	function clearTimers() {
		clearTimeout(openTimer);
		clearTimeout(closeTimer);
	}

	/** Places an open flyout beside the rail, level with its trigger, inside the viewport. */
	function place(it: NavItem) {
		const panel = byId(flyoutId(it));
		const trigger = byId(triggerId(it));
		if (!panel || !trigger || !ref) return;
		panel.style.insetBlockStart = "0px";
		panel.style.insetInlineStart = "0px";
		// The panel's box at offset 0 is the origin of whatever it is positioned against.
		const origin = panel.getBoundingClientRect();
		const at = trigger.getBoundingClientRect();
		const edge = ref.getBoundingClientRect();
		const margin = 8;
		const gap = 4;
		const top = Math.max(margin, Math.min(at.top, window.innerHeight - origin.height - margin));
		panel.style.insetBlockStart = `${top - origin.top}px`;
		panel.style.insetInlineStart = isRtl()
			? `${origin.right - (edge.left - gap)}px`
			: `${edge.right + gap - origin.left}px`;
	}

	async function openFlyout(it: NavItem, by: "hover" | "pointer" | "keyboard") {
		// A resting pointer never takes the flyout away from under keyboard focus.
		if (by === "hover" && flyout !== null && byId(`${uid}-flyout-${flyout}`)?.contains(document.activeElement)) return;
		clearTimers();
		flyout = it.id;
		openedBy = by;
		await tick();
		place(it);
		if (by === "keyboard") {
			const panel = byId(flyoutId(it));
			if (panel) focusables(panel)[0]?.focus();
		}
	}

	function closeFlyout(focusTrigger = false) {
		clearTimers();
		const id = flyout;
		flyout = null;
		if (focusTrigger && id !== null) byId(`${uid}-trigger-${id}`)?.focus();
	}

	function scheduleClose() {
		clearTimeout(closeTimer);
		closeTimer = setTimeout(() => {
			const id = flyout;
			const panel = id === null ? null : byId(`${uid}-flyout-${id}`);
			// Never take the flyout away from under keyboard focus.
			if (panel?.contains(document.activeElement)) return;
			flyout = null;
		}, FLYOUT_CLOSE_DELAY_MS);
	}

	function onTriggerClick(it: NavItem, e: MouseEvent) {
		// Enter and Space click with detail 0; a pointer click counts its clicks.
		const keyboard = e.detail === 0;
		if (flyout === it.id) {
			if (!keyboard && openedBy === "hover") {
				openedBy = "pointer";
				return;
			}
			closeFlyout();
			return;
		}
		openFlyout(it, keyboard ? "keyboard" : "pointer");
	}

	function onTriggerKeydown(it: NavItem, e: KeyboardEvent) {
		const inward = isRtl() ? "ArrowLeft" : "ArrowRight";
		const outward = isRtl() ? "ArrowRight" : "ArrowLeft";
		if (e.key === inward) {
			e.preventDefault();
			openFlyout(it, "keyboard");
		} else if ((e.key === "Escape" || e.key === outward) && flyout === it.id) {
			e.preventDefault();
			closeFlyout();
		}
	}

	function onTriggerEnter(it: NavItem, e: PointerEvent) {
		if (e.pointerType !== "mouse") return;
		clearTimers();
		if (flyout === it.id) return;
		openTimer = setTimeout(() => openFlyout(it, "hover"), FLYOUT_OPEN_DELAY_MS);
	}

	function onHoverLeave(it: NavItem, e: PointerEvent) {
		if (e.pointerType !== "mouse") return;
		clearTimeout(openTimer);
		// Any trigger or flyout the pointer leaves: a hover-opened flyout closes unless the pointer is in one.
		if (flyout !== null && openedBy === "hover") scheduleClose();
	}

	function onPanelKeydown(it: NavItem, e: KeyboardEvent) {
		const panel = e.currentTarget as HTMLElement;
		const outward = isRtl() ? "ArrowRight" : "ArrowLeft";
		if (e.key === "Escape" || e.key === outward) {
			e.preventDefault();
			e.stopPropagation();
			closeFlyout(true);
			return;
		}
		const list = focusables(panel);
		const at = list.indexOf(document.activeElement as HTMLElement);
		const to = {
			ArrowDown: at + 1,
			ArrowUp: at - 1,
			Home: 0,
			End: list.length - 1,
		}[e.key];
		if (to === undefined || !list.length) return;
		e.preventDefault();
		list[(to + list.length) % list.length]?.focus();
	}

	/** Focus that leaves the trigger and the flyout for somewhere else closes the flyout. */
	function onFocusOut(it: NavItem, e: FocusEvent) {
		const next = e.relatedTarget as Node | null;
		if (next === null || flyout !== it.id) return;
		const panel = byId(flyoutId(it));
		const trigger = byId(triggerId(it));
		if (panel?.contains(next) || trigger === next) return;
		closeFlyout();
	}

	// A flyout closes when the rail scrolls, the window resizes or the pointer goes down elsewhere.
	$effect(() => {
		if (flyout === null || !ref) return;
		const id = flyout;
		const root = ref;
		const close = () => closeFlyout();
		const outside = (e: PointerEvent) => {
			const target = e.target as Node;
			const panel = byId(`${uid}-flyout-${id}`);
			const trigger = byId(`${uid}-trigger-${id}`);
			if (panel?.contains(target) || trigger?.contains(target)) return;
			closeFlyout();
		};
		root.addEventListener("scroll", close, { passive: true });
		window.addEventListener("resize", close);
		document.addEventListener("pointerdown", outside, true);
		return () => {
			root.removeEventListener("scroll", close);
			window.removeEventListener("resize", close);
			document.removeEventListener("pointerdown", outside, true);
		};
	});

	// A navigation closes the flyout.
	let seen = "";
	$effect(() => {
		const href = page.href;
		if (seen && href !== seen) closeFlyout();
		seen = href;
	});

	// Only one layout has flyouts.
	$effect(() => {
		if (!rail) closeFlyout();
	});

	$effect(() => clearTimers);
</script>

{#snippet badgeText(badge: Badge)}
	<span class="sr-only"> {t.badge({ count: badge.count, meaning: badge.label })}</span>
{/snippet}

{#snippet content(it: NavItem, st: NavItemState, badge: Badge | null, dot: boolean)}
	{#if item}
		{@render item(it as T, st)}
		{#if dot && badge}
			<span data-slot="side-nav-badge" data-variant="dot" data-tone={badge.tone} style={badgeStyle(badge.tone)}></span>
		{/if}
	{:else}
		{@const Icon = it.icon}
		{#if Icon || dot}
			<span data-slot="side-nav-icon" aria-hidden="true">
				{#if Icon}<Icon />{:else}<span data-slot="side-nav-initial">{it.label.slice(0, 1)}</span>{/if}
				{#if dot && badge}
					<span data-slot="side-nav-badge" data-variant="dot" data-tone={badge.tone} style={badgeStyle(badge.tone)}></span>
				{/if}
			</span>
		{/if}
		<span data-slot="side-nav-label">{it.label}</span>
	{/if}
	{#if badge && !dot}
		<span data-slot="side-nav-badge" data-variant="count" data-tone={badge.tone} style={badgeStyle(badge.tone)} aria-hidden="true">{shown(badge.count)}</span>
	{/if}
	{#if badge}{@render badgeText(badge)}{/if}
	{#if it.external}<span class="sr-only"> {t.external}</span>{/if}
{/snippet}

{#snippet chevron()}
	<span data-slot="side-nav-chevron" aria-hidden="true"><ChevronDown /></span>
{/snippet}

{#snippet link(it: NavItem, st: NavItemState, badge: Badge | null, dot: boolean, toggled: boolean)}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included (NavItem.href) -->
	<a
		data-slot="side-nav-link"
		href={it.href}
		aria-current={navCurrentAttr(match, it)}
		data-current={st.current ? "" : undefined}
		data-in-trail={st.inTrail ? "" : undefined}
		data-has-toggle={toggled ? "" : undefined}
		target={it.external ? "_blank" : undefined}
		rel={it.external ? "noopener noreferrer" : undefined}
	>
		{@render content(it, st, badge, dot)}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

<!-- One item of the full list (expanded, drawer, and inside a rail flyout). -->
{#snippet row(it: NavItem, index: number, depth: number)}
	{@const kids = hasKids(it)}
	{@const collapsible = kids && it.collapsible !== false}
	{@const open = isOpen(it)}
	{@const st = stateOf(it, index, depth, open)}
	{@const badge = kids && !open ? rollupBadge(it) : ownBadge(it)}
	{#if it.href !== undefined}
		{@render link(it, st, badge, false, collapsible)}
		{#if collapsible}
			<button
				type="button"
				data-slot="side-nav-toggle"
				data-state={open ? "open" : "closed"}
				aria-expanded={open}
				aria-controls={childrenId(it)}
				aria-label={t.toggleGroup({ label: it.label })}
				onclick={() => toggle(it)}
			>
				{@render chevron()}
			</button>
		{/if}
	{:else if collapsible}
		<button
			type="button"
			data-slot="side-nav-toggle"
			data-row=""
			data-state={open ? "open" : "closed"}
			data-in-trail={st.inTrail ? "" : undefined}
			aria-expanded={open}
			aria-controls={childrenId(it)}
			onclick={() => toggle(it)}
		>
			{@render content(it, st, badge, false)}
			{@render chevron()}
		</button>
	{:else}
		<span data-slot="side-nav-group-label" data-in-trail={st.inTrail ? "" : undefined}>
			{@render content(it, st, badge, false)}
		</span>
	{/if}
	{#if kids}
		<div data-slot="side-nav-panel" data-state={open ? "open" : "closed"} inert={!open}>
			<ul data-slot="side-nav-children" id={childrenId(it)}>
				{@render list(it.children ?? [], depth + 1)}
			</ul>
		</div>
	{/if}
{/snippet}

<!-- One top-level item of the rail: a link, or a disclosure button and its flyout. -->
{#snippet railItem(it: NavItem, index: number)}
	{#if hasKids(it)}
		{@const open = flyout === it.id}
		{@const st = stateOf(it, index, 0, open)}
		{@const badge = rollupBadge(it)}
		<button
			type="button"
			id={triggerId(it)}
			data-slot="side-nav-toggle"
			data-state={open ? "open" : "closed"}
			data-in-trail={trailIds.has(it.id) ? "" : undefined}
			aria-expanded={open}
			aria-controls={flyoutId(it)}
			onclick={(e) => onTriggerClick(it, e)}
			onkeydown={(e) => onTriggerKeydown(it, e)}
			onpointerenter={(e) => onTriggerEnter(it, e)}
			onpointerleave={(e) => onHoverLeave(it, e)}
			onfocusout={(e) => onFocusOut(it, e)}
		>
			{@render content(it, st, badge, true)}
		</button>
		<div
			data-slot="side-nav-flyout"
			id={flyoutId(it)}
			hidden={!open}
			onkeydown={(e) => onPanelKeydown(it, e)}
			onfocusout={(e) => onFocusOut(it, e)}
			onpointerenter={() => clearTimeout(closeTimer)}
			onpointerleave={(e) => onHoverLeave(it, e)}
			onclick={(e) => {
				if ((e.target as Element).closest("a[href]")) closeFlyout();
			}}
			role="presentation"
		>
			{#if it.href !== undefined}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included (NavItem.href) -->
				<a
					data-slot="side-nav-flyout-title"
					href={it.href}
					aria-current={navCurrentAttr(match, it)}
					data-current={it.id === currentId ? "" : undefined}
				>
					<span>{it.label}</span>
					<span data-slot="side-nav-flyout-chevron" aria-hidden="true"><ChevronRight /></span>
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<span data-slot="side-nav-flyout-title">{it.label}</span>
			{/if}
			<div data-slot="side-nav-flyout-rule" aria-hidden="true"></div>
			<ul data-slot="side-nav-children" aria-label={it.label}>
				{@render list(it.children ?? [], 1)}
			</ul>
		</div>
	{:else if it.href === undefined}
		{@const st = stateOf(it, index, 0, false)}
		<span data-slot="side-nav-group-label" data-in-trail={st.inTrail ? "" : undefined}>
			{@render content(it, st, ownBadge(it), true)}
		</span>
	{:else}
		{@render link(it, stateOf(it, index, 0, false), ownBadge(it), true, false)}
	{/if}
{/snippet}

{#snippet list(entries: NavItem[], depth: number)}
	{#each entries as it, index (it.id)}
		{#if it.kind === "section"}
			<li data-slot="side-nav-section">
				<span data-slot="side-nav-section-label" id={sectionId(it)}>{it.label}</span>
				<ul data-slot="side-nav-section-list" aria-labelledby={sectionId(it)}>
					{@render list(it.children ?? [], depth)}
				</ul>
			</li>
		{:else}
			<li data-slot="side-nav-item">
				{#if rail && depth === 0}
					{@render railItem(it, index)}
				{:else}
					{@render row(it, index, depth)}
				{/if}
			</li>
		{/if}
	{/each}
{/snippet}

<nav
	bind:this={ref}
	data-slot="side-nav"
	data-layout={layout}
	data-rail-labels={rail ? railLabels : undefined}
	aria-label={label}
	class={cn("side-nav", className)}
	{...rest}
>
	<ul data-slot="side-nav-list">
		{@render list(mainItems, 0)}
	</ul>
	{#if footItems.length}
		<ul data-slot="side-nav-foot">
			{@render list(footItems, 0)}
		</ul>
	{/if}
</nav>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.side-nav {
			--_ink: var(--au-app-shell-nav-ink, var(--au-ink-2));
			--_ink-muted: var(--au-app-shell-nav-ink-muted, var(--au-ink-3));
			--_hover: var(--au-app-shell-nav-hover-fill, var(--au-state-hover));
			--_press: var(--au-app-shell-nav-press-fill, var(--au-state-press));
			--_ring: var(--au-app-shell-nav-focus-ring, var(--au-focus-ring));
			--_active: var(--au-app-shell-nav-active-fill, var(--au-current-fill));
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--au-current-ink));
			display: flex;
			flex-direction: column;
			gap: 1.5rem;
			min-inline-size: 0;
			color: var(--_ink);
			font-size: 0.875rem;
			line-height: 1.25rem;
		}
		ul {
			display: flex;
			flex-direction: column;
			gap: 2px;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		li {
			position: relative;
			min-inline-size: 0;
		}
		[data-slot="side-nav-foot"] {
			margin-block-start: auto;
		}

		/* ── Sections ── */
		[data-slot="side-nav-section"] + [data-slot="side-nav-section"],
		[data-slot="side-nav-item"] + [data-slot="side-nav-section"] {
			margin-block-start: 1.5rem;
		}
		[data-slot="side-nav-section"] + [data-slot="side-nav-item"] {
			margin-block-start: 1.5rem;
		}
		[data-slot="side-nav-section-label"] {
			display: block;
			padding-block: 0.25rem;
			padding-inline: 0.75rem;
			color: var(--_ink-muted);
			font-size: 0.75rem;
			font-weight: 500;
			line-height: 1rem;
		}

		/* ── Rows: a link, a toggle that is the row, a label that is neither ── */
		[data-slot="side-nav-link"],
		[data-slot="side-nav-toggle"][data-row],
		[data-slot="side-nav-group-label"],
		[data-slot="side-nav-flyout-title"] {
			position: relative;
			display: flex;
			align-items: center;
			gap: 0.75rem;
			box-sizing: border-box;
			inline-size: 100%;
			min-block-size: var(--au-row-h);
			margin: 0;
			padding-block: 0.5rem;
			padding-inline: 0.75rem;
			border: 0;
			border-radius: 9999px;
			background: transparent;
			color: inherit;
			font: inherit;
			font-weight: 500;
			text-align: start;
			text-decoration: none;
			cursor: pointer;
			transition:
				background-color var(--dur-fast) var(--ease-out),
				color var(--dur-fast) var(--ease-out);
			-webkit-tap-highlight-color: transparent;
		}
		[data-slot="side-nav-group-label"] {
			cursor: default;
		}
		[data-slot="side-nav-link"][data-has-toggle] {
			padding-inline-end: var(--au-hit-min);
		}
		[data-slot="side-nav-label"] {
			flex: 1;
			min-inline-size: 0;
			overflow-wrap: anywhere;
		}
		[data-slot="side-nav-icon"] {
			position: relative;
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: 1.125rem;
			block-size: 1.125rem;
		}
		[data-slot="side-nav-icon"] :global(svg) {
			inline-size: 100%;
			block-size: 100%;
			stroke-width: 1.75;
		}
		[data-current] [data-slot="side-nav-icon"] :global(svg),
		[data-in-trail] [data-slot="side-nav-icon"] :global(svg) {
			stroke-width: 2;
		}
		[data-slot="side-nav-initial"] {
			font-weight: 600;
			line-height: 1;
		}
		[data-in-trail] {
			font-weight: 600;
		}

		@media (hover: hover) {
			[data-slot="side-nav-link"]:hover,
			[data-slot="side-nav-toggle"]:hover,
			a[data-slot="side-nav-flyout-title"]:hover {
				background: var(--_hover);
			}
		}
		[data-slot="side-nav-link"]:active,
		[data-slot="side-nav-toggle"]:active,
		a[data-slot="side-nav-flyout-title"]:active {
			background: var(--_press);
		}
		[data-slot="side-nav-link"][data-current],
		a[data-slot="side-nav-flyout-title"][data-current] {
			background: var(--_active);
			color: var(--_active-ink);
		}
		[data-slot="side-nav-link"]:focus-visible,
		[data-slot="side-nav-toggle"]:focus-visible,
		a[data-slot="side-nav-flyout-title"]:focus-visible {
			outline: 2px solid var(--_ring);
			outline-offset: -2px;
		}

		/* ── The toggle beside a linked parent: 44 px at the row's trailing edge ── */
		[data-slot="side-nav-toggle"]:not([data-row]) {
			position: absolute;
			inset-block-start: 0;
			inset-inline-end: 0;
			display: grid;
			place-items: center;
			inline-size: var(--au-hit-min);
			block-size: var(--au-row-h);
			margin: 0;
			padding: 0;
			border: 0;
			border-radius: 9999px;
			background: transparent;
			color: var(--_ink-muted);
			cursor: pointer;
			transition: background-color var(--dur-fast) var(--ease-out);
			-webkit-tap-highlight-color: transparent;
		}
		[data-current] + [data-slot="side-nav-toggle"] {
			color: var(--_active-ink);
		}
		[data-slot="side-nav-chevron"] {
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: 1rem;
			block-size: 1rem;
			transition: transform var(--dur-fast) var(--ease-out);
		}
		[data-slot="side-nav-toggle"][data-row] [data-slot="side-nav-chevron"] {
			color: var(--_ink-muted);
		}
		[data-slot="side-nav-chevron"] :global(svg) {
			inline-size: 100%;
			block-size: 100%;
			stroke-width: 1.75;
		}
		[data-state="open"] > [data-slot="side-nav-chevron"] {
			transform: rotate(180deg);
		}

		/* ── Children: open and close on the grid's row, no height measured ── */
		[data-slot="side-nav-panel"] {
			display: grid;
			grid-template-rows: 0fr;
			visibility: hidden;
			transition:
				grid-template-rows var(--dur-base) var(--ease-out),
				visibility 0s linear var(--dur-base);
		}
		[data-slot="side-nav-panel"][data-state="open"] {
			grid-template-rows: 1fr;
			visibility: visible;
			transition:
				grid-template-rows var(--dur-base) var(--ease-out),
				visibility 0s linear 0s;
		}
		[data-slot="side-nav-panel"] > [data-slot="side-nav-children"] {
			min-block-size: 0;
			overflow: hidden;
			/* Labels line up with the parent's label: its icon (18) and gap (12) in from the row's own inset. */
			padding-inline-start: 1.875rem;
		}
		[data-slot="side-nav-panel"][data-state="open"] > [data-slot="side-nav-children"] {
			padding-block-start: 2px;
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-children"] {
			padding-inline-start: 0.75rem;
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-link"],
		[data-slot="side-nav-children"] [data-slot="side-nav-toggle"][data-row],
		[data-slot="side-nav-children"] [data-slot="side-nav-group-label"] {
			min-block-size: var(--au-option-h);
			padding-block: 0.375rem;
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-link"]:not([data-current]),
		[data-slot="side-nav-children"] [data-slot="side-nav-toggle"][data-row] {
			color: var(--_ink-muted);
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-toggle"]:not([data-row]) {
			block-size: var(--au-option-h);
		}

		/* ── Badge: a trailing count pill, or a dot on a rail icon ── */
		[data-slot="side-nav-badge"] {
			display: inline-grid;
			flex: none;
			place-items: center;
			box-sizing: border-box;
			min-inline-size: 1.25rem;
			block-size: 1.25rem;
			padding-inline: 0.375rem;
			border-radius: 9999px;
			background: var(--_badge-tint);
			color: var(--_badge-ink);
			font-size: 0.75rem;
			font-weight: 600;
			font-variant-numeric: tabular-nums;
			line-height: 1;
		}
		[data-slot="side-nav-badge"][data-variant="dot"] {
			position: absolute;
			inset-block-start: -0.25rem;
			inset-inline-end: -0.25rem;
			min-inline-size: 0;
			inline-size: 0.5rem;
			block-size: 0.5rem;
			padding: 0;
			background: var(--_badge-mark);
			box-shadow: 0 0 0 2px var(--au-surface);
		}

		/* ── Rail ── */
		.side-nav[data-layout="rail"] {
			box-sizing: border-box;
			inline-size: var(--au-app-shell-rail-width, 4rem);
			block-size: 100%;
			padding-block: 0.5rem;
			padding-inline: 0.25rem;
			overflow-x: hidden;
			overflow-y: auto;
			overscroll-behavior: contain;
			scrollbar-width: thin;
			gap: 0.5rem;
		}
		.side-nav[data-layout="rail"][data-rail-labels="always"] {
			inline-size: 6rem;
		}
		@media (pointer: coarse) {
			.side-nav[data-layout="rail"][data-rail-labels="touch"] {
				inline-size: 6rem;
			}
		}
		[data-layout="rail"] [data-slot="side-nav-section"] + [data-slot="side-nav-section"],
		[data-layout="rail"] [data-slot="side-nav-item"] + [data-slot="side-nav-section"],
		[data-layout="rail"] [data-slot="side-nav-section"] + [data-slot="side-nav-item"] {
			margin-block-start: 0.5rem;
			padding-block-start: 0.5rem;
		}
		[data-layout="rail"] [data-slot="side-nav-section"] + [data-slot="side-nav-section"]::before,
		[data-layout="rail"] [data-slot="side-nav-item"] + [data-slot="side-nav-section"]::before,
		[data-layout="rail"] [data-slot="side-nav-section"] + [data-slot="side-nav-item"]::before {
			content: "";
			position: absolute;
			inset-block-start: 0;
			inset-inline: 0;
			inline-size: 1.5rem;
			block-size: 1px;
			margin-inline: auto;
			background: var(--au-edge-hairline);
		}
		/* A rail names its sections to assistive technology only. */
		[data-layout="rail"] [data-slot="side-nav-section-label"],
		[data-layout="rail"][data-rail-labels="never"] [data-slot="side-nav-list"] > li > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="never"] [data-slot="side-nav-foot"] > li > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="never"] [data-slot="side-nav-section-list"] > li > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-list"] > li > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-foot"] > li > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-section-list"] > li > * > [data-slot="side-nav-label"] {
			position: absolute;
			inline-size: 1px;
			block-size: 1px;
			margin: -1px;
			padding: 0;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
		@media (pointer: coarse) {
			[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-list"] > li > * > [data-slot="side-nav-label"],
			[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-foot"] > li > * > [data-slot="side-nav-label"],
			[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-section-list"] > li > * > [data-slot="side-nav-label"] {
				position: static;
				inline-size: auto;
				block-size: auto;
				margin: 0;
				overflow: hidden;
				clip-path: none;
				white-space: normal;
			}
		}

		/* A rail item: the icon in a well that wears the hover and current pill, the label under it. */
		[data-layout="rail"] [data-slot="side-nav-list"] > [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]),
		[data-layout="rail"] [data-slot="side-nav-foot"] > [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]),
		[data-layout="rail"] [data-slot="side-nav-section-list"] > [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]) {
			position: relative;
			inset: auto;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 0.25rem;
			inline-size: 100%;
			block-size: auto;
			min-block-size: var(--au-hit-min);
			padding: 0;
			border-radius: var(--au-radius-control);
			background: transparent;
			color: inherit;
			font-weight: 500;
		}
		[data-layout="rail"] [data-slot="side-nav-list"] > [data-slot="side-nav-item"] > * > [data-slot="side-nav-icon"],
		[data-layout="rail"] [data-slot="side-nav-foot"] > [data-slot="side-nav-item"] > * > [data-slot="side-nav-icon"],
		[data-layout="rail"] [data-slot="side-nav-section-list"] > [data-slot="side-nav-item"] > * > [data-slot="side-nav-icon"] {
			inline-size: var(--au-hit-min);
			block-size: var(--au-hit-min);
			border-radius: 9999px;
			transition: background-color var(--dur-fast) var(--ease-out);
		}
		[data-layout="rail"][data-rail-labels="always"] [data-slot="side-nav-item"] > * > [data-slot="side-nav-icon"] {
			block-size: 2rem;
		}
		@media (pointer: coarse) {
			[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-item"] > * > [data-slot="side-nav-icon"] {
				block-size: 2rem;
			}
		}
		[data-layout="rail"] [data-slot="side-nav-item"] > * > [data-slot="side-nav-icon"] :global(svg) {
			inline-size: 1.25rem;
			block-size: 1.25rem;
		}
		/* The dot sits on the icon's top end corner. */
		[data-layout="rail"] [data-slot="side-nav-item"] > * > [data-slot="side-nav-icon"] > [data-variant="dot"] {
			inset-block-start: calc(50% - 0.625rem - 0.25rem);
			inset-inline-end: calc(50% - 0.625rem - 0.25rem);
		}
		[data-layout="rail"] [data-slot="side-nav-item"] > * > [data-slot="side-nav-label"] {
			flex: none;
			display: -webkit-box;
			max-inline-size: 100%;
			padding-inline: 2px;
			overflow: hidden;
			font-size: 0.6875rem;
			font-weight: 500;
			line-height: 0.875rem;
			text-align: center;
			hyphens: auto;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
		@media (hover: hover) {
			[data-layout="rail"] [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):hover {
				background: transparent;
			}
			[data-layout="rail"] [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):hover > [data-slot="side-nav-icon"] {
				background: var(--_hover);
			}
		}
		[data-layout="rail"] [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):active {
			background: transparent;
		}
		[data-layout="rail"] [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):active > [data-slot="side-nav-icon"] {
			background: var(--_press);
		}
		[data-layout="rail"] [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) {
			background: transparent;
			color: inherit;
			font-weight: 600;
		}
		[data-layout="rail"] [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) > [data-slot="side-nav-icon"] {
			background: var(--_active);
			color: var(--_active-ink);
		}
		[data-layout="rail"] [data-slot="side-nav-item"] > [data-slot="side-nav-toggle"][data-in-trail] [data-slot="side-nav-icon"] :global(svg) {
			stroke-width: 2;
		}
		/* Without labels a rail item is the 44 px circle itself. */
		[data-layout="rail"]:not([data-rail-labels="always"]) [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]) {
			inline-size: var(--au-hit-min);
			margin-inline: auto;
			border-radius: 9999px;
		}

		/* ── Flyout: beside the rail, never portalled ── */
		[data-slot="side-nav-flyout"] {
			position: fixed;
			z-index: var(--au-overlay-layer, 50);
			box-sizing: border-box;
			min-inline-size: 12rem;
			max-inline-size: 18rem;
			padding: 0.5rem;
			border-radius: var(--au-radius-surface);
			background: var(--au-surface-overlay);
			box-shadow: var(--au-elev-3);
			color: var(--_ink);
			font-size: 0.875rem;
			line-height: 1.25rem;
		}
		[data-slot="side-nav-flyout"][hidden] {
			display: none;
		}
		[data-slot="side-nav-flyout-title"] {
			min-block-size: var(--au-option-h);
			padding-block: 0.25rem;
			font-size: 0.8125rem;
			font-weight: 600;
			cursor: default;
		}
		a[data-slot="side-nav-flyout-title"] {
			cursor: pointer;
		}
		[data-slot="side-nav-flyout-title"] > span:first-child {
			flex: 1;
			min-inline-size: 0;
			overflow-wrap: anywhere;
		}
		[data-slot="side-nav-flyout-chevron"] {
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: 0.875rem;
			block-size: 0.875rem;
			opacity: 0;
			transition: opacity var(--dur-fast) var(--ease-out);
		}
		[data-slot="side-nav-flyout-chevron"] :global(svg) {
			inline-size: 100%;
			block-size: 100%;
		}
		[data-slot="side-nav-flyout-title"]:is(:hover, :focus-visible) > [data-slot="side-nav-flyout-chevron"] {
			opacity: 1;
		}
		/* [dir] rather than :dir(): the build lowers :dir() to a list of :lang() selectors. */
		:global([dir="rtl"]) [data-slot="side-nav-flyout-chevron"] {
			transform: scaleX(-1);
		}
		[data-slot="side-nav-flyout-rule"] {
			block-size: 1px;
			margin-block: 0.25rem;
			margin-inline: 0.25rem;
			background: var(--au-edge-hairline);
		}
		[data-slot="side-nav-flyout"] > [data-slot="side-nav-children"] {
			padding: 0;
		}
		[data-slot="side-nav-flyout"] > [data-slot="side-nav-children"] > li > [data-slot="side-nav-link"]:not([data-current]) {
			color: var(--_ink);
		}

		@media (prefers-reduced-motion: reduce) {
			[data-slot="side-nav-link"],
			[data-slot="side-nav-toggle"],
			[data-slot="side-nav-chevron"],
			[data-slot="side-nav-panel"],
			[data-slot="side-nav-panel"][data-state="open"],
			[data-slot="side-nav-icon"],
			[data-slot="side-nav-flyout-chevron"] {
				transition: none;
			}
		}

		@media (forced-colors: active) {
			[data-slot="side-nav-link"][data-current],
			a[data-slot="side-nav-flyout-title"][data-current],
			[data-layout="rail"] [data-slot="side-nav-item"] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) > [data-slot="side-nav-icon"] {
				forced-color-adjust: none;
				background: Highlight;
				color: HighlightText;
			}
			[data-slot="side-nav-link"]:focus-visible,
			[data-slot="side-nav-toggle"]:focus-visible,
			a[data-slot="side-nav-flyout-title"]:focus-visible {
				outline-color: CanvasText;
			}
			[data-slot="side-nav-link"][data-current]:focus-visible,
			a[data-slot="side-nav-flyout-title"][data-current]:focus-visible {
				outline-color: HighlightText;
			}
			[data-slot="side-nav-badge"] {
				border: 1px solid CanvasText;
			}
			[data-slot="side-nav-badge"][data-variant="dot"] {
				forced-color-adjust: none;
				border: 0;
				background: CanvasText;
			}
			[data-slot="side-nav-flyout"] {
				border: 1px solid CanvasText;
			}
		}
	}
</style>
