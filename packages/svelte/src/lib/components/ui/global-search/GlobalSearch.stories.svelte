<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import { AppShell } from "@aurora/svelte/app-shell";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { GlobalSearch, type GlobalSearchGroup, type GlobalSearchHit } from "@aurora/svelte/global-search";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { PageShell } from "../page-shell/index.js";
	import { FIELD_BRAND, FIELD_NAV, fieldUrl } from "../side-nav/demo-field-service-nav.js";
	import Demo, { type DemoState } from "./GlobalSearch.demo.svelte";

	const kit: KitParameters = {
		importLine: 'import { GlobalSearch } from "@aurora/svelte/global-search";',
		status: "unverified",
		purpose: "Find any one thing of an application by a few letters, and go to its page.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/global-search/GlobalSearch.svelte",
		anatomy: [
			{ n: 1, label: "Field", selector: '[data-slot="global-search-field"]' },
			{ n: 2, label: "Clear", selector: '[data-slot="global-search-clear"]' },
			{ n: 3, label: "Heading of a group", selector: '[data-slot="global-search-heading"]' },
			{ n: 4, label: "Hit, ready for Enter", selector: '[data-slot="global-search-hit"]' },
			{ n: 5, label: "Figure", selector: '[data-slot="global-search-figure"]' },
		],
		keymap: [
			{ keys: "⌘K / Ctrl+K", effect: "Puts the cursor into the field from anywhere on the page.", provenBy: "Keyboard" },
			{ keys: "↓ / ↑", effect: "Goes through the hits, across the groups, and round at the end.", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Follows the chosen hit, or the first one. With ⌘ or Ctrl in a new tab.", provenBy: "Keyboard" },
			{ keys: "Esc", effect: "Closes the list and keeps the text; again, empties the text; again, leaves the field.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "field", classes: "h-control-md, as wide as its place", guard: "one height with the controls beside it" },
			{ size: "list", classes: "as wide as the field, at least 20rem", guard: "a name and its figure stay readable" },
			{ size: "row", classes: "min-h-option, two lines of text", guard: "a finger reaches it" },
		],
		tokens: [
			"--au-global-search-well",
			"--au-global-search-well-hover",
			"--au-ink-1",
			"--au-ink-2",
			"--au-ink-3",
			"--au-selected-tint",
			"--au-selected-text",
			"--au-surface",
		],
		related: ["Components/Page frames/AppShell", "Components/Data display/List query/SearchField", "Components/Fields/Combobox"],
		guards: [
			"packages/svelte/src/lib/components/ui/global-search/GlobalSearch.test.ts",
			"apps/docs/tests/kit/fit/global-search.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	const LONG: GlobalSearchHit[] = [
		{
			id: "l1",
			href: "/kunden/1",
			title: "Donaudampfschifffahrtsgesellschaft für Binnenverkehr und Uferpflege",
			description: "Kapitänspatentverlängerungsstelle, Uferstraße 1204, Bad Musterhausen",
			figure: "1.284.500,75 €",
		},
		{ id: "l2", href: "/kunden/2", title: "Rindfleischetikettierungsüberwachungsaufgabenübertragung", figure: "−12,00 €" },
	];
	const LONG_GROUPS: GlobalSearchGroup[] = [{ id: "kunden", heading: "Kundinnen, Kunden und ihre Ansprechpersonen", items: LONG }];
	const KUNDEN: GlobalSearchGroup[] = [
		{ id: "kunden", heading: "Kunden", items: [{ id: "k1", href: "/kunden/3", title: "Berger Heizungsbau", description: "Hafenstraße 12, Musterstadt" }] },
		{ id: "rechnungen", heading: "Rechnungen", items: [{ id: "r1", href: "/rechnungen/118", title: "Rechnung 2026-118", description: "Berger Heizungsbau, bezahlt", figure: "1.284,50 €" }] },
	];
	const ARABIC: GlobalSearchGroup[] = [
		{ id: "customers", heading: "العملاء", items: [{ id: "a1", href: "/customers/4", title: "شركة النور للتدفئة", description: "شارع الميناء ١٢" }] },
		{ id: "invoices", heading: "الفواتير", items: [{ id: "a2", href: "/invoices/119", title: "فاتورة 2026-119", figure: "€412.00" }] },
	];

	const { Story } = defineMeta({
		title: "Components/Page frames/GlobalSearch",
		component: GlobalSearch,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			placeholder: { control: "text" },
			minLength: { control: { type: "number", min: 1, max: 5 } },
			searchDelay: { control: "inline-radio", options: ["short", "long"] },
			iconOnly: { control: "boolean" },
		},
		args: { placeholder: "Search customers, jobs, invoices", minLength: 2, searchDelay: "short", iconOnly: false },
	});
</script>

<!-- The search where it belongs: at the end of the app's top bar. -->
{#snippet shell(held: DemoState)}
	<AuroraRoot brand={FIELD_BRAND}>
		<AppShell
			items={FIELD_NAV}
			bottomItems={["dashboard", "jobs", "schedule"]}
			url={fieldUrl("/jobs/open")}
			onclick={(e) => !e.metaKey && !e.ctrlKey && (e.target as Element).closest("a[href]") && e.preventDefault()}
		>
			{#snippet command({ iconOnly })}<Demo {iconOnly} state={held} />{/snippet}
			<PageShell>
				<div class="flex flex-col gap-3">
					{#each [1041, 1042, 1043, 1044, 1045, 1046, 1047, 1048] as job (job)}
						<div class="rounded-surface bg-card p-4 text-body text-ink-700 shadow-elev-1">Job {job}, boiler service</div>
					{/each}
				</div>
			</PageShell>
		</AppShell>
	</AuroraRoot>
{/snippet}

<!-- On a docs page a cut-out of the app; on its own the story is the whole window. -->
{#snippet framed(viewMode: string, held: DemoState, width?: number)}
	{#if viewMode === "docs"}
		<div style="inline-size: {width ? `${width}px` : '100%'}; max-inline-size: 100%">
			<OverlayFrame height="36rem">
				<div class="h-full overflow-auto">{@render shell(held)}</div>
			</OverlayFrame>
		</div>
	{:else}
		{@render shell(held)}
	{/if}
{/snippet}

<!-- The field with its list, without an app around it. -->
{#snippet alone(held: DemoState, height = "h-112")}
	<div class="w-full max-w-md {height}"><Demo state={held} aria-label="Search, {held}" shortcut={false} /></div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="h-112 w-full max-w-md">
			{#key args.iconOnly}
				<Demo placeholder={args.placeholder} minLength={args.minLength} searchDelay={args.searchDelay} iconOnly={args.iconOnly} />
			{/key}
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render alone("hits", "h-128")}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="h-128 w-[min(26rem,calc(100vw-4rem))]"><Demo state="hits" shortcut={false} /></div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="In AppShell" exportName="InAppFrame">
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "live")}{/snippet}
</Story>

<Story name="Recent" exportName="Recent" tags={["!dev"]}>
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "recent")}{/snippet}
</Story>

<Story name="Hits" exportName="Hits" tags={["!dev"]}>
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "hits")}{/snippet}
</Story>

<Story name="Hits, phone" exportName="HitsPhone" tags={["!dev"]}>
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "hits", 390)}{/snippet}
</Story>

