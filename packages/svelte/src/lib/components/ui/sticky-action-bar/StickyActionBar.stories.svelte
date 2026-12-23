<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { StickyActionBar } from "./index.js";
	import { Button } from "../button/index.js";
	import Check from "@lucide/svelte/icons/check";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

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
				"classes": "hidden, inset (clears the sidebar) or static (an inline toolbar row, from md or from a later staticFrom)",
				"guard": "StickyActionBar.test.ts"
			}
		],
		"tokens": [
			"--tabbar-h",
			"--fab-overhang",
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

	const { Story } = defineMeta({
		title: "Components/Page frames/StickyActionBar",
		component: StickyActionBar,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

{#snippet commit()}
	<!-- The bar's composition: the count and the commit share a line while
	     they fit and wrap onto two when they do not (320, 200 % text); the
	     commit never grows past the bar and wraps its own label instead. -->
	<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
		<span class="text-meta whitespace-nowrap text-ink-700">3 ausgewählt</span>
		<Button variant="success" class="max-w-full max-md:grow"><Check />Als bezahlt markieren</Button>
	</div>
{/snippet}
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
				<StickyActionBar {desktop} class="md:border-b md:border-hairline md:bg-card md:px-4 md:py-3">
					{@render commit()}
				</StickyActionBar>
			{/if}
			<div class="flex flex-col gap-2 p-4 pb-24 {desktop === 'static' ? 'md:pb-4' : ''}">
				{#each Array.from({ length: 12 }, (_, i) => i + 1) as n (n)}
					<div class="text-body rounded-control bg-card px-3 py-2.5 text-ink-700 shadow-elev-1">Mitglied {n} · Beitrag 2026 offen</div>
				{/each}
			</div>
			{#if desktop !== "static"}
				<StickyActionBar {desktop}>{@render commit()}</StickyActionBar>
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
						<StickyActionBar desktop="static" staticFrom="@64rem" reserve>
							<Button variant="success" class="w-full max-w-full"><Check />Als bezahlt markieren</Button>
						</StickyActionBar>
					</div>
				</div>
			</div>
		</div>
	</div>
{/snippet}
{#snippet overview()}{@render page()}{/snippet}
{#snippet anatomy()}
	<!-- In flow and narrower than the page, so its pin has room beside it. -->
	<StickyActionBar desktop="static" class="static max-w-sm">
		{@render commit()}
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
