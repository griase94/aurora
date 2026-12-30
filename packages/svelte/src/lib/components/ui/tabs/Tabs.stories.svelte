<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor, within } from "storybook/test";
	import Camera from "@lucide/svelte/icons/camera";
	import History from "@lucide/svelte/icons/history";
	import Info from "@lucide/svelte/icons/info";
	import Receipt from "@lucide/svelte/icons/receipt-euro";
	import { Tabs, type TabsVariant } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FilterChips } from "@aurora/svelte/filter-chips";
	import { Input } from "@aurora/svelte/input";
	import { SideNav } from "@aurora/svelte/side-nav";
	import { CARD_PAD, CARD_SURFACE } from "../card-class.js";
	import { FIELD_NAV, fieldUrl } from "../side-nav/demo-field-service-nav.js";
	import TabsLook, { type DemoSection } from "./TabsLook.demo.svelte";

	const VARIANTS = ["underline", "soft", "segmented"] as const;

	/** Five sections, two with a count: what a detail page really carries. */
	const LOOK_TABS = [
		{ id: "stammdaten", label: "Stammdaten" },
		{ id: "beitraege", label: "Beiträge", count: 4 },
		{ id: "auslagen", label: "Auslagen", count: 12 },
		{ id: "dokumente", label: "Dokumente" },
		{ id: "verlauf", label: "Verlauf" },
	];
	const LOOK_ROWS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

	const JOB_TABS = [
		{ id: "details", label: "Details" },
		{ id: "photos", label: "Photos", count: 6 },
		{ id: "materials", label: "Materials", count: 3 },
		{ id: "history", label: "History" },
	];
	const JOB_CHIPS = [
		{ value: "open", label: "Open", count: 12 },
		{ value: "scheduled", label: "Scheduled", count: 5 },
		{ value: "done", label: "Done" },
	];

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

	/** What a job's sections hold; the invoice is off, with its reason. */
	const JOB_SECTIONS = [
		{ id: "details", label: "Details", icon: Info, text: "Boiler service, Mill Road 4." },
		{ id: "photos", label: "Photos", icon: Camera, count: 6, text: "Six photos of the unit." },
		{ id: "invoice", label: "Invoice", icon: Receipt, off: "Finish the job first", text: "" },
		{ id: "history", label: "History", icon: History, text: "Last serviced in May." },
	];

	const IMPORT_LINE = 'import { Tabs } from "@aurora/svelte/tabs";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Switch between contents — navigation, never a value choice.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/tabs/Tabs.svelte",
		anatomy: [
			{ n: 1, label: "Strip, the tablist", selector: '[data-slot="tabs-list"]' },
			{ n: 2, label: "Frame, with the hairline or the track", selector: '[data-slot="tabs"]' },
			{ n: 3, label: "Panel of the active tab", selector: '[data-slot="tab-panel"]' },
		],
		keymap: [
			{ keys: "→ / ←", effect: "Next / previous tab, mirrored right to left, and activates it. With a modifier key the arrow is the browser's.", provenBy: "Keyboard" },
			{ keys: "Home / End", effect: "First or last tab.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Activates the focused tab; needed only when activation is manual.", provenBy: "ManualActivation" },
			{ keys: "Tab", effect: "ONE stop for the strip: the active tab holds it. The next stop is the panel.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "underline", classes: "min-h-control-md (44 px; 40 in a row scope), px-2, 2px rule as wide as the label", guard: "tabs.test.ts" },
			{ size: "soft", classes: "min-h-control-md, px-4; the shape is inset 4px on every side, so the label keeps 12px to its ends (10px after a count)", guard: "tabs.test.ts" },
			{ size: "segmented", classes: "track min-h-control-md; chip + hit-area (44 under a coarse pointer)", guard: "tabs.test.ts" },
		],
		tokens: ["--au-selected-tint", "--au-selected-text", "--au-edge-hairline", "--segment-track", "--segment-track-edge", "--segment-chip-ground", "--card", "--secondary", "--selection", "--foreground", "--primary", "--ink-500", "--ink-900", "--ring"],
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
			activation: { control: "inline-radio", options: ["automatic", "manual"] },
			chip: { control: "inline-radio", options: ["edged", "plain"], description: "segmented only: the edge of the chosen tab." },
		},
		args: { variant: "underline", "aria-label": "Mitglied-Reiter", activation: "automatic" },
	});