<Story name="Loading" exportName="Loading" tags={["!dev"]}>
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "loading")}{/snippet}
</Story>

<Story name="Pending" exportName="Pending" tags={["!dev"]}>
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "pending")}{/snippet}
</Story>

<Story name="No hits" exportName="None" tags={["!dev"]}>
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "none")}{/snippet}
</Story>

<Story name="Error" exportName="Failed" tags={["!dev"]}>
	{#snippet template(_args, ctx)}{@render framed(ctx.viewMode, "error")}{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-6">
			{@render alone("recent", "h-80")}
			{@render alone("loading", "h-80")}
			{@render alone("none", "h-40")}
			{@render alone("error", "h-40")}
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	tags={["!dev"]}
	play={async ({ canvas, userEvent, step }) => {
		const field = canvas.getByRole("combobox");
		// The keys the field shows.
		const apple = document.querySelector('[data-slot="kbd"]')?.getAttribute("data-platform") === "apple";
		await step("the shortcut puts the cursor into the field", async () => {
			await userEvent.keyboard(apple ? "{Meta>}k{/Meta}" : "{Control>}k{/Control}");
			await expect(field).toHaveFocus();
		});
		await step("the arrows go across the groups, the cursor stays", async () => {
			await userEvent.type(field, "berg");
			await waitFor(() => expect(canvas.getAllByRole("option").length).toBeGreaterThan(3));
			await userEvent.keyboard("{ArrowDown}{ArrowDown}");
			await expect(canvas.getByRole("option", { name: /Boiler service/ })).toHaveAttribute("aria-selected", "true");
			await expect(field).toHaveFocus();
		});
		await step("Escape closes the list, then empties the text", async () => {
			await userEvent.keyboard("{Escape}");
			await expect(canvas.queryByRole("listbox")).toBeNull();
			await expect(field).toHaveValue("berg");
			await userEvent.keyboard("{Escape}");
			await expect(field).toHaveValue("");
		});
		await step("Enter follows the first hit", async () => {
			await userEvent.type(field, "berg");
			await waitFor(() => expect(canvas.getAllByRole("option").length).toBeGreaterThan(3));
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(canvas.queryByRole("listbox")).toBeNull());
			await expect(field).toHaveValue("");
		});
	}}
