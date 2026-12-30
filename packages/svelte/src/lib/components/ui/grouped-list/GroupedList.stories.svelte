<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AppShell } from "@aurora/svelte/app-shell";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "@aurora/svelte/button";
	import { Callout } from "@aurora/svelte/callout";
	import { Card } from "@aurora/svelte/card";
	import { EmptyState } from "@aurora/svelte/empty-state";
	import { EntityRow } from "@aurora/svelte/entity-row";
	import { GroupedList, ListGroup } from "@aurora/svelte/grouped-list";
	import { ListHead } from "@aurora/svelte/list-toolbar";
	import * as Sheet from "@aurora/svelte/sheet";
	import type { GroupedListHead } from "@aurora/svelte/studio-looks";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { FIELD_BRAND, FIELD_NAV } from "../side-nav/demo-field-service-nav.js";
	import type { DemoLang } from "./demo-months.js";
	import GroupedMonths from "./GroupedMonths.demo.svelte";

	const HEADS: { head: GroupedListHead; note: string }[] = [
		{ head: "caps", note: "a quiet line of capitals; pinned it gets an edge" },
		{ head: "tint", note: "a rounded tinted band, set in from the list's edge" },
		{ head: "pill", note: "the title in a floating pill, the rows in cards" },
		{ head: "card", note: "every month is a card, the head is its top" },
	];
	const BRANDS = { default: undefined, second: FIELD_BRAND } as const;
	const PAGE_URL = new URL("https://example.com/invoices");

	/** Scrolls what holds the list until the second group is half read. */
	function halfway(node: HTMLElement, on: boolean | number) {
		const go = () => {
			const list = node.querySelector<HTMLElement>('[data-slot="grouped-list"]');
			const group = list?.querySelectorAll<HTMLElement>('[data-slot="list-group"]')[1];
			if (!on || !group) return;
			const part = typeof on === "number" ? on : 0.45;
			let box: HTMLElement | null = group.parentElement;
			while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
			const by = group.getBoundingClientRect().top + group.offsetHeight * part;
			if (box && box !== document.body && box !== document.documentElement) box.scrollTop += by - box.getBoundingClientRect().top;
			else window.scrollBy({ top: by, behavior: "instant" });
		};
		// The shell and the list's head measure themselves first.
		const timer = setTimeout(go, 150);
		return { destroy: () => clearTimeout(timer) };
	}

	const kit: KitParameters = {
		importLine: 'import { GroupedList, ListGroup } from "@aurora/svelte/grouped-list";',
		status: "unverified",
		purpose: "One long list in groups by month, letter or place, whose head stays in sight while its rows scroll.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/grouped-list/GroupedList.svelte",
		anatomy: [
			{ n: 1, label: "Title, the group's heading", selector: '[data-slot="list-group-title"]' },
			{ n: 2, label: "Description", selector: '[data-slot="list-group-description"]' },
			{ n: 3, label: "Figure with its label", selector: '[data-slot="list-group-figure"]' },
			{ n: 4, label: "Rows", selector: '[data-slot="list-group-rows"]' },
		],
		keymap: [],
		canon: [
			{ size: "card (default)", classes: "a surface of its own", guard: "on a page" },
			{ size: "bare", classes: "no surface", guard: "to the edges of a phone; by itself in a Card, a sheet or a dialog" },
		],
		tokens: ["--au-grouped-list-gap", "--list-head-h", "--au-surface-raised", "--au-surface-sunken", "--au-radius-surface", "--card-pad"],
		related: ["Components/Data display/EntityList", "Components/Data display/ListHead", "Foundations/Pinned regions"],
		guards: ["packages/svelte/src/lib/components/ui/grouped-list/GroupedList.test.ts"],
		knownIssues: [],
		history: [],
	};

	const PAGE_KNOBS = {
		head: { control: "inline-radio", options: HEADS.map((h) => h.head) },
		lang: { control: "inline-radio", options: ["en", "de"] },
		scrolled: { control: "boolean" },
		brand: { control: "inline-radio", options: ["default", "second"] },
		frame: { control: "inline-radio", options: ["blend", "tone", "sheet"] },
		scroll: { control: "inline-radio", options: ["document", "main"] },
	};
	interface PageArgs {
		head?: GroupedListHead;
		lang: DemoLang;
		scrolled: boolean;
		brand: keyof typeof BRANDS;
		frame?: "blend" | "tone" | "sheet";
		scroll?: "document" | "main";
	}

	const { Story } = defineMeta({
		title: "Components/Data display/GroupedList",
		component: GroupedList,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			sticky: { control: "boolean" },
			variant: { control: "inline-radio", options: ["card", "bare"] },
			loading: { control: "boolean" },
		},
		args: { label: "Bookings", sticky: true, variant: "card" },
	});