</script>

<script lang="ts">
	let current = $state("beitraege");
	let chipsOn = $state(["open"]);
	let navUrl = $state(fieldUrl("/jobs/open"));

	/** A stuck head shows its fade only while rows are under it. */
	const markScrolled = (e: Event) => {
		const scroller = e.currentTarget as HTMLElement;
		scroller.firstElementChild?.toggleAttribute("data-scrolled", scroller.scrollTop > 0);
	};
	const followNav = (e: MouseEvent) => {
		const href = (e.target as Element).closest("a[href]")?.getAttribute("href");
		if (href?.startsWith("/")) navUrl = fieldUrl(href);
	};
</script>

<!-- One look in the three places a strip stands: under a page title, in a
     card, and in a pinned head that rows scroll under (no line there). -->
{#snippet lookScenes(variant: TabsVariant)}
	<section class="flex min-w-0 flex-col gap-8" aria-label="variant {variant}" data-look={variant}>
		<p class="text-meta text-ink-500"><code>variant="{variant}"</code></p>
		<div class="min-w-0" data-scene="page">
			<h2 class="mb-2 text-title font-semibold text-ink-900">Anna Beispiel</h2>
			<TabsLook {variant} tabs={LOOK_TABS} start="beitraege" name="Mitglied, Seite ({variant})" />
		</div>
		<div class="{CARD_SURFACE} {CARD_PAD} min-w-0" data-scene="card">
			<h2 class="mb-2 text-title-s font-semibold text-ink-900">Mitglied</h2>
			<TabsLook {variant} tabs={LOOK_TABS} start="stammdaten" name="Mitglied, Karte ({variant})" />
		</div>
		<div
			class="{CARD_SURFACE} h-72 min-w-0 overflow-y-auto"
			data-scene="pinned"
			role="region"
			aria-label="Zeilen unter fester Kopfzeile ({variant})"
			tabindex="0"
			onscroll={markScrolled}
		>
			<TabsLook {variant} tabs={LOOK_TABS} start="auslagen" name="Mitglied, feste Kopfzeile ({variant})" pinned="Beiträge 2026">
				{#snippet panel()}
					<ul class="m-0 list-none p-0">
						{#each LOOK_ROWS as row (row)}
							<li class="flex min-h-row items-center justify-between gap-4 text-body text-ink-700">
								<span>{row}</span><span class="tabular-nums">12,00 €</span>
							</li>
						{/each}
					</ul>
				{/snippet}
			</TabsLook>
		</div>
	</section>
{/snippet}

{#snippet looks(picked: string)}
	<div class="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-x-10 gap-y-14">
		{#each VARIANTS.filter((v) => picked === "all" || picked === v) as v (v)}
			{@render lookScenes(v)}
		{/each}
	</div>
{/snippet}

{#snippet strip(tabs: readonly DemoSection[], active: string, ariaLabel: string, variant: TabsVariant = "underline")}
	<Tabs
		{variant}
		items={tabs}
		getKey={(t) => t.id}
		getLabel={(t) => t.label}
		getCount={(t) => t.count}
		value={active}
		aria-label={ariaLabel}
		panelProps={() => ({ class: "text-ink-500 mt-2 text-xs" })}
	>
		{#snippet panel(t)}Content of „{t.label}“.{/snippet}
	</Tabs>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-lg">
			<!-- The controls by name: the args' type also holds the deprecated `tabs`, which cannot stand beside `items`. -->
			<Tabs
				variant={args.variant}
				activation={args.activation}
				chip={args.chip}
				aria-label={args["aria-label"] ?? "Mitglied-Reiter"}
				items={MEMBER_TABS}
				getKey={(t) => t.id}
				getLabel={(t) => t.label}
				getCount={(t) => t.count}
				bind:value={current}
				panelProps={() => ({ class: "mt-4 text-sm text-ink-700" })}
			>
				{#snippet panel(t)}Content of „{t.label}“.{/snippet}
			</Tabs>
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

<!-- `all` shows the looks side by side; the knob shows one of them alone. -->
<Story
	name="Looks compared"
	exportName="LooksCompared"
	args={{ variant: "all" } as never}
	argTypes={{ variant: { control: "inline-radio", options: ["all", ...VARIANTS] } }}
>
	{#snippet template(args)}
		{@render looks(String(args.variant))}
	{/snippet}
</Story>

<Story
	name="Looks compared RTL"
	exportName="LooksComparedRtl"
	args={{ variant: "all" } as never}
	argTypes={{ variant: { control: "inline-radio", options: ["all", ...VARIANTS] } }}
>
	{#snippet template(args)}
		<div dir="rtl">{@render looks(String(args.variant))}</div>
	{/snippet}
</Story>

<Story name="One selection mark" exportName="OneMark">
	{#snippet template()}
		<!-- A page as an app builds it: the current item, the active tab and the
		     chosen chips all say "chosen", so they are judged on one screen. -->
		<div class="flex w-full flex-wrap items-start gap-6">
			<div class="w-64 max-w-full rounded-surface bg-(--au-surface) p-3">
				<SideNav items={FIELD_NAV} aria-label="Field service" url={navUrl} onclick={followNav} />
			</div>
			<div class="{CARD_SURFACE} {CARD_PAD} min-w-0 flex-1 basis-80">
				<h2 class="mb-2 text-title font-semibold text-ink-900">Boiler service, Mill Road 4</h2>
				<TabsLook variant="soft" tabs={JOB_TABS} start="details" name="Job">
					{#snippet panel(tab)}
						<FilterChips mode="multiple" ariaLabel="Status" options={JOB_CHIPS} bind:value={chipsOn} />
						<p class="mt-4">{tab.label} of this job.</p>
					{/snippet}
				</TabsLook>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Segmented layouts" exportName="Layouts" tags={["!dev"]}>
	{#snippet template()}
		<div class="{CARD_SURFACE} {CARD_PAD} flex w-full min-w-0 flex-col gap-6">
			{#each ["stretch", "hug"] as const as layout (layout)}
				<div class="min-w-0">
					<p class="mb-1 text-meta text-ink-500"><code>layout="{layout}"</code></p>
					<TabsLook variant="segmented" {layout} tabs={VIEW_TABS} start="offen" name="Ansicht ({layout})" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Overflow" exportName="Overflow" tags={["!dev"]}>
	{#snippet template()}
		<!-- A strip whose labels outgrow it (18rem, or the whole card on a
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
				<div class="w-full min-w-0 max-w-72">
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
			rule="An arrow key activates the tab it reaches (automatic activation, the pattern's default)."
			ruleSource="Tabs.svelte, focusTab"
		>
			{#snippet specimen()}
				<div class="w-full max-w-md">
					{@render strip(MEMBER_TABS, "beitraege", "Mitglied-Reiter")}
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<!-- One strip of a job in every look, for the pages about what a tab can carry. -->
{#snippet jobStrip(variant: TabsVariant, icons: boolean, off: boolean, value = "details")}
	<Tabs
		{variant}
		items={JOB_SECTIONS}
		getKey={(s) => s.id}
		getLabel={(s) => s.label}
		getCount={(s) => s.count}
		getCountLabel={(s) => `${s.count} new`}
		getIcon={(s) => (icons ? s.icon : undefined)}
		getDisabled={(s) => (off && s.off) || false}
		{value}
		aria-label="Job ({variant}{icons && off ? ", icons" : ""})"
		panelProps={() => ({ class: "mt-4 text-body text-ink-700" })}
	>
		{#snippet panel(s)}{s.text}{/snippet}
	</Tabs>
{/snippet}

<Story name="Icons and counts" exportName="IconsAndCounts" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-full max-w-lg flex-col gap-6">
			{#each VARIANTS as v (v)}
				<div class="min-w-0">
					<p class="mb-1 text-meta text-ink-500"><code>variant="{v}"</code></p>
					{@render jobStrip(v, true, false)}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Disabled, with reason" exportName="DisabledWithReason" tags={["!dev"]} play={async ({ canvasElement, step, userEvent }) => {
	const strip = within(canvasElement.querySelector<HTMLElement>('[role="tablist"]')!);
	const tab = (name: RegExp) => strip.getByRole("tab", { name });
	await step("the arrow keys reach the tab, and it says why it is off", async () => {
		tab(/Photos/).focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(tab(/Invoice/));
		expect(tab(/Invoice/)).toHaveAccessibleDescription("Finish the job first");
		expect(within(canvasElement).getAllByText("Finish the job first")[0]).toBeVisible();
	});
	await step("a press does not activate it", async () => {
		await userEvent.keyboard("{Enter}");
		expect(tab(/Invoice/)).toHaveAttribute("aria-selected", "false");
	});
}}>
	{#snippet template()}
		<div class="flex w-full max-w-lg flex-col gap-6">
			{#each VARIANTS as v (v)}
				<div class="min-w-0">
					<p class="mb-1 text-meta text-ink-500"><code>variant="{v}"</code></p>
					{@render jobStrip(v, false, true)}
				</div>
			{/each}
			<div class="max-w-72 min-w-0">
				<p class="mb-1 text-meta text-ink-500">With icons, in a strip that scrolls</p>
				{@render jobStrip("underline", true, true, "photos")}
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Panels" exportName="Panels" tags={["!dev"]} play={async ({ canvas, step, userEvent }) => {
	await step("a panel that stays in the page keeps what was typed", async () => {
		const note = canvas.getByLabelText("Note for Details");
		await userEvent.clear(note);
		await userEvent.type(note, "Bring a ladder");
		await userEvent.click(canvas.getByRole("tab", { name: /Photos/ }));
		expect(note).not.toBeVisible();
		await userEvent.click(canvas.getByRole("tab", { name: "Details" }));
		expect(note).toBeVisible();
		expect(note).toHaveValue("Bring a ladder");
	});
}}>
	{#snippet template(_args, ctx)}
		<div class="w-full max-w-lg">
			<Tabs
				items={JOB_TABS}
				getKey={(s) => s.id}
				getLabel={(s) => s.label}
				aria-label="Notes of a job"
				keepMounted
				panelProps={() => ({ class: "mt-6", tabindex: undefined })}
			>
				{#snippet panel(s)}
					<label class="flex flex-col gap-1 text-body text-ink-700" for="{ctx.id}-{s.id}">
						Note for {s.label}
						<Input id="{ctx.id}-{s.id}" />
					</label>
				{/snippet}
			</Tabs>
		</div>
	{/snippet}
</Story>

<Story name="Manual activation" exportName="ManualActivation" tags={["!dev"]} play={async ({ canvas, step, userEvent }) => {
	const tab = (name: string) => canvas.getByRole("tab", { name });
	await step("an arrow key only moves focus", async () => {
		tab("Details").focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toBe(tab("Photos"));
		expect(tab("Details")).toHaveAttribute("aria-selected", "true");
	});
	await step("Enter activates, and so does Space", async () => {
		await userEvent.keyboard("{Enter}");
		expect(tab("Photos")).toHaveAttribute("aria-selected", "true");
		await userEvent.keyboard("{ArrowRight} ");
		expect(tab("Materials")).toHaveAttribute("aria-selected", "true");
	});
}}>
	{#snippet template()}
		<div class="w-full max-w-lg">
			<Tabs
				activation="manual"
				items={JOB_TABS}
				getKey={(s) => s.id}
				getLabel={(s) => s.label}
				aria-label="Job, manual activation"
				panelProps={() => ({ class: "mt-4 text-body text-ink-700" })}
			>
				{#snippet panel(s)}{s.label} of this job.{/snippet}
			</Tabs>
		</div>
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
			{@render strip(MEMBER_TABS, "beitraege", "Mitglied-Reiter")}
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
