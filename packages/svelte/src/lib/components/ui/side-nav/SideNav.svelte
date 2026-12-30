<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { NavItem, NavItemState, NavLayout, NavMark, NavSubitemHeight } from "../../../nav/index.js";
	import type { SideNavMessages } from "./messages.js";

	/** `expanded` is the full list, `rail` the slim icon column with flyouts, `drawer` the full list inside a panel. */
	export type SideNavLayout = NavLayout;
	/** When a rail shows its labels under the icons. */
	export type SideNavRailLabels = "touch" | "always" | "never";
	/** How a rail shows an item's badge: the count, or a dot that only says "something". */
	export type SideNavRailBadge = "count" | "dot";

	/** What a label keeps free for its bolder, current form: its lines too, or its width alone. */
	export type SideNavLabelRoom = "steady" | "fit";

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
		 * `touch` (under a coarse pointer only) or `never`. Without labels the
		 * label stays the link's accessible name, and a mouse or the keyboard
		 * shows it in a tooltip.
		 */
		railLabels?: SideNavRailLabels;
		/** How a rail shows an item's badge: `dot` (default) a dot, `count` the number on the icon's corner, as the bottom bar does. */
		railBadge?: SideNavRailBadge;
		/** How many lines a label takes outside a rail: `steady` (default) as many as its bolder form needs, so no row moves when the page changes, `fit` as many as the word needs as it stands, so a label that fits its row is one line; it may take a second as the current page. With `fit` a word that has to break takes a hyphen. */
		labelRoom?: SideNavLabelRoom;
		/** How the current item is marked: `tint` a soft brand surface, `ink` a neutral surface with a coloured icon, `bar` a short line at the start edge. Default `tint`; inside a PageShell `ink`, so the page's own navigation stays quieter than the app's. */
		navMark?: NavMark;
		/** How tall the items under a parent are with a mouse: `compact` (default) 32 px, `regular` 36 px, `row` as tall as the parent, or any CSS length. Where the pointer is a finger never less than 44 px. */
		subitemHeight?: NavSubitemHeight | (string & {});
		/** The ids of the groups the user opened. A group that holds the current item is open as well. */
		openGroups?: string[];
		/** Called with the new ids when the user opens or closes a group. */
		onOpenGroupsChange?: (ids: string[]) => void;
		/** Overrides the navigation's own words. */
		messages?: Partial<SideNavMessages>;
		/** Renders an item's icon and label; the link, its badge and its state stay the SideNav's. */
		item?: Snippet<[T, NavItemState]>;
	};

	const SUBITEM_HEIGHTS: readonly string[] = ["compact", "regular", "row"] satisfies NavSubitemHeight[];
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
	import { DEV } from "esm-env";
	import { tick } from "svelte";
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import { cn } from "../../../utils.js";
	import { matchNav, navCurrentAttr, rollupBadge } from "../../../nav/index.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { insidePage } from "../_shared/page-nav.js";
	import { navBadgeStyle, navBadgeText, type NavBadge } from "../_shared/nav-badge.js";
	import { revealIn } from "../_shared/reveal.js";
	import { hasSoftHyphen, spokenLabel } from "../_shared/soft-label.js";
	import { Tooltip } from "../tooltip/index.js";
	import RailTips from "./RailTips.svelte";
	import { sideNavMessages } from "./messages.js";
	import { FLYOUT_CLOSE_DELAY_MS, FLYOUT_OPEN_DELAY_MS } from "./timing.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		url,
		layout = "expanded",
		railLabels = "always",
		railBadge = "dot",
		labelRoom = "steady",
		navMark: navMarkProp,
		subitemHeight = "compact",
		openGroups = $bindable([]),
		onOpenGroupsChange,
		messages,
		item,
		...rest
	}: SideNavProps<T> = $props();

	const uid = $props.id();
	const t = useMessages(sideNavMessages, () => messages);
	const aurora = useAurora();
	const inPage = insidePage();
	const navMark = $derived(navMarkProp ?? (inPage ? "ink" : "tint"));
	/** A height that is not one of the names is the height itself. */
	const customSub = $derived(subitemHeight && !SUBITEM_HEIGHTS.includes(subitemHeight) ? subitemHeight : undefined);

	$effect(() => {
		if (DEV && customSub && typeof CSS !== "undefined" && CSS.supports?.("height", "max(1px, 1px)") && !CSS.supports("height", `max(${customSub}, 1px)`))
			console.warn(`SideNav: subitemHeight="${customSub}" is neither a named height nor a CSS length, so the sub-items have no height of their own.`);
	});

	const rail = $derived(layout === "rail");
	/** The rail hides its labels from a mouse: a tooltip names each link. */
	const tips = $derived(rail && railLabels !== "always");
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

	function ownBadge(it: NavItem): NavBadge | null {
		if (!it.badge || it.badge <= 0) return null;
		return { count: it.badge, tone: it.badgeTone ?? "neutral", label: it.badgeLabel };
	}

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

	/** `aria-current` of a group: "true" while its current descendant is out of reach behind it. */
	const groupCurrent = (it: NavItem, open: boolean) =>
		!open && trailIds.has(it.id) ? ("true" as const) : undefined;

	/** The tooltip's trigger handlers alone: the link keeps the name it has, badge and new tab included, and gets no button's `type`. */
	function tipProps(props: Record<string, unknown>) {
		const { type: _type, "aria-labelledby": _name, "aria-describedby": _hint, "aria-keyshortcuts": _keys, ...kept } = props;
		return kept;
	}

	// The current item is in view on mount and after each change of page or layout, in the
	// navigation's own scroller; again once a group that opened for it has its full height.
	$effect(() => {
		const root = ref;
		void currentId;
		void layout;
		if (!root) return;
		let live = true;
		const show = () => {
			const at = Array.from(root.querySelectorAll("[aria-current]")).find((el) => !el.closest("[inert], [hidden]"));
			if (live && at && /auto|scroll/.test(getComputedStyle(root).overflowY)) revealIn(root, at);
		};
		show();
		const opening = (root.getAnimations?.({ subtree: true }) ?? []).filter(
			(a) => (a as CSSTransition).transitionProperty === "grid-template-rows",
		);
		if (opening.length) Promise.allSettled(opening.map((a) => a.finished)).then(show);
		return () => {
			live = false;
		};
	});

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
	function place(id: string) {
		const panel = byId(`${uid}-flyout-${id}`);
		const trigger = byId(`${uid}-trigger-${id}`);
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
		place(it.id);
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
		// A group that opens inside makes the flyout taller: place it again.
		const panel = byId(`${uid}-flyout-${id}`);
		const sized = panel && typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => place(id)) : null;
		if (panel) sized?.observe(panel);
		return () => {
			sized?.disconnect();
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

{#snippet badgeText(badge: NavBadge)}
	<span class="sr-only"> {t.badge({ count: badge.count, meaning: badge.label })}</span>
{/snippet}

{#snippet mark(badge: NavBadge, variant: SideNavRailBadge)}
	<span data-slot="side-nav-badge" data-variant={variant} data-tone={badge.tone} style={navBadgeStyle(badge.tone)} aria-hidden="true">{variant === "count" ? navBadgeText(badge.count) : ""}</span>
{/snippet}

<!-- `onRail`: a top-level entry of the rail, its badge on the icon's corner. -->
{#snippet content(it: NavItem, st: NavItemState, badge: NavBadge | null, onRail: boolean)}
	{#if item}
		{@render item(it as T, st)}
		{#if onRail && badge}{@render mark(badge, railBadge)}{/if}
	{:else}
		{@const Icon = it.icon}
		{@const soft = hasSoftHyphen(it.label)}
		{#if Icon || onRail}
			<span data-slot="side-nav-icon" aria-hidden="true">
				{#if Icon}<Icon />{:else}<span data-slot="side-nav-initial">{it.label.slice(0, 1)}</span>{/if}
				{#if onRail && badge}{@render mark(badge, railBadge)}{/if}
			</span>
		{/if}
		<!-- data-label draws a hidden copy at the current weight: the row keeps its size when it becomes current. -->
		<span data-slot="side-nav-label" data-label={it.label} data-soft={soft ? "" : undefined} data-last={onRail || badge || it.external || hasKids(it) ? undefined : ""} aria-hidden={soft ? "true" : undefined}><span>{it.label}</span></span>
		{#if soft}<span class="sr-only">{spokenLabel(it.label)}</span>{/if}
	{/if}
	{#if badge && !onRail}{@render mark(badge, "count")}{/if}
	{#if badge}{@render badgeText(badge)}{/if}
	{#if it.external}
		{#if !onRail}<span data-slot="side-nav-external" aria-hidden="true"><ArrowUpRight /></span>{/if}
		<span class="sr-only"> {t.external}</span>
	{/if}
{/snippet}

{#snippet chevron()}
	<span data-slot="side-nav-chevron" aria-hidden="true"><ChevronDown /></span>
{/snippet}

{#snippet link(it: NavItem, st: NavItemState, badge: NavBadge | null, onRail: boolean, toggled: boolean, tip: Record<string, unknown> = {})}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included (NavItem.href) -->
	<a
		{...tip}
		data-slot="side-nav-link"
		href={it.href}
		aria-current={navCurrentAttr(match, it) ?? (toggled ? groupCurrent(it, st.open) : undefined)}
		data-current={st.current ? "" : undefined}
		data-in-trail={st.inTrail ? "" : undefined}
		data-has-toggle={toggled ? "" : undefined}
		target={it.external ? "_blank" : undefined}
		rel={it.external ? "noopener noreferrer" : undefined}
	>
		{@render content(it, st, badge, onRail)}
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
				class="side-nav-toggle"
				data-state={open ? "open" : "closed"}
				aria-expanded={open}
				aria-controls={childrenId(it)}
				aria-label={t.toggleGroup({ label: spokenLabel(it.label) })}
				onclick={() => toggle(it)}
			>
				{@render chevron()}
			</button>
		{/if}
	{:else if collapsible}
		<button
			type="button"
			data-slot="side-nav-toggle"
			class="side-nav-toggle"
			data-row=""
			data-state={open ? "open" : "closed"}
			data-in-trail={st.inTrail ? "" : undefined}
			aria-current={groupCurrent(it, open)}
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
			class="side-nav-toggle"
			data-state={open ? "open" : "closed"}
			data-in-trail={trailIds.has(it.id) ? "" : undefined}
			aria-current={groupCurrent(it, open)}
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
			data-aurora-plane="overlay"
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
					<span>{spokenLabel(it.label)}</span>
					<span data-slot="side-nav-flyout-chevron" aria-hidden="true"><ChevronRight /></span>
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<span data-slot="side-nav-flyout-title">{spokenLabel(it.label)}</span>
			{/if}
			<div data-slot="side-nav-flyout-rule" aria-hidden="true"></div>
			<ul data-slot="side-nav-children" aria-label={spokenLabel(it.label)}>
				{@render list(it.children ?? [], 1)}
			</ul>
		</div>
	{:else if it.href === undefined}
		{@const st = stateOf(it, index, 0, false)}
		<span data-slot="side-nav-group-label" data-in-trail={st.inTrail ? "" : undefined}>
			{@render content(it, st, ownBadge(it), true)}
		</span>
	{:else if tips}
		<Tooltip label={spokenLabel(it.label)} type="label" side="end">
			{#snippet child({ props })}
				{@render link(it, stateOf(it, index, 0, false), ownBadge(it), true, false, tipProps(props))}
			{/snippet}
		</Tooltip>
	{:else}
		{@render link(it, stateOf(it, index, 0, false), ownBadge(it), true, false)}
	{/if}
{/snippet}

{#snippet list(entries: NavItem[], depth: number)}
	{#each entries as it, index (it.id)}
		{#if it.kind === "section"}
			<li data-slot="side-nav-section" data-rail={rail && depth === 0 ? "" : undefined} class="side-nav-section">
				<span data-slot="side-nav-section-label" id={sectionId(it)}>{spokenLabel(it.label)}</span>
				<ul data-slot="side-nav-section-list" aria-labelledby={sectionId(it)}>
					{@render list(it.children ?? [], depth)}
				</ul>
			</li>
		{:else}
			<li data-slot="side-nav-item" data-rail={rail && depth === 0 ? "" : undefined} class="side-nav-item">
				{#if rail && depth === 0}
					{@render railItem(it, index)}
				{:else}
					{@render row(it, index, depth)}
				{/if}
			</li>
		{/if}
	{/each}
{/snippet}

{#snippet lists()}
	<ul data-slot="side-nav-list">
		{@render list(mainItems, 0)}
	</ul>
	{#if footItems.length}
		<ul data-slot="side-nav-foot">
			{@render list(footItems, 0)}
		</ul>
	{/if}
{/snippet}

<nav
	bind:this={ref}
	data-slot="side-nav"
	data-layout={layout}
	data-rail-labels={rail ? railLabels : undefined}
	data-label-room={labelRoom}
	data-nav-mark={navMark}
	data-subitem-height={customSub ? "custom" : subitemHeight || "compact"}
	style:--_sub-custom={customSub}
	aria-label={label}
	class={cn("side-nav", className)}
	{...rest}
>
	{#if tips}<RailTips>{@render lists()}</RailTips>{:else}{@render lists()}{/if}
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
			--_radius: var(--au-app-shell-nav-radius, 9999px);
			/* The parent of the current item, and the words beside a neutral mark. */
			--_ink-strong: var(--au-app-shell-nav-ink, var(--au-ink-1));
			--_mark: var(--au-app-shell-nav-indicator, var(--au-current-indicator));
			--_active: var(--au-app-shell-nav-active-fill, var(--au-selected-tint));
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--au-selected-text));
			--_active-icon: var(--_active-ink);
			display: flex;
			flex-direction: column;
			gap: 1.5rem;
			min-inline-size: 0;
			color: var(--_ink);
			font-size: 0.875rem;
			line-height: 1.25rem;
			/* A step under an option: 32 px, and 44 in the density for fingers. */
			--_sub: max(2rem, var(--au-option-h) - 0.25rem);
			--_sub-h: var(--au-app-shell-nav-subitem-height, var(--_sub));
		}
		.side-nav[data-subitem-height="regular"] {
			--_sub: var(--au-option-h);
		}
		.side-nav[data-subitem-height="row"] {
			--_sub: var(--au-row-h);
		}
		.side-nav[data-subitem-height="custom"] {
			--_sub: var(--_sub-custom);
		}
		@media (pointer: coarse) {
			.side-nav {
				--_sub-h: max(var(--au-app-shell-nav-subitem-height, var(--_sub)), var(--au-hit-min));
			}
		}
		/* A shell whose ground is the sunken surface itself hands in --_neutral-mark. */
		.side-nav[data-nav-mark="ink"] {
			--_active: var(--au-app-shell-nav-active-fill, var(--_neutral-mark, light-dark(var(--au-surface-sunken), color-mix(in oklab, var(--au-surface-sunken), var(--au-ink-1) 5%))));
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--_ink-strong));
			--_active-icon: var(--au-app-shell-nav-indicator, var(--au-selected-text));
		}
		.side-nav[data-nav-mark="bar"] {
			--_active: var(--au-app-shell-nav-active-fill, transparent);
			--_active-ink: var(--au-app-shell-nav-active-ink, var(--_ink-strong));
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
		.side-nav-section + [data-slot="side-nav-section"],
		.side-nav-item + [data-slot="side-nav-section"] {
			margin-block-start: 1.5rem;
		}
		.side-nav-section + [data-slot="side-nav-item"] {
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
			border-radius: var(--_radius);
			background: transparent;
			color: inherit;
			font: inherit;
			font-weight: 500;
			text-align: start;
			text-decoration: none;
			cursor: pointer;
			transition:
				background-color var(--dur-fast) var(--ease-out),
				color var(--dur-fast) var(--ease-out),
				translate var(--dur-fast) var(--ease-out);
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
			display: grid;
		}
		/* A label that says where it breaks breaks nowhere else. */
		[data-label-room="fit"] [data-slot="side-nav-label"]:not([data-soft]) {
			hyphens: auto;
		}
		/* The last thing in its row, it ends 8 px before the edge, not 12, before it takes a second line. */
		[data-label-room="fit"] [data-slot="side-nav-label"][data-last] {
			margin-inline-end: -0.25rem;
		}
		[data-slot="side-nav-label"] > span {
			grid-area: 1 / 1;
			min-inline-size: 0;
		}
		/* The current weight's room is always there, lines included. */
		[data-slot="side-nav-label"]::after {
			content: attr(data-label);
			grid-area: 1 / 1;
			min-inline-size: 0;
			font-weight: 600;
			visibility: hidden;
			pointer-events: none;
		}
		/* With `fit` on one line: a word that fits its row as it is shown does not wrap because its bolder form
		   would not. A long label may then take its second line as it becomes current. */
		[data-label-room="fit"] [data-slot="side-nav-label"]::after {
			overflow: hidden;
			white-space: nowrap;
		}
		[data-slot="side-nav-icon"] {
			position: relative;
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: 1.25rem;
			block-size: 1.25rem;
		}
		[data-slot="side-nav-icon"] :global(svg) {
			inline-size: 100%;
			block-size: 100%;
			stroke-width: 1.75;
		}
		[data-current] [data-slot="side-nav-icon"] :global(svg),
		[data-in-trail] [data-slot="side-nav-icon"] :global(svg) {
			stroke-width: 2.25;
		}
		[data-slot="side-nav-external"] {
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: 0.875rem;
			block-size: 0.875rem;
			color: var(--_ink-muted);
		}
		[data-slot="side-nav-external"] :global(svg) {
			inline-size: 100%;
			block-size: 100%;
			stroke-width: 1.75;
		}
		:global([dir="rtl"]) [data-slot="side-nav-external"] {
			transform: scaleX(-1);
		}
		[data-slot="side-nav-initial"] {
			font-weight: 600;
			line-height: 1;
		}
		/* The way to the current item: strong ink and stroke, no heavier word. */
		[data-in-trail],
		[data-slot="side-nav-children"] [data-slot="side-nav-link"][data-in-trail]:not([data-current]),
		[data-slot="side-nav-children"] [data-slot="side-nav-toggle"][data-row][data-in-trail] {
			color: var(--_ink-strong);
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
			font-weight: 600;
		}
		[data-current] > [data-slot="side-nav-icon"] {
			color: var(--_active-icon);
		}
		/* navMark="bar": a 3 by 20 px line at the panel's start edge, centred on the first line of the row. */
		[data-nav-mark="bar"] :is([data-slot="side-nav-link"], [data-slot="side-nav-flyout-title"])[data-current]::before,
		[data-nav-mark="bar"] [data-rail] > [data-slot="side-nav-toggle"][data-in-trail]::before {
			content: "";
			position: absolute;
			inset-block-start: var(--_line-top, calc((var(--au-row-h) - 1.25rem) / 2));
			inset-inline-start: calc(-1 * var(--_panel-pad, 0px));
			inline-size: 3px;
			block-size: 1.25rem;
			border-radius: 9999px;
			background: var(--_mark);
		}
		/* Without a surface of its own the current row takes the hover like any other. */
		@media (hover: hover) {
			[data-nav-mark="bar"] li:not([data-rail]) > [data-slot="side-nav-link"][data-current]:hover,
			[data-nav-mark="bar"] a[data-slot="side-nav-flyout-title"][data-current]:hover {
				background: var(--_hover);
			}
		}
		/* A press reads on the current row too: the layer lies over its fill. */
		[data-slot="side-nav-link"][data-current]:active,
		a[data-slot="side-nav-flyout-title"][data-current]:active {
			background: linear-gradient(var(--_press), var(--_press)), var(--_active);
		}
		/* A pressed row sinks (press-sink's travel); a rail item stays, its flyout is placed against it. */
		@media (prefers-reduced-motion: no-preference) {
			[data-slot="side-nav-link"]:active,
			[data-slot="side-nav-toggle"][data-row]:active,
			a[data-slot="side-nav-flyout-title"]:active {
				translate: 0 var(--press-y, 1px);
				transition-duration: var(--dur-instant);
			}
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
			/* The chevron stands 20px from the end, as in a row that is the toggle. */
			padding-inline-start: 0.25rem;
			border: 0;
			border-radius: var(--_radius);
			background: transparent;
			color: var(--_ink-muted);
			cursor: pointer;
			transition: background-color var(--dur-fast) var(--ease-out);
			-webkit-tap-highlight-color: transparent;
		}
		[data-current] + .side-nav-toggle {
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
			/* Every pill is as wide as its parent's; only the label steps in, to the
			   parent's label: the row's inset, its icon (20) and its gap (12). */
			--_indent: calc(0.75rem + 2rem);
		}
		/* The line stands outside the rows: the clipped list reaches out to the panel's edge. */
		[data-nav-mark="bar"] [data-slot="side-nav-panel"] > [data-slot="side-nav-children"] {
			margin-inline-start: calc(-1 * var(--_panel-pad, 0px));
			padding-inline-start: var(--_panel-pad, 0px);
		}
		[data-slot="side-nav-panel"][data-state="open"] > [data-slot="side-nav-children"] {
			padding-block-start: 2px;
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-children"] {
			--_indent: calc(1.5rem + 2rem);
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-children"] [data-slot="side-nav-children"] {
			--_indent: calc(2.25rem + 2rem);
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-link"],
		[data-slot="side-nav-children"] [data-slot="side-nav-toggle"][data-row],
		[data-slot="side-nav-children"] [data-slot="side-nav-group-label"] {
			--_line-top: calc((var(--_sub-h) - 1.25rem) / 2);
			min-block-size: var(--_sub-h);
			/* A height under 2rem takes the room from the padding, a label of two lines keeps some. */
			padding-block: clamp(0px, (var(--_sub-h) - 1.25rem) / 2, 0.375rem);
			padding-inline-start: var(--_indent);
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-link"]:not([data-current]),
		[data-slot="side-nav-children"] [data-slot="side-nav-toggle"][data-row] {
			color: var(--_ink-muted);
		}
		[data-slot="side-nav-children"] [data-slot="side-nav-toggle"]:not([data-row]) {
			block-size: var(--_sub-h);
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
		/* On a filled current row a tint would melt into the row: the count stands on the raised surface.
		   A shell whose mark is that surface itself hands in --_count-on-mark. */
		.side-nav:not([data-nav-mark="bar"]) [data-current] > [data-slot="side-nav-badge"][data-variant="count"] {
			background: var(--_count-on-mark, var(--au-surface-raised));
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
			box-shadow: 0 0 0 2px var(--_shell-panel, var(--au-app-shell-nav-surface, var(--au-surface-raised)));
		}

		/* ── Rail ── */
		.side-nav[data-layout="rail"] {
			--_rail-size: var(--au-app-shell-rail-width, 4rem);
			--_panel-pad: 0.25rem;
			box-sizing: border-box;
			inline-size: var(--_rail-size);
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
			--_rail-size: var(--au-app-shell-rail-width, 6rem);
		}
		@media (pointer: coarse) {
			.side-nav[data-layout="rail"][data-rail-labels="touch"] {
				--_rail-size: var(--au-app-shell-rail-width, 6rem);
			}
		}
		/* data-rail marks the rail's own entries: a flyout inside keeps the full list's rows. */
		[data-layout="rail"] [data-rail] + [data-slot="side-nav-section"][data-rail],
		[data-layout="rail"] [data-slot="side-nav-section"][data-rail] + [data-rail] {
			margin-block-start: 0.5rem;
			padding-block-start: 0.5rem;
		}
		[data-layout="rail"] [data-rail] + [data-slot="side-nav-section"][data-rail]::before,
		[data-layout="rail"] [data-slot="side-nav-section"][data-rail] + [data-rail]::before {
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
		[data-layout="rail"] [data-rail] > [data-slot="side-nav-section-label"],
		[data-layout="rail"][data-rail-labels="never"] [data-slot="side-nav-list"] > [data-rail] > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="never"] [data-slot="side-nav-foot"] > [data-rail] > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="never"] [data-slot="side-nav-section-list"] > [data-rail] > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-list"] > [data-rail] > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-foot"] > [data-rail] > * > [data-slot="side-nav-label"],
		[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-section-list"] > [data-rail] > * > [data-slot="side-nav-label"] {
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
			[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-list"] > [data-rail] > * > [data-slot="side-nav-label"],
			[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-foot"] > [data-rail] > * > [data-slot="side-nav-label"],
			[data-layout="rail"][data-rail-labels="touch"] [data-slot="side-nav-section-list"] > [data-rail] > * > [data-slot="side-nav-label"] {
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
		[data-layout="rail"] [data-slot="side-nav-list"] > [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]),
		[data-layout="rail"] [data-slot="side-nav-foot"] > [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]),
		[data-layout="rail"] [data-slot="side-nav-section-list"] > [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]) {
			/* The icon's well is 32 px of the item's 44. */
			--_line-top: calc((var(--au-hit-min) - 1.25rem) / 2);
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
		[data-layout="rail"] [data-slot="side-nav-list"] > [data-rail] > * > [data-slot="side-nav-icon"],
		[data-layout="rail"] [data-slot="side-nav-foot"] > [data-rail] > * > [data-slot="side-nav-icon"],
		[data-layout="rail"] [data-slot="side-nav-section-list"] > [data-rail] > * > [data-slot="side-nav-icon"] {
			inline-size: min(3.5rem, 100%);
			block-size: 2rem;
			border-radius: var(--_radius);
			transition: background-color var(--dur-fast) var(--ease-out);
		}
		/* A label stands nearer to its own icon than to the next item's. */
		[data-layout="rail"][data-rail-labels="always"] :is([data-slot="side-nav-list"], [data-slot="side-nav-foot"]),
		[data-layout="rail"][data-rail-labels="always"] [data-rail] > [data-slot="side-nav-section-list"] {
			gap: 0.75rem;
		}
		[data-layout="rail"][data-rail-labels="always"] :is([data-slot="side-nav-list"], [data-slot="side-nav-foot"], [data-slot="side-nav-section-list"]) > [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]) {
			--_line-top: 0.375rem;
			justify-content: start;
			gap: 2px;
		}
		@media (pointer: coarse) {
			[data-layout="rail"][data-rail-labels="touch"] :is([data-slot="side-nav-list"], [data-slot="side-nav-foot"]),
			[data-layout="rail"][data-rail-labels="touch"] [data-rail] > [data-slot="side-nav-section-list"] {
				gap: 0.75rem;
			}
			[data-layout="rail"][data-rail-labels="touch"] :is([data-slot="side-nav-list"], [data-slot="side-nav-foot"], [data-slot="side-nav-section-list"]) > [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]) {
				--_line-top: 0.375rem;
				justify-content: start;
				gap: 2px;
			}
		}
		[data-layout="rail"] [data-rail] > * > [data-slot="side-nav-icon"] :global(svg) {
			inline-size: 1.25rem;
			block-size: 1.25rem;
		}
		/* The count, as in the bottom bar: on the icon's top end corner, cut out of the panel, and out of the
		   current pill, where it stands on the raised surface. */
		[data-layout="rail"] [data-rail] > * > [data-slot="side-nav-icon"] > [data-variant="count"],
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"], [data-slot="side-nav-group-label"]) > [data-variant="count"] {
			position: absolute;
			inset-block-start: -0.125rem;
			inset-inline-start: calc(50% + 0.375rem);
			min-inline-size: 1rem;
			block-size: 1rem;
			padding-inline: 0.25rem;
			font-size: 0.625rem;
			box-shadow: 0 0 0 2px var(--_count-ring, var(--_shell-panel, var(--au-app-shell-nav-surface, var(--au-surface-raised))));
		}
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) > [data-slot="side-nav-icon"] {
			--_count-ring: var(--_active);
		}
		.side-nav[data-layout="rail"]:not([data-nav-mark="bar"]) [data-rail] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) > [data-slot="side-nav-icon"] > [data-variant="count"] {
			background: var(--_count-on-mark, var(--au-surface-raised));
		}
		.side-nav[data-layout="rail"][data-nav-mark="bar"] [data-slot="side-nav-icon"] {
			--_count-ring: initial;
		}
		/* The dot sits on the icon's top end corner. */
		[data-layout="rail"] [data-rail] > * > [data-slot="side-nav-icon"] > [data-variant="dot"] {
			inset-block-start: calc(50% - 0.625rem - 0.25rem);
			inset-inline-end: calc(50% - 0.625rem - 0.25rem);
		}
		[data-layout="rail"] [data-rail] > * > [data-slot="side-nav-label"] {
			flex: none;
			/* Every line shows, and the item grows with it: under a finger no tooltip would give the rest. */
			display: block;
			max-inline-size: 100%;
			padding-inline: 2px;
			font-size: 0.6875rem;
			font-weight: 500;
			line-height: 0.875rem;
			text-align: center;
		}
		[data-layout="rail"] [data-rail] > * > [data-slot="side-nav-label"]:not([data-soft]) {
			hyphens: auto;
		}
		/* A rail label keeps its weight, so it needs no room for another. */
		[data-layout="rail"] [data-rail] > * > [data-slot="side-nav-label"]::after {
			content: none;
		}
		@media (hover: hover) {
			[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):hover {
				background: transparent;
			}
			[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):hover > [data-slot="side-nav-icon"] {
				background: var(--_hover);
			}
		}
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):active {
			background: transparent;
			translate: none;
		}
		/* Around the cell, not inside it: the icon's fill and the label reach the cell's own edges. */
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):focus-visible {
			outline-offset: 0;
		}
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"], [data-slot="side-nav-toggle"]):active > [data-slot="side-nav-icon"] {
			background: var(--_press);
		}
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) {
			background: transparent;
			color: var(--_active-ink);
			font-weight: 500;
		}
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) > [data-slot="side-nav-icon"] {
			background: var(--_active);
			color: var(--_active-icon);
		}
		[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]):active > [data-slot="side-nav-icon"] {
			background: linear-gradient(var(--_press), var(--_press)), var(--_active);
		}

		/* ── Flyout: beside the rail, never portalled ── */
		[data-slot="side-nav-flyout"] {
			--_panel-pad: 0.5rem;
			position: fixed;
			z-index: var(--au-overlay-layer, 50);
			box-sizing: border-box;
			min-inline-size: 12rem;
			max-inline-size: 18rem;
			max-block-size: calc(100dvh - 1rem);
			padding: 0.5rem;
			overflow-y: auto;
			overscroll-behavior: contain;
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
		/* The tint again, on the flyout's own plane: the list's is mixed for the panel. */
		.side-nav[data-nav-mark="tint"] [data-slot="side-nav-flyout"] {
			--_active: var(--au-app-shell-nav-active-fill, var(--au-selected-tint));
		}
		/* In Dark the sunken surface is the overlay's own shade: a layer over it reads on both. */
		.side-nav[data-nav-mark="ink"] [data-slot="side-nav-flyout"] {
			--_active: var(--au-app-shell-nav-active-fill, var(--au-state-press));
		}
		[data-slot="side-nav-flyout-title"] {
			--_line-top: calc((var(--au-option-h) - 1.25rem) / 2);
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
		/* Without hover the chevron is what says that the title is a link. */
		@media (hover: none) {
			[data-slot="side-nav-flyout-chevron"] {
				opacity: 1;
			}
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
			--_indent: 0.75rem;
			padding: 0;
		}
		[data-slot="side-nav-flyout"] [data-slot="side-nav-children"] [data-slot="side-nav-children"] {
			--_indent: 1.5rem;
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
			[data-layout="rail"] [data-rail] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) > [data-slot="side-nav-icon"] {
				forced-color-adjust: none;
				background: Highlight;
				color: HighlightText;
			}
			[data-nav-mark="bar"] :is([data-slot="side-nav-link"], [data-slot="side-nav-flyout-title"])[data-current],
			[data-nav-mark="bar"] [data-rail] > :is([data-slot="side-nav-link"][data-current], [data-slot="side-nav-toggle"][data-in-trail]) > [data-slot="side-nav-icon"] {
				background: Canvas;
				color: CanvasText;
				text-decoration: underline;
			}
			[data-nav-mark="bar"] :is([data-slot="side-nav-link"], [data-slot="side-nav-flyout-title"])[data-current]::before,
			[data-nav-mark="bar"] [data-rail] > [data-slot="side-nav-toggle"][data-in-trail]::before {
				forced-color-adjust: none;
				background: Highlight;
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
			/* No Highlight behind the ring here: the rail marks its icon, `bar` its edge. */
			[data-rail] > [data-slot="side-nav-link"][data-current]:focus-visible,
			[data-nav-mark="bar"] :is([data-slot="side-nav-link"], [data-slot="side-nav-flyout-title"])[data-current]:focus-visible {
				outline-color: CanvasText;
			}
			[data-current] > [data-slot="side-nav-icon"] {
				color: inherit;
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
