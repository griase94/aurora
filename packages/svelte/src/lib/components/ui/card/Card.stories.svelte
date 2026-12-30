<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import Pencil from "@lucide/svelte/icons/pencil";
	import { expect, userEvent } from "storybook/test";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Button } from "@aurora/svelte/button";
	import { Card } from "@aurora/svelte/card";
	import { Checkbox } from "@aurora/svelte/checkbox";
	import { WELL_SURFACE } from "@aurora/svelte/classes";
	import { CopyField } from "@aurora/svelte/copy-field";
	import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
	import { FactsTable, type FactRow } from "@aurora/svelte/facts-table";
	import { IconButton } from "@aurora/svelte/icon-button";
	import { de } from "@aurora/svelte/locales/de";
	import { Money } from "@aurora/svelte/money-display";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { Switch } from "@aurora/svelte/switch";
	import * as Table from "@aurora/svelte/table";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const HEADINGS = ["title", "caps"] as const;
	const INSETS = ["regular", "compact", "none"] as const;

	/** An invented lease of an invented house. */
	const LEASE: FactRow[] = [
		{ label: "Tenant", value: "Imani Rookwood" },
		{ label: "Room", value: "Unit 4, ground floor" },
		{ label: "Runs until", value: "30 April 2031", variant: "date" },
	];
	const PAYMENTS = [
		{ id: "p1", month: "January", room: "Unit 4", cents: 48000 },
		{ id: "p2", month: "February", room: "Unit 4", cents: 48000 },
		{ id: "p3", month: "March", room: "Unit 4, store", cents: 123450 },
	];
	/** Enough rows for a page to scroll. */
	const YEARS = Array.from({ length: 30 }, (_, i) => ({ id: `y${i}`, month: `Month ${i + 1}`, room: "Unit 4", cents: 48000 }));
	const ROOMS = [
		{ id: "r1", name: "Harbour Bakery", place: "Unit 1", cents: 62000 },
		{ id: "r2", name: "Noor Tanaka", place: "Unit 2", cents: 39500 },
		{ id: "r3", name: "Orchard Row Printing Cooperative", place: "Units 5 and 6", cents: 1284000 },
	];

	const kit: KitParameters = {
		importLine: 'import { Card } from "@aurora/svelte/card";',
		status: "unverified",
		purpose: "Put one thing you could point at on a surface, with its head, content and foot on the same lines in every card.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/card/Card.svelte",
		anatomy: [
			{ n: 1, label: "Title", selector: '[data-slot="card-title"]' },
			{ n: 2, label: "Description", selector: '[data-slot="card-description"]' },
			{ n: 3, label: "Aside", selector: '[data-slot="card-aside"]' },
			{ n: 4, label: "Content", selector: '[data-slot="card-content"]' },
			{ n: 5, label: "Actions", selector: '[data-slot="card-actions"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Goes to the card's link first, then to the buttons in its head and its foot.", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Follows the link of a card with `href`.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "regular", classes: "--card-pad: 24px, 16 below 640; head to content 16, content to foot 24", guard: "the inset of every card" },
			{ size: "compact", classes: "16px everywhere; content to foot 16", guard: "for a narrow column" },
			{ size: "none", classes: "content to the ring; head and foot keep --card-pad", guard: "rows and cells stand on the head's edge" },
		],
		tokens: [
			"--au-card-title-size",
			"--au-card-head-gap",
			"--card-pad",
			"--caps-label-size",
			"--caps-label-ink",
			"--au-table-inset",
			"--au-control-h-row",
			"--au-edge-hairline",
			"--au-radius-surface",
			"--au-focus-ring",
			"--dur-fast",
		],
		related: [
			"Components/Data display/StatCard",
			"Components/Data display/FactsTable",
			"Components/Data display/EntityList",
			"Components/Data display/Table",
		],
		guards: [
			"packages/svelte/src/lib/components/ui/card/card.test.ts",
			"packages/svelte/src/lib/components/ui/card/card.ssr.test.ts",
			"packages/svelte/src/lib/components/ui/card/card.hydrate.test.ts",
			"apps/docs/tests/kit/card.spec.ts",
		],
		knownIssues: [
			{
				kind: "note",
				date: "2026-12-24",
				what: "The text of a link card cannot be selected with a mouse, because the link lies over it. Leave `href` off where people copy from the card, and put a link into `actions`.",
				where: "packages/svelte/src/lib/components/ui/card/Card.svelte",
			},
		],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Card",
		component: Card,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			title: { control: "text" },
			description: { control: "text" },
			heading: { control: "inline-radio", options: [...HEADINGS] },
			headingLevel: { control: "inline-radio", options: [2, 3, 4] },
			inset: { control: "inline-radio", options: [...INSETS] },
			href: { control: "text" },
		},
		args: { title: "Lease of Unit 4", description: "Signed in spring", heading: "title", headingLevel: 2, inset: "regular" },
	});
