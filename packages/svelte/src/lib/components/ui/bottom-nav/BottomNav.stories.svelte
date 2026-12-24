<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import Plus from "@lucide/svelte/icons/plus";
	import { BottomNav, type BottomNavActionVariant, type BottomNavCells } from "@aurora/svelte/bottom-nav";
	import { Button } from "@aurora/svelte/button";
	import type { NavMark } from "@aurora/svelte/nav";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FIELD_NAV, FIELD_NAV_EDGES, fieldUrl, LONG_WORD_NAV, PORTAL_NAV } from "../side-nav/demo-field-service-nav.js";

	const kit: KitParameters = {
		importLine: 'import { BottomNav } from "@aurora/svelte/bottom-nav";',
		status: "unverified",
		purpose:
			"Show an app's main navigation on a phone as a bar of two to five cells, with an optional centre action and a More button for the rest.",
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
			{ size: "bar", classes: "--au-bottom-nav-height (3.5rem) plus the bottom safe area; cells 56 px tall and, from 19rem up, at least 48 px wide", guard: "bottom-nav.spec.ts" },
			{ size: "action", classes: "actionLook tint (default): 3.25rem, its icon on the line of the others; raised: 3.5rem, 20 px above the bar; seated: 3.5rem by 2.5rem, inside it. Centred in its own column", guard: "bottom-nav.spec.ts" },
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
	/** Labels too long for a cell of a 320 px phone, and the same with a short word for the bar. */
	const LONG: Record<string, { label: string; shortLabel: string }> = {
		jobs: { label: "Repair jobs and visits", shortLabel: "Jobs" },
		schedule: { label: "Technician schedule", shortLabel: "Schedule" },
	};
	const LONG_NAV = FIELD_NAV.map((it) => (LONG[it.id] ? { ...it, label: LONG[it.id]!.label } : it));
	const SHORT_NAV = FIELD_NAV.map((it) => ({ ...it, ...LONG[it.id] }));
	const ACTION_LOOKS = ["tint", "raised", "seated"] as const;
	/** A form of your own: the hooks win over every look. */
	const CUSTOM_ACTION =
		"--au-bottom-nav-action-size: 2.75rem; --au-bottom-nav-action-lift: 0px; --au-bottom-nav-action-radius: var(--au-radius-control); --au-bottom-nav-action-fill: var(--au-ink-1); --au-bottom-nav-action-ink: var(--au-surface); --au-bottom-nav-action-elevation: none";

	const { Story } = defineMeta({
		title: "Components/Page frames/BottomNav",
		component: BottomNav,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			actionLook: { control: "inline-radio", options: ACTION_LOOKS },
			navMark: { control: "inline-radio", options: NAV_MARKS },
		} as never,
		args: { items: FIELD_NAV, bottomItems: BOTTOM, actionLook: "tint", navMark: "tint" } as never,
	});
</script>

<script lang="ts">
	interface BarOptions {
		items?: typeof FIELD_NAV;
		bottom?: string[];
		withAction?: boolean;
		navMark?: NavMark;
		actionLook?: BottomNavActionVariant;
		/** The action with its word. */
		labelled?: boolean;
		cells?: BottomNavCells;
		/** Hooks set on the frame around the bar. */
		hooks?: string;
	}
	/** Each story keeps its own page, so a tap on a cell moves the current cell. */
	const pages = $state<Record<string, URL>>({});
	const pageOf = (key: string, start: string) => pages[key] ?? fieldUrl(start);
	/** What a stage measures: a window narrower than its bar leaves it less, and the caption says so. */
	const drawn = $state<Record<string, number>>({});
	let moreOpen = $state(false);
	const follow = (key: string) => (e: MouseEvent) => {
		const a = (e.target as Element).closest("a[href]");
		const href = a?.getAttribute("href");
		if (!href || e.defaultPrevented) return;
		e.preventDefault();
		pages[key] = fieldUrl(href);
	};
	const LONG_WORDS = LONG_WORD_NAV.slice(0, 3).map((item) => item.id);
	/** A distinct landmark name per bar, so a story with several passes the landmark-unique rule. */
	const labelOf = (key: string) => `Main (${key})`;
</script>

