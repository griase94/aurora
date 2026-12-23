<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor, within } from "storybook/test";
	import { Tabs, tabPanelId, tabId, type TabsVariant } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const VARIANTS = ["underline", "segmented"] as const;

	/** A segmented strip switches between two or three views of one list; four labelled sections are the underline's job. */
	const VIEW_TABS = [
		{ id: "offen", label: "Offen", count: 3 },
		{ id: "erledigt", label: "Erledigt" },
		{ id: "alle", label: "Alle" },
	];

	const MEMBER_TABS = [
		{ id: "stammdaten", label: "Stammdaten" },
		{ id: "beitraege", label: "Beiträge", count: 4 },
		{ id: "auslagen", label: "Auslagen", count: 2 },
		{ id: "verlauf", label: "Verlauf" },
	];

	/** Without counts, so a play finds each tab by its label alone. */
	const RTL_TABS = [
		{ id: "stammdaten", label: "Stammdaten" },
		{ id: "auftraege", label: "Aufträge" },
		{ id: "beitraege", label: "Beiträge" },
		{ id: "auslagen", label: "Auslagen" },
		{ id: "verlauf", label: "Verlauf" },
	];

	type TabItem = { id: string; label: string; count?: number };

	/**
	 * A strip is only half the pattern: the caller renders the panel with
	 * `tabPanelId`, and the active tab's `aria-controls` points at it, so every
	 * specimen has one.
	 *
	 * Each specimen also gets its own ids. The All variants matrix renders every
	 * cell twice (Light and Dark) and the States row once per state, so strips
	 * built from the same four ids would all point at one panel. The prefix
	 * changes ids only, never a label.
	 */
	let specimenSeq = 0;
	function scoped(tabs: readonly TabItem[], active: string): { tabs: TabItem[]; active: string; label: string } {
		specimenSeq += 1;
		const prefix = `s${specimenSeq}-`;
		return {
			tabs: tabs.map((t) => ({ ...t, id: prefix + t.id })),
			active: prefix + active,
			label: tabs.find((t) => t.id === active)?.label ?? active,
		};
	}

	const IMPORT_LINE = 'import { Tabs } from "@aurora/svelte/tabs";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Switch between contents — navigation, never a value choice.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/tabs/Tabs.svelte",
		anatomy: [
			{ n: 1, label: "Strip — the tablist", selector: '[data-slot="tabs"]' },
			{ n: 2, label: "Underline frame (underline only)", selector: '[data-slot="tabs-underline"]' },
		],
		keymap: [
			{ keys: "→ / ←", effect: "Next / previous tab, mirrored right to left. Button tabs activate along the way, link tabs only take focus. With a modifier key the arrow is the browser's.", provenBy: "Keyboard" },
			{ keys: "Home / End", effect: "First or last tab.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "ONE stop for the strip — the active tab holds it.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "underline", classes: "min-h-11 md:min-h-10, px-3, 2px underline", guard: "tabs.test.ts" },
			{ size: "segmented", classes: "the SegmentedControl md track: min-h-11 md:min-h-10; chip + hit-area (44 under a coarse pointer)", guard: "tabs.test.ts" },
		],
		tokens: ["--border", "--segment-track", "--segment-track-edge", "--card", "--selection", "--foreground", "--primary", "--ink-500", "--ink-900", "--ring"],
		related: ["Components/Choice/SegmentedControl", "Components/Status & identity/CountBadge", "Components/Choice/FilterChips"],
		guards: ["packages/svelte/src/lib/components/ui/tabs/tabs.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-08-14",
				ruling:
					"Six anatomies become one. Three indicator techniques, three activation models, and of three levels of correctness exactly one had the full keyboard; four wore role=tab with none at all, and the Projekte strip used aria-pressed, which announces six toggle buttons instead of a tablist.",
			},
			{
				date: "2026-09-02",
				ruling:
					"flex-1 pushed the fourth tab past the 375 edge, because a flex child never falls below its min-content width: px-2 below sm plus scroll-x-quiet on the track — the TRACK scrolls, never the page.",
			},
			{
				date: "2026-10-25",
				ruling:
					"Focus is the inset pink outline (focus-ring-inset). The 50 % ring measured 2.37:1 on white and 2.65:1 on the Dark card, under 3:1, and the scroll track clipped its bottom edge; an outline drawn inside the tab cannot be clipped.",
			},
			{
				date: "2026-11-02",
				ruling:
					"View-tabs overflow: the arrow keys rest the strip on the focused tab, clear of the fades and chevrons (the browser's own focus scroll left it under an edge fade); a strip with no selected tab still fades and gets its chevrons; a label wider than the strip can show ends in an ellipsis; a leading fragment wider than a syllable stays a cut label instead of an empty well.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/Tabs",
		component: Tabs,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			variant: { control: "inline-radio", options: VARIANTS, description: "TabsVariant" },
			"aria-label": { control: "text", description: "Names the tablist: „Mitglied-Reiter“, not „Reiter“." },
		},
		args: { variant: "underline", "aria-label": "Mitglied-Reiter", tabs: MEMBER_TABS },
	});
