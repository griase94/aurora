<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import Plus from "@lucide/svelte/icons/plus";
	import Download from "@lucide/svelte/icons/download";
	import Flame from "@lucide/svelte/icons/flame";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { Avatar } from "@aurora/svelte/avatar";
	import { Button } from "@aurora/svelte/button";
	import { Money } from "@aurora/svelte/money-display";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { Tabs } from "@aurora/svelte/tabs";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		importLine: 'import { PageHeader } from "@aurora/svelte/page-header";',
		status: "unverified",
		purpose:
			"Open a page with the way back or its trail, the title as the page's heading, the page's actions, a description, a line of facts and local tabs.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/page-header/PageHeader.svelte",
		anatomy: [
			{ n: 1, label: "Header", selector: '[data-slot="page-header"]' },
			{ n: 2, label: "Back link", selector: '[data-slot="page-header-back"]' },
			{ n: 3, label: "Title row", selector: '[data-slot="page-header-title-row"]' },
			{ n: 4, label: "Title", selector: '[data-slot="page-header-title"]' },
			{ n: 5, label: "Trailing", selector: '[data-slot="page-header-trailing"]' },
			{ n: 6, label: "Figure", selector: '[data-slot="page-header-figure"]' },
			{ n: 7, label: "Actions", selector: '[data-slot="page-header-actions"]' },
			{ n: 8, label: "Description", selector: '[data-slot="page-header-description"]' },
			{ n: 9, label: "Meta", selector: '[data-slot="page-header-meta"]' },
		],
		keymap: [],
		canon: [
			{ size: "title", classes: "24px / 600, -0.015em, balanced; title, description and facts keep 14rem before the actions wrap", guard: "page-frame.spec.ts" },
			{ size: "figure", classes: "24px / 600, tabular, on the title's baseline; the title keeps 14rem beside it", guard: "page-frame.spec.ts" },
			{ size: "back", classes: "13px / 500 --au-ink-3, 32px tall; a 44px target under a coarse pointer", guard: "page-frame.spec.ts" },
			{ size: "gap", classes: "--au-page-header-gap: 1.5rem under the header, 2rem on a page from 48rem", guard: "page-header.test.ts" },
			{ size: "pill gap", classes: "--au-page-header-pill-gap: 0.25rem between a title and a pill that moved under it", guard: "page-frame.spec.ts" },
			{ size: "description", classes: "15px / 1.5 --au-ink-2, at most 65ch", guard: "page-frame.spec.ts" },
		],
		tokens: ["--au-ink-1", "--au-ink-2", "--au-ink-3", "--au-focus-ring", "--au-radius-inner", "--au-hit-min", "--au-page-header-gap", "--au-page-header-pill-gap"],
		related: ["Components/Page frames/PageShell", "Components/Page frames/Breadcrumbs"],
		guards: [
			"packages/svelte/src/lib/components/ui/page-header/page-header.test.ts",
			"apps/docs/tests/kit/page-frame.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Page frames/PageHeader",
		component: PageHeader,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			actionsLayout: { control: "inline-radio", options: ["row", "icon"] },
			leadingAlign: { control: "inline-radio", options: ["center", "first-line"] },
			titlePlacement: { control: "inline-radio", options: ["page", "bar"] },
			headingLevel: { control: "inline-radio", options: [1, 2, 3] },
		},
		args: { title: "Job 1042", headingLevel: 2, actionsLayout: "row", back: { href: "/jobs", label: "Jobs" } },
	});

	const TRAIL = [
		{ label: "Home", href: "/" },
		{ label: "Customers", href: "/customers" },
		{ label: "North depot", href: "/customers/north" },
		{ label: "Boiler room" },
	];
	const ABOUT = "Everything the technician needs on site: the unit, its last service and the parts to bring.";
	/* The four combinations of the two choices. */
	const LEADING_CHOICES = [
		{ id: "center", label: 'leadingAlign="center" (default)', align: "center", style: undefined },
		{ id: "center-room", label: 'leadingAlign="center", --au-page-header-pill-gap: 0.5rem', align: "center", style: "--au-page-header-pill-gap: 0.5rem" },
		{ id: "first-line", label: 'leadingAlign="first-line"', align: "first-line", style: undefined },
		{ id: "first-line-room", label: 'leadingAlign="first-line", --au-page-header-pill-gap: 0.5rem', align: "first-line", style: "--au-page-header-pill-gap: 0.5rem" },
	] as const;
	const JOB_TABS = [
		{ value: "details", label: "Details" },
		{ value: "history", label: "History" },
		{ value: "files", label: "Files" },
	];
</script>

