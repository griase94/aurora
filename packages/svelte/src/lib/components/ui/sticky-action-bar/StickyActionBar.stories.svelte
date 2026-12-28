<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { StickyActionBar } from "./index.js";
	import { Button } from "../button/index.js";
	import Check from "@lucide/svelte/icons/check";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import LookCompare from "$kit/handbuch/LookCompare.svelte";
	import type { KitTheme } from "$kit/handbuch/frame";
	import { AppShell } from "../app-shell/index.js";
	import { AuroraRoot } from "../aurora-root/index.js";
	import { PageShell } from "../page-shell/index.js";
	import { FIELD_BRAND, FIELD_NAV, fieldUrl } from "../side-nav/demo-field-service-nav.js";

	const IMPORT_LINE = 'import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";';

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/sticky-action-bar",
		importLine: IMPORT_LINE,
		"status": "stable",
		"purpose": "The route's action bar above the phone's tab bar: opaque pinned chrome, on the keyboard while it is open, the content fading into it while it runs beneath.",
		"lineage": "kit-original",
		"source": "packages/svelte/src/lib/components/ui/sticky-action-bar/StickyActionBar.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "The bar: offsets from the shell tokens",
				"selector": "[data-slot=\"sticky-action-bar\"]"
			},
			{
				"n": 2,
				"label": "children beside actions: a count or a short status, at the start",
				"selector": "[data-slot=\"sticky-action-bar-note\"]"
			},
			{
				"n": 3,
				"label": "actions: the whole width on a phone, as wide as their words at the end from 34rem of the bar",
				"selector": "[data-slot=\"sticky-action-bar-actions\"]"
			}
		],
		"keymap": [
			{
				"keys": "Tab",
				"effect": "Reaches the bar's actions after the page content.",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "phone",
				"classes": "fixed above --tabbar-h, pb clears --fab-overhang",
				"guard": "StickyActionBar.test.ts"
			},
			{
				"size": "desktop",
				"classes": "hidden, inset (starts beside the sidebar) or static (an inline toolbar row, from md or from a later staticFrom)",
				"guard": "StickyActionBar.test.ts"
			}
		],
		"tokens": [
			"--tabbar-h",
			"--fab-overhang",
			"--au-app-shell-inset-start",
			"--au-page-pad",
			"--au-page-room-start",
			"--au-page-room-end",
			"--sidebar-w",
			"--sidebar-w-collapsed",
			"--kb-inset",
			"--card",
			"--au-pinned-fade"
		],
		"related": [
			"Components/Page frames/FormFooter",
			"Components/Actions/SelectionBar"
		],
		"guards": [
			"packages/svelte/src/lib/components/ui/sticky-action-bar/StickyActionBar.test.ts"
		],
		"knownIssues": [],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "The tab bar's glass instead of a 95 % fill; rides on the iOS keyboard (visualViewport, --kb-inset) instead of hiding behind it; --elev-3 and a hairline only while content continues under it.",
				"ref": "StickyActionBar.svelte, edges.ts"
			},
			{
				"date": "2026-12-15",
				"ruling": "Pinned chrome is opaque: --card with no blur, no hairline and no shadow; the content fades into the bar over --au-pinned-fade while it runs beneath.",
				"ref": "StickyActionBar.svelte, styles/surfaces-chrome.css"
			}
		]
	};

	/** Links without children, for the shell with its navigation in the top bar. */
	const TOP_NAV = FIELD_NAV.map(({ children: _, ...item }) => item);

	const GUTTERS = [
		{ value: "page", note: "The bar takes the page column's gutter: its last action ends where the content ends." },
		{ value: "fixed", note: "A gutter of 1rem at every width, as it was." },
	] as const;
	const ENDS = [
		{ value: "column", note: "The actions end where the page's content ends, at every width." },
		{ value: "window", note: "The actions end at the window's edge, as it was: far from the content on a wide screen." },
	] as const;
	/** With the rail and with the sidebar; drawn whole, because the question is where the bar starts and ends. */
	const TABLET = { label: "Tablet, 820 px, beside the rail", width: 820, height: 620, whole: true };
	const DESKTOP = { label: "Desktop, 1280 px, beside the sidebar", width: 1280, height: 720, whole: true };
	const WIDE = { label: "Wide, 1920 px, a page of 75rem", width: 1920, height: 720, whole: true };

	const { Story } = defineMeta({
		title: "Components/Page frames/StickyActionBar",
		component: StickyActionBar,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

<!-- The bar lays the two out: they share a line while they fit and take two when they do not (320, 200 % text). -->
{#snippet count()}3 ausgewählt{/snippet}
{#snippet commit()}<Button variant="success"><Check />Als bezahlt markieren</Button>{/snippet}
{#snippet page(desktop: "hidden" | "inset" | "static" = "inset")}
	<!-- A phone-height page: the frame contains the fixed bar (contain), the
	     list scrolls in its own scroller under it, so the bar reads that
	     scroller and is raised while rows continue under it. The frame's
	     hairline is drawn above the bar, so the bar never crosses it. There is
	     no tab bar in a docs frame, so its offsets are zero here. -->
	<!-- No app sidebar in a docs frame: its offset would leave a blank band. -->
	<div class="relative isolate h-[32rem] overflow-hidden rounded-surface bg-background shadow-elev-1 [contain:layout_paint] [--sidebar-w:0px] [--sidebar-w-collapsed:0px] [--tabbar-h:0px] [--fab-overhang:0px] after:pointer-events-none after:absolute after:inset-0 after:z-50 after:rounded-[inherit] after:shadow-elev-0">
		<div class="h-full overflow-y-auto">
			{#if desktop === "static"}
				<!-- static: from md the same actions are the page's toolbar row. -->
				<StickyActionBar {desktop} actions={commit} class="md:border-b md:border-hairline md:bg-card md:px-4 md:py-3">
					{@render count()}
				</StickyActionBar>
			{/if}
			<div class="flex flex-col gap-2 p-4 pb-24 {desktop === 'static' ? 'md:pb-4' : ''}">
				{#each Array.from({ length: 12 }, (_, i) => i + 1) as n (n)}
					<div class="text-body rounded-control bg-card px-3 py-2.5 text-ink-700 shadow-elev-1">Mitglied {n} · Beitrag 2026 offen</div>
				{/each}
			</div>
			{#if desktop !== "static"}
				<StickyActionBar {desktop} actions={commit}>{@render count()}</StickyActionBar>
			{/if}
		</div>
	</div>
{/snippet}
{#snippet besideContent()}
	<!-- The page's own container decides: from 64rem it has a side column and
	     the bar stands in it; narrower, the bar is pinned to the frame's foot.
	     The frame plays the window, as in the page above; the page keeps the
	     list width in it, so a very wide window leaves room, not long rows. -->
	<div data-testid="beside-frame" class="relative isolate h-[32rem] overflow-hidden rounded-surface bg-background shadow-elev-1 [contain:layout_paint] [--sidebar-w:0px] [--sidebar-w-collapsed:0px] [--tabbar-h:0px] [--fab-overhang:0px] after:pointer-events-none after:absolute after:inset-0 after:z-[var(--au-overlay-layer,50)] after:rounded-[inherit] after:shadow-elev-0">
		<div class="h-full overflow-y-auto">
			<div data-testid="beside-page" class="@container mx-auto max-w-[75rem]">
				<div class="grid items-start gap-4 p-4 wrap-anywhere @[64rem]:grid-cols-[minmax(0,1fr)_18rem]">
					<div data-testid="beside-main" class="flex min-w-0 flex-col gap-2">
						{#each Array.from({ length: 12 }, (_, i) => i + 1) as n (n)}
							<div class="text-body rounded-control bg-card px-3 py-2.5 text-ink-700 shadow-elev-1">Position {n} · Musterartikel</div>
						{/each}
					</div>
					<div data-testid="beside-side" class="flex min-w-0 flex-col gap-3">
						<div class="text-body rounded-control bg-card px-3 py-2.5 text-ink-700 shadow-elev-1">Rechnung Muster 1 · offen</div>
						<StickyActionBar desktop="static" staticFrom="@64rem" reserve actions={commit} />
					</div>
				</div>
			</div>
		</div>
	</div>
{/snippet}
{#snippet visitStatus()}14 of 14 steps done{/snippet}
{#snippet visitActions()}
	<Button variant="outline">Reschedule</Button>
	<Button>Complete visit</Button>
{/snippet}
{#snippet visitCommit()}<Button>Complete visit</Button>{/snippet}
{#snippet overview()}{@render page()}{/snippet}
{#snippet anatomy()}
	<!-- In flow and narrower than the page, so its pin has room beside it. -->
	<StickyActionBar desktop="static" actions={commit} class="static max-w-sm">
		{@render count()}
	</StickyActionBar>
{/snippet}
{#snippet dodont()}
	<DoDont
		goodWhy="One bar, the page's commit, offsets from the shell tokens."
		badWhy="A hand-built fixed bar with its own 56px offset: it drifts from the tab bar the day the tab bar changes."
	>
		{#snippet good()}<code class="text-meta">&lt;StickyActionBar&gt;…&lt;/StickyActionBar&gt;</code>{/snippet}
		{#snippet bad()}<code class="text-meta">class="fixed bottom-[56px] …"</code>{/snippet}
	</DoDont>
{/snippet}

<Story name="Playground" exportName="Playground">
	<!-- No extra inset on a phone: the frame stands for the phone's own width. -->
	{#snippet template()}<div class="sm:p-4">{@render page()}</div>{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 sm:p-4 md:grid-cols-2">
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">Content runs under it: the rows fade into the opaque bar</figcaption>{@render page()}</figure>
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">desktop="static": from md the same actions are the toolbar row at the top</figcaption>{@render page("static")}</figure>
		</div>
	{/snippet}
</Story>

<Story name="Beside the content" exportName="BesideContent">
	{#snippet template()}<div class="sm:p-4">{@render besideContent()}</div>{/snippet}
</Story>

<!-- The bar's own width decides, whatever the window: 543 px is the last width of the phone form, 544 px (34rem) the first of the other. -->
<Story name="By its own width" exportName="ByWidth">
	{#snippet template()}
		<div class="flex flex-col gap-6 p-4">
			{#each [320, 400, 543, 544, 700] as width (width)}
				<figure class="m-0 flex flex-col gap-2">
					<figcaption class="text-meta text-ink-500">{width} px</figcaption>
					<div class="w-fit max-w-full rounded-surface bg-card p-4 shadow-elev-1">
						<div data-testid="own-{width}" class="flex flex-col gap-4" style="inline-size: {width}px; max-inline-size: 100%">
							<StickyActionBar desktop="static" inFlow actions={visitCommit} />
							<StickyActionBar desktop="static" inFlow actions={visitActions} children={visitStatus} />
						</div>
					</div>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

{#snippet visitNav()}
	<ul class="flex flex-col gap-1 text-sm text-(--au-ink-2)">
		{#each ["Steps", "Parts", "Photos"] as part (part)}<li class="rounded-control px-3 py-2">{part}</li>{/each}
	</ul>
{/snippet}

{#snippet visitAside()}
	<div data-testid="shell-aside" class="rounded-surface bg-(--au-surface-raised) p-4 text-sm text-(--au-ink-2) shadow-(--au-elev-1)">
		<p class="font-semibold text-(--au-ink-1)">Customer</p>
		<p class="mt-1">Imani Rookwood, ground floor</p>
	</div>
{/snippet}

<!-- A whole page in the shell: the shell says where its navigation ends, and the bar starts there. -->
<Story
	name="App shell"
	exportName="InAppShell"
	parameters={{ layout: "fullscreen" }}
	argTypes={{
		desktop: { control: "inline-radio", options: ["inset", "hidden", "static"] },
		staticFrom: { control: "inline-radio", options: ["md", "45rem", "60rem", "64rem"], if: { arg: "desktop", eq: "static" } },
		navigation: { control: "inline-radio", options: ["auto", "sidebar", "top"] },
		sidebarFrom: { control: "inline-radio", options: ["lg", "xl"] },
		collapsed: { control: "boolean" },
		page: { control: "inline-radio", options: ["form", "list", "wide", "full"] },
		anchor: { control: "inline-radio", options: ["auto", "centred", "anchored"], description: "Where the column stands; auto is the shell's own choice." },
		gutter: { control: "inline-radio", options: ["page", "fixed"] },
		ends: { control: "inline-radio", options: ["column", "window"] },
		beside: { control: "inline-radio", options: ["none", "aside", "nav", "both"], description: "What stands beside the content: a side pane, a local navigation." },
		status: { control: "boolean", description: "A line at the start of the bar." },
		scroll: { control: "inline-radio", options: ["document", "main"] },
		frame: { control: "inline-radio", options: ["sheet", "tone", "blend"] },
	} as never}
	args={{ desktop: "inset", staticFrom: "md", navigation: "auto", sidebarFrom: "xl", collapsed: false, page: "list", anchor: "auto", gutter: "page", ends: "column", beside: "none", status: false, scroll: "document", frame: "sheet" } as never}
>
	{#snippet template(args)}
		{@const a = args as Record<string, unknown>}
		<AuroraRoot brand={FIELD_BRAND} locale="en" currency="EUR">
			<AppShell items={a.navigation === "top" ? TOP_NAV : FIELD_NAV} bottomItems={["dashboard", "jobs", "schedule"]} url={fieldUrl("/jobs/open")} navigation={a.navigation as never} sidebarFrom={a.sidebarFrom as string} sidebarCollapsed={a.collapsed as boolean} pageAnchor={(a.anchor === "auto" ? undefined : a.anchor) as never} frame={a.frame as never} scroll={a.scroll as never}>
				<PageShell width={a.page as never} nav={a.beside === "nav" || a.beside === "both" ? visitNav : undefined} aside={a.beside === "aside" || a.beside === "both" ? visitAside : undefined}>
					<h1 class="text-xl font-semibold text-(--au-ink-1)">Boiler service, unit 4</h1>
					<div data-testid="shell-content" class="mt-4 flex flex-col gap-3">
						{#each Array.from({ length: 14 }, (_, i) => i + 1) as n (n)}
							<div class="flex justify-between gap-4 rounded-surface bg-(--au-surface-raised) p-4 text-sm text-(--au-ink-2) shadow-(--au-elev-1)">
								<span>Step {n} of the visit</span><span>done</span>
							</div>
						{/each}
					</div>
					<!-- A URL's args take no "@": the container widths are named without it here. -->
					<StickyActionBar desktop={a.desktop as never} staticFrom={a.desktop !== "static" ? undefined : a.staticFrom === "md" ? "md" : (`@${a.staticFrom}` as never)} reserve class={[a.gutter === "fixed" && "[--au-page-pad:1rem]", a.ends === "window" && "[--au-page-room-start:0px] [--au-page-room-end:0px]"].filter(Boolean).join(" ")} actions={visitActions} children={a.status ? visitStatus : undefined} />
				</PageShell>
			</AppShell>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="App shell compared" exportName="InAppShellCompared" tags={["!dev"]} parameters={{ layout: "padded" }}>
	{#snippet template(_args, ctx)}
		<div class="flex flex-col gap-10">
			<LookCompare
				storyId={ctx.id.replace(/-compared$/, "")}
				arg="gutter"
				options={GUTTERS}
				screens={[TABLET, DESKTOP]}
				theme={ctx.globals.theme as KitTheme}
				ask={ctx.viewMode === "docs"}
			/>
			<LookCompare
				storyId={ctx.id.replace(/-compared$/, "")}
				arg="ends"
				options={ENDS}
				screens={[WIDE]}
				theme={ctx.globals.theme as KitTheme}
				ask={ctx.viewMode === "docs"}
			/>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		await userEvent.tab();
		const commit = canvas.getByRole("button", { name: "Als bezahlt markieren" });
		if (document.activeElement !== commit) throw new Error("Tab did not reach the bar's action");
	}}
>
	{#snippet template()}
		<StickyActionBar desktop="static"><Button variant="success">Als bezahlt markieren</Button></StickyActionBar>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render overview()}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}{@render anatomy()}{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}{@render dodont()}{/snippet}
</Story>
