<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import ArrowUpDown from "@lucide/svelte/icons/arrow-up-down";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import Plus from "@lucide/svelte/icons/plus";
	import Search from "@lucide/svelte/icons/search";
	import Bell from "@lucide/svelte/icons/bell";
	import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
	import { AppShell } from "@aurora/svelte/app-shell";
	import { stuck } from "@aurora/svelte/actions";
	import type { AppShellFrame, AppShellProps, AppShellSlotState } from "@aurora/svelte/app-shell";
	import { Banner } from "@aurora/svelte/banner";
	import { Button } from "@aurora/svelte/button";
	import * as Dialog from "@aurora/svelte/dialog";
	import { Input } from "@aurora/svelte/input";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { SegmentedControl } from "@aurora/svelte/segmented-control";
	import { SelectionBar } from "@aurora/svelte/selection-bar";
	import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
	import type { NavItem } from "@aurora/svelte/nav";
	import type { KitParameters } from "$kit/kit-parameters";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import FrameDemo from "$kit/stand-ins/FrameDemo.svelte";
	import LookCompare from "$kit/handbuch/LookCompare.svelte";
	import type { KitTheme } from "$kit/handbuch/frame";
	import { FIELD_BRAND, FIELD_NAV, fieldUrl } from "../side-nav/demo-field-service-nav.js";

	const kit: KitParameters = {
		importLine: 'import { AppShell } from "@aurora/svelte/app-shell";',
		status: "unverified",
		purpose:
			"Frame an app: a top bar that stays, one navigation that becomes a bottom bar, drawer, rail or sidebar by the shell's width, and the main landmark.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/app-shell/AppShell.svelte",
		anatomy: [
			{ n: 1, label: "Skip link", selector: '[data-slot="app-shell-skip-link"]' },
			{ n: 2, label: "Top bar", selector: '[data-slot="app-shell-topbar"]' },
			{ n: 3, label: "Navigation panel", selector: '[data-slot="app-shell-nav-panel"]' },
			{ n: 4, label: "Main", selector: '[data-slot="app-shell-main"]' },
			{ n: 5, label: "Bottom bar", selector: '[data-slot="app-shell-bottom-bar"]' },
			{ n: 6, label: "Navigation foot", selector: '[data-slot="app-shell-nav-foot"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "The skip link first, then the navigation, the top bar, main and the bottom bar.", provenBy: "Keyboard" },
			{ keys: "Enter on the skip link", effect: "Moves focus to main.", provenBy: "Keyboard" },
			{ keys: "Enter / Space on More or the menu button", effect: "Opens the drawer and moves focus to the current link; Tab stays inside.", provenBy: "Phone" },
			{ keys: "Escape", effect: "Closes the drawer and returns focus to the button that opened it.", provenBy: "Phone" },
			{ keys: "Enter on Skip to navigation", effect: "Moves focus to the current link of the sidebar or rail.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "top bar", classes: "--au-app-shell-topbar-height (4.25rem over a sheet, else 3.5rem), sticky, never hides on scroll", guard: "app-shell.spec.ts" },
			{ size: "rail", classes: "--au-app-shell-rail-width (4rem; 6rem with labels) from a 40rem shell (railFrom)", guard: "app-shell.spec.ts" },
			{ size: "sidebar", classes: "--au-app-shell-sidebar-width (15rem) from a 75rem shell (sidebarFrom), pinned to the inline start", guard: "app-shell.spec.ts" },
			{ size: "drawer", classes: "min(20rem, 100% - 3.5rem), from the inline end with a bottom bar, else from the inline start", guard: "app-shell.spec.ts" },
		],
		tokens: [
			"--au-app-shell-topbar-height",
			"--au-app-shell-sidebar-width",
			"--au-app-shell-rail-width",
			"--au-bottom-nav-height",
			"--au-app-shell-nav-surface",
			"--au-app-shell-nav-edge",
			"--au-app-shell-nav-ink",
			"--au-app-shell-nav-ink-muted",
			"--au-app-shell-nav-hover-fill",
			"--au-app-shell-nav-press-fill",
			"--au-app-shell-nav-active-fill",
			"--au-app-shell-nav-active-ink",
			"--au-app-shell-nav-indicator",
			"--au-app-shell-nav-radius",
			"--au-app-shell-nav-focus-ring",
			"--au-app-shell-nav-subitem-height",
			"--au-app-shell-ground",
			"--au-page-ground",
			"--au-app-shell-bar-surface",
			"--au-app-shell-bar-min",
			"--au-app-shell-sheet-gap",
			"--au-app-shell-tone-corner",
			"--au-app-shell-edge-fade",
			"--au-app-shell-brand-width",
			"--au-app-shell-command-width",
			"--au-app-shell-safe-top",
			"--au-app-shell-safe-start",
			"--au-app-shell-safe-end",
			"--au-pinned-fade",
			"--au-page-max",
			"--au-page-pad",
			"--au-app-shell-main-surface",
			"--au-app-shell-z-sticky",
			"--au-app-shell-z-bar",
			"--au-app-shell-z-drawer",
			"--au-app-shell-z-skip",
			"--au-overlay-scrim",
			"--au-overlay-scrim-filter",
		],
		related: ["Components/Page frames/SideNav", "Components/Page frames/BottomNav", "Components/Status & identity/BrandMark"],
		guards: [
			"packages/svelte/src/lib/components/ui/app-shell/app-shell.test.ts",
			"packages/svelte/src/lib/components/ui/app-shell/app-shell.client.test.ts",
			"apps/docs/tests/kit/app-shell.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	const BOTTOM = ["dashboard", "jobs", "schedule"];

	/** Four top-level links without children, for navigation="top". */
	const TOP_NAV: NavItem[] = [
		{ id: "dashboard", label: "Dashboard", href: "/", match: "exact" as const },
		{ id: "jobs", label: "Jobs", href: "/jobs" },
		{ id: "schedule", label: "Schedule", href: "/schedule" },
		{ id: "invoices", label: "Invoices", href: "/invoices" },
		{ id: "help", label: "Help", href: "/help", placement: "footer" as const },
		// The top bar shows words alone; the phone's bottom bar draws the icons.
	].map((item) => ({ ...item, icon: FIELD_NAV.find((other) => other.id === item.id)?.icon }));

	/** The knobs of the stories that ask how the frame looks: the page it holds and a second brand. */
	const PAGE_KNOBS = {
		page: { control: "inline-radio", options: ["list", "record"] },
		brand: { control: "inline-radio", options: ["aurora", "green"] },
	};
	const PAGE_ARGS = { page: "list", brand: "aurora" };

	const NAV_MARKS = [
		{ value: "tint", note: "A soft brand surface, the same object in every form." },
		{ value: "ink", note: "A neutral surface; the colour is in the icon alone." },
		{ value: "bar", note: "No surface: a short line at the edge." },
	] as const;
	const FRAMES = [
		{ value: "sheet", note: "The page is a sheet on the app's ground. On a phone it is blend." },
		{ value: "tone", note: "Bars and panel are one frame, the page is a step off it with a round corner." },
		{ value: "blend", note: "The bars are the page's own edge; only the side panel is a surface." },
	] as const;
	const ACTION_LOOKS = [
		{ value: "tint", note: "Present, but not the loudest thing on the page." },
		{ value: "raised", note: "The primary button's own light, lifted out of the bar." },
		{ value: "seated", note: "The same light, inside the bar." },
	] as const;
	const BAR_TITLES = [
		{ value: "scrolled", note: "Once the heading has gone under the bar." },
		{ value: "never", note: "The bar keeps the brand; the page has its heading." },
		{ value: "always", note: "Also at rest, where it stands above the heading." },
	] as const;
	const BACK_IN_BAR = [
		{ value: "never", note: "The way back stays in the page, above its title." },
		{ value: "scrolled", note: "An arrow before the title, once the heading has gone under the bar." },
	] as const;
	const BACK_KNOBS = {
		backInBar: { control: "inline-radio", options: ["never", "scrolled"] },
		way: { control: "inline-radio", options: ["back", "trail", "untitled"] },
		bottomBar: { control: "boolean" },
		scoped: { control: "boolean" },
		longTitle: { control: "boolean" },
		navigation: { control: "inline-radio", options: ["auto", "sidebar", "drawer", "top"] },
		scroll: { control: "inline-radio", options: ["document", "main"] },
	};
	const PAGE_ANCHORS = [
		{ value: "rail", note: "Near the navigation, and a list docks its key figures beside its rows." },
		{ value: "anchored", note: "Near the navigation; the free room gathers at the end." },
		{ value: "centred", note: "The column stands in the middle of the free room." },
	] as const;
	/** Only a very wide window has room to give away: the question is where the page stands in it. */
	const ULTRAWIDE = { label: "Ultra-wide, 3440 px, drawn from edge to edge", width: 3440, height: 1440, whole: true };
	const PHONE = { label: "Phone, 390 px", width: 390, height: 760 };
	const TABLET = { label: "Tablet, 900 px, with the rail", width: 900, height: 620 };
	const DESKTOP = { label: "Desktop, 1200 px", width: 1200, height: 620 };
	/** The same screens a little way down the page, where the bars meet running content. */
	const PHONE_SCROLLED = { ...PHONE, label: "Phone, 390 px, scrolled", args: { scrolled: true } };
	const DESKTOP_SCROLLED = { ...DESKTOP, label: "Desktop, 1200 px, scrolled", args: { scrolled: true } };
	const SCROLLED_KNOB = { scrolled: { control: "boolean" } };
	const BAR_TITLE_KNOB = { titleInBar: { control: "inline-radio", options: ["scrolled", "never", "always", "phone"] } };
	const PAGE_ANCHOR_KNOB = { pageAnchor: { control: "inline-radio", options: ["rail", "anchored", "centred"] } };
	/** The record page pins its own action on the bar: the centre action gives way. */
	const PHONE_PINNED = { ...PHONE, label: "Phone, 390 px, the page pins its own action", args: { page: "record", pinned: true } };
	const PINNED_KNOB = { pinned: { control: "boolean", if: { arg: "page", eq: "record" } } };

	const { Story } = defineMeta({
		title: "Components/Page frames/AppShell",
		component: AppShell,
		tags: ["status:unverified"],
		parameters: { kit, layout: "fullscreen" },
		argTypes: {
			navigation: { control: "inline-radio", options: ["auto", "sidebar", "drawer", "top"] },
			scroll: { control: "inline-radio", options: ["document", "main"] },
			// Named as a string: read from the prop, the type is a list, and a length from the URL would be dropped.
			sidebarFrom: { control: "text", type: "string" },
			railFrom: { control: "text", type: "string" },
			pending: { control: "boolean" },
			navMark: { control: "inline-radio", options: ["tint", "ink", "bar"] },
			subitemHeight: { control: "text", type: "string" },
			frame: { control: "inline-radio", options: ["sheet", "tone", "blend"] },
			actionLook: { control: "inline-radio", options: ["tint", "raised", "seated"] },
		} as never,
		args: { items: FIELD_NAV, navigation: "auto", scroll: "document", sidebarFrom: "xl", railFrom: "sm", pending: false, navMark: "tint", subitemHeight: "compact", frame: "sheet", actionLook: "tint" } as never,
	});
</script>

<script lang="ts">
	/** Each story keeps its own page, so a link moves the current item. */
	const pages = $state<Record<string, URL>>({});
	const pageOf = (key: string, start: string) => pages[key] ?? fieldUrl(start);
	const follow = (key: string) => (e: MouseEvent) => {
		const a = (e.target as Element).closest("a[href]");
		const href = a?.getAttribute("href");
		if (!href || e.defaultPrevented || /^https?:/.test(href) || href.startsWith("#")) return;
		e.preventDefault();
		pages[key] = fieldUrl(href);
	};
	/** The page an address shows: "/new" is the form over its list, a record is a page of its own. */
	const under = (url: URL) => url.pathname.replace(/\/new$/, "");
	let saved = $state(false);
	const edges = $state({ theme: document.documentElement.classList.contains("dark") ? "Dark" : "Light", frame: "sheet" as AppShellFrame, themeColor: "top", banner: "off" });
	const setEdgeTheme = (theme: string) => {
		edges.theme = theme;
		document.documentElement.classList.toggle("dark", theme === "Dark");
	};
</script>

<!-- In the docs page each shell sits in its own scrolling box (a fixed bar stays inside a transformed box); the story itself is the whole page. -->
{#snippet box(viewMode: string, width: number, body: import("svelte").Snippet)}
	{#if viewMode === "docs"}
		<div
			data-shell-box
			class="overflow-auto rounded-xl outline outline-1 outline-(--au-edge-hairline)"
			style="inline-size: {width}px; max-inline-size: 100%; block-size: 36rem; transform: translateZ(0)"
		>
			<AuroraRoot brand={FIELD_BRAND}>{@render body()}</AuroraRoot>
		</div>
	{:else}
		<AuroraRoot brand={FIELD_BRAND}>{@render body()}</AuroraRoot>
	{/if}
{/snippet}

{#snippet jobs(title: string, field: boolean)}
	<h2 class="text-xl font-semibold text-(--au-ink-1)">{title}</h2>
	{#if field}
		<label class="flex flex-col gap-1 text-sm text-(--au-ink-2) sm:max-w-80">
			Find a job
			<Input data-stand-in-field type="search" name="job" autocomplete="off" />
		</label>
	{/if}
	<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-3">
		{#each Array.from({ length: 30 }, (_, i) => i + 1) as n (n)}
			<div class="rounded-xl bg-(--au-surface-raised) p-4 text-sm text-(--au-ink-2) shadow-(--au-elev-1)">
				<p class="font-medium text-(--au-ink-1)">Job {1040 + n}</p>
				<p>Boiler service, unit {n}. A made-up job of the field-service sample.</p>
			</div>
		{/each}
	</div>
{/snippet}

<!-- An app's own page frame: it reads the names the root lifts for it (styles/surfaces-chrome.css) and centres itself. -->
{#snippet standIn(title: string, field = true)}
	<div data-page-shell data-width="list" data-stand-in class="mx-auto flex max-w-(--page-max,1200px) flex-col gap-4 px-(--page-pad,1rem) py-6">
		{@render jobs(title, field)}
	</div>
{/snippet}

{#snippet newJob()}
	<Button size="icon" aria-label="New job"><Plus /></Button>
{/snippet}

{#snippet search(s: AppShellSlotState & { iconOnly: boolean })}
	{#if s.iconOnly}
		<Button size="icon" variant="ghost" aria-label="Search"><Search /></Button>
	{:else}
		<Button variant="outline" class="w-full max-w-[36rem] justify-start text-(--au-ink-3)"><Search /><span class="truncate">Search jobs, customers</span></Button>
	{/if}
{/snippet}

{#snippet bell(s: AppShellSlotState)}
	<Button size="icon" variant="ghost" aria-label="Notifications"><Bell /></Button>
	{#if s.actionsMax >= 2}
		<Button size="icon" variant="ghost" aria-label="Filters"><SlidersHorizontal /></Button>
	{/if}
{/snippet}

{#snippet me()}
	<Button size="icon" variant="ghost" aria-label="Account: Robin Example">
		<span class="grid size-8 place-items-center rounded-full bg-(--au-primary-tint) text-xs font-semibold text-(--au-primary-on-tint)">RE</span>
	</Button>
{/snippet}

{#snippet year()}
	<Button variant="ghost" class="px-3 text-(--au-ink-2) tabular-nums" aria-label="Year 2026, change">2026<ChevronDown /></Button>
{/snippet}

<!-- A long name stands in an element of its own, which ends in dots where the bar is narrow. -->
{#snippet client()}
	<Button variant="ghost" class="px-3 text-(--au-ink-2)" aria-label="Client Northern Harbour Holdings, change"><span class="truncate">Northern Harbour Holdings</span><ChevronDown /></Button>
{/snippet}

<!-- A page without a year: the slot renders nothing and takes no room. -->
{#snippet noScope()}{/snippet}

{#snippet foot(s: AppShellSlotState)}
	{#if s.layout === "rail"}
		<Button size="icon" variant="ghost" aria-label="Preferences"><SlidersHorizontal /></Button>
	{:else}
		<Button variant="ghost" data-nav-row><SlidersHorizontal />Preferences</Button>
	{/if}
{/snippet}

{#snippet depot(s: AppShellSlotState)}
	{#if s.layout !== "rail"}<p class="text-xs text-(--au-ink-3)">North depot</p>{/if}
{/snippet}

{#snippet app(key: string, start: string, opts: { scroll?: "document" | "main"; pending?: boolean; field?: boolean; shell?: boolean } = {})}
	<AppShell
		items={FIELD_NAV}
		bottomItems={BOTTOM}
		url={pageOf(key, start)}
		scroll={opts.scroll}
		pending={opts.pending}
		onclick={follow(key)}
		action={newJob}
		command={search}
		actions={bell}
		account={me}
		navFoot={foot}
		workspace={depot}
	>
		{#if opts.shell}
			<PageShell><div class="flex flex-col gap-4">{@render jobs("Open jobs", opts.field ?? true)}</div></PageShell>
		{:else}
			{@render standIn("Open jobs", opts.field ?? true)}
		{/if}
	</AppShell>
{/snippet}

<Story name="Playground" exportName="Playground" argTypes={{ bottomBar: { type: "boolean", table: { disable: true } }, bottomCells: { control: "inline-radio", options: ["equal", "fit"] } } as never} args={{ bottomBar: true, bottomCells: "equal" } as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{#snippet body()}
			<AppShell
				items={FIELD_NAV}
				bottomItems={a.bottomBar === false ? undefined : BOTTOM}
				url={pageOf("playground", "/jobs/open")}
				navigation={a.navigation as never}
				sidebarFrom={a.sidebarFrom as string}
				railFrom={a.railFrom as string}
				scroll={a.scroll as never}
				pending={a.pending as boolean}
				navMark={a.navMark as never}
				subitemHeight={a.subitemHeight as string}
				frame={a.frame as never}
				actionLook={a.actionLook as never}
				bottomCells={a.bottomCells as never}
				onclick={follow("playground")}
				action={newJob}
				command={search}
				actions={bell}
				account={me}
				navFoot={foot}
			>
				{@render standIn("Open jobs")}
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("overview", "/jobs/open")}{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<!-- ── How the frame looks: one story per question, and all its options side by side ── -->

{#snippet demo(a: Record<string, unknown>, theme: unknown, look: Partial<AppShellProps>)}
	<FrameDemo
		items={FIELD_NAV}
		logo={FIELD_BRAND}
		page={a.page as "list" | "record"}
		brand={a.brand as "aurora" | "green"}
		theme={String(theme)}
		scrolled={a.scrolled === true}
		pinned={a.pinned === true}
		way={a.way as "trail" | "back" | "untitled" | undefined}
		longTitle={a.longTitle === true}
		{look}
	/>
{/snippet}

<Story name="Nav mark" exportName="NavMark" argTypes={PAGE_KNOBS as never} args={PAGE_ARGS as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{@render demo(a, ctx.globals.theme, { navMark: a.navMark as never })}
	{/snippet}
</Story>

<Story name="Nav mark compared" exportName="NavMarkCompared" tags={["!dev"]} argTypes={PAGE_KNOBS as never} args={PAGE_ARGS as never} parameters={{ layout: "padded" }}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		<LookCompare
			storyId={ctx.id.replace(/-compared$/, "")}
			arg="navMark"
			options={NAV_MARKS}
			screens={[PHONE, TABLET, DESKTOP]}
			args={{ page: String(a.page), brand: String(a.brand) }}
			theme={ctx.globals.theme as KitTheme}
			ask={ctx.viewMode === "docs"}
		/>
	{/snippet}
</Story>

<!-- The pair of the change of the defaults: the frame as it comes, and the same app with the four values that bring the former look back. -->
<Story name="As it comes" exportName="AsItComes" argTypes={{ ...PAGE_KNOBS, ...SCROLLED_KNOB } as never} args={{ ...PAGE_ARGS, scrolled: false } as never}>
	{#snippet template(args, ctx)}
		{@render demo(args as Record<string, unknown>, ctx.globals.theme, {})}
	{/snippet}
</Story>

<Story name="Former look" exportName="FormerLook" argTypes={{ ...PAGE_KNOBS, ...SCROLLED_KNOB } as never} args={{ ...PAGE_ARGS, scrolled: false } as never}>
	{#snippet template(args, ctx)}
		{@render demo(args as Record<string, unknown>, ctx.globals.theme, { frame: "blend", actionLook: "raised", pageAnchor: "centred", topbarAlign: "column" })}
	{/snippet}
</Story>

<!-- Main scrolls in all three, so the values differ in the frame alone. -->
<Story name="Frame" exportName="Frame" argTypes={{ ...PAGE_KNOBS, ...SCROLLED_KNOB } as never} args={{ ...PAGE_ARGS, scrolled: false } as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{@render demo(a, ctx.globals.theme, { frame: a.frame as never, scroll: "main" })}
	{/snippet}
</Story>

<Story name="Frame compared" exportName="FrameCompared" tags={["!dev"]} argTypes={PAGE_KNOBS as never} args={PAGE_ARGS as never} parameters={{ layout: "padded" }}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		<LookCompare
			storyId={ctx.id.replace(/-compared$/, "")}
			arg="frame"
			options={FRAMES}
			screens={[DESKTOP, DESKTOP_SCROLLED, PHONE_SCROLLED]}
			args={{ page: String(a.page), brand: String(a.brand) }}
			theme={ctx.globals.theme as KitTheme}
			ask={ctx.viewMode === "docs"}
		/>
	{/snippet}
</Story>

{#snippet offline()}
	<Banner tone="warn">You are offline. Changes are kept and sent when the connection returns.</Banner>
{/snippet}

{#snippet pick(label: string, names: string[], value: string, onValueChange: (v: string) => void)}
	<div class="flex flex-col gap-1 text-sm text-(--au-ink-2)">
		{label}
		<SegmentedControl aria-label={label} options={names.map((name) => ({ value: name, label: name }))} {value} {onValueChange} />
	</div>
{/snippet}

<!-- For a phone: the story as a page of its own, with the switches an app would have elsewhere. -->
<Story name="Screen edges" exportName="ScreenEdges" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}
			<AppShell
				items={FIELD_NAV}
				bottomItems={BOTTOM}
				url={pageOf("edges", "/jobs")}
				onclick={follow("edges")}
				action={newJob}
				command={search}
				actions={bell}
				account={me}
				frame={edges.frame}
				themeColor={edges.themeColor}
				banner={edges.banner === "on" ? offline : undefined}
			>
				<PageShell width="form">
					<div class="flex flex-col gap-6 pb-6">
						<PageHeader title="Screen edges" />
						{@render pick("Theme", ["Light", "Dark"], edges.theme, setEdgeTheme)}
						{@render pick("Frame", ["sheet", "tone", "blend"], edges.frame, (v) => (edges.frame = v as AppShellFrame))}
						{@render pick("Theme colour", ["top", "ground", "none"], edges.themeColor, (v) => (edges.themeColor = v))}
						{@render pick("Banner", ["off", "on"], edges.banner, (v) => (edges.banner = v))}
						{@render jobs("Open jobs", false)}
						<label class="flex flex-col gap-1 text-sm text-(--au-ink-2)">Note at the page's end<Input name="note" autocomplete="off" /></label>
					</div>
				</PageShell>
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 390, body)}
	{/snippet}
</Story>

<!-- The bottom bar shows in a window under 40rem: open this one phone-wide. -->
<Story name="Centre action" exportName="CentreAction" argTypes={{ ...PAGE_KNOBS, ...PINNED_KNOB } as never} args={{ ...PAGE_ARGS, pinned: false } as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{@render demo(a, ctx.globals.theme, { actionLook: a.actionLook as never })}
	{/snippet}
</Story>

<Story name="Centre action compared" exportName="CentreActionCompared" tags={["!dev"]} argTypes={PAGE_KNOBS as never} args={PAGE_ARGS as never} parameters={{ layout: "padded" }}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		<LookCompare
			storyId={ctx.id.replace(/-compared$/, "")}
			arg="actionLook"
			options={ACTION_LOOKS}
			screens={[PHONE, PHONE_PINNED]}
			args={{ page: String(a.page), brand: String(a.brand) }}
			theme={ctx.globals.theme as KitTheme}
			ask={ctx.viewMode === "docs"}
		/>
	{/snippet}
</Story>

<!-- One quiet control at the bar's start says what the pages are about; the title stands before it once the bar shows one. -->
<Story name="Scope" exportName="Scope" argTypes={{ bottomBar: { type: "boolean" }, navigation: { control: "inline-radio", options: ["auto", "drawer", "sidebar", "top"] }, page: { control: "inline-radio", options: ["jobs", "settings", "long", "form"] }, titleInBar: { control: "inline-radio", options: ["scrolled", "never", "always", "phone"] }, about: { control: "inline-radio", options: ["year", "client"] }, commandFieldFrom: { control: "inline-radio", options: ["tablet", "wide"] } } as never} args={{ bottomBar: true, commandFieldFrom: "tablet", navigation: "auto", page: "jobs", titleInBar: "scrolled", about: "year" } as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{#snippet body()}
			<AppShell
				items={FIELD_NAV}
				bottomItems={a.bottomBar === false ? undefined : BOTTOM}
				url={pageOf("scope", "/jobs/open")}
				navigation={a.navigation as never}
				titleInBar={a.titleInBar as never}
				commandFieldFrom={a.commandFieldFrom as string}
				onclick={follow("scope")}
				action={newJob}
				scope={a.page === "settings" ? noScope : a.about === "client" ? client : year}
				command={search}
				actions={bell}
				account={me}
			>
				<PageShell width={a.page === "form" ? "form" : undefined}>
					<PageHeader title={a.page === "settings" ? "Settings" : a.page === "long" ? "Jobs of every technician this week" : "Jobs"} />
					<div class="flex flex-col gap-4">{@render jobs("Open", false)}</div>
				</PageShell>
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Bar title" exportName="BarTitle" argTypes={{ ...PAGE_KNOBS, ...SCROLLED_KNOB, ...BAR_TITLE_KNOB } as never} args={{ ...PAGE_ARGS, page: "record", scrolled: true, titleInBar: "scrolled" } as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{@render demo(a, ctx.globals.theme, { titleInBar: a.titleInBar as never })}
	{/snippet}
</Story>

<!-- The overview starts with its figures and leaves its name to the bar; the other pages draw theirs. A link in the navigation goes from one to the other. -->
<Story
	name="Title in bar"
	exportName="TitleInBar"
	argTypes={{ ...BAR_TITLE_KNOB, navigation: { control: "inline-radio", options: ["auto", "drawer", "sidebar", "top"] }, about: { control: "inline-radio", options: ["none", "empty", "year", "client"] }, longTitle: { control: "boolean" }, way: { control: "boolean" }, trail: { control: "boolean" }, backInBar: { control: "inline-radio", options: ["never", "scrolled"] }, extras: { control: "boolean" }, bottomBar: { type: "boolean" } } as never}
	args={{ titleInBar: "scrolled", navigation: "auto", scroll: "document", about: "none", longTitle: false, way: false, trail: false, backInBar: "never", extras: false, bottomBar: true } as never}
>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{@const url = pageOf("title-in-bar", "/")}
		{#snippet body()}
			<AppShell
				items={FIELD_NAV}
				bottomItems={a.bottomBar === false ? undefined : BOTTOM}
				{url}
				navigation={a.navigation as never}
				scroll={a.scroll as never}
				titleInBar={a.titleInBar as never}
				backInBar={a.backInBar as never}
				onclick={follow("title-in-bar")}
				action={newJob}
				scope={a.about === "client" ? client : a.about === "year" ? year : a.about === "empty" ? noScope : undefined}
				command={search}
				actions={bell}
				account={me}
			>
				{#if url.pathname === "/"}
					<PageShell>
						<PageHeader
							title={a.longTitle === true ? "Overview of every depot and every technician on duty this week" : "Overview"}
							titlePlacement="bar"
							back={a.way === true ? { href: "/jobs/open", label: "Jobs" } : undefined}
							breadcrumbs={a.trail === true ? [{ label: "Depots", href: "/jobs/open" }, { label: "North", href: "/jobs/open" }, { label: "Overview" }] : undefined}
							actions={a.extras === true ? overviewAction : undefined}
						/>
						<div class="flex flex-col gap-4" data-testid="content">
							<dl class="m-0 grid grid-cols-2 gap-3">
								{#each [["Jobs today", "12"], ["Overdue", "3"]] as [label, count] (label)}
									<div class="rounded-xl bg-(--au-surface-raised) p-4 shadow-(--au-elev-1)">
										<dt class="text-sm text-(--au-ink-2)">{label}</dt>
										<dd class="m-0 text-2xl font-semibold tabular-nums text-(--au-ink-1)">{count}</dd>
									</div>
								{/each}
							</dl>
							{@render jobs("Next visits", false)}
						</div>
					</PageShell>
				{:else}
					<PageShell>
						<PageHeader title="Jobs" />
						<div class="flex flex-col gap-4">{@render jobs("Open", false)}</div>
					</PageShell>
				{/if}
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

{#snippet overviewAction()}<Button><Plus />New job</Button>{/snippet}

<Story name="Bar title compared" exportName="BarTitleCompared" tags={["!dev"]} argTypes={PAGE_KNOBS as never} args={{ ...PAGE_ARGS, page: "record" } as never} parameters={{ layout: "padded" }}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		<LookCompare
			storyId={ctx.id.replace(/-compared$/, "")}
			arg="titleInBar"
			options={BAR_TITLES}
			screens={[PHONE_SCROLLED, { ...PHONE, label: "Phone, 390 px, at rest" }, DESKTOP_SCROLLED]}
			args={{ page: String(a.page), brand: String(a.brand), scrolled: false }}
			theme={ctx.globals.theme as KitTheme}
			ask={ctx.viewMode === "docs"}
		/>
	{/snippet}
</Story>

<Story
	name="Back in bar"
	exportName="BackInBar"
	argTypes={{ brand: PAGE_KNOBS.brand, ...SCROLLED_KNOB, ...BAR_TITLE_KNOB, ...BACK_KNOBS } as never}
	args={{ page: "record", brand: "aurora", scrolled: true, titleInBar: "scrolled", backInBar: "scrolled", way: "back", bottomBar: true, scoped: false, longTitle: false, navigation: "auto", scroll: "document" } as never}
>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{@render demo(a, ctx.globals.theme, {
			titleInBar: a.titleInBar as never,
			backInBar: a.backInBar as never,
			navigation: a.navigation as never,
			scroll: a.scroll as never,
			scope: a.scoped === true ? client : undefined,
			...(a.bottomBar === false ? { bottomItems: undefined } : {}),
		})}
	{/snippet}
</Story>

<Story name="Back in bar compared" exportName="BackInBarCompared" tags={["!dev"]} argTypes={{ brand: PAGE_KNOBS.brand } as never} args={{ brand: "aurora" } as never} parameters={{ layout: "padded" }}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		<LookCompare
			storyId={ctx.id.replace(/-compared$/, "")}
			arg="backInBar"
			options={BACK_IN_BAR}
			screens={[PHONE_SCROLLED, DESKTOP_SCROLLED]}
			args={{ brand: String(a.brand), scrolled: false }}
			theme={ctx.globals.theme as KitTheme}
			ask={ctx.viewMode === "docs"}
		/>
	{/snippet}
</Story>

<!-- The values part only where the window is much wider than the page: open this one at 3440 px. -->
<Story name="Page anchor" exportName="PageAnchor" argTypes={{ brand: PAGE_KNOBS.brand, ...PAGE_ANCHOR_KNOB } as never} args={{ brand: "aurora", pageAnchor: "rail" } as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		<FrameDemo
			items={FIELD_NAV}
			logo={FIELD_BRAND}
			brand={a.brand as "aurora" | "green"}
			theme={String(ctx.globals.theme)}
			keyFigures
			look={{ pageAnchor: a.pageAnchor as never }}
		/>
	{/snippet}
</Story>

<Story name="Page anchor compared" exportName="PageAnchorCompared" tags={["!dev"]} argTypes={{ brand: PAGE_KNOBS.brand } as never} args={{ brand: "aurora" } as never} parameters={{ layout: "padded" }}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		<LookCompare
			storyId={ctx.id.replace(/-compared$/, "")}
			arg="pageAnchor"
			options={PAGE_ANCHORS}
			screens={[ULTRAWIDE]}
			args={{ brand: String(a.brand) }}
			theme={ctx.globals.theme as KitTheme}
			ask={ctx.viewMode === "docs"}
		/>
	{/snippet}
</Story>

<Story name="Phone" exportName="Phone" tags={["!dev"]}
	play={async ({ canvasElement, userEvent }) => {
		// Proven where the shell is phone-wide (the docs box, a 390 px window); wider, the bar is not shown.
		const root = canvasElement as HTMLElement;
		const more = root.querySelector<HTMLButtonElement>('[data-slot="bottom-nav"] [data-cell="more"]');
		if (!more || !more.checkVisibility()) return;
		await userEvent.click(more);
		const panel = root.querySelector<HTMLElement>('[data-slot="app-shell-nav-panel"]')!;
		await waitFor(() => expect(panel.getAttribute("role")).toBe("dialog"));
		await waitFor(() => expect(panel.contains(document.activeElement)).toBe(true));
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(document.activeElement).toBe(more));
	}}
>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("phone", "/jobs/open")}{/snippet}
		{@render box(ctx.viewMode, 390, body)}
	{/snippet}
</Story>

{#snippet crowded()}
	<Button size="icon" variant="ghost" aria-label="Notifications"><Bell /></Button>
	<Button size="icon" variant="ghost" aria-label="Filters"><SlidersHorizontal /></Button>
	<Button size="icon" variant="ghost" aria-label="New job"><Plus /></Button>
{/snippet}

{#snippet mini(key: string, good: boolean)}
	{#if good}
		<div class="h-[22rem] max-w-full overflow-auto rounded-xl" style="inline-size: 320px; transform: translateZ(0)">
			<AuroraRoot brand={FIELD_BRAND}><AppShell items={FIELD_NAV} bottomItems={BOTTOM} url={pageOf(key, "/jobs")} action={newJob} command={search} actions={bell} account={me}>
				<p class="p-4 text-sm text-(--au-ink-2)">Jobs</p>
			</AppShell></AuroraRoot>
		</div>
	{:else}
		<!-- A picture of the mistake, not a second shell: three actions crowd a 320 px top bar. -->
		<div class="flex h-14 max-w-full items-center gap-1 rounded-xl bg-(--au-surface-raised) px-4" style="inline-size: 320px">
			<span class="min-w-0 flex-1 truncate text-sm font-semibold text-(--au-ink-1)">Field service</span>
			{@render crowded()}
			{@render me()}
		</div>
	{/if}
{/snippet}

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The actions follow actionsMax: one at 320 px, the rest moves into the account menu, and New sits in the bar's centre."
			badWhy="Three actions forced into a 320 px top bar: the brand loses its room and New competes with the page's own buttons."
		>
			{#snippet good()}{@render mini("do", true)}{/snippet}
			{#snippet bad()}{@render mini("dont", false)}{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Tablet rail" exportName="Tablet" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("tablet", "/customers")}{/snippet}
		{@render box(ctx.viewMode, 900, body)}
	{/snippet}
</Story>

<Story name="Desktop sidebar" exportName="Desktop" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("desktop", "/jobs/open")}{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Sidebar from 64rem" exportName="SidebarFrom" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}
			<AppShell items={FIELD_NAV} bottomItems={BOTTOM} sidebarFrom="lg" url={pageOf("from", "/jobs/open")} onclick={follow("from")} action={newJob} command={search} account={me}>
				{@render standIn("Open jobs")}
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 1100, body)}
	{/snippet}
</Story>

<!-- A small tablet held upright keeps the phone's form: the bar leaves the page the whole width and the action under the thumb. -->
<Story name="Rail from 48rem" exportName="RailFrom" tags={["!dev"]} argTypes={{ pinned: { control: "inline-radio", options: ["none", "selection", "actions"] } } as never} args={{ railFrom: "md", pinned: "none" } as never}>
	{#snippet template(args, ctx)}
		{@const a = args as Record<string, unknown>}
		{#snippet body()}
			<AppShell items={FIELD_NAV} bottomItems={BOTTOM} navigation={a.navigation as never} railFrom={a.railFrom as string} sidebarFrom={a.sidebarFrom as string} url={pageOf("rail-from", "/jobs/open")} onclick={follow("rail-from")} action={newJob} command={search} account={me}>
				<PageShell>
					<div class="flex flex-col gap-4">{@render jobs("Open jobs", false)}</div>
				</PageShell>
				{#if a.pinned === "selection"}
					<SelectionBar placement="dock" count={3} commitLabel="Assign to a technician" oncommit={() => {}} onexit={() => {}} />
				{:else if a.pinned === "actions"}
					<StickyActionBar desktop="inset">
						{#snippet actions()}<Button>Save job</Button>{/snippet}
					</StickyActionBar>
				{/if}
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 700, body)}
	{/snippet}
</Story>

<Story name="Ultrawide" exportName="Ultrawide" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("ultrawide", "/jobs/open", { shell: true })}{/snippet}
		{@render box(ctx.viewMode, 2560, body)}
	{/snippet}
</Story>

<Story name="Scroll main" exportName="ScrollMain" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}
			<AppShell
				items={FIELD_NAV}
				bottomItems={BOTTOM}
				url={pageOf("scroll-main", "/jobs/open")}
				scroll="main"
				onclick={follow("scroll-main")}
				action={newJob}
				account={me}
			>
				{@render standIn("Edit job 1041", false)}
				<!-- Positioned text at the end of main: the scroller must hold it, or the document scrolls too. -->
				<p class="sr-only" data-scroll-end>End of job 1041.</p>
				<!-- One pair of buttons: a phone's foot, and from md the end of the page. -->
				<StickyActionBar desktop="static" class="[--au-page-pad:var(--page-pad,1rem)] md:mx-auto md:max-w-(--page-max,1200px) md:px-(--page-pad,1rem) md:pb-6">
					{#snippet actions()}
						<Button variant="outline">Cancel</Button>
						<Button onclick={() => (saved = true)}>{saved ? "Saved" : "Save job"}</Button>
					{/snippet}
				</StickyActionBar>
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 390, body)}
	{/snippet}
</Story>

<!-- Two routes, each with the list of its own: "New job" has an address and opens over the list. -->
<Story name="Same page" exportName="SamePage" tags={["!dev"]} argTypes={{ joined: { control: "boolean" } } as never} args={{ joined: true } as never}>
	{#snippet template(args, ctx)}
		{@const url = pageOf("same-page", "/jobs/open")}
		{@const close = () => (pages["same-page"] = fieldUrl("/jobs/open"))}
		{#snippet openForm()}
			<Button size="icon" href="/jobs/open/new" aria-label="New job"><Plus /></Button>
		{/snippet}
		{#snippet body()}
			<AppShell
				items={FIELD_NAV}
				bottomItems={BOTTOM}
				{url}
				scroll="main"
				samePage={(args as { joined?: boolean }).joined === false ? undefined : (from, to) => under(from) === under(to)}
				onclick={follow("same-page")}
				actions={openForm}
				account={me}
			>
				{#key url.pathname}{@render standIn("Open jobs", false)}{/key}
			</AppShell>
			<Dialog.Root bind:open={() => url.pathname.endsWith("/new"), (open) => { if (!open) close(); }}>
				<Dialog.Content>
					<Dialog.Header>
						<Dialog.Title>New job</Dialog.Title>
						<Dialog.Description>The list behind it stands where it stood.</Dialog.Description>
					</Dialog.Header>
					<label class="flex flex-col gap-1 text-sm text-(--au-ink-2)">Unit<Input name="unit" autocomplete="off" /></label>
					<Dialog.Footer>
						<Button variant="outline" onclick={close}>Cancel</Button>
						<Button onclick={close}>Save job</Button>
					</Dialog.Footer>
				</Dialog.Content>
			</Dialog.Root>
		{/snippet}
		{@render box(ctx.viewMode, 390, body)}
	{/snippet}
</Story>

<Story name="A line in the bar's place" exportName="BarLine" tags={["!dev"]} argTypes={{ scroll: { control: "inline-radio", options: ["document", "main"] } }} args={{ scroll: "main" } as never}>
	{#snippet template(args, ctx)}
		{#snippet body()}
			<AppShell
				items={FIELD_NAV}
				bottomItems={BOTTOM}
				url={pageOf("bar-line", "/invoices")}
				scroll={(args as { scroll?: string }).scroll as never}
				onclick={follow("bar-line")}
				action={newJob}
				command={search}
				account={me}
			>
				<div class="mx-auto flex max-w-300 flex-col px-4 pb-6">
					<!-- The line and what scrolls away with the page: the count is not in the pinned box. -->
					<div
						use:stuck
						data-takes-bar
						class="sticky top-(--au-app-shell-inset-top) z-30 -mx-4 flex min-h-14 items-center gap-1 px-4 chrome-pinned pinned-fade-below"
					>
						<h1 class="m-0 min-w-0 flex-1 truncate text-title-s font-semibold text-ink-900">Invoices</h1>
						<Button size="icon" variant="ghost" aria-label="Sort invoices"><ArrowUpDown /></Button>
						<Button size="icon" variant="ghost" aria-label="Filter invoices" class="-me-2.5"><SlidersHorizontal /></Button>
					</div>
					<p class="m-0 mb-4 text-meta text-ink-500">30 invoices, 4 of them open</p>
					<ul class="m-0 flex list-none flex-col gap-3 p-0">
						{#each Array.from({ length: 30 }, (_, i) => i + 1) as n (n)}
							<li class="rounded-xl bg-(--au-surface-raised) p-4 text-sm text-(--au-ink-2) shadow-(--au-elev-1)">Invoice {2040 + n}, boiler service</li>
						{/each}
					</ul>
				</div>
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 390, body)}
	{/snippet}
</Story>

<Story name="Selection dock" exportName="SelectionDock" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}
			<AppShell items={FIELD_NAV} bottomItems={BOTTOM} url={pageOf("dock", "/jobs/open")} onclick={follow("dock")} action={newJob} account={me} navFoot={foot}>
				{@render standIn("Open jobs", false)}
				<SelectionBar placement="dock" count={3} commitLabel="Assign to a technician" oncommit={() => {}} onexit={() => {}} />
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 390, body)}
	{/snippet}
</Story>

<Story name="Banner and notice" exportName="BannerNotice" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}
			<AppShell items={FIELD_NAV} bottomItems={BOTTOM} url={pageOf("banner", "/")} onclick={follow("banner")} action={newJob} account={me}>
				{#snippet banner()}
					<Banner tone="warn">You are offline. Changes are kept and sent when the connection returns.</Banner>
				{/snippet}
				{#snippet notice()}
					<div class="rounded-lg bg-(--au-info-tint) px-4 py-3 text-sm text-(--au-info-on-tint)">A new version of the schedule view is available.</div>
				{/snippet}
				{@render standIn("Dashboard")}
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Top navigation" exportName="TopNavigation" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}
			<AppShell items={TOP_NAV} navigation="top" url={pageOf("top", "/schedule")} onclick={follow("top")} command={search} account={me}>
				{@render standIn("Schedule")}
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Top navigation with a bottom bar" exportName="TopNavigationBottom" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}
			<!-- The links sit in the top bar from 40rem; on a phone the bottom bar takes their place. -->
			<AppShell items={TOP_NAV} navigation="top" bottomItems={BOTTOM} url={pageOf("top-bottom", "/schedule")} onclick={follow("top-bottom")} command={search} account={me}>
				{@render standIn("Schedule")}
			</AppShell>
		{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}<div dir="rtl">{@render app("rtl", "/invoices")}</div>{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]} globals={{ theme: "Dark" }}>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("dark", "/jobs/open")}{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Pending" exportName="Pending" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("pending", "/schedule", { pending: true })}{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" tags={["!dev"]}
	play={async ({ canvasElement, userEvent }) => {
		const root = canvasElement as HTMLElement;
		(document.activeElement as HTMLElement | null)?.blur();
		await userEvent.tab();
		const skip = root.querySelector<HTMLAnchorElement>('[data-slot="app-shell-skip-link"]')!;
		await expect(document.activeElement).toBe(skip);
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(document.activeElement).toBe(root.querySelector('[data-slot="app-shell-main"]')));
		const toNav = root.querySelector<HTMLAnchorElement>('[data-slot="app-shell-skip-link"][data-target="nav"]')!;
		if (!toNav.checkVisibility()) return;
		toNav.focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-current"));
	}}
>
	{#snippet template(_args, ctx)}
		{#snippet body()}{@render app("keyboard", "/")}{/snippet}
		{@render box(ctx.viewMode, 1280, body)}
	{/snippet}
</Story>
