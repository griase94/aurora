<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { NavItem, NavItemState, NavMark, NavMode, NavSubitemHeight, ShellSlotLayout } from "../../../nav/index.js";
	import type { BottomNavActionContent, BottomNavActionVariant, BottomNavCells } from "../bottom-nav/index.js";
	import type { SideNavLabelRoom, SideNavRailBadge } from "../side-nav/index.js";
	import type { PageAnchor } from "../_shared/page-anchor.js";
	import type { ThemeColor } from "../_shared/theme-color.js";
	import type { AppShellMessages } from "./messages.js";

	/** How the shell chooses its navigation: by its width (`auto`), or pinned to one model. */
	export type AppShellNavigation = "auto" | "sidebar" | "drawer" | "top";
	/** The form the navigation has right now (`data-navigation`). */
	export type AppShellMode = NavMode;
	/** How the bars meet the page (`data-frame`). */
	export type AppShellFrame = "blend" | "tone" | "sheet";

	/** When the top bar shows the page's title. */
	export type AppShellTitleInBar = "scrolled" | "never" | "always" | "phone";
	/** When the top bar shows the page's way back. */
	export type AppShellBackInBar = "never" | "scrolled";

	/** What every slot snippet of the shell receives, so each slot can adapt to the shell's form. */
	export interface AppShellSlotState {
		/** The form of the navigation right now. */
		mode: AppShellMode;
		/** Where the slot is drawn: the top bar, or the sidebar, rail or drawer panel. */
		layout: ShellSlotLayout;
		/** How many trailing actions the top bar fits: 1 below a 26rem shell, 2 from there. */
		actionsMax: number;
	}

	export type AppShellProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">> & {
		/** The navigation tree; one source for the sidebar, the rail, the drawer, the bottom bar and the top links. */
		items: NavItem[];
		/** The ids of 2 to 5 items for the phone's bottom bar; unset, the phone gets the drawer behind a menu button. */
		bottomItems?: string[];
		/** The page the navigation marks as current. Default: the URL of the Aurora context's router. */
		url?: URL;
		/**
		 * `auto` (default) follows the shell's width: below 40rem (`railFrom`) the bottom bar
		 * (with `bottomItems`) or the drawer, then the rail, from 75rem
		 * (`sidebarFrom`) the sidebar. `sidebar` never becomes a drawer, `drawer` always is one,
		 * `top` shows 2 to 6 top-level links in the top bar.
		 */
		navigation?: AppShellNavigation;
		/** Where the brand links to. Default: the href of the first top-level item. */
		homeHref?: string;
		/** The sidebar is collapsed to the rail. Bindable; persist it in the app if wanted. */
		sidebarCollapsed?: boolean;
		/** The shell width at which the phone form ends (bottom bar or drawer, and all that goes with a phone), for every `navigation`: `sm` (40rem, default), `md` (48rem), or a length in rem or px between the two, which takes effect once the shell has measured itself. A longer one counts as `md`, because parts of the page leave their phone form at a 48rem window. At or above `sidebarFrom` no rail stands between bar and sidebar. Shells in one another take the same name, `sm` or `md`, and no length. */
		railFrom?: "sm" | "md" | (string & {});
		/** The shell width at which `auto` turns the rail into the sidebar: `lg` (64rem), `xl` (75rem, default), or a length in rem or px ("70rem"), which takes effect once the shell has measured itself. */
		sidebarFrom?: "lg" | "xl" | (string & {});
		/** Called with the new value when the user collapses or expands the sidebar. */
		onSidebarCollapsedChange?: (collapsed: boolean) => void;
		/** The drawer is open. Bindable. */
		navOpen?: boolean;
		/** Called with the new value when the drawer opens or closes. */
		onNavOpenChange?: (open: boolean) => void;
		/** The system's Back closes the open drawer instead of leaving the page, where the browser has a CloseWatcher (Chromium, so Android). Off by default. Read once. */
		navCloseOnBack?: boolean;
		/** The open drawer owns a history entry under this key, through the Aurora router: Back closes it in every browser, an iPhone's swipe included. A link inside gives the entry back before it leads on, and Forward or a reload does not open the drawer again. Off by default. Read once. */
		navHistoryEntry?: string;
		/** A navigation is in flight: after a short delay a thin line under the top bar and `aria-busy` on main. */
		pending?: boolean;
		/** `document` (default) scrolls the page; `main` makes main the scroll container, with the bottom bar in flow under it. */
		scroll?: "document" | "main";
		/** With `scroll="main"`: whether two addresses show the same page to the eye, such as a list and the route of a dialog over it; main then keeps its place from one path to the other. Default: the paths are equal. Back and Forward return to the place of their entry whatever it says. */
		samePage?: (from: URL, to: URL) => boolean;
		/** Where the page column stands on a very wide main area: `rail` (default) near the navigation, and lists dock their key figures, `anchored` near it without them, or `centred`, the default with `navigation="top"`, where nothing stands at the start. The top bar follows. */
		pageAnchor?: PageAnchor;
		/** Where the top bar's controls stand: `split` (default) what is at its start on the page column's edge, the search, the actions and the account in the frame's corner, so they stand still on every page; `column`, the default with `navigation="top"`, both on the page column's edges; `window` both on the shell's. */
		topbarAlign?: "split" | "column" | "window";
		/** When the rail shows labels under its icons: `always` (default), `touch` or `never`. */
		railLabels?: "always" | "touch" | "never";
		/** How the rail shows an item's badge: `dot` (default) a dot, `count` the number on the icon's corner, as the bottom bar does. */
		railBadge?: SideNavRailBadge;
		/** How many lines a label of the sidebar takes: `steady` (default) as many as its bolder, current form needs, so nothing moves when the page changes, `fit` as many as the word needs as it stands. */
		navLabelRoom?: SideNavLabelRoom;
		/** The ids of the navigation's groups the user opened, in the sidebar and the drawer alike. Bindable; persist it in the app if wanted. */
		openGroups?: string[];
		/** Called with the new ids when the user opens or closes a group. */
		onOpenGroupsChange?: (ids: string[]) => void;
		/** How the current item is marked, the same in the sidebar, the rail, the drawer, the bottom bar and the top links: `tint` (default) a soft brand surface, `ink` a neutral surface with a coloured icon, `bar` a short line at the edge. */
		navMark?: NavMark;
		/** How tall the items under a parent are with a mouse, in the sidebar, the drawer and a rail's flyout: `compact` (default) 32 px, `regular` 36 px, `row` as tall as the parent, or any CSS length. Where the pointer is a finger never less than 44 px. */
		subitemHeight?: NavSubitemHeight | (string & {});
		/** How the bars meet the page: `sheet` (default) the page is a raised sheet on the app's ground, `tone` a frame around a slightly tinted page, `blend` they are the page's own edge. Below a 40rem shell (`railFrom`) `sheet` is `blend`. */
		frame?: AppShellFrame;
		/** The page's `theme-color`, which some browsers paint around the page, while the shell fills the window: `top` (default) the fill of the banner or the top bar, `ground` the frame's ground, `none` no tag, or a CSS colour. It follows the theme at run time. Unset, the context's `themeColor` counts, and a `theme-color` tag of the app's own stays in force; mark a tag that is only for the first paint with `data-aurora`. */
		themeColor?: ThemeColor;
		/** How the bottom bar's centre action sits: `tint` (default) a quiet brand tint, its icon on the line of the others, `raised` the primary button's own light, lifted out of the bar, `seated` the same light inside the bar. While the page has a primary button or pins an action of its own, every look wears the tint. With `actionContent="label"` the default is `seated`. */
		actionLook?: BottomNavActionVariant;
		/** What the bottom bar's centre action shows: `icon` (default) a circle with the icon alone, `label` a 44 px pill with icon and word, for an area with two places; beside more cells the icon stands alone. */
		actionContent?: BottomNavActionContent;
		/** How the cells of the bottom bar share it: `equal` (default), a long word is cut, or `fit`, equal until a word needs more room. */
		bottomCells?: BottomNavCells;
		/** The id of the main landmark, for links and tests of the app's own. Default: a generated one. */
		mainId?: string;
		/** The main landmark, for code that scrolls or measures; with `scroll="main"` it is the page's scroller. Bindable, read only. */
		mainRef?: HTMLElement | null;
		/** When the top bar shows the title of the page's PageHeader or ListHead: `scrolled` (default) once the heading has gone under the bar, `never`, `always`, or `phone`: always below a 40rem shell (`railFrom`), `scrolled` from there. A PageHeader with `titlePlacement="bar"` stands there at rest with every value but `never`, and is cut rather than left out. Beside a `scope` a `sidebar` shell below 30rem shows none, and from a 40rem shell (`railFrom`) to 64rem a title that would leave the scope less than 9rem stays out, with every value. Where the bar holds the brand, the title takes its place. Not with `navigation="top"`, whose links stand there. */
		titleInBar?: AppShellTitleInBar;
		/** An arrow back in the top bar, before the title or the brand: `never` (default), or `scrolled`, once the heading of the page's PageHeader has gone under the bar, or its back link where the header has no title or `titlePlacement="bar"`. It leads where the header's `back` leads, or the parent of a trail that is narrow enough to be one link; a page without either has none. Not with `navigation="top"`. */
		backInBar?: AppShellBackInBar;
		/** Overrides the shell's own words. */
		messages?: Partial<AppShellMessages>;
		/** Bands that must stay visible, above the top bar and part of the sticky stack (offline, a stage bar). */
		banner?: Snippet<[AppShellSlotState]>;
		/** Informational bands at the top of main; they scroll away with the page. */
		notice?: Snippet<[AppShellSlotState]>;
		/** The brand inside the shell's home link. Default: BrandMark from the context. */
		brand?: Snippet<[AppShellSlotState]>;
		/** Under the brand in the navigation panel: a workspace switcher or an organisation name. */
		workspace?: Snippet<[AppShellSlotState]>;
		/** One quiet control at the start of the top bar that says what the pages are about: a year, a client, a project. It stands right after the brand or the title, and alone on the page column's edge beside a docked navigation; `compact` is true below a 26rem shell. Give it an element: where it renders none it takes no room. Put a long name in an element with `truncate`: on a phone the control can get as narrow as a finger. */
		scope?: Snippet<[AppShellSlotState & { compact: boolean }]>;
		/** Draws an item of the sidebar, the rail and the drawer: SideNav's `item` snippet. */
		navItem?: Snippet<[NavItem, NavItemState]>;
		/** From which width of the shell the top bar's search has room for a field: `tablet` (default) from 40rem, where a phone ends (`railFrom`; beside a docked sidebar from 52rem), `wide` from 52rem, or a length in rem or px, which counts once the shell has measured itself. Below it `command` is told `iconOnly`. */
		commandFieldFrom?: "tablet" | "wide" | (string & {});
		/** The top bar's search; `iconOnly` asks for a 44px icon button, where the bar has no room for a field. */
		command?: Snippet<[AppShellSlotState & { iconOnly: boolean }]>;
		/** The top bar's trailing actions; render at most `actionsMax`. */
		actions?: Snippet<[AppShellSlotState]>;
		/** The account entry at the end of the top bar. */
		account?: Snippet<[AppShellSlotState]>;
		/** The foot of the navigation panel (sidebar, rail and drawer): preferences or an account card. */
		navFoot?: Snippet<[AppShellSlotState]>;
		/** The centre action of the bottom bar, for example a "New" button. */
		action?: Snippet<[AppShellSlotState]>;
		/** The page. */
		children: Snippet;
	};

	/** The width the server assumes: the shell renders its desktop form until it can measure. */
	const SSR_WIDTH = 1280;

	/** Cut shorter than this beside the way back, a title gets the arrow's room: a press on it scrolls to the page's own link. Where that is still too little the arrow stands alone. */
	const TITLE_MIN_REM = 6;
	/** Nor may the arrow leave a scope beside it less than this, three or four letters and its chevron. */
	const SCOPE_MIN_REM = 5;
	/** On a tablet a title may not leave it less than this: a name cut shorter no longer says whose page it is, and the title stands on the page as well. */
	const SCOPE_NAMED_REM = 9;
	/** The brand's mark. */
	const MARK_REM = 1.75;
	/** Below this shell the stylesheet gives a `sidebar` bar's title no width beside a scope. */
	const SCOPE_ALONE_REM = 30;

	/** The href of the first item that has one, depth first. */
	function firstHref(items: readonly NavItem[]): string | undefined {
		for (const it of items) {
			if (it.href && it.kind !== "section") return it.href;
			const below = it.children ? firstHref(it.children) : undefined;
			if (below) return below;
		}
		return undefined;
	}