</script>

<script lang="ts">
	let presses = $state(0);
	let keys = $state(false);
</script>

{#snippet edit()}<IconButton icon={Pencil} aria-label="Edit the lease" />{/snippet}
{#snippet leaseFoot()}
	<Button variant="secondary">Renew the lease</Button>
	<Button variant="ghost">Print</Button>
{/snippet}

{#snippet record()}
	<Card class="w-full max-w-xl" title="Lease of Unit 4" description="Signed in spring, renewed once">
		{#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
		{#snippet actions()}{@render leaseFoot()}{/snippet}
		<FactsTable rows={LEASE} />
	</Card>
{/snippet}

{#snippet payments(label: string, rows = PAYMENTS, stickyHead = false)}
	<Table.Root variant="plain" rowUse="read" aria-label={label} {stickyHead}>
		<Table.Header>
			<Table.Row>
				<Table.Head label="Month" />
				<Table.Head label="Room" />
				<Table.Head label="Rent" numeric />
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as row (row.id)}
				<Table.Row>
					<Table.RowHeader>{row.month}</Table.RowHeader>
					<Table.Cell>{row.room}</Table.Cell>
					<Table.Cell numeric><Money valueInCents={row.cents} currency="EUR" /></Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

{#snippet rooms(label: string)}
	<EntityList {label}>
		{#each ROOMS as room (room.id)}
			<EntityRow role="listitem" title={room.name} href="#{room.id}">
				{#snippet meta()}<span>{room.place}</span>{/snippet}
				{#snippet trailing()}<Money valueInCents={room.cents} currency="EUR" />{/snippet}
			</EntityRow>
		{/each}
	</EntityList>
{/snippet}

{#snippet german(id: string)}
	<div class="grid gap-4">
		<Card
			title="Veranstaltungsraumnutzungsvereinbarung einschließlich Nebenkostenvorauszahlung"
			description="Unterschrieben im Frühjahr, zuletzt verlängert für zwei weitere Jahre"
			data-testid="{id}-title"
		>
			{#snippet aside()}<Money valueInCents={12345678} currency="EUR" />{/snippet}
			{#snippet actions()}
				<Button variant="secondary">Vereinbarung verlängern</Button>
				<Button variant="ghost">Drucken</Button>
			{/snippet}
			Saal im Erdgeschoss mit Bestuhlung, Küche und Lagerraum.
		</Card>
		<Card heading="caps" title="Betriebskostenabrechnungszeitraum" data-testid="{id}-caps">
			{#snippet aside()}<Button variant="ghost">Bearbeiten</Button>{/snippet}
			Januar bis Dezember
		</Card>
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<Card
			class="max-w-xl"
			title={(args.title as string | undefined) || "Lease of Unit 4"}
			href={args.href || undefined}
			description={args.description}
			heading={args.heading}
			headingLevel={args.headingLevel}
			inset={args.inset}
		>
			{#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
			{#snippet actions()}{@render leaseFoot()}{/snippet}
			Ground floor, with a store room and the use of the yard.
		</Card>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render record()}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}{@render record()}{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A well is a step down in tone. The card keeps the only edge, and the note reads as part of it."
			badWhy="Two edges inside each other: you see boxes before you see the lease."
		>
			{#snippet good()}
				<Card title="Lease of Unit 4">
					<div class="{WELL_SURFACE} p-3">The key is with the caretaker.</div>
				</Card>
			{/snippet}
			{#snippet bad()}
				<Card title="Lease of Unit 4">
					<Card inset="compact">The key is with the caretaker.</Card>
				</Card>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Headings" exportName="Headings" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-3xl gap-4">
			<Card title="Lease of Unit 4" description="Signed in spring">
				{#snippet aside()}{@render edit()}{/snippet}
				<FactsTable rows={LEASE} />
			</Card>
			<div class="grid grid-cols-[repeat(auto-fit,minmax(min(16rem,100%),1fr))] gap-4">
				<!-- With a button and without one the line under the label stands at one height. -->
				<Card heading="caps" title="Tenant" data-testid="caps-action">
					{#snippet aside()}<IconButton icon={Pencil} aria-label="Edit the tenant" />{/snippet}
					Imani Rookwood
				</Card>
				<Card heading="caps" title="Deposit" data-testid="caps-figure">
					{#snippet aside()}<Money valueInCents={96000} currency="EUR" />{/snippet}
					Paid in two parts
				</Card>
				<Card heading="caps" title="Keys" data-testid="caps-plain">Two, with the caretaker</Card>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Insets" exportName="Insets" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-3xl gap-4">
			{#each ["regular", "compact"] as const as inset (inset)}
				<Card {inset} title={inset} description="The content stands under the title.">
					{#snippet actions()}<Button variant="secondary">Renew the lease</Button>{/snippet}
					Ground floor, with a store room and the use of the yard.
				</Card>
			{/each}
			<Card inset="none" title="Payments" description="A table to the card's edge" data-testid="inset-table">
				{#snippet aside()}<Money valueInCents={219450} currency="EUR" />{/snippet}
				{@render payments("Payments")}
			</Card>
			<Card inset="none" heading="caps" title="Rooms let" data-testid="inset-list">
				{#snippet actions()}<Button variant="secondary">Add a room</Button>{/snippet}
				{@render rooms("Rooms let")}
			</Card>
			<Card inset="none" data-testid="inset-bare">{@render payments("Payments without a head")}</Card>
		</div>
	{/snippet}
</Story>

<!-- The table's head sticks to the top of the page while the card passes under it. -->
<Story name="Sticky table head" exportName="StickyHead" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-3xl">
			<Card inset="none" title="Payments" data-testid="sticky">
				{@render payments("Payments with a sticky head", YEARS, true)}
			</Card>
			<div style="block-size: 60rem"></div>
		</div>
	{/snippet}
</Story>

<Story name="Aside" exportName="Aside" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-md gap-4">
			<Card title="An icon button">
				{#snippet aside()}{@render edit()}{/snippet}
				The head is as tall as its title.
			</Card>
			<Card title="A button" data-testid="aside-button">
				{#snippet aside()}<Button variant="ghost">Edit</Button>{/snippet}
				The head is as tall as its title.
			</Card>
			<Card title="A figure" data-testid="aside-figure">
				{#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
				It shares the title's baseline.
			</Card>
			<Card title="A state">
				{#snippet aside()}<StatusPill tone="success">Signed</StatusPill>{/snippet}
				One pill, one word.
			</Card>
			<Card title="A title that needs more than one line beside a figure" description="The aside stays on the first line.">
				{#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
			</Card>
			<Card title="An aside that does not fit goes under the text" class="max-w-72" data-testid="aside-under">
				{#snippet aside()}<Button variant="ghost">Compare with last year</Button>{/snippet}
				The title is never cut.
			</Card>
			<Card data-testid="untitled-button">
				{#snippet aside()}{@render edit()}{/snippet}
				Without a title the aside stands on the first line of the content, which wraps beside it.
			</Card>
			<Card data-testid="untitled-figure">
				{#snippet aside()}<Money valueInCents={48000} currency="EUR" />{/snippet}
				{#snippet actions()}<Button variant="secondary">Renew the lease</Button>{/snippet}
				A figure shares that line's baseline.
			</Card>
		</div>
	{/snippet}
</Story>

<Story name="Link cards" exportName="LinkCards" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-4xl grid-cols-[repeat(auto-fit,minmax(min(16rem,100%),1fr))] gap-4">
			<Card title="Unit 4" description="Ground floor" href="#unit-4" data-testid="link-card">
				{#snippet aside()}
					<IconButton icon={Pencil} aria-label="Edit Unit 4" onclick={() => (presses += 1)} />
				{/snippet}
				{#snippet actions()}
					<Button variant="secondary" onclick={() => (presses += 1)}>Reserve</Button>
					<Button variant="ghost" disabled>Release</Button>
				{/snippet}
				With a store room and the use of the yard.
			</Card>
			<Card title="Unit 5" description="First floor" href="#unit-5">
				{#snippet aside()}<Money valueInCents={39500} currency="EUR" />{/snippet}
				{#snippet actions()}<Button variant="secondary">Reserve</Button>{/snippet}
				North light, no lift. The kitchen on the floor is shared with two others.
			</Card>
			<Card title="Yard" href="#yard">Open in summer.</Card>
		</div>
		<p class="mt-4 text-meta text-ink-500" data-testid="presses">Buttons pressed: {presses}</p>
	{/snippet}
</Story>

<Story name="Link card with controls" exportName="LinkControls" tags={["!dev"]}>
	{#snippet template()}
		<Card class="max-w-md" title="Unit 4" href="#unit-4" data-testid="link-controls">
			<div class="grid justify-items-start gap-3">
				<p class="m-0" data-testid="plain-text">With a store room and the use of the yard.</p>
				<a class="hit-area text-primary-text underline underline-offset-2" href="#house-rules">House rules</a>
				<Checkbox bind:checked={keys}>Keys handed over</Checkbox>
				<CopyField label="Room code" field="room" value="ST-0004" />
			</div>
		</Card>
	{/snippet}
</Story>

<!-- Every size of control on the title's line, and every heading with an aside that had to go under it. -->
<Story name="Aside controls" exportName="AsideControls" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-md gap-4" data-testid="centred">
			<Card title="A button">
				{#snippet aside()}<Button variant="ghost">Edit</Button>{/snippet}
			</Card>
			<Card title="A small button">
				{#snippet aside()}<Button size="sm" variant="secondary">Edit</Button>{/snippet}
			</Card>
			<Card title="A link button">
				{#snippet aside()}<Button variant="link" href="#edit">Edit</Button>{/snippet}
			</Card>
			<Card title="An icon button">
				{#snippet aside()}{@render edit()}{/snippet}
			</Card>
			<Card title="A switch">
				{#snippet aside()}<Switch aria-label="Heating" />{/snippet}
			</Card>
			<Card heading="caps" title="Under a caps label">
				{#snippet aside()}<Button size="sm" variant="secondary">Edit</Button>{/snippet}
			</Card>
		</div>
		<div class="mt-8 grid max-w-72 gap-4">
			<Card title="A title with several words" data-testid="wrapped-regular">
				{#snippet aside()}<Button variant="secondary">Compare with last year</Button>{/snippet}
				The content keeps its distance.
			</Card>
			<Card inset="none" title="A title with several words" data-testid="wrapped-none">
				{#snippet aside()}<Button variant="secondary">Compare with last year</Button>{/snippet}
				<p class="m-0 px-(--card-pad) pb-(--card-pad)">The content keeps its distance.</p>
			</Card>
			<Card heading="caps" title="A label with several words" data-testid="wrapped-caps">
				{#snippet aside()}<Button variant="secondary">Compare with last year</Button>{/snippet}
				The line keeps its distance.
			</Card>
		</div>
	{/snippet}
</Story>

<Story name="Foot" exportName="Foot" tags={["!dev"]}>
	{#snippet template()}
		<!-- One row, one height: the feet stand on one line, whatever is above them. -->
		<div class="grid max-w-4xl grid-cols-[repeat(auto-fit,minmax(min(18rem,100%),1fr))] gap-4">
			<Card title="Unit 4">
				{#snippet actions()}{@render leaseFoot()}{/snippet}
				Ground floor.
			</Card>
			<Card title="Unit 5">
				{#snippet actions()}
					<Button variant="secondary">Renew the lease</Button>
					<Button variant="secondary">Hand over the keys</Button>
					<Button variant="ghost">Print</Button>
				{/snippet}
				First floor, north light, no lift. The kitchen on the floor is shared with two others, and the yard is open
				in summer.
			</Card>
		</div>
	{/snippet}
</Story>

<Story name="Few parts" exportName="FewParts" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-md gap-4">
			<Card title="Only a title" />
			<Card>Only content.</Card>
			<Card title="Payments" inset="none">
				<p class="m-0 px-(--card-pad) pb-(--card-pad)">No payment yet. The first one is due in May.</p>
			</Card>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas }) => {
		// Enter on a link is the browser's own click, which only real keys bring:
		// card.spec.ts presses it on this story.
		const link = canvas.getByRole("link", { name: "Unit 4" });
		link.focus();
		await expect(link).toHaveFocus();
		await userEvent.tab();
		await expect(canvas.getByRole("button", { name: "Edit Unit 4" })).toHaveFocus();
		await userEvent.tab();
		await expect(canvas.getByRole("button", { name: "Reserve" })).toHaveFocus();
	}}
>
	{#snippet template()}
		<Card class="max-w-md" title="Unit 4" href="#unit-4">
			{#snippet aside()}<IconButton icon={Pencil} aria-label="Edit Unit 4" />{/snippet}
			{#snippet actions()}<Button variant="secondary">Reserve</Button>{/snippet}
			Ground floor.
		</Card>
	{/snippet}
</Story>

<Story name="Long German words" exportName="LongGerman" tags={["!dev"]}>
	{#snippet template()}
		<AuroraRoot locale="de-DE" currency="EUR" messages={de} class="w-[320px] max-w-full">
			{@render german("german")}
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<AuroraRoot dir="rtl" locale="ar" currency="EUR" class="grid max-w-xl gap-4">
			<Card title="عقد الاستوديو" description="تم التوقيع في الربيع">
				{#snippet aside()}<Money valueInCents={48000} />{/snippet}
				{#snippet actions()}<Button variant="secondary">تجديد العقد</Button>{/snippet}
				الطابق الأرضي مع غرفة تخزين.
			</Card>
			<Card heading="caps" title="المستأجر">
				{#snippet aside()}<IconButton icon={Pencil} aria-label="تعديل" />{/snippet}
				نور تاناكا
			</Card>
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="grid gap-4 rounded-xl bg-(--au-surface) p-4">
			{@render record()}
			<Card class="max-w-xl" inset="none" title="Payments">{@render payments("Payments in the dark")}</Card>
		</AuroraRoot>
	{/snippet}
</Story>

<!-- Printed, or with the browser's print emulation: an edge without a shadow, and no buttons at the foot. -->
<Story name="Print" exportName="Print" tags={["!dev"]}>
	{#snippet template()}{@render record()}{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-x-8 gap-y-10">
			{#each [288, 480, 720] as w (w)}
				<div data-fit-part="width-{w}" style="inline-size: {w}px; max-inline-size: 100%">
					{@render record()}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-x-8 gap-y-10">
			{#each [288, 640] as w (w)}
				<div data-fit-part="container-{w}" class="grid gap-4" style="inline-size: {w}px; max-inline-size: 100%; container-type: inline-size">
					<Card heading="caps" title="Tenant" href="#tenant">
						{#snippet aside()}<IconButton icon={Pencil} aria-label="Edit the tenant" />{/snippet}
						Imani Rookwood
					</Card>
					<Card inset="none" title="Rooms let">{@render rooms("Rooms let")}</Card>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- An ultra-wide screen: a card fills what its column gives it, so the grid decides the measure. -->
<Story name="Ultra-wide" exportName="UltraWide" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-[150rem] grid-cols-[repeat(auto-fit,minmax(min(22rem,100%),1fr))] gap-4">
			{@render record()}
			<Card title="Tenant" description="Since the spring">
				{#snippet aside()}{@render edit()}{/snippet}
				Imani Rookwood
			</Card>
			<Card inset="none" title="Rooms let">{@render rooms("Rooms let, wide")}</Card>
			<Card inset="none" title="Payments">{@render payments("Payments, wide")}</Card>
		</div>
	{/snippet}
</Story>
