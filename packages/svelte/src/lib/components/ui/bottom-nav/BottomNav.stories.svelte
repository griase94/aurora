<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import Plus from "@lucide/svelte/icons/plus";
	import { BottomNav } from "@aurora/svelte/bottom-nav";
	import { Button } from "@aurora/svelte/button";
	import type { NavMark } from "@aurora/svelte/nav";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FIELD_NAV, FIELD_NAV_EDGES, fieldUrl } from "../side-nav/demo-field-service-nav.js";

	const kit: KitParameters = {
		importLine: 'import { BottomNav } from "@aurora/svelte/bottom-nav";',
		status: "unverified",
		purpose:
			"Show an app's main navigation on a phone as a bar of three to five equal cells, with an optional centre action and a More button for the rest.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/bottom-nav/BottomNav.svelte",
		anatomy: [
			{ n: 1, label: "Navigation", selector: '[data-slot="bottom-nav"]' },
			{ n: 2, label: "Cell", selector: '[data-slot="bottom-nav-cell"]' },
			{ n: 3, label: "Icon", selector: '[data-slot="bottom-nav-icon"]' },
			{ n: 4, label: "Label", selector: '[data-slot="bottom-nav-label"]' },
			{ n: 5, label: "Badge", selector: '[data-slot="bottom-nav-badge"]' },
			{ n: 6, label: "Centre action", selector: '[data-slot="bottom-nav-action"]' },
			{ n: 7, label: "Line (navMark bar)", selector: '[data-slot="bottom-nav-indicator"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves through the cells from the start, the centre action in the middle, More last.", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Follows a cell's link; on the page's own cell it scrolls the page to the top.", provenBy: "Keyboard" },
			{ keys: "Enter / Space on More", effect: "Calls onMore; aria-expanded follows moreOpen.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "bar", classes: "--au-bottom-nav-height (3.5rem) plus the bottom safe area; cells at least 48 px wide and 56 px tall", guard: "bottom-nav.spec.ts" },
			{ size: "action", classes: "raised by default: --au-bottom-nav-action-size (3.625rem), lifted a third of its size above the bar (--au-bottom-nav-action-lift), centred in its own column", guard: "bottom-nav.spec.ts" },
		],
		tokens: [
			"--au-bottom-nav-height",
			"--au-bottom-nav-action-size",
			"--au-bottom-nav-action-fill",
			"--au-bottom-nav-action-ink",
			"--au-bottom-nav-action-radius",
			"--au-bottom-nav-action-elevation",
			"--au-bottom-nav-action-lift",
			"--au-app-shell-nav-surface",
			"--au-app-shell-nav-ink",
			"--au-app-shell-nav-ink-muted",
			"--au-app-shell-nav-hover-fill",
			"--au-app-shell-nav-press-fill",
			"--au-app-shell-nav-focus-ring",
			"--au-app-shell-nav-active-fill",
			"--au-app-shell-nav-active-ink",
			"--au-app-shell-nav-indicator",
			"--au-app-shell-nav-radius",
		],
		related: ["Components/Page frames/SideNav"],
		guards: [
			"packages/svelte/src/lib/components/ui/bottom-nav/bottom-nav.test.ts",
			"packages/svelte/src/lib/components/ui/bottom-nav/bottom-nav.client.test.ts",
			"apps/docs/tests/kit/bottom-nav.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	/** With a centre action the row holds four cells: three items and More. */
	const BOTTOM = ["dashboard", "jobs", "schedule"];
	const NAV_MARKS = ["tint", "ink", "bar"] as const;
	/** The action's forms: raised (the default) and two sizes inside the bar (lift 0, no ring). */
	const ACTION_SIZES = ["raised", "2.75rem in the bar", "3.25rem in the bar"] as const;
	const ACTION_STYLE: Record<string, string> = {
		raised: "",
		"2.75rem in the bar": "--au-bottom-nav-action-size: 2.75rem; --au-bottom-nav-action-lift: 0px; --au-bottom-nav-action-elevation: none",
		"3.25rem in the bar": "--au-bottom-nav-action-size: 3.25rem; --au-bottom-nav-action-lift: 0px; --au-bottom-nav-action-elevation: none",
	};

	const { Story } = defineMeta({
		title: "Components/Page frames/BottomNav",
		component: BottomNav,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			actionSize: { control: "inline-radio", options: ACTION_SIZES },
			navMark: { control: "inline-radio", options: NAV_MARKS },
		} as never,
		args: { items: FIELD_NAV, bottomItems: BOTTOM, actionSize: "raised", navMark: "tint" } as never,
	});
</script>

<script lang="ts">
	/** Each story keeps its own page, so a tap on a cell moves the current cell. */
	const pages = $state<Record<string, URL>>({});
	const pageOf = (key: string, start: string) => pages[key] ?? fieldUrl(start);
	let moreOpen = $state(false);
	const follow = (key: string) => (e: MouseEvent) => {
		const a = (e.target as Element).closest("a[href]");
		const href = a?.getAttribute("href");
		if (!href || e.defaultPrevented) return;
		e.preventDefault();
		pages[key] = fieldUrl(href);
	};
	/** A distinct landmark name per bar, so a story with several passes the landmark-unique rule. */
	const labelOf = (key: string) => `Main (${key})`;
</script>

{#snippet newJob()}
	<Button size="icon" variant="ghost" aria-label="New job"><Plus /></Button>
{/snippet}

{#snippet bar(key: string, start: string, width: number, opts: { items?: typeof FIELD_NAV; bottom?: string[]; withAction?: boolean; size?: string; navMark?: NavMark } = {})}
	<div
		data-bar-frame={key}
		data-width={width}
		class="max-w-full overflow-hidden rounded-xl bg-(--au-surface)"
		style="inline-size: {width}px; {opts.size ? ACTION_STYLE[opts.size] : ''}"
	>
		<div class="h-16"></div>
		<BottomNav
			aria-label={labelOf(key)}
			items={opts.items ?? FIELD_NAV}
			bottomItems={opts.bottom ?? BOTTOM}
			url={pageOf(key, start)}
			onclick={follow(key)}
			navMark={opts.navMark}
			action={opts.withAction === false ? undefined : newJob}
		/>
	</div>
{/snippet}

{#snippet figure(caption: string, key: string, start: string, width: number, opts: { items?: typeof FIELD_NAV; bottom?: string[]; withAction?: boolean; size?: string; navMark?: NavMark } = {})}
	<figure class="m-0 flex min-w-0 max-w-full flex-col gap-1.5">
		{@render bar(key, start, width, opts)}
		<figcaption class="text-meta text-ink-500">{caption}</figcaption>
	</figure>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		{@const a = args as Record<string, unknown>}
		<div class="w-[390px] max-w-full overflow-hidden rounded-xl bg-(--au-surface)" style={ACTION_STYLE[String(a.actionSize)] ?? ""}>
			<div class="h-24"></div>
			<BottomNav
				items={FIELD_NAV}
				bottomItems={BOTTOM}
				url={pageOf("playground", "/jobs/open")}
				onclick={follow("playground")}
				navMark={a.navMark as NavMark}
				{moreOpen}
				onMore={() => (moreOpen = !moreOpen)}
				action={newJob}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render bar("overview", "/jobs/open", 390)}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{@render figure("Current: the page is the cell's own", "current", "/schedule", 390)}
			{@render figure("Current through a child: /jobs/open marks Jobs", "child", "/jobs/open", 390)}
			{@render figure("More current: Reports lies behind More", "more", "/reports", 390)}
			{@render figure("Badges in several tones, a capped count, long labels at 320 px", "edges", "/inbox", 320, {
				items: FIELD_NAV_EDGES,
				bottom: ["inbox", "waiting", "complete", "failed"],
			})}
			{@render figure("Under 19rem: every label goes to screen readers at once", "narrow", "/schedule", 288)}
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" tags={["!dev"]}
	play={async ({ canvasElement, userEvent }) => {
		const root = canvasElement as HTMLElement;
		const nav = root.querySelector<HTMLElement>('[data-slot="bottom-nav"]')!;
		const stops = Array.from(nav.querySelectorAll<HTMLElement>('a[href], button'));
		stops[0].focus();
		const seen = [stops[0].getAttribute("data-cell") ?? "action"];
		for (let i = 1; i < stops.length; i++) {
			await userEvent.tab();
			seen.push(document.activeElement?.getAttribute("data-cell") ?? "action");
		}
		await expect(seen).toEqual(["dashboard", "jobs", "action", "schedule", "more"]);
		const more = nav.querySelector<HTMLButtonElement>('[data-cell="more"]')!;
		await expect(document.activeElement).toBe(more);
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(more.getAttribute("aria-expanded")).toBe("true"));
		await userEvent.keyboard(" ");
		await waitFor(() => expect(more.getAttribute("aria-expanded")).toBe("false"));
	}}
>
	{#snippet template()}
		<div class="w-[390px] max-w-full overflow-hidden rounded-xl bg-(--au-surface)">
			<BottomNav
				aria-label="Main (keyboard)"
				items={FIELD_NAV}
				bottomItems={BOTTOM}
				url={pageOf("keyboard", "/")}
				onclick={follow("keyboard")}
				{moreOpen}
				onMore={() => (moreOpen = !moreOpen)}
				action={newJob}
			/>
		</div>
	{/snippet}
</Story>

<Story name="No action" exportName="NoAction" tags={["!dev"]}>
	{#snippet template()}
		<!-- Five items and nothing else to reach: five equal cells, no More. -->
		{@render figure("Five cells share the width equally", "no-action", "/", 390, {
			items: FIELD_NAV.slice(0, 5),
			bottom: ["dashboard", "jobs", "schedule", "customers", "invoices"],
			withAction: false,
		})}
	{/snippet}
</Story>

<Story name="Nav marks" exportName="NavMarks" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each NAV_MARKS as mark (mark)}
				{@render figure(`navMark="${mark}"`, `mark-${mark}`, "/jobs/open", 390, { navMark: mark })}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The main destinations get a cell each and the rest sits behind More: every label fits its cell."
			badWhy="Two cells and an action: a bar this short reads as a toolbar, and the other pages have no way in."
		>
			{#snippet good()}{@render bar("do", "/jobs", 320)}{/snippet}
			{#snippet bad()}{@render bar("dont", "/", 320, { items: FIELD_NAV.slice(0, 2), bottom: ["dashboard", "jobs"] })}{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Centring" exportName="Centring" tags={["!dev"]}>
	{#snippet template()}
		<!-- The red line is the bar's centre, drawn by the story: the action's centre sits on it at every width. -->
		<div class="flex flex-col gap-6">
			{#each [320, 390, 430] as width (width)}
				<figure class="m-0 flex flex-col gap-1.5">
					<div class="relative max-w-full" style="inline-size: {width}px">
						{@render bar(`centring-${width}`, "/jobs", width)}
						<span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-(--au-critical-mark)"></span>
					</div>
					<figcaption class="text-meta text-ink-500">{width} px</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Action size" exportName="ActionSize" tags={["!dev"]}>
	{#snippet template(args)}
		{@const size = String((args as Record<string, unknown>).actionSize ?? "raised")}
		<!-- The actionSize control sets the action's size, lift and elevation tokens on the frame. -->
		<div class="flex flex-wrap items-start gap-6">
			{#each [320, 390, 430] as width (width)}
				{@render figure(`${width} px, action ${size}`, `size-${width}`, "/jobs", width, { size })}
			{/each}
		</div>
		<!-- Every value of the actionSize control at one width, so the raised action and the two in-bar sizes can be compared side by side. -->
		<div class="mt-6 flex flex-wrap items-start gap-6">
			{#each ACTION_SIZES as value (value)}
				{@render figure(`390 px, action ${value}`, `compare-${value}`, "/jobs", 390, { size: value })}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template(args)}
		<!-- Mirrored: the first cell at the right, badges on the icon's top left, the mark (a pill, or the line of navMark="bar") on the current cell. -->
		<div dir="rtl">
			{@render bar("rtl", "/invoices", 390, { navMark: (args as Record<string, unknown>).navMark as NavMark })}
		</div>
	{/snippet}
</Story>

<Story name="Zoom 200%" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		<!-- A 390 px screen zoomed to 200 % (WCAG 1.4.4, 1.4.10): the bar is 195 CSS px wide, so the labels leave together. -->
		<div style="zoom: 2">
			{@render bar("zoom", "/jobs", 195)}
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]} globals={{ theme: "Dark" }}>
	{#snippet template()}
		{@render bar("dark", "/invoices", 390)}
	{/snippet}
</Story>