{#snippet newJob()}
	<Button size="icon" aria-label="New job"><Plus /></Button>
{/snippet}

{#snippet submit()}
	<Button><Plus />Submit</Button>
{/snippet}

{#snippet bar(key: string, start: string, width: number, opts: BarOptions = {})}
	<div
		data-bar-frame={key}
		data-width={width}
		bind:clientWidth={drawn[key]}
		class="max-w-full overflow-hidden rounded-xl bg-(--au-surface)"
		style="inline-size: {width}px; {opts.hooks ?? ''}"
	>
		<div class="h-16"></div>
		<BottomNav
			aria-label={labelOf(key)}
			items={opts.items ?? FIELD_NAV}
			bottomItems={opts.bottom ?? BOTTOM}
			url={pageOf(key, start)}
			onclick={follow(key)}
			navMark={opts.navMark}
			actionLook={opts.actionLook}
			actionContent={opts.labelled ? "label" : undefined}
			cells={opts.cells}
			action={opts.withAction === false ? undefined : opts.labelled ? submit : newJob}
		/>
	</div>
{/snippet}

{#snippet figure(caption: string, key: string, start: string, width: number, opts: BarOptions = {})}
	<figure class="m-0 flex min-w-0 max-w-full flex-col gap-1.5">
		{@render bar(key, start, width, opts)}
		<figcaption class="text-meta text-ink-500">{caption}{#if drawn[key] && drawn[key] < width}{` (drawn at ${drawn[key]} px)`}{/if}</figcaption>
	</figure>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		{@const a = args as Record<string, unknown>}
		<div class="w-[390px] max-w-full overflow-hidden rounded-xl bg-(--au-surface)">
			<div class="h-24"></div>
			<BottomNav
				items={FIELD_NAV}
				bottomItems={BOTTOM}
				url={pageOf("playground", "/jobs/open")}
				onclick={follow("playground")}
				navMark={a.navMark as NavMark}
				actionLook={a.actionLook as BottomNavActionVariant}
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

<Story name="Two places" exportName="TwoPlaces" tags={["!dev"]}>
	{#snippet template()}
		<!-- An area with two places: two equal cells, no More. -->
		<div class="flex flex-wrap items-start gap-6">
			{#each [320, 390, 600] as width (width)}
				{@render figure(`Two places at ${width} px`, `two-${width}`, "/", width, {
					items: FIELD_NAV.slice(0, 2),
					bottom: FIELD_NAV.slice(0, 2).map((item) => item.id),
					withAction: false,
				})}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Action with its word" exportName="LabelledAction" tags={["!dev"]}>
	{#snippet template()}
		<!-- Two places and one task, for people who come twice a year: the word beside the plus. -->
		<div class="flex flex-wrap items-start gap-6">
			{#each [320, 390, 600, 280, 195] as width (width)}
				{@render figure(`actionContent="label" at ${width} px`, `word-${width}`, "/", width, {
					items: PORTAL_NAV,
					bottom: ["overview", "expenses"],
					navMark: "ink",
					labelled: true,
				})}
			{/each}
			{@render figure('The same in actionLook="tint"', "word-tint", "/expenses", 390, {
				items: PORTAL_NAV,
				bottom: ["overview", "expenses"],
				navMark: "ink",
				actionLook: "tint",
				labelled: true,
			})}
			{@render figure("Beside four cells the icon stands alone", "word-full", "/jobs", 390, { labelled: true })}
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongWords" tags={["!dev"]}>
	{#snippet template()}
		<!-- A cell takes the room its word needs from the shorter ones; where that is not enough the action gives way. -->
		<div class="flex flex-wrap items-start gap-6">
			{#each ACTION_LOOKS as look (look)}
				{@render figure(`320 px, cells="fit", actionLook="${look}"`, `need-${look}`, "/subscriptions", 320, { items: LONG_WORD_NAV, bottom: LONG_WORDS, cells: "fit", actionLook: look })}
			{/each}
			{@render figure('440 px, cells="fit": every word fits, so the cells are equal', "need-440", "/subscriptions", 440, { items: LONG_WORD_NAV, bottom: LONG_WORDS, cells: "fit" })}
			{@render figure('320 px, cells="fit", without an action', "need-plain", "/", 320, { items: LONG_WORD_NAV, bottom: LONG_WORDS, cells: "fit", withAction: false })}
			{@render figure('320 px, cells="equal", the default: the long word is cut', "need-equal", "/", 320, { items: LONG_WORD_NAV, bottom: LONG_WORDS, cells: "equal" })}
		</div>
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

<Story name="Short labels" exportName="ShortLabels" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{@render figure("320 px, the labels alone: two are cut", "labels-long", "/jobs", 320, { items: LONG_NAV })}
			{@render figure("The same with shortLabel", "labels-short", "/jobs", 320, { items: SHORT_NAV })}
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

<Story name="Action looks" exportName="ActionLooks" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each ACTION_LOOKS as look (look)}
				{@render figure(`actionLook="${look}"`, `look-${look}`, "/jobs", 390, { actionLook: look })}
			{/each}
			{@render figure("A form of your own, through the hooks", "look-custom", "/jobs", 390, { hooks: CUSTOM_ACTION })}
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