{#snippet rowActions()}
	<Button variant="outline"><Download />Export</Button>
	<Button><Plus />New job</Button>
{/snippet}

{#snippet iconAction()}
	<Button size="icon" aria-label="New job"><Plus /></Button>
{/snippet}

{#snippet facts()}Unit 7, North depot · Due Friday · Robin Example{/snippet}

{#snippet pill()}<StatusPill tone="warn">Overdue</StatusPill>{/snippet}

{#snippet box(width: number, body: import("svelte").Snippet, testid = "frame")}
	<!-- An article each: a header outside one would be a banner landmark, one per document. -->
	<article data-testid={testid} class="max-w-full rounded-xl bg-(--au-surface) p-4" style="inline-size: {width}px">
		{@render body()}
	</article>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="rounded-xl bg-(--au-surface) p-4">
			<PageHeader {...args} actions={rowActions} meta={facts} />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full rounded-xl bg-(--au-surface) p-4">
					<PageHeader title="Job 1042" headingLevel={2} back={{ href: "/jobs", label: "Jobs" }} trailing={pill} meta={facts} actions={rowActions} />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-[50rem] max-w-full rounded-xl bg-(--au-surface) p-4">
					<PageHeader title="Job 1042" headingLevel={2} back={{ href: "/jobs", label: "Jobs" }} trailing={pill} figure={amount} description={ABOUT} meta={facts} actions={rowActions} />
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="One primary action, named for what it does; the rest of the actions sit in a menu."
			badWhy="Four buttons squeeze the title on a narrow screen and none of them reads as the main one."
		>
			{#snippet good()}
				<article><PageHeader title="Open jobs" headingLevel={2} actions={goodActions} /></article>
			{/snippet}
			{#snippet bad()}
				<article><PageHeader title="Open jobs" headingLevel={2} actions={badActions} /></article>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

{#snippet goodActions()}<Button><Plus />New job</Button>{/snippet}
{#snippet badActions()}<Button>New</Button><Button>Export</Button><Button>Print</Button><Button>Share</Button>{/snippet}

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#snippet plain()}<PageHeader title="Open jobs" headingLevel={2} meta={facts} />{/snippet}
			{#snippet crumbs()}<PageHeader title="Boiler room" headingLevel={2} breadcrumbs={TRAIL} actions={rowActions} />{/snippet}
			{#snippet narrowRow()}<PageHeader title="Job 1042" headingLevel={2} back={{ href: "/jobs", label: "Jobs" }} actions={rowActions} />{/snippet}
			{#snippet narrowIcon()}<PageHeader title="Job 1042" headingLevel={2} back={{ href: "/jobs", label: "" }} actionsLayout="icon" actions={iconAction} />{/snippet}
			{#snippet described()}<PageHeader title="Job 1042" headingLevel={2} description={ABOUT} meta={facts} />{/snippet}
			{#snippet longTitle()}<PageHeader title="Annual inspection of the boiler room at the north depot" headingLevel={2} leading={tile} trailing={pill} />{/snippet}
			{#snippet describedTile()}<PageHeader title="Job 1042" headingLevel={2} leading={tile} description={ABOUT} meta={facts} />{/snippet}
			{#snippet withFigure()}<PageHeader title="Invoice 2031" headingLevel={2} back={{ href: "/invoices", label: "Invoices" }} trailing={pill} figure={amount} meta={facts} />{/snippet}
			{#snippet figureActions()}<PageHeader title="Invoice 2031" headingLevel={2} figure={amount} actions={rowActions} />{/snippet}
			{#snippet figureLong()}<PageHeader title="Annual inspection of the boiler room at the north depot" headingLevel={2} figure={amount} />{/snippet}
			{#snippet figureIcon()}<PageHeader title="Invoice 2031" headingLevel={2} leading={tile} figure={amount} actionsLayout="icon" actions={iconAction} />{/snippet}
			{#snippet withTabs()}<PageHeader title="Job 1042" headingLevel={2} meta={facts} tabs={tabRow} />{/snippet}
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, plain)}<figcaption class="text-xs text-(--au-ink-3)">Title and meta</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, described, "described")}<figcaption class="text-xs text-(--au-ink-3)">A description, then the meta line</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(360, longTitle, "long-title")}<figcaption class="text-xs text-(--au-ink-3)">A long title: the pill moves under it, the icon stays beside both</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, describedTile, "leading-described")}<figcaption class="text-xs text-(--au-ink-3)">An icon or an avatar stands beside the title, the description and the facts</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(360, describedTile, "leading-described-narrow")}<figcaption class="text-xs text-(--au-ink-3)">The same on a phone</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, crumbs, "crumbs-wide")}<figcaption class="text-xs text-(--au-ink-3)">A trail from a 40rem header</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(360, narrowRow, "actions-row")}<figcaption class="text-xs text-(--au-ink-3)">actionsLayout="row": the actions under the title</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(360, narrowIcon, "actions-icon")}<figcaption class="text-xs text-(--au-ink-3)">actionsLayout="icon": one icon button on the title line; an empty back label reads "Back"</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, withFigure, "figure")}<figcaption class="text-xs text-(--au-ink-3)">A figure: the record's one number at the end of the title line, on its baseline</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(880, figureActions, "figure-beside")}<figcaption class="text-xs text-(--au-ink-3)">A figure and actions: more room between them than between two buttons</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(600, figureActions, "figure-actions")}<figcaption class="text-xs text-(--au-ink-3)">Too little room for all three: the actions move down first</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(320, figureLong, "figure-narrow")}<figcaption class="text-xs text-(--au-ink-3)">On a phone the figure stands under a long title</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(600, figureLong, "figure-two-lines")}<figcaption class="text-xs text-(--au-ink-3)">Beside a title of two lines the figure stands on the first one</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(530, figureIcon, "figure-icon")}<figcaption class="text-xs text-(--au-ink-3)">With a leading part and one icon button, all on the title line</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(360, figureIcon, "figure-icon-narrow")}<figcaption class="text-xs text-(--au-ink-3)">The same on a phone: the leading part and the button stay, the figure moves under the title</figcaption></figure>
			<figure class="m-0 flex flex-col gap-1.5">{@render box(720, withTabs)}<figcaption class="text-xs text-(--au-ink-3)">Local tabs under the header</figcaption></figure>
		</div>
	{/snippet}
</Story>

<!-- The same page heads under each way to place the leading part; the pill's gap is the second question. -->
<Story name="Leading part" exportName="LeadingPart" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			{#each LEADING_CHOICES as choice (choice.id)}
				{#snippet long()}<PageHeader title="Annual inspection of the boiler room at the north depot" headingLevel={2} leading={tile} leadingAlign={choice.align} trailing={pill} style={choice.style} />{/snippet}
				{#snippet described()}<PageHeader title="Annual inspection of the boiler room" headingLevel={2} leading={tile} leadingAlign={choice.align} trailing={pill} description={ABOUT} meta={facts} style={choice.style} />{/snippet}
				{#snippet portrait()}<PageHeader title="Robin Example" headingLevel={2} leading={picture} leadingAlign={choice.align} trailing={pill} meta={facts} actions={rowActions} style={choice.style} />{/snippet}
				<section class="flex flex-col gap-3" data-testid={choice.id}>
					<p class="m-0 text-sm font-medium text-(--au-ink-1)">{choice.label}</p>
					<div class="flex flex-wrap items-start gap-4">
						{@render box(360, long, `${choice.id}-long`)}
						{@render box(360, described, `${choice.id}-described`)}
						{@render box(720, portrait, `${choice.id}-portrait`)}
					</div>
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

{#snippet picture()}<Avatar name="Robin Example" size="lg" />{/snippet}

{#snippet tile()}<span class="grid size-10 place-items-center rounded-lg bg-(--au-primary-tint) text-(--au-primary-on-tint)"><Flame class="size-5" aria-hidden="true" /></span>{/snippet}

{#snippet amount()}<span class="sr-only">Amount due: </span><Money valueInCents={128_450} class="font-semibold" />{/snippet}

{#snippet tabRow()}
	<Tabs aria-label="Job sections" items={JOB_TABS} value="details" />
{/snippet}

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<PageHeader title="Job 1042" headingLevel={2} back={{ href: "/jobs", label: "Jobs" }} trailing={pill} actions={rowActions} meta={facts} />{/snippet}
		{#snippet withFigure()}<PageHeader title="Invoice 2031" headingLevel={2} leading={tile} figure={amount} actions={rowActions} />{/snippet}
		<div dir="rtl" class="flex flex-col gap-6">{@render box(720, body)}{@render box(880, withFigure, "figure-rtl")}</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<PageHeader title="Job 1042" headingLevel={2} breadcrumbs={TRAIL} trailing={pill} actions={rowActions} meta={facts} />{/snippet}
		{@render box(320, body)}
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<PageHeader title="Wartungsvertragsverlängerungsbestätigung für das Heizkraftwerk Nord" headingLevel={2} back={{ href: "/jobs", label: "Instandhaltungsaufträge mit sehr langem Namen" }} actions={rowActions} meta={facts} />{/snippet}
		<div class="flex flex-col gap-4" lang="de">
			{@render box(360, body)}
			{@render box(720, body)}
		</div>
	{/snippet}
</Story>

<!-- CSS zoom scales every rem the way page zoom does; a font size on the frame would not reach them. -->
<Story name="Zoom" exportName="Zoom" tags={["!dev"]}>
	{#snippet template()}
		{#snippet body()}<PageHeader title="Job 1042" headingLevel={2} back={{ href: "/jobs", label: "Jobs" }} actions={rowActions} meta={facts} />{/snippet}
		<div style="zoom: 2">{@render box(320, body)}</div>
	{/snippet}
</Story>