>
	{#snippet template()}<div class="h-128 w-full max-w-md"><Demo /></div>{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each [200, 320, 390, 576] as width (width)}
				<!-- As high as the list can get, also with text at 200 %. -->
				<div class="flex h-176 max-w-full flex-col gap-2" style="width: {width}px">
					<p class="m-0 text-meta text-ink-500">{width} px</p>
					<Demo state="hits" shortcut={false} aria-label="Search, {width}" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongContent" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="h-80 w-[320px] max-w-full">
			<GlobalSearch value="gesellschaft" open groups={LONG_GROUPS} shortcut={false} placeholder="Kundinnen, Kunden, Aufträge und Rechnungen suchen" />
		</div>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-6">
			<div class="h-80"><GlobalSearch value="berg" open groups={KUNDEN} shortcut={false} aria-label="Suche mit Treffern" /></div>
			<div class="h-80"><GlobalSearch open recent={KUNDEN[0]!.items} onRecentClear={() => {}} shortcut={false} aria-label="Suche mit Verlauf" /></div>
			<div class="h-40"><GlobalSearch value="zebra" open shortcut={false} aria-label="Suche ohne Treffer" /></div>
			<div class="h-40"><GlobalSearch value="berg" open error onRetry={() => {}} shortcut={false} aria-label="Suche mit Fehler" /></div>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="h-80 w-full max-w-md">
			<GlobalSearch value="نور" open groups={ARABIC} shortcut={false} aria-label="بحث" messages={{ globalSearchClear: "مسح" }} />
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="rounded-xl bg-(--au-surface) p-4">
			<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-6">
				{@render alone("hits", "h-128")}
				{@render alone("recent", "h-80")}
			</div>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Each hit is a thing with a page of its own. Its second line tells it from the others."
			badWhy="These are acts, not places. A link cannot do them, and nobody looks for them in a search."
		>
			{#snippet good()}
				<div class="h-52 w-full"><GlobalSearch value="berg" open groups={[{ id: "customers", heading: "Customers", items: [{ id: "g1", href: "#berger", title: "Berger Heating", description: "Harbour Road 12, Millbrook" }, { id: "g2", href: "#bergmann", title: "Bergmann & Sons", description: "Mill Street 4, Ashford" }] }]} shortcut={false} aria-label="Search for places" /></div>
			{/snippet}
			{#snippet bad()}
				<div class="h-52 w-full"><GlobalSearch value="berg" open groups={[{ id: "acts", heading: "Actions", items: [{ id: "b1", href: "#delete", title: "Delete Berger Heating" }, { id: "b2", href: "#export", title: "Export the list" }] }]} shortcut={false} aria-label="Search for acts" /></div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
