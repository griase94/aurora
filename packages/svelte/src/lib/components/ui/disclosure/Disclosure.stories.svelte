<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import FileText from "@lucide/svelte/icons/file-text";
	import { expect, waitFor } from "storybook/test";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { Avatar } from "@aurora/svelte/avatar";
	import { Button } from "@aurora/svelte/button";
	import { CARD_PAD, CARD_SURFACE } from "@aurora/svelte/classes";
	import { Disclosure, DisclosureGroup } from "@aurora/svelte/disclosure";
	import { DropdownMenuItem } from "@aurora/svelte/dropdown-menu";
	import { RowActionsMenu } from "@aurora/svelte/entity-row";
	import * as Field from "@aurora/svelte/field";
	import { ErrorSummary } from "@aurora/svelte/field-messages";
	import { Input } from "@aurora/svelte/input";
	import { de } from "@aurora/svelte/locales/de";
	import { Money } from "@aurora/svelte/money-display";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const VARIANTS = ["plain", "row", "card"] as const;

	interface Sum {
		key: string;
		title: string;
		description: string;
		lines: { label: string; cents: number }[];
	}
	/** Invented costs of an invented workshop. */
	const COSTS: Sum[] = [
		{
			key: "rooms",
			title: "Rooms",
			description: "3 receipts",
			lines: [
				{ label: "Workshop hall, two days", cents: 84000 },
				{ label: "Heating", cents: 6250 },
				{ label: "Cleaning", cents: 12000 },
			],
		},
		{
			key: "material",
			title: "Material",
			description: "2 receipts",
			lines: [
				{ label: "Paper and paint", cents: 23890 },
				{ label: "Tool hire", cents: 118040 },
			],
		},
		{
			key: "travel",
			title: "Travel",
			description: "2 receipts",
			lines: [
				{ label: "Train tickets", cents: 9680 },
				{ label: "Van, one day", cents: 7900 },
			],
		},
	];
	const GERMAN: Sum[] = [
		{
			key: "raum",
			title: "Veranstaltungsraumnutzungsgebühren einschließlich Nebenkostenvorauszahlung",
			description: "3 Belege, davon einer ohne Rechnungsnummer",
			lines: [
				{ label: "Saalmiete für zwei Tage einschließlich Bestuhlung", cents: 123456789 },
				{ label: "Heizkostenvorauszahlung", cents: 6250 },
			],
		},
		{
			key: "reise",
			title: "Fahrtkostenerstattungen",
			description: "2 Belege",
			lines: [{ label: "Bahnfahrkarten", cents: 9680 }],
		},
	];
	const ARABIC: Sum[] = [
		{ key: "hall", title: "القاعات", description: "إيصالان", lines: [{ label: "قاعة الورشة", cents: 84000 }, { label: "التدفئة", cents: 6250 }] },
		{ key: "tools", title: "المواد", description: "إيصال واحد", lines: [{ label: "ورق وألوان", cents: 23890 }] },
	];
	const total = (sum: Sum) => sum.lines.reduce((all, line) => all + line.cents, 0);

	const kit: KitParameters = {
		importLine: 'import { Disclosure, DisclosureGroup } from "@aurora/svelte/disclosure";',
		status: "unverified",
		purpose: "Keep detail most people do not need at once behind a row that already says enough.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/disclosure/Disclosure.svelte",
		anatomy: [
			{ n: 1, label: "Row, the pressable part", selector: '[data-slot="disclosure-summary"]' },
			{ n: 2, label: "Title", selector: '[data-slot="disclosure-title"]' },
			{ n: 3, label: "Trailing", selector: '[data-slot="disclosure-trailing"]' },
			{ n: 4, label: "Chevron", selector: '[data-slot="disclosure-chevron"]' },
			{ n: 5, label: "Content", selector: '[data-slot="disclosure-content"]' },
		],
		keymap: [
			{ keys: "Enter / Space", effect: "Opens and closes the row; focus stays on it.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "Goes on into the content of an open row, and past a closed one.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "row", classes: "row control height + 8 px: 48, compact 40", guard: "at least 44 px under a coarse pointer" },
			{ size: "card", classes: "one line of title + 16 px above and below", guard: "the whole closed card is pressable" },
			{ size: "plain", classes: "the small control height", guard: "44 px under a coarse pointer" },
		],
		tokens: [
			"--au-disclosure-leading-size",
			"--au-disclosure-content-end",
			"--au-control-h-row",
			"--au-control-h-sm",
			"--au-edge-hairline",
			"--au-surface-hover",
			"--au-surface-sunken",
			"--au-radius-control",
			"--dur-fast",
			"--dur-base",
		],
		related: ["Components/Data display/FactsTable", "Components/Overlays/Toggletip"],
		guards: [
			"packages/svelte/src/lib/components/ui/disclosure/disclosure.test.ts",
			"packages/svelte/src/lib/components/ui/disclosure/disclosure.ssr.test.ts",
			"packages/svelte/src/lib/components/ui/disclosure/disclosure.hydrate.test.ts",
			"apps/docs/tests/kit/disclosure.spec.ts",
		],
		knownIssues: [
			{
				kind: "note",
				date: "2026-12-24",
				what: "That find-in-page opens a closed row is the browser's doing and is not covered by a test: a test cannot start the browser's own search.",
				where: "apps/docs/tests/kit/disclosure.spec.ts",
			},
		],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Disclosure",
		component: Disclosure,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			variant: { control: "inline-radio", options: [...VARIANTS] },
			chevron: { control: "inline-radio", options: ["end", "start"] },
			title: { control: "text" },
			description: { control: "text" },
			reason: { control: "text" },
			disabled: { control: "boolean" },
			pending: { control: "boolean" },
			loading: { control: "boolean" },
		},
		args: { title: "Three receipts are missing", variant: "row", chevron: "end" },
	});