</script>

<script lang="ts">
	/**
	 * @component
	 * AppShell: the frame of an app. A top bar that always stays, a navigation
	 * that changes its form with the shell's own width (bottom bar or drawer,
	 * rail, sidebar, or top links), the main landmark with a skip link, and the
	 * published insets that bars and toasts read. One navigation tree feeds every
	 * form; the sidebar, the rail and the drawer are one panel.
	 */
	import { DEV } from "esm-env";
	import { tick, untrack } from "svelte";
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import Menu from "@lucide/svelte/icons/menu";
	import X from "@lucide/svelte/icons/x";
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import PanelLeftClose from "@lucide/svelte/icons/panel-left-close";
	import PanelLeftOpen from "@lucide/svelte/icons/panel-left-open";
	import { cn } from "../../../utils.js";
	import { actionsMax as actionsAt, matchNav, navCurrentAttr, navMode, NAV_WIDTHS, rollupBadge } from "../../../nav/index.js";
	import { navWidthPx, railFromPx } from "../../../nav/modes.js";
	import { focusTrap } from "../../../actions/focus-trap.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { providePageAnchor } from "../_shared/page-anchor.js";
	import { providePageColumn } from "../_shared/page-column.js";
	import { providePageTitle, watchUnder, type PageHeading, type PageWay } from "../_shared/page-title.js";
	import { navBadgeStyle, navBadgeText } from "../_shared/nav-badge.js";
	import { revealIn } from "../_shared/reveal.js";
	import { spokenLabel } from "../_shared/soft-label.js";
	import { claimThemeColorLater } from "../_shared/theme-color-later.js";
	import { BUSY_DELAY_MS } from "../_shared/timing.js";
	import { SideNav } from "../side-nav/index.js";
	import { sideNavMessages } from "../side-nav/messages.js";
	import { BottomNav } from "../bottom-nav/index.js";
	import { BrandMark } from "../brand-mark/index.js";
	import { appShellMessages } from "./messages.js";
	import { createOverlayBack } from "../overlay/back.svelte.js";
	import { claimInsets, editable, keyboardHeld, keyboardOpen, type InsetClaim } from "./shell-state.js";
	import { watchFocus } from "./focus-rests.js";
	import { restoreScroll, scrollerOf, scrollMemory, watchEdges, watchEntries, type ScrollEdges } from "./scroll-state.js";
	import { DRAWER_EXIT_MS, KEYBOARD_SETTLE_MS } from "./timing.js";
	import "../overlay/overlay.css";
	import "../_shared/page-column.css";
	import "./app-shell.css";

	let {
		ref = $bindable(null),
		class: className,
		items,
		bottomItems,
		url,
		navigation = "auto",
		homeHref,
		sidebarCollapsed = $bindable(false),
		railFrom = "sm",
		sidebarFrom = "xl",
		commandFieldFrom = "tablet",
		onSidebarCollapsedChange,
		navOpen = $bindable(false),
		onNavOpenChange,
		navCloseOnBack = false,
		navHistoryEntry,
		pending = false,
		scroll = "document",
		samePage,
		pageAnchor,
		topbarAlign,
		railLabels = "always",
		railBadge = "dot",
		navLabelRoom = "steady",
		openGroups = $bindable([]),
		onOpenGroupsChange,
		navMark = "tint",
		subitemHeight = "compact",
		frame = "sheet",
		themeColor,
		actionLook,
		actionContent = "icon",
		bottomCells = "equal",
		mainId: mainIdProp,
		mainRef: mainEl = $bindable(null),
		titleInBar = "scrolled",
		backInBar = "never",
		messages,
		banner,
		notice,
		brand,
		workspace,
		scope,
		navItem,
		command,
		actions,
		account,
		navFoot,
		action,
		children,
		...rest
	}: AppShellProps = $props();

	const uid = $props.id();
	const mainId = $derived(mainIdProp ?? `${uid}-main`);
	const navId = `${uid}-nav`;
	const t = useMessages(appShellMessages, () => messages);
	/** The words a link adds for its badge and its new tab, the same as in the side navigation. */
	const linkWords = useMessages(sideNavMessages, () => undefined);
	const aurora = useAurora();
	/** Beside a navigation the page stands near to it and the bar's tools in the corner; without one there is nothing to stand near to. */
	const anchor = $derived<PageAnchor>(pageAnchor ?? (navigation === "top" ? "centred" : "rail"));
	const barAlign = $derived(topbarAlign ?? (navigation === "top" ? "column" : "split"));
	providePageAnchor(() => anchor);
	/** The page's custom width, for the bars that line up with it. */
	let pageWidth = $state<string | undefined>();
	providePageColumn((width) => (pageWidth = width));
	/** The page's own heading, for its title in the top bar. */
	let heading = $state.raw<PageHeading | null>(null);
	/** Its way back, for the arrow: another header's than the title's where a list names the page. */
	let pageWay = $state.raw<PageWay | null>(null);
	providePageTitle(
		(title, back) => {
			heading = title;
			pageWay = back;
		},
		() => barTakesTitle,
	);

	const page = $derived(url ?? aurora.router.url);
	const match = $derived(matchNav(items, page));
	const hasBottom = $derived((bottomItems?.length ?? 0) > 0);
	// The bar (and its More button) exist only where the model can take the bottom form: `sidebar` never does.
	const barCapable = $derived(hasBottom && navigation !== "sidebar");
	const home = $derived(homeHref ?? firstHref(items) ?? "/");
	/** Derived, so an effect that reads it runs when the answer changes, not with every new prop. */
	const mainScrolls = $derived(scroll === "main");

	/* ── Measured geometry (null until the first ResizeObserver callback) ── */
	let width = $state<number | null>(null);
	let rootFont = $state(16);
	let bannerH = $state(0);
	let topH = $state(0);
	/** What the top bar's row takes beyond one line. */
	let wrapH = $state(0);
	let barH = $state(0);
	let tabbarH = $state(0);
	let liftH = $state(0);
	let panelW = $state(0);
	let mainSb = $state(0);
	/** The ground under the sheet (frame="sheet"), 0 where main goes down to the window's edge. */
	let footGap = $state(0);
	/** The shell is the page, not a box on one: then the window around it wears its ground (data-canvas). */
	let fillsWindow = $state(false);
	let kbHidden = $state(false);
	/** The bars would take more than SHORT_SHARE of the window: they step back. */
	let short = $state(false);

	/** Where the phone form ends: a preset's width, or a length between the two. A px length moves against rem with the text size. */
	const railEnd = $derived(railFromPx(railFrom, rootFont));
	const railCustom = $derived(railEnd > railFromPx("sm", rootFont) && railEnd < railFromPx("md", rootFont));
	/** Until the shell has measured itself a length between the presets counts as `sm`, as in the stylesheet. */
	const railStart = $derived(railCustom && width === null ? "sm" : railFrom);
	const railPx = $derived(railFromPx(railStart, rootFont));
	$effect(() => {
		if (!DEV || railFrom === "sm" || railFrom === "md") return;
		const asked = navWidthPx(railFrom);
		if (asked === null || asked < railFromPx("sm"))
			console.warn(`AppShell: railFrom="${railFrom}" is not "sm", "md" or a length in rem or px from 40rem to 48rem; the phone form ends at 40rem.`);
		else if (asked > railFromPx("md"))
			console.warn(`AppShell: railFrom="${railFrom}" is longer than 48rem; the phone form ends at 48rem, because parts of the page leave theirs at a 48rem window.`);
	});

	/** The named threshold, or a length: a container query cannot read one, so the measured mode decides. */
	const sidebarAt = $derived(sidebarFrom === "lg" ? "lg" : navWidthPx(sidebarFrom) !== null ? "custom" : "xl");
	$effect(() => {
		if (DEV && sidebarAt === "xl" && sidebarFrom !== "xl")
			console.warn(`AppShell: sidebarFrom="${sidebarFrom}" is not "lg", "xl" or a length in rem or px; the sidebar starts at 75rem.`);
	});

	/** Until the shell has measured itself a length counts as `xl`, as in the stylesheet: the server's markup and its first paint agree. */
	const startsAt = $derived(width === null && sidebarAt === "custom" ? "xl" : sidebarFrom);

	const mode = $derived(
		navMode(width ?? SSR_WIDTH, {
			navigation,
			bottomItems: hasBottom,
			sidebarCollapsed,
			railFrom: railStart,
			sidebarFrom: startsAt,
			rootFontPx: rootFont,
		}),
	);
	/** The shell has room for the sidebar, collapsed or not. */
	const sidebarFits = $derived(navMode(width ?? SSR_WIDTH, { navigation, railFrom: railStart, sidebarFrom: startsAt, rootFontPx: rootFont }) === "sidebar");
	const phone = $derived(width !== null && width < railPx);
	/** The preset whose container rules are in force: a query cannot read a length, so a measured shell below it is `md`, where it is under 48rem anyway, and `sm` from there. */
	const railAt = $derived(railCustom ? (phone ? "md" : "sm") : railEnd > railFromPx("sm", rootFont) ? "md" : "sm");
	const drawerMode = $derived(mode === "drawer" || mode === "bottom" || (mode === "top" && hasBottom && phone));
	const drawerOpen = $derived(navOpen && drawerMode);
	/** The sidebar can become a rail here; below its width the stylesheet hides the toggle. */
	const collapsible = $derived(navigation !== "drawer" && navigation !== "top" && !drawerMode);
	const docked = $derived(mode === "rail" || mode === "sidebar");
	const navLayout = $derived<ShellSlotLayout>(mode === "sidebar" ? "sidebar" : mode === "rail" ? "rail" : "drawer");
	const sideLayout = $derived(mode === "sidebar" ? "expanded" : mode === "rail" ? "rail" : "drawer");
	const maxActions = $derived(width === null ? 2 : actionsAt(width, rootFont));
	/** Where the search becomes a field. Beside a docked sidebar a small tablet's bar is a phone's, so there it waits as `wide` does. */
	const commandFrom = $derived(
		navWidthPx(commandFieldFrom) !== null
			? "custom"
			: commandFieldFrom === "wide" || (navigation === "sidebar" && !sidebarCollapsed) || (width !== null && mode === "sidebar")
				? "wide"
				: "tablet",
	);
	$effect(() => {
		if (DEV && commandFrom !== "custom" && commandFieldFrom !== "tablet" && commandFieldFrom !== "wide")
			console.warn(`AppShell: commandFieldFrom="${commandFieldFrom}" is not "tablet", "wide" or a length in rem or px; the field starts where the phone form ends.`);
	});
	const commandPx = $derived(
		commandFrom === "custom" ? navWidthPx(commandFieldFrom, rootFont)! : commandFrom === "wide" ? parseFloat(NAV_WIDTHS.railWide) * rootFont : railPx,
	);
	const iconOnly = $derived(width !== null && width < commandPx);
	const topState = $derived<AppShellSlotState>({ mode, layout: "topbar", actionsMax: maxActions });
	const navState = $derived<AppShellSlotState>({ mode, layout: navLayout, actionsMax: maxActions });
	const barShown = $derived(barCapable && (mode === "bottom" || (mode === "top" && phone)));
	/** On a phone the rail of `navigation="sidebar"` is slim: the page keeps the room, a tooltip and the link's name say the label. */
	const labels = $derived(navigation === "sidebar" && phone ? "never" : railLabels);
	/** The links stand in the top bar's row; below NAV_WIDTHS.topLinks they are a strip under it. */
	const topInline = $derived(width === null || width >= parseFloat(NAV_WIDTHS.topLinks) * rootFont);

	/* ── Top links (navigation="top") ── */
	const topLinks = $derived(items.filter((it) => it.kind !== "section" && it.href));
	const topMain = $derived(topLinks.filter((it) => it.placement !== "footer"));
	const topFoot = $derived(topLinks.filter((it) => it.placement === "footer"));
	const topCurrent = $derived(match.trail[0]?.id ?? null);
	let topNavEl = $state<HTMLElement | null>(null);
	/** The physical sides on which more links wait: each fades. */
	let topMore = $state<"left" | "right" | "both" | undefined>();
	$effect(() => {
		const nav = topNavEl;
		if (!nav) return;
		return watchEdges(
			nav,
			({ before, after }) => {
				const rtl = getComputedStyle(nav).direction === "rtl";
				const [left, right] = rtl ? [after, before] : [before, after];
				topMore = left && right ? "both" : left ? "left" : right ? "right" : undefined;
			},
			{ axis: "x" },
		);
	});
	$effect(() => {
		void topCurrent;
		const at = topNavEl?.querySelector("[aria-current]");
		if (topNavEl && at) revealIn(topNavEl, at, "x");
	});

	$effect(() => {
		if (!DEV || navigation !== "top") return;
		const n = topMain.length;
		if (n < 2 || n > 6)
			console.warn(`AppShell: navigation="top" expects 2 to 6 top-level links, got ${n}.`);
		if (items.some((it) => it.children?.length))
			console.warn('AppShell: navigation="top" ignores children; each top-level item links by its own href.');
	});

	/* ── State changes ── */
	function setNavOpen(open: boolean) {
		if (navOpen === open) return;
		navOpen = open;
		onNavOpenChange?.(open);
	}
	function toggleCollapsed() {
		sidebarCollapsed = !sidebarCollapsed;
		onSidebarCollapsedChange?.(sidebarCollapsed);
	}

	/* ── Back closes the open drawer, by the rules of every modal surface ── */
	const back = createOverlayBack({
		router: aurora.router,
		// Read once: Back is armed per surface, not per render.
		closeOnBack: untrack(() => navCloseOnBack),
		historyEntry: untrack(() => navHistoryEntry),
		onDismiss: () => {
			setNavOpen(false);
			// A binding that refuses keeps the drawer open, and Back armed.
			return !navOpen;
		},
	});
	$effect(() => {
		if (!drawerOpen) return;
		untrack(() => back.start());
		return () => back.end();
	});
	$effect(() => () => back.destroy());

	// Leaving the drawer's widths closes it, so the binding never says "open" for a closed panel.
	$effect(() => {
		if (width !== null && !drawerMode && untrack(() => navOpen)) setNavOpen(false);
	});

	// Navigation closes the drawer.
	let lastHref: string | null = null;
	$effect(() => {
		const href = page.href;
		if (lastHref !== null && lastHref !== href) untrack(() => setNavOpen(false));
		lastHref = href;
	});

	/* ── The drawer: focus trapped only while open ── */
	let panel = $state<HTMLElement | null>(null);
	let navEl = $state<HTMLElement | null>(null);
	let closeEl = $state<HTMLElement | null>(null);

	/** The first match in the navigation that focus can reach: not in a closed group or a closed flyout. */
	function inNav(selector: string): HTMLElement | null {
		const found = Array.from(navEl?.querySelectorAll<HTMLElement>(selector) ?? []);
		return found.find((el) => !el.closest("[inert], [hidden]")) ?? null;
	}

	$effect(() => {
		if (!drawerOpen || !panel) return;
		// The place the person is at says more than the first thing in the panel.
		const trap = focusTrap(panel, { initial: () => inNav("[aria-current]") ?? closeEl });
		return () => trap.destroy();
	});

	/** An open drawer was closed just now: only then does the panel play its exit, not when a docked one gives way to a phone's width. */
	let leaving = $state(false);
	let wasOpen = false;
	$effect.pre(() => {
		const open = drawerOpen;
		if (wasOpen && !open && untrack(() => drawerMode)) leaving = true;
		else if (open) leaving = false;
		wasOpen = open;
	});
	$effect(() => {
		if (!leaving) return;
		const timer = setTimeout(() => (leaving = false), DRAWER_EXIT_MS);
		return () => clearTimeout(timer);
	});

	function onPanelKeydown(e: KeyboardEvent) {
		if (e.key === "Escape" && drawerOpen && !e.defaultPrevented) {
			e.preventDefault();
			setNavOpen(false);
		}
	}
	function onPanelClick(e: MouseEvent) {
		// A link that opens elsewhere, or a press something inside has used, leaves the drawer as it is.
		if (!drawerOpen || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const link = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
		if (!link || !/^(_self)?$/i.test(link.getAttribute("target") ?? "")) return;
		if (!navHistoryEntry || !back.open || link.hasAttribute("download")) return setNavOpen(false);
		// A binding that refuses has been told: the link leads on, the drawer stays.
		if (!back.dismiss("back")) return;
		// The drawer's entry goes first, then the link leads on from the page's own. What stands around it hears that press.
		e.preventDefault();
		e.stopPropagation();
		back.afterBack(() => follow(link));
	}
	/** Follow a link once more through the host's router: by a copy, so that the app's own listeners on it run once. */
	function follow(link: HTMLAnchorElement) {
		const copy = link.cloneNode() as HTMLAnchorElement;
		copy.removeAttribute("id");
		copy.hidden = true;
		// SvelteKit reads its options from the elements around a link too.
		for (let at = link.parentElement; at && at !== panel; at = at.parentElement)
			for (const { name, value } of at.attributes)
				if (name.startsWith("data-sveltekit-") && !copy.hasAttribute(name)) copy.setAttribute(name, value);
		// Right in the panel: what stands between it and the link has heard the press, and may be gone with the drawer.
		(panel ?? document.body).append(copy);
		copy.click();
		copy.remove();
	}

	/* ── The panel's head and foot stand still: each fades while rows run beneath ── */
	let navEdges = $state<ScrollEdges>({ before: false, after: false });
	$effect(() => (navEl ? watchEdges(navEl, (edges) => (navEdges = edges)) : undefined));

	/** A skip link moves focus itself: a router or a base URL must not turn the fragment into a navigation. */
	function skipTo(e: MouseEvent, target: HTMLElement | null) {
		if (!target) return;
		e.preventDefault();
		target.focus();
	}

	/* ── The pending line, after the kit's busy delay ── */
	let pendingShown = $state(false);
	$effect(() => {
		if (!pending) {
			pendingShown = false;
			return;
		}
		const timer = setTimeout(() => (pendingShown = true), BUSY_DELAY_MS);
		return () => clearTimeout(timer);
	});

	/* ── On-screen keyboard: the bottom bar steps aside while a field in main has focus ── */
	let settle: ReturnType<typeof setTimeout> | undefined;
	/** The keyboard was seen open since the field took focus. */
	let kbSeen = false;
	/**
	 * A pointer is down. The bar moves a footer pinned above it as it comes
	 * back, so its return waits: what is pressed stays under the pointer until
	 * its click has come.
	 */
	let pressed = false;
	function settleKeyboard() {
		clearTimeout(settle);
		settle = setTimeout(() => {
			settle = undefined;
			syncViewport();
			syncKeyboard();
		}, KEYBOARD_SETTLE_MS);
	}
	function onMainFocusIn(e: FocusEvent) {
		if (!editable(e.target) || !matchMedia("(pointer: coarse)").matches) return;
		clearTimeout(settle);
		settle = undefined;
		kbHidden = true;
	}
	function onMainFocusOut() {
		if (kbHidden) settleKeyboard();
	}
	/** Clear the hidden state when no field in main holds focus any more (a removed field fires no focusout). */
	function syncKeyboard() {
		if (!pressed && kbHidden && !keyboardHeld(document.activeElement, mainEl)) kbHidden = false;
	}
	/** The keyboard can close while the field keeps focus: the bar returns, and leaves again with the keyboard. */
	function syncViewport() {
		const open = keyboardOpen();
		if (pressed || open === null || open === kbSeen) return;
		kbSeen = open;
		kbHidden = open && keyboardHeld(document.activeElement, mainEl);
	}
	$effect(() => {
		const onVisibility = () => {
			if (document.visibilityState === "visible") syncKeyboard();
		};
		// A field that lost its focus is waited for already.
		const onFocusIn = () => {
			if (!settle) syncKeyboard();
		};
		// A second finger neither starts nor ends the press.
		const onPress = (e: PointerEvent) => {
			if (e.isPrimary !== false) pressed = true;
		};
		const onRelease = (e: PointerEvent | FocusEvent) => {
			if ("isPrimary" in e && e.isPrimary === false) return;
			pressed = false;
			settleKeyboard();
		};
		const vv = window.visualViewport;
		vv?.addEventListener("resize", syncViewport);
		document.addEventListener("focusin", onFocusIn);
		document.addEventListener("visibilitychange", onVisibility);
		document.addEventListener("pointerdown", onPress, true);
		document.addEventListener("pointerup", onRelease, true);
		document.addEventListener("pointercancel", onRelease, true);
		// A blocking dialog or another window can swallow the release.
		window.addEventListener("blur", onRelease);
		return () => {
			vv?.removeEventListener("resize", syncViewport);
			document.removeEventListener("focusin", onFocusIn);
			document.removeEventListener("visibilitychange", onVisibility);
			document.removeEventListener("pointerdown", onPress, true);
			document.removeEventListener("pointerup", onRelease, true);
			document.removeEventListener("pointercancel", onRelease, true);
			window.removeEventListener("blur", onRelease);
		};
	});
	$effect(() => () => clearTimeout(settle));

	$effect(() => (ref ? watchFocus(ref) : undefined));

	/* ── Scrolling: the bars' fades, and main's position per page when main is the scroller ── */
	let pageEdges = $state<ScrollEdges>({ before: false, after: false });
	$effect(() => {
		if (!ref || !mainEl) return;
		return watchEdges(mainScrolls ? mainEl : scrollerOf(ref),(edges) => (pageEdges = edges), { content: ref });
	});

	/** One memory for the shell's life: an effect that runs again must not forget the places. */
	let memory: ReturnType<typeof scrollMemory> | null = null;
	/** Main is held at a place its content does not reach yet: what it says meanwhile is not where the page was left. */
	let holding = false;
	let letGo: (() => void) | null = null;
	$effect(() => {
		const el = mainEl;
		if (!mainScrolls || !el) return;
		const mine = (memory ??= scrollMemory());
		mine.begin(el.scrollTop);
		const onScroll = () => {
			if (!holding) mine.save(el.scrollTop);
		};
		// Before the router's own listener: it may change the page at once.
		const onPop = () => mine.pop(location.href === page.href, el.scrollTop);
		const unwatch = watchEntries((pushed) => mine.entry(pushed, el.scrollTop));
		el.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("popstate", onPop, true);
		return () => {
			letGo?.();
			unwatch();
			el.removeEventListener("scroll", onScroll);
			window.removeEventListener("popstate", onPop, true);
		};
	});
	let lastPage: { href: string; path: string } | null = null;
	$effect(() => {
		const now = { href: page.href, path: page.pathname };
		const last = lastPage;
		lastPage = now;
		if (!last || last.href === now.href || !mainScrolls || !memory || !mainEl) return;
		letGo?.();
		const same = untrack(() => samePage)?.(new URL(last.href), new URL(now.href));
		const top = memory.turn(last.path === now.path, mainEl.scrollTop, same);
		if (top !== null) letGo = restoreScroll(mainEl, top, (on) => (holding = on));
	});

	/* ── One ResizeObserver: the width (mode) and the bars (insets); built again when an element or the action changes ── */
	let frameEl = $state<HTMLElement | null>(null);
	let bannerEl = $state<HTMLElement | null>(null);
	let topEl = $state<HTMLElement | null>(null);
	let barEl = $state<HTMLElement | null>(null);

	$effect(() => {
		const root = ref;
		if (!root || typeof ResizeObserver === "undefined") return;
		// Main's own scrollbar, when main scrolls.
		const scroller = mainScrolls ? mainEl : null;
		const measure = () => {
			rootFont = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
			width = root.getBoundingClientRect().width;
			bannerH = bannerEl?.getBoundingClientRect().height ?? 0;
			topH = topEl?.getBoundingClientRect().height ?? 0;
			wrapH = rowEl ? Math.max(0, rowEl.getBoundingClientRect().height - (parseFloat(getComputedStyle(rowEl).minBlockSize) || 0)) : 0;
			// The raised centre action stands above the bar: the bottom inset
			// clears its top edge too, so the page's last line is not under it.
			const bar = barEl?.getBoundingClientRect();
			const lifted = barEl?.querySelector('[data-slot="bottom-nav-action"] > *')?.getBoundingClientRect();
			// The bar pads itself by the safe-area inset; `--tabbar-h` leaves that out.
			const nav = barEl?.querySelector('[data-slot="bottom-nav"]');
			const safe = nav ? parseFloat(getComputedStyle(nav).paddingBlockEnd) || 0 : 0;
			liftH = bar && lifted ? Math.max(0, bar.top - lifted.top) : 0;
			tabbarH = bar ? Math.max(0, bar.height - safe) : 0;
			barH = bar ? bar.height + liftH : 0;
			standBack(measure);
			panelW = panel?.getBoundingClientRect().width ?? 0;
			mainSb = scroller ? scroller.offsetWidth - scroller.clientWidth : 0;
			footGap = mainEl ? parseFloat(getComputedStyle(mainEl).marginBlockEnd) || 0 : 0;
			// The root's own box: clientWidth counts an empty scrollbar gutter in.
			fillsWindow = width >= document.documentElement.getBoundingClientRect().width - 1;
			// Untracked: a focus change must not tear down and rebuild the observer.
			untrack(syncKeyboard);
		};
		// The centre action comes and goes with its snippet, and stands higher or lower with its look: measure again then.
		void action;
		void actionLook;
		void actionContent;
		void frame;
		const ro = new ResizeObserver(measure);
		for (const el of [root, bannerEl, topEl, barEl, panel, scroller]) if (el) ro.observe(el);
		window.addEventListener("resize", measure);
		untrack(measure);
		return () => {
			window.removeEventListener("resize", measure);
			ro.disconnect();
		};
	});

	/* ── A window too low for its bars (400 % zoom, a phone on its side, large text) ── */
	/** The largest share of the window's height the bars may take, ListHead's own limit. */
	const SHORT_SHARE = 0.4;
	/** The bars' height at full size, and the window, the text size and the bars it was read with. */
	let full = { height: 0, at: "" };
	function standBack(again: () => void) {
		const at = `${window.innerWidth} ${rootFont} ${bannerH > 0} ${barH > 0}`;
		if (short && at !== full.at) {
			// Another width or text size, a band that came or left: read the bars at full size again before deciding.
			short = false;
			void tick().then(again);
			return;
		}
		if (!short) full = { height: bannerH + topH + barH, at };
		short = full.height > SHORT_SHARE * window.innerHeight;
	}

	const insetTop = $derived(bannerH + (short && scroll === "document" ? 0 : topH));

	/* ── The page's title in the top bar (titleInBar) ── */
	const barTitled = $derived(titleInBar !== "never" && navigation !== "top");
	/** Below this width the stylesheet gives a `sidebar` bar's title no room beside a scope. */
	const scopeAlone = $derived(!!scope && navigation === "sidebar" && width !== null && width < SCOPE_ALONE_REM * rootFont);
	let scopeSlot = $state<HTMLElement | null>(null);
	/** A scope that renders nothing takes no room, and the title has the bar. */
	let scopeFilled = $state(true);
	$effect(() => {
		const el = scopeSlot;
		if (!el || !scopeAlone || typeof ResizeObserver === "undefined") return;
		const look = () => (scopeFilled = el.childElementCount > 0);
		look();
		// An empty one is not drawn, so its size says when that changes.
		const ro = new ResizeObserver(look);
		ro.observe(el);
		return () => ro.disconnect();
	});
	/** The bar has a place for a title: what a page asks before it leaves its own out (titlePlacement). */
	const barTakesTitle = $derived(barTitled && !(scopeAlone && scopeFilled));
	const pageTitle = $derived(heading?.title ?? "");
	/** Derived, so new words for the same heading do not start the watch again. */
	const headingEl = $derived(heading?.el ?? null);
	/** The page names itself in sight. The watch starts anew after it: a heading drawn again out of sight reports nothing. */
	const headingHeld = $derived(!!heading?.held);
	/** The heading has gone under the bar. */
	let headingUnder = $state(false);
	/** The page draws no title of its own: the bar's is its only name in sight. */
	const barOnly = $derived(!!heading?.barOnly);
	/** The title stands in the bar at rest too. */
	const titleStays = $derived(barOnly || titleInBar === "always" || (titleInBar === "phone" && phone));
	/** Its turn has come; beside an arrow the room decides whether it is drawn. */
	const titleDue = $derived(barTitled && pageTitle !== "" && !headingHeld && (titleStays || headingUnder));
	/** Derived for the same reason: the watch depends on the answer, not on every new prop. */
	const titleWaits = $derived(barTitled && !titleStays);
	const barBacked = $derived(backInBar === "scrolled" && navigation !== "top");
	/**
	 * How far down a heading counts as under the bar. Main starts under the bar; a scrolling document runs beneath
	 * it. With a way back it is the bar at one line: the arrow can spare the row its second line, and a line that moved
	 * with it would let the heading out again.
	 */
	const underFrom = $derived(mainScrolls ? 0 : insetTop - (barBacked && !short ? wrapH : 0));
	/** The page's way back, for the arrow in the bar. */
	const way = $derived(barBacked ? pageWay : null);
	const wayEl = $derived(way?.el ?? null);
	/** A wide trail has more than one way: its single link is in the page, not drawn. */
	let wayDrawn = $state(false);
	/** What the title waits for, and what the arrow waits for: often the same heading, and then one watch. */
	const titleMark = $derived(titleWaits && !headingHeld ? headingEl : null);
	const wayMark = $derived(way?.under ?? null);
	/** The arrow's own heading, or its link, has gone under the bar. */
	let wayUnder = $state(false);
	let titleWatched: HTMLElement | null = null;
	let wayWatched: HTMLElement | null = null;
	$effect(() => {
		const [forTitle, forWay] = [titleMark, wayMark];
		if (forTitle !== titleWatched) headingUnder = false;
		if (forWay !== wayWatched) wayUnder = false;
		titleWatched = forTitle;
		wayWatched = forWay;
		if (!ref) return;
		// A link that is drawn only now has gone under the bar unseen: the watch asks anew.
		if (forWay && forWay === wayEl) void wayDrawn;
		const scroller = mainScrolls ? mainEl : scrollerOf(ref);
		const marks = new Set([forTitle, forWay].filter((el) => el !== null));
		const ends = [...marks].map((el) =>
			watchUnder(el, scroller, underFrom, (under) => {
				if (el === forTitle) headingUnder = under;
				if (el === forWay) wayUnder = under;
			}),
		);
		return () => ends.forEach((end) => end());
	});

	/* ── The page's way back in the top bar (backInBar) ── */
	$effect(() => {
		const el = wayEl;
		wayDrawn = false;
		if (!el || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => (wayDrawn = el.getClientRects().length > 0));
		ro.observe(el);
		return () => ro.disconnect();
	});
	const wayUp = $derived(way !== null && wayDrawn && wayUnder);
	/**
	 * What the bar's start has room for: `both` the arrow and what stands there anyway, `title` the title without the
	 * arrow, `arrow` the arrow without the title or the brand, `rest` the bar as it is without an arrow.
	 */
	let fits = $state<"both" | "title" | "arrow" | "rest">("both");
	/** It is the page's only name, so it never leaves for the arrow or the scope: it is cut, and they give way. */
	const titleOnly = $derived(titleDue && barOnly);
	const backShown = $derived(wayUp && (fits === "both" || (fits === "arrow" && !titleOnly)));
	/** Where the stylesheet keeps the bar on one line and the scope ends in dots: from a phone's end to 64rem. */
	const tablet = $derived(width !== null && !phone && width < parseFloat(NAV_WIDTHS.sidebarLg) * rootFont);
	/** On a tablet a title leaves whole where it would cut the scope beside it to a stump. */
	let titleFits = $state(true);
	const titleShown = $derived(titleOnly || (titleDue && titleFits && !(wayUp && fits === "arrow")));
	/** The arrow alone beside a scope that can get narrower. `top` keeps its links and wraps. */
	let besideScope = $state(false);
	const tight = $derived(backShown && fits === "arrow" && besideScope && navigation !== "top");
	let rowEl = $state<HTMLElement | null>(null);
	let titleEl = $state<HTMLElement | null>(null);
	/** The width a part takes when nothing presses on it: asked in one go, so nothing is drawn in between. */
	function wholeWidth(el: HTMLElement, property: "flex" | "flexShrink", free: string) {
		const kept = el.style[property];
		el.style[property] = free;
		const width = el.getBoundingClientRect().width;
		el.style[property] = kept;
		return width;
	}
	/**
	 * Asks the stretch from the lead's start to the controls at the end: the row less what those take, not where they
	 * stand, because large text on a phone sends them to a second line when the start asks for too much. So the
	 * stretch is the same whatever stands in it, and the answer never depends on the one before, nor on a title that
	 * still grows. The search counts with its whole width for the same reason: a full bar narrows it.
	 */
	function roomAtStart(row: HTMLElement, words: HTMLElement | null, stays: boolean): typeof fits {
		const drawn = [...row.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el.getClientRects().length > 0);
		const lead = drawn.findIndex((el) => el.dataset.slot === "app-shell-lead");
		const scopeEl = drawn[lead + 1]?.dataset.slot === "app-shell-scope" ? drawn[lead + 1]! : null;
		// A row that is not laid out yet has nothing to say, and beside a brand alone the arrow always has room.
		if (lead < 0 || row.clientWidth === 0 || (!scopeEl && !words)) return "both";
		const style = getComputedStyle(row);
		const rtl = style.direction === "rtl";
		const gap = parseFloat(style.columnGap) || 0;
		const edge = row.getBoundingClientRect();
		const start = drawn[lead]!.getBoundingClientRect();
		// The first of them holds the free room before it as its margin: that one is not counted.
		const after = drawn.slice(lead + (scopeEl ? 2 : 1)).reduce((sum, el, i) => {
			const own = getComputedStyle(el);
			const margins = (i > 0 ? parseFloat(own.marginInlineStart) || 0 : 0) + (parseFloat(own.marginInlineEnd) || 0);
			const wide = el.dataset.slot === "app-shell-command" ? wholeWidth(el, "flexShrink", "0") : el.getBoundingClientRect().width;
			return sum + wide + margins + gap;
		}, 0);
		const whole = rtl ? start.right - edge.left - parseFloat(style.paddingLeft) : edge.right - parseFloat(style.paddingRight) - start.left;
		const stretch = whole - after;
		// The arrow's column in the stylesheet (--_back-w): after a menu button its target stands whole inside the bar.
		const arrow = (mode === "drawer" ? 3 : 2) * rootFont;
		const quarter = 0.25 * rootFont;
		const named = scopeEl ? wholeWidth(scopeEl, "flex", "none") : 0;
		// On a tablet the scope ends in dots beside a title, down to where it still names something.
		const beside = (scopeWidth: number) => stretch - (scopeEl ? scopeWidth + gap + quarter : 0);
		// The stylesheet's own rule: there the title has no width beside a scope.
		const title = scopeEl && navigation === "sidebar" && width !== null && width < SCOPE_ALONE_REM * rootFont ? null : words;
		if (title) {
			const holds = (left: number) => left >= TITLE_MIN_REM * rootFont || title.scrollWidth <= left;
			const room = beside(tablet ? Math.min(named, SCOPE_NAMED_REM * rootFont) : named);
			if (holds(room - arrow)) return "both";
			if (stays || holds(room)) return "title";
		} else if (beside(named) - arrow >= MARK_REM * rootFont) return "both";
		if (!scopeEl) return "arrow";
		// Its target and the arrow's meet: an arrow that left the scope a letter would cost more than it gives. Where
		// the scope does not get narrower (`top`, and text so large that a phone's row wraps) it needs its whole width.
		const gives = width !== null && !phone ? navigation !== "top" : style.flexWrap === "nowrap";
		const least = gives ? Math.min(named, SCOPE_MIN_REM * rootFont) : named;
		return stretch - arrow + quarter >= least ? "arrow" : "rest";
	}
	$effect(() => {
		const row = rowEl;
		const words = titleDue ? titleEl : null;
		const only = titleOnly;
		// Everything that puts another part into the row, or other words into the title.
		void [pageTitle, rootFont, iconOnly, maxActions, scope, command, actions, account, navigation, mode];
		if (!row || !(wayUp || (words && scope)) || typeof ResizeObserver === "undefined") {
			// Nobody asks for the room from here on: a title left out beside a scope comes back when the scope has gone.
			titleFits = true;
			return;
		}
		const ask = () => {
			besideScope = (row.querySelector(':scope > [data-slot="app-shell-scope"]')?.getClientRects().length ?? 0) > 0;
			fits = roomAtStart(row, words, only);
			titleFits = !(tablet && besideScope && (fits === "arrow" || fits === "rest"));
		};
		ask();
		const ro = new ResizeObserver(ask);
		for (const el of [row, ...row.children]) ro.observe(el);
		return () => ro.disconnect();
	});
	/** A plain press is a press on the page's own link, with every handler on it and around it; the others use the address. */
	function pressBack(e: MouseEvent) {
		if (!wayEl || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		wayEl.click();
	}
	/** The arrow is hidden from the keyboard, so a press with any button leaves the focus where it is. */
	function keepFocus(e: MouseEvent) {
		e.preventDefault();
	}

	/** The brand's link in the top bar holds focus: it must not turn inert under it. */
	let homeHeld = $state(false);
	/** When the window itself loses focus the link stays the active element, and gets its focus back later. */
	function onLeadFocusOut(e: FocusEvent) {
		homeHeld = document.activeElement === e.target;
	}
	function scrollToTop() {
		const scroller = (mainScrolls ? mainEl : ref && scrollerOf(ref)) ?? document.scrollingElement;
		const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
		// Main may still be held at the place Back returned to: the press goes before it.
		letGo?.();
		scroller?.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
	}

	const insetBottom = $derived(scroll === "document" ? (barShown && !kbHidden ? barH : 0) + footGap : 0);
	const insetStart = $derived(docked ? panelW : 0);
	// The shell tokens fixed chrome outside the shell reads (StickyActionBar): in either scroll mode.
	const barUp = $derived(barShown && !kbHidden);
	const tabbar = $derived(barUp ? tabbarH : 0);
	const fabOverhang = $derived(barUp ? liftH : 0);
	/** The top of the chrome under a SelectionBar's dock, from the window's end: the dock is fixed to the window in either scroll mode. */
	const dockBottom = $derived(barUp ? barH : 0);

	$effect(() => {
		if (!fillsWindow || !ref) return;
		// What paints the upper edge anew: another frame, a band that comes or goes, another form of the shell.
		void [frame, bannerH, phone];
		const claim = { color: themeColor ?? aurora.themeColor, band: bannerEl, bar: topEl, ground: [ref, frameEl] };
		return claimThemeColorLater(() => claim);
	});

	// The latest mounted shell writes the insets and the shell tokens (`--tabbar-h`,
	// `--fab-overhang`) on html; an earlier one takes over again when it leaves.
	// One AppShell per page is the supported layout: the tokens describe that one.
	let claim: InsetClaim | null = null;
	$effect(() => {
		const mine = claimInsets();
		claim = mine;
		return () => {
			mine.release();
			claim = null;
		};
	});
	$effect(() => {
		if (width === null) return;
		claim?.publish({ top: insetTop, bottom: insetBottom, start: insetStart, tabbar, fabOverhang });
	});
</script>

{#snippet barAction()}
	{#if action}{@render action(navState)}{/if}
{/snippet}

{#snippet mark(state: AppShellSlotState)}
	{#if brand}{@render brand(state)}{:else}<BrandMark variant={state.layout === "rail" ? "mark" : "auto"} />{/if}
{/snippet}

{#snippet homeLink(state: AppShellSlotState, inBar = false, away = false)}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included (homeHref, NavItem.href) -->
	<!-- A mark alone is narrower than a finger: hit-area is 44 px there and changes no look. -->
	<a data-slot="app-shell-home" class="app-shell-home hit-area" href={home} inert={away} aria-label={t.home({ name: aurora.brand?.name })}>
		{#if inBar}<span class="app-shell-brand" data-slot="app-shell-brand"><span class="app-shell-brand-parts">{@render mark(state)}</span></span>{:else}{@render mark(state)}{/if}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

{#snippet topLink(it: NavItem)}
	{@const badge = rollupBadge(it)}
	{@const current = topCurrent === it.id}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included (NavItem.href) -->
	<a
		href={it.href}
		data-current={current ? "" : undefined}
		aria-current={current ? (navCurrentAttr(match, it) ?? "true") : undefined}
		target={it.external ? "_blank" : undefined}
		rel={it.external ? "noopener noreferrer" : undefined}
	>
		<span data-slot="app-shell-top-label" data-label={spokenLabel(it.label)}><span>{spokenLabel(it.label)}</span></span>
		{#if badge}
			<span data-slot="app-shell-top-badge" data-tone={badge.tone} style={navBadgeStyle(badge.tone)} aria-hidden="true">{navBadgeText(badge.count)}</span>
			<span class="sr-only"> {linkWords.badge({ count: badge.count, meaning: badge.label })}</span>
		{/if}
		{#if it.external}
			<ArrowUpRight aria-hidden="true" />
			<span class="sr-only"> {linkWords.external}</span>
		{/if}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

{#snippet topNav(form: "inline" | "strip")}
	<nav bind:this={topNavEl} data-slot="app-shell-top-nav" data-form={form} data-overflow={topMore} aria-label={t.nav}>
		<ul data-slot="app-shell-top-list">
			{#each topMain as it (it.id)}
				<li>{@render topLink(it)}</li>
			{/each}
			{#each topFoot as it, i (it.id)}
				<li data-placement="footer" data-first={i === 0 ? "" : undefined}>{@render topLink(it)}</li>
			{/each}
		</ul>
	</nav>
{/snippet}

<div
	bind:this={ref}
	class={cn("app-shell", className)}
	data-slot="app-shell"
	data-model={navigation}
	data-navigation={mode}
	data-sidebar={sidebarCollapsed ? "collapsed" : "expanded"}
	data-scroll={scroll}
	data-bottom={barCapable ? "" : undefined}
	data-drawer={drawerOpen ? "open" : "closed"}
	data-drawer-leaving={leaving ? "" : undefined}
	data-drawer-side={barShown ? "end" : "start"}
	data-rail-from={railAt}
	data-sidebar-from={sidebarAt}
	data-command-from={commandFrom}
	data-sidebar-fits={sidebarFits ? "" : undefined}
	data-banner={bannerH > 0 ? "" : undefined}
	data-short={short ? "" : undefined}
	data-measured={width !== null ? "" : undefined}
	data-rail-labels={labels}
	data-nav-mark={navMark}
	data-frame={frame}
	data-canvas={fillsWindow ? (phone ? "phone" : "wide") : undefined}
	data-topbar-align={barAlign}
	data-page-anchor={anchor}
	{...rest}
	style:--selection-dock-bottom={width !== null ? `${dockBottom}px` : undefined}
	style:--au-selection-bar-dock-inset-start={width !== null ? `${insetStart}px` : undefined}
>
	<div
		bind:this={frameEl}
		data-slot="app-shell-frame"
		style:--_banner-h={width !== null ? `${bannerH}px` : undefined}
		style:--_fab-overhang={width !== null ? `${fabOverhang}px` : undefined}
		style:--_main-sb={mainSb ? `${mainSb}px` : undefined}
	>
		<a data-slot="app-shell-skip-link" href="#{mainId}" inert={drawerOpen} onclick={(e) => skipTo(e, mainEl)}>{t.skipToContent}</a>
		{#if navigation !== "top"}
			<a data-slot="app-shell-skip-link" data-target="nav" href="#{navId}" inert={drawerOpen} onclick={(e) => skipTo(e, inNav("[aria-current]") ?? inNav("a[href], button") ?? panel)}>{t.skipToNav}</a>
		{/if}

		{#if banner}
			<div data-slot="app-shell-banner" bind:this={bannerEl} inert={drawerOpen}>{@render banner(topState)}</div>
		{/if}

		{#if navigation !== "top" || hasBottom}
			<!-- Before the panel: both sit on the overlay layer, the panel paints above. -->
			<div
				data-slot="app-shell-scrim"
				data-state={drawerOpen ? "open" : "closed"}
				aria-hidden="true"
				onclick={() => setNavOpen(false)}
			></div>
			<div
				bind:this={panel}
				id={navId}
				data-slot="app-shell-nav-panel"
				data-state={drawerOpen ? "open" : "closed"}
				data-layout={navLayout}
				inert={drawerMode && !drawerOpen}
				tabindex="-1"
				role={drawerOpen ? "dialog" : undefined}
				aria-modal={drawerOpen ? "true" : undefined}
				aria-label={drawerOpen ? t.drawer : undefined}
				onkeydown={onPanelKeydown}
				onclick={onPanelClick}
			>
				<div data-slot="app-shell-nav-head" class={workspace ? undefined : "pinned-fade-below"} data-scrolled={navEdges.before ? "" : undefined}>
					{@render homeLink(navState)}
					<button
						bind:this={closeEl}
						type="button"
						class="press-scale"
						data-slot="app-shell-close-button"
						aria-label={t.closeMenu}
						onclick={() => setNavOpen(false)}
					>
						<X aria-hidden="true" />
					</button>
				</div>
				{#if workspace}
					<div data-slot="app-shell-workspace" class="pinned-fade-below" data-scrolled={navEdges.before ? "" : undefined}>{@render workspace(navState)}</div>
				{/if}
				<SideNav bind:ref={navEl} {items} url={page} layout={sideLayout} railLabels={labels} {railBadge} labelRoom={navLabelRoom} item={navItem} bind:openGroups {onOpenGroupsChange} {navMark} {subitemHeight} aria-label={t.nav} />
				{#if navFoot || collapsible}
				<div
					data-slot="app-shell-nav-foot"
					class="pinned-fade-above"
					data-scrolled={navEdges.after ? "" : undefined}
					data-toggle-only={navFoot ? undefined : ""}
				>
					{#if navFoot}{@render navFoot(navState)}{/if}
					{#if collapsible}
						<button
							type="button"
							class="press-scale"
							data-slot="app-shell-collapse-toggle"
							aria-label={t.sidebar}
							aria-expanded={!sidebarCollapsed}
							aria-controls={navId}
							onclick={toggleCollapsed}
						>
							{#if sidebarCollapsed}<PanelLeftOpen aria-hidden="true" />{:else}<PanelLeftClose aria-hidden="true" />{/if}
						</button>
					{/if}
				</div>
				{/if}
			</div>
		{/if}

		<div data-slot="app-shell-column" class="app-shell-column" inert={drawerOpen} style:--au-page-width-custom={pageWidth}>
			<header data-slot="app-shell-topbar" class="app-shell-topbar pinned-fade-below" data-scrolled={pageEdges.before ? "" : undefined} bind:this={topEl}>
				<div bind:this={rowEl} data-slot="app-shell-topbar-row" data-tight={tight ? "" : undefined} data-title-only={titleOnly ? "" : undefined}>
					{#if navigation !== "top"}
						<button
							type="button"
							class="app-shell-menu-button press-scale"
							data-slot="app-shell-menu-button"
							aria-label={t.menu}
							aria-haspopup="dialog"
							aria-expanded={drawerOpen}
							aria-controls={navId}
							onclick={() => setNavOpen(!navOpen)}
						>
							<Menu aria-hidden="true" />
						</button>
					{/if}
					{#if barTitled || barBacked || scope}
						<!-- One place for the brand and the title: whichever shows, nothing beside it moves. A scope stands by its
						     words, with a title in the bar or without. -->
						<div
							data-slot="app-shell-lead"
							class="app-shell-lead"
							data-back={backShown ? (mode === "drawer" ? "after-menu" : "first") : undefined}
							data-alone={backShown && fits === "arrow" ? "" : undefined}
							onfocusin={(e) => (homeHeld = (e.target as Element).closest('[data-slot="app-shell-home"]') !== null)}
							onfocusout={onLeadFocusOut}
						>
							<!-- A pointer's shortcut to the link of the page, which stays the one a keyboard and a screen reader meet. -->
							{#if backShown && way}
								<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
								<a
									data-slot="app-shell-back"
									class="app-shell-back press-scale"
									href={way.href}
									aria-hidden="true"
									tabindex="-1"
									onmousedown={keepFocus}
									onclick={pressBack}
								><ChevronLeft /></a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{/if}
							{@render homeLink(topState, true, titleShown && !homeHeld)}
							<!-- A picture of the heading, which stays the heading: hidden from a screen reader, its words drawn by
							     the stylesheet so a search on the page finds them once. The press is a pointer's shortcut. -->
							{#if barTitled}
								<div
									bind:this={titleEl}
									data-slot="app-shell-title"
									class="app-shell-title"
									data-title={pageTitle}
									data-shown={titleShown ? "" : undefined}
									aria-hidden="true"
									onclick={scrollToTop}
								></div>
							{/if}
						</div>
					{:else}
						{@render homeLink(topState, true)}
					{/if}
					{#if scope}
						<div bind:this={scopeSlot} data-slot="app-shell-scope">{@render scope({ ...topState, compact: maxActions === 1 })}</div>
					{/if}
					{#if navigation === "top" && topInline}
						{@render topNav("inline")}
					{/if}
					{#if command}
						<div data-slot="app-shell-command" class="app-shell-command" data-icon-only={iconOnly ? "" : undefined}>
							{@render command({ ...topState, iconOnly })}
						</div>
					{/if}
					{#if actions}
						<div data-slot="app-shell-actions" class="app-shell-actions">{@render actions(topState)}</div>
					{/if}
					{#if account}
						<div data-slot="app-shell-account" data-layout="topbar">{@render account(topState)}</div>
					{/if}
				</div>
				{#if navigation === "top" && !topInline}{@render topNav("strip")}{/if}
				<div data-slot="app-shell-progress" data-state={pendingShown ? "active" : "idle"}>
					{#if pendingShown}<span role="progressbar" aria-label={t.loading}></span>{/if}
				</div>
			</header>

			<!-- The scroll container must be keyboard-scrollable when scroll="main". -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<main
				bind:this={mainEl}
				id={mainId}
				data-slot="app-shell-main"
				class="app-shell-main"
				data-continues={pageEdges.after ? "" : undefined}
				tabindex={scroll === "main" ? 0 : -1}
				aria-busy={pendingShown ? "true" : undefined}
				onfocusin={onMainFocusIn}
				onfocusout={onMainFocusOut}
			>
				{#if notice}
					<div data-slot="app-shell-notice">{@render notice(topState)}</div>
				{/if}
				{@render children()}
			</main>
		</div>

		{#if barCapable && bottomItems}
			<div
				data-slot="app-shell-bottom-bar"
				class="app-shell-bottom-bar pinned-fade-above"
				data-scrolled={pageEdges.after ? "" : undefined}
				bind:this={barEl}
				data-hidden={kbHidden ? "" : undefined}
				inert={drawerOpen || kbHidden}
			>
				<BottomNav
					{items}
					{bottomItems}
					url={page}
					{navMark}
					{actionLook}
					{actionContent}
					cells={bottomCells}
					hasExtra={!!navFoot || !!workspace}
					moreOpen={drawerOpen}
					moreControls={navId}
					onMore={() => setNavOpen(!navOpen)}
					action={action ? barAction : undefined}
					aria-label={t.bar}
				/>
			</div>
		{/if}
	</div>
</div>