</script>

{#snippet box(head: GroupedListHead | undefined, at: boolean | number, lang: DemoLang = "en", variant: "card" | "bare" = "card")}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		use:halfway={at}
		data-scroller
		class="h-[28rem] overflow-y-auto rounded-surface bg-background {variant === 'card' ? 'px-4 pb-4' : ''}"
		tabindex="0"
		role="region"
		aria-label="{lang === 'de' ? 'Buchungen' : 'Bookings'}, {head ?? 'list'}"
	>
		<GroupedMonths {head} {lang} {variant} />
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="max-w-3xl">
			<GroupedMonths sticky={args.sticky} variant={args.variant} loading={args.loading} />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<div class="w-full max-w-3xl"><GroupedMonths months={2} /></div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="w-[36rem] max-w-full"><GroupedMonths months={1} /></div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The whole page: the shell's bar, the list's head, the months. -->
<Story
	name="On a page"
	exportName="OnAPage"
	parameters={{ layout: "fullscreen" }}
	argTypes={PAGE_KNOBS as never}
	args={{ lang: "en", scrolled: false, brand: "default" } as never}
>
	{#snippet template(args)}
		{@const a = args as unknown as PageArgs}
		{@const de = a.lang === "de"}
		<AuroraRoot brand={BRANDS[a.brand]} locale={a.lang}>
			<AppShell items={FIELD_NAV} bottomItems={["dashboard", "jobs", "schedule"]} url={PAGE_URL} frame={a.frame} scroll={a.scroll}>
				<div class="px-4 py-6 sm:px-6" use:halfway={a.scrolled}>
					<ListHead
						title={de ? "Buchungen" : "Bookings"}
						search={{
							value: "",
							placeholder: de ? "Name oder Betrag" : "Name or amount",
							"aria-label": de ? "Buchungen durchsuchen" : "Search bookings",
							testId: "booking-search",
							onValueChange: () => {},
						}}
					>
						<GroupedMonths head={a.head} lang={a.lang} />
					</ListHead>
				</div>
			</AppShell>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Pinned" exportName="Pinned" tags={["!dev"]}>
	{#snippet template()}<div class="max-w-3xl">{@render box(undefined, true)}</div>{/snippet}
</Story>

<Story name="Heads compared" exportName="Heads" tags={["!dev"]} argTypes={{ scrolled: { control: "boolean" } } as never} args={{ scrolled: true } as never}>
	{#snippet template(args)}
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-6">
			{#each HEADS as h (h.head)}
				<figure class="m-0 min-w-0">
					{@render box(h.head, (args as unknown as { scrolled: boolean }).scrolled)}
					<figcaption class="mt-2 text-meta text-ink-500"><code>{h.head}</code>: {h.note}</figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- One head hands over to the next. -->
<Story name="Handover" exportName="Handover" tags={["!dev"]} argTypes={{ head: PAGE_KNOBS.head, at: { control: { type: "range", min: 0, max: 1.1, step: 0.005 } } } as never} args={{ at: 0.96 } as never}>
	{#snippet template(args)}
		{@const a = args as unknown as { head?: GroupedListHead; at: number }}
		<div class="max-w-3xl">{@render box(a.head, a.at)}</div>
	{/snippet}
</Story>

<Story name="In a card" exportName="InACard" tags={["!dev"]} argTypes={{ head: PAGE_KNOBS.head } as never}>
	{#snippet template(args)}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div use:halfway={true} class="h-[28rem] max-w-3xl overflow-y-auto bg-background px-4" tabindex="0" role="region" aria-label="Card">
			<Card title="This year" inset="none"><GroupedMonths head={(args as unknown as PageArgs).head} /></Card>
		</div>
	{/snippet}
</Story>

<Story name="Edge to edge" exportName="Bare" tags={["!dev"]} argTypes={{ head: PAGE_KNOBS.head } as never}>
	{#snippet template(args)}
		<div class="max-w-96">{@render box((args as unknown as PageArgs).head, true, "en", "bare")}</div>
	{/snippet}
</Story>

<Story name="German, long words, an action" exportName="LongWords" tags={["!dev"]} argTypes={{ head: PAGE_KNOBS.head } as never}>
	{#snippet template(args)}
		<AuroraRoot locale="de">
			<div class="max-w-3xl" lang="de">
				<GroupedList label="Kostenstellen" head={(args as unknown as PageArgs).head}>
					<ListGroup title="Übungsleiterpauschalen und Aufwandsentschädigungen" description="1.128 Buchungen" figure="−1.234.567,89 €" figureLabel="Ergebnis">
						{#snippet actions()}<Button variant="ghost" size="sm">Exportieren</Button>{/snippet}
						<EntityRow role="listitem" title="Donaudampfschifffahrtsgesellschaft" href="#a">
							{#snippet trailing()}<span class="text-lead font-semibold whitespace-nowrap tabular-nums">−1.234.500,00 €</span>{/snippet}
						</EntityRow>
						<EntityRow role="listitem" title="Aufwandsentschädigung" href="#b">
							{#snippet trailing()}<span class="text-lead font-semibold whitespace-nowrap tabular-nums">−67,89 €</span>{/snippet}
						</EntityRow>
					</ListGroup>
					<ListGroup title="Ohne Kostenstelle">
						<EntityRow role="listitem" title="Druck" href="#c">
							{#snippet trailing()}<span class="text-lead font-semibold whitespace-nowrap tabular-nums">−12,00 €</span>{/snippet}
						</EntityRow>
					</ListGroup>
				</GroupedList>
			</div>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="On a sheet" exportName="InASheet" tags={["!dev"]} argTypes={{ head: PAGE_KNOBS.head } as never}>
	{#snippet template(args)}
		<div class="max-w-xl">
			<OverlayFrame page height="32rem" label="Bookings on a sheet">
				{#snippet children(to)}
					<Sheet.Root open>
						<Sheet.Content side="right" portal={to}>
							<Sheet.Header>
								<Sheet.Title>Bookings</Sheet.Title>
								<Sheet.Description>Newest first, by month.</Sheet.Description>
							</Sheet.Header>
							<Sheet.Body>
								<GroupedMonths head={(args as unknown as PageArgs).head} linked={false} />
							</Sheet.Body>
						</Sheet.Content>
					</Sheet.Root>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- A list with nothing to group draws no list: the state stands in its place. -->
<Story name="Loading, empty, error, no results" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-3xl flex-col gap-6">
			<div data-state-frame="loading"><GroupedMonths loading loadingRows={3} /></div>
			<div data-state-frame="empty">
				<EmptyState headingLevel={3} size="inline" title="No bookings yet" description="The first one appears here under its month." />
			</div>
			<div data-state-frame="error">
				<Callout tone="critical" title="The bookings could not be loaded." subtitle="Try again in a moment." />
			</div>
			<div data-state-frame="no-results">
				<EmptyState headingLevel={3} size="inline" variant="no-results" title="No booking matches this search" onReset={() => {}} />
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Right to left" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}<div class="max-w-3xl" dir="rtl">{@render box(undefined, true)}</div>{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Group by what people look for: the month, the first letter, the place."
			badWhy="A head for one row each: then the head says more than the rows. Leave the groups out."
		>
			{#snippet good()}<div class="w-full"><GroupedMonths months={1} linked={false} /></div>{/snippet}
			{#snippet bad()}
				<div class="w-full">
					<GroupedList label="Bookings">
						{#each ["2 Sept", "1 Sept"] as day (day)}
							<ListGroup title={day} description="1 booking"><EntityRow role="listitem" title="Brake pads" /></ListGroup>
						{/each}
					</GroupedList>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