</script>

<script lang="ts">
	let current = $state("beitraege");
	let keyboardCurrent = $state("beitraege");
</script>

{#snippet strip(tabs: readonly TabItem[], active: string, ariaLabel: string, variant: TabsVariant = "underline")}
	{@const s = scoped(tabs, active)}
	<Tabs {variant} tabs={s.tabs} value={s.active} aria-label={ariaLabel} />
	<div id={tabPanelId(s.active)} role="tabpanel" aria-labelledby={tabId(s.active)} class="text-ink-500 mt-2 text-xs">
		Content of „{s.label}“.
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-lg">
			<Tabs {...args} value={current} onValueChange={(id) => (current = id)} />
			<div
				id={tabPanelId(current)}
				role="tabpanel"
				aria-labelledby={tabId(current)}
				class="mt-4 text-sm text-ink-700"
			>
				Content of „{MEMBER_TABS.find((r) => r.id === current)?.label}“.
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-lg">
					{@render strip(MEMBER_TABS, "beitraege", "Mitglied-Reiter")}
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-full max-w-lg">
					{@render strip(MEMBER_TABS, "beitraege", "Mitglied-Reiter")}
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- Below sm each variant's name sits ABOVE its strip:
		     beside it, the name column left the strip about 200px of a phone
		     and both edges showed half words. The matrix rows stack from here,
		     so the strip gets the card's full width. -->
		<div class="max-sm:[&_table]:block max-sm:[&_tbody]:block max-sm:[&_tr]:flex max-sm:[&_tr]:flex-col max-sm:[&_tbody_th]:pb-1 max-sm:[&_td]:px-0 max-sm:[&_td]:pt-0">
		<VariantMatrix variants={[...VARIANTS]} sizes={[]}>
			{#snippet cell(v)}
				<!-- The strip takes up to 36rem: at 1440 every tab shows, on a phone
				     it takes the card's width and scrolls with its edge fade where
				     the labels outgrow it (the Overflow story isolates that case).
				     From sm the cap is the viewport less the matrix's furniture
				     (page gutter, card padding, label column), because a table
				     cell's percentage width resolves against its content (the
				     strip once ran to x=477 at 390). -->
				<div class="w-full min-w-0 sm:w-[min(36rem,calc(100vw-12rem))]">
					{#if v === "segmented"}
						{@render strip(VIEW_TABS, "offen", "Ansicht (segmented)", "segmented")}
					{:else}
						{@render strip(MEMBER_TABS, "beitraege", `Mitglied-Reiter (${v})`, v as TabsVariant)}
					{/if}
				</div>
			{/snippet}
		</VariantMatrix>
		</div>
	{/snippet}
</Story>

<Story name="Overflow" exportName="Overflow" tags={["!dev"]}>
	{#snippet template()}
		<!-- A strip whose labels outgrow it (20rem, or the whole card on a
		     phone): the strip scrolls, the hidden edge fades, the segmented
		     well keeps its own border, and the active tab is scrolled clear of
		     the fade with no half word at the leading edge (tab-scroll.ts). Every
		     hidden edge has a chevron that scrolls by one tab, on any pointer,
		     and that lies inside the strip, also when the strip bleeds to the
		     screen edge (apps/docs/tests/kit/tabs-bleed.spec.ts). A stack, not the
		     matrix: the matrix's label column left the strip 200px of a 358px
		     card. -->
		<div class="flex flex-col gap-5">
			{#each VARIANTS as v (v)}
				<div class="w-full min-w-0 max-w-80">
					<p class="mb-1 text-meta text-ink-500"><code>variant="{v}"</code></p>
					{@render strip(MEMBER_TABS, "auslagen", `Mitglied-Reiter, schmal (${v})`, v as TabsVariant)}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "fokus"]}
			rule="Button tabs activate on an arrow key (automatic activation, the pattern's default); link tabs only move focus, or five arrow presses would navigate away five times."
			ruleSource="Tabs.svelte, focusTab"
		>
			{#snippet specimen()}
				<div class="flex w-full flex-col gap-4">
					<div class="max-w-md">
						<p class="mb-1 text-xs font-bold tracking-wide text-ink-500 uppercase">Button tabs</p>
						{@render strip(MEMBER_TABS, "beitraege", "Button tabs")}
					</div>
					<div class="max-w-md">
						<p class="mb-1 text-xs font-bold tracking-wide text-ink-500 uppercase">Link tabs</p>
						<Tabs
							tabs={MEMBER_TABS.map((r) => ({ ...r, href: "#" + r.id }))}
							value="beitraege"
							aria-label="Link tabs"
						/>
					</div>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const beitraege = canvas.getByRole("tab", { name: /Beiträge/ });
	const auslagen = canvas.getByRole("tab", { name: /Auslagen/ });

	await userEvent.tab();
	if (document.activeElement !== beitraege) {
		throw new Error("Tab must land on the ACTIVE tab — one stop for the strip");
	}
	await userEvent.keyboard("{ArrowRight}");
	if (document.activeElement !== auslagen) {
		throw new Error("ArrowRight must move focus to the next tab");
	}
	await userEvent.keyboard("{Home}");
	if (document.activeElement !== canvas.getByRole("tab", { name: "Stammdaten" })) {
		throw new Error("Home must move to the first tab");
	}
	await userEvent.keyboard("{End}");
	if (document.activeElement !== canvas.getByRole("tab", { name: "Verlauf" })) {
		throw new Error("End must move to the last tab");
	}
}}>
	{#snippet template()}
		<div class="w-full max-w-lg">
			<Tabs tabs={MEMBER_TABS} value={keyboardCurrent} aria-label="Mitglied-Reiter" onValueChange={(id) => (keyboardCurrent = id)} />
			<div
				id={tabPanelId(keyboardCurrent)}
				role="tabpanel"
				aria-labelledby={tabId(keyboardCurrent)}
				class="text-ink-500 mt-2 text-xs"
			>
				Content of „{MEMBER_TABS.find((r) => r.id === keyboardCurrent)?.label}“.
			</div>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]} play={async ({ canvasElement, step, userEvent }) => {
	const strip = canvasElement.querySelector<HTMLElement>('[role="tablist"]')!;
	const tab = (label: string) => within(strip).getByRole("tab", { name: label });
	const chevron = (side: string) =>
		canvasElement.querySelector<HTMLButtonElement>(`[data-slot="tabs-scroll"][data-side="${side}"]`)!;
	/** Inside the strip, clear of both chevrons. */
	const inView = (el: HTMLElement) => {
		const box = strip.getBoundingClientRect();
		const label = el.querySelector("span")!.getBoundingClientRect();
		expect(label.left).toBeGreaterThanOrEqual(box.left + 28);
		expect(label.right).toBeLessThanOrEqual(box.right - 28);
	};
	await step("the strip scrolls to its active tab", async () => {
		await waitFor(() => inView(tab("Beiträge")));
		expect(strip.scrollLeft).toBeLessThan(0);
	});
	await step("both edges hide tabs: the start chevron is on the right", async () => {
		await waitFor(() => expect(chevron("start")).toBeVisible());
		expect(chevron("end")).toBeVisible();
		expect(chevron("start").getBoundingClientRect().left).toBeGreaterThan(chevron("end").getBoundingClientRect().right);
	});
	await step("the end chevron scrolls on, to the left", async () => {
		const before = strip.scrollLeft;
		await userEvent.click(chevron("end"));
		await waitFor(() => expect(strip.scrollLeft).toBeLessThan(before));
	});
	await step("ArrowLeft is the next tab, ArrowRight the previous one", async () => {
		tab("Beiträge").focus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(document.activeElement).toBe(tab("Auslagen"));
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(tab("Beiträge"));
	});
}}>
	{#snippet template()}
		<!-- The middle tab of a narrow strip is active, so both edges hide tabs. -->
		<div dir="rtl" class="w-full max-w-60">
			{@render strip(RTL_TABS, "beitraege", "Mitglied-Reiter, von rechts nach links")}
		</div>
	{/snippet}
</Story>

<Story name="Zoom 200%" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		<!-- 390 px at 200 % (WCAG 1.4.4, 1.4.10): the strip is 195 CSS px wide and scrolls; a label it cannot show whole ends in an ellipsis. -->
		<div class="flex flex-col gap-5" style="zoom: 2; inline-size: 195px; max-inline-size: 100%">
			{#each VARIANTS as v (v)}
				{@render strip(MEMBER_TABS, "beitraege", `Mitglied-Reiter, 200 % (${v})`, v)}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Four tabs onto the same person: Stammdaten, Beiträge, Auslagen, Verlauf. That is navigation — which content am I looking at."
			badWhy="„Alle · Offene · Bezahlte“ is not navigation but a filter on the same content. As a tablist the screen reader says 'tab 2 of 3' where someone is narrowing a list."
		>
			{#snippet good()}
				<div class="w-full max-w-sm">
					{@render strip(MEMBER_TABS, "beitraege", "Mitglied-Reiter")}
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-full max-w-sm">
					{@render strip(
						[
							{ id: "alle", label: "Alle" },
							{ id: "offen", label: "Offene" },
							{ id: "bezahlt", label: "Bezahlte" },
						],
						"offen",
						"Filter",
					)}
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