</script>

<script lang="ts">
	let refused = $state(false);
</script>

{#snippet amounts(sum: Sum)}
	<dl class="m-0 grid gap-2">
		{#each sum.lines as line (line.label)}
			<div class="flex flex-wrap items-baseline justify-between gap-x-4">
				<dt class="min-w-0 [overflow-wrap:anywhere]">{line.label}</dt>
				<!-- Quieter than the sum it adds up to; one width in RTL, so the digits end together. -->
				<dd class="m-0 ms-auto text-right rtl:min-w-20"><Money class="font-normal text-ink-700" valueInCents={line.cents} currency="EUR" /></dd>
			</div>
		{/each}
	</dl>
{/snippet}

{#snippet sums(list: Sum[], open?: string, chevron: "start" | "end" = "end")}
	<DisclosureGroup {chevron} openKeys={open ? [open] : []}>
		{#each list as sum (sum.key)}
			<Disclosure key={sum.key} title={sum.title} description={sum.description}>
				{#snippet trailing()}<Money class="text-right rtl:min-w-20" valueInCents={total(sum)} currency="EUR" />{/snippet}
				{@render amounts(sum)}
			</Disclosure>
		{/each}
	</DisclosureGroup>
{/snippet}

{#snippet costsCard()}
	<section class="{CARD_SURFACE} {CARD_PAD} w-full max-w-xl">
		<h3 class="m-0 mb-2 text-title-s font-semibold text-ink-900">Workshop costs</h3>
		{@render sums(COSTS, "rooms")}
	</section>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="max-w-xl">
			<Disclosure
				title={args.title ?? ""}
				description={args.description}
				reason={args.reason}
				variant={args.variant}
				chevron={args.chevron}
				disabled={args.disabled}
				pending={args.pending}
				loading={args.loading}
			>
				Paper and paint, tool hire, and the van. Add them before the books are closed.
			</Disclosure>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render costsCard()}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-full max-w-md">{@render sums(COSTS.slice(0, 1), "rooms")}</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The closed row says what is inside and how much it is. Most people never need to open it."
			badWhy="The row says nothing, so everybody has to open it to find out."
		>
			{#snippet good()}
				<Disclosure variant="row" title="Travel" description="2 receipts">
					{#snippet trailing()}<Money valueInCents={17580} currency="EUR" />{/snippet}
					Train tickets and a van for one day.
				</Disclosure>
			{/snippet}
			{#snippet bad()}
				<Disclosure variant="row" title="More details">Train tickets and a van for one day.</Disclosure>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Variants" exportName="Variants" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-xl gap-10">
			{#each VARIANTS as variant (variant)}
				<section class="grid gap-2">
					<p class="m-0 text-meta text-ink-500"><code>variant="{variant}"</code></p>
					<Disclosure {variant} title="How the share is worked out" open>
						The costs are divided by the days each group used the hall.
					</Disclosure>
				</section>
			{/each}
			<section class="grid gap-2">
				<p class="m-0 text-meta text-ink-500">a card inside a card is a well</p>
				<div class="{CARD_SURFACE} {CARD_PAD}">
					<Disclosure variant="card" title="How the share is worked out">
						The costs are divided by the days each group used the hall.
					</Disclosure>
				</div>
			</section>
		</div>
	{/snippet}
</Story>

<Story name="Group" exportName="Group" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-xl gap-10">
			{#each ["multiple", "single"] as const as type (type)}
				<section>
					<p class="m-0 text-meta text-ink-500"><code>type="{type}"</code></p>
					<DisclosureGroup {type} data-testid="group-{type}">
						{#each COSTS as sum, i (sum.key)}
							<Disclosure key={sum.key} title={sum.title} description={sum.description} open={i === 0}>
								{#snippet trailing()}<Money valueInCents={total(sum)} currency="EUR" />{/snippet}
								{@render amounts(sum)}
							</Disclosure>
						{/each}
					</DisclosureGroup>
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Tall content above the row that is pressed, in a page that scrolls: the row stands still. -->
<Story name="Standing still" exportName="StandingStill" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-xl">
			<div style="block-size: 40rem"></div>
			<DisclosureGroup type="single">
				{#each COSTS as sum, i (sum.key)}
					<Disclosure title={sum.title} open={i === 0} data-testid="still-{sum.key}">
						<div style="block-size: 20rem">{sum.description}</div>
					</Disclosure>
				{/each}
			</DisclosureGroup>
			<div style="block-size: 80rem"></div>
		</div>
	{/snippet}
</Story>

<Story name="With actions" exportName="WithActions" tags={["!dev"]}>
	{#snippet template()}
		<div class="{CARD_SURFACE} {CARD_PAD} max-w-xl">
			<DisclosureGroup>
				{#each COSTS as sum, i (sum.key)}
					<Disclosure title={sum.title} description={sum.description} open={i === 0}>
						{#snippet trailing()}<Money valueInCents={total(sum)} currency="EUR" />{/snippet}
						{#snippet actions()}
							<RowActionsMenu label="Actions for {sum.title}">
								{#snippet items({ close })}
									<DropdownMenuItem onSelect={close}>Rename</DropdownMenuItem>
									<DropdownMenuItem onSelect={close}>Add a receipt</DropdownMenuItem>
								{/snippet}
							</RowActionsMenu>
						{/snippet}
						{@render amounts(sum)}
					</Disclosure>
				{/each}
			</DisclosureGroup>
		</div>
	{/snippet}
</Story>

<Story name="Leading and trailing" exportName="LeadingTrailing" tags={["!dev"]}>
	{#snippet template()}
		<DisclosureGroup class="max-w-xl">
			<Disclosure title="Contract" description="Signed in spring" icon={FileText} open>
				{#snippet trailing()}<StatusPill tone="success">Valid</StatusPill>{/snippet}
				The content starts under the title, whatever stands before it.
			</Disclosure>
			<Disclosure title="Noor Tanaka" description="Orchard Row 7" open>
				{#snippet leading()}<Avatar name="Noor Tanaka" size="sm" />{/snippet}
				{#snippet trailing()}2 shifts{/snippet}
				Saturday morning and Sunday evening.
			</Disclosure>
		</DisclosureGroup>
	{/snippet}
</Story>

<Story name="In a form" exportName="InForm" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<!-- The summary's link opens the closed row and puts focus on the field. -->
		<form
			class="grid max-w-md gap-(--au-form-row-gap)"
			novalidate
			onsubmit={(e) => {
				e.preventDefault();
				refused = true;
			}}
		>
			<ErrorSummary
				items={refused
					? [{ key: "postcode", label: "Postcode", message: "Enter five digits.", target: `${ctx.id}-postcode` }]
					: []}
			/>
			<Field.Root for="{ctx.id}-name">
				<Field.Label>Name</Field.Label>
				<Input value="Harbour Bakery" />
			</Field.Root>
			<!-- Fields fill the row: no ruler to keep here. -->
			<Disclosure
				variant="row"
				title="Billing address"
				description="Only if it differs from the delivery address"
				style="--au-disclosure-content-end: 0px"
				data-testid="address"
			>
				<div class="grid gap-(--au-form-row-gap)">
					<Field.Root for="{ctx.id}-street">
						<Field.Label>Street</Field.Label>
						<Input value="Mill Road 4" />
					</Field.Root>
					<Field.Root for="{ctx.id}-postcode" error={refused ? "Enter five digits." : undefined}>
						<Field.Label>Postcode</Field.Label>
						<Input value="123" />
					</Field.Root>
				</div>
			</Disclosure>
			<Button type="submit">Save</Button>
		</form>
	{/snippet}
</Story>

<!-- The field is in the middle of a tall closed row, the last thing on the page, with a tall open row above it. -->
<Story name="Jump inside" exportName="JumpInside">
	{#snippet template(_args, ctx)}
		<form class="max-w-xl" onsubmit={(e) => e.preventDefault()}>
			<ErrorSummary
				items={[{ key: "deposit", label: "Deposit", message: "Enter an amount.", target: `${ctx.id}-deposit` }]}
			/>
			<Button type="submit">Save</Button>
			<div style="block-size: 20rem"></div>
			<DisclosureGroup type="single">
				<Disclosure title="Rooms" open data-testid="jump-from">
					<div style="block-size: 40rem">Workshop hall, two days.</div>
				</Disclosure>
				<Disclosure title="Tool hire" data-testid="jump-to">
					<div style="block-size: 35rem">Drills and saws, one day.</div>
					<Field.Root for="{ctx.id}-deposit">
						<Field.Label>Deposit</Field.Label>
						<Input required />
					</Field.Root>
					<div style="block-size: 35rem"></div>
				</Disclosure>
			</DisclosureGroup>
		</form>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<DisclosureGroup class="max-w-xl">
			<Disclosure title="Closed" description="It already says enough">Detail.</Disclosure>
			<Disclosure title="Open" open>The turned chevron says it; nothing else changes.</Disclosure>
			<Disclosure title="Pending" pending>Detail.</Disclosure>
			<Disclosure title="Loading" loading open>Detail.</Disclosure>
			<Disclosure title="Annual report" disabled reason="Opens once every receipt has been checked.">Detail.</Disclosure>
		</DisclosureGroup>
	{/snippet}
</Story>

<Story name="Chevron at the start" exportName="ChevronStart" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-xl">
			<DisclosureGroup chevron="start">
				<Disclosure title="Building" open>
					<DisclosureGroup chevron="start">
						<Disclosure title="Ground floor" open>Hall, kitchen, store.</Disclosure>
						<Disclosure title="First floor">Office and meeting room.</Disclosure>
					</DisclosureGroup>
				</Disclosure>
				<Disclosure title="Garden">Shed and greenhouse.</Disclosure>
			</DisclosureGroup>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas }) => {
		// Enter and Space on a summary are the browser's own click, which only real
		// keys bring: disclosure.spec.ts presses them on this story.
		const row = canvas.getByText("Travel").closest("summary")!;
		const details = row.closest("details")!;
		row.focus();
		await expect(row).toHaveFocus();
		for (const key of ["Enter", " "])
			await expect(row.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }))).toBe(true);
		row.click();
		await waitFor(() => expect(details.open).toBe(true));
		await expect(row).toHaveFocus();
		await expect(canvas.getByRole("link", { name: "See the ticket" })).toBeVisible();
		canvas.getByRole("link", { name: "See the ticket" }).focus();
		row.focus();
		row.click();
		await waitFor(() => expect(details.open).toBe(false));
		await expect(row).toHaveFocus();
	}}
>
	{#snippet template()}
		<div class="grid max-w-xl justify-items-start gap-4">
			<Disclosure variant="row" class="w-full" title="Travel">
				<a href="#ticket">See the ticket</a>
			</Disclosure>
			<Button variant="secondary">After</Button>
		</div>
	{/snippet}
</Story>

<Story name="Long German titles" exportName="LongGerman" tags={["!dev"]}>
	{#snippet template()}
		<AuroraRoot locale="de-DE" currency="EUR" messages={de} class="w-[336px] max-w-full px-2">
			{@render sums(GERMAN, "raum")}
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<AuroraRoot dir="rtl" locale="ar" class="grid max-w-xl gap-8">
			{@render sums(ARABIC, "hall")}
			{@render sums(ARABIC, "hall", "start")}
		</AuroraRoot>
	{/snippet}
</Story>

<!-- Printed, or with the browser's print emulation: the closed rows show their content, the last one does not. -->
<Story name="Print" exportName="Print" tags={["!dev"]}>
	{#snippet template()}
		<DisclosureGroup class="max-w-xl">
			<Disclosure title="Rooms" data-testid="print-open">Workshop hall, two days.</Disclosure>
			<Disclosure title="Internal note" forceOpenInPrint={false} data-testid="print-closed">Not on paper.</Disclosure>
		</DisclosureGroup>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template()}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="rounded-xl bg-(--au-surface) p-4">
			{@render costsCard()}
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-x-8 gap-y-10">
			{#each [288, 480, 720] as w (w)}
				<div data-fit-part="width-{w}" class="px-2" style="inline-size: {w}px; max-inline-size: 100%">
					{@render sums(COSTS, "material")}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-x-8 gap-y-10">
			{#each [288, 640] as w (w)}
				<div data-fit-part="container-{w}" style="inline-size: {w}px; max-inline-size: 100%; container-type: inline-size">
					<Disclosure variant="card" title={COSTS[1]!.title} description={COSTS[1]!.description} open>
						{#snippet trailing()}<Money valueInCents={total(COSTS[1]!)} currency="EUR" />{/snippet}
						{@render amounts(COSTS[1]!)}
					</Disclosure>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>
