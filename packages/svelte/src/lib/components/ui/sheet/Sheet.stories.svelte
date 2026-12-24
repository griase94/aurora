<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import Filter from "@lucide/svelte/icons/list-filter";
	import type { Tone } from "../../../styles/tone.js";
	import * as Sheet from "./index.js";
	import { Button } from "../button/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import PolicyProbe from "../overlay/PolicyProbe.svelte";
	import { GRABBER, type OverlayGrabber } from "../overlay/policy.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { FormFooter } from "../form-footer/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/sheet",
		importLine: 'import * as Sheet from "@aurora/svelte/sheet";',
		"status": "stable",
		"purpose": "A modal panel from an edge: filters, a detail, a longer form beside the page.",
		"lineage": "bits-ui",
		"source": "packages/svelte/src/lib/components/ui/sheet/sheet-content.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "Scrim",
				"selector": "[data-slot=\"sheet-overlay\"]"
			},
			{
				"n": 2,
				"label": "Surface: --elev-4, the page-facing edge rounded",
				"selector": "[data-slot=\"sheet-content\"]"
			},
			{
				"n": 3,
				"label": "Header: title and description",
				"selector": "[data-slot=\"sheet-header\"]"
			},
			{
				"n": 4,
				"label": "Body: the one scroll region; header and footer stay pinned",
				"selector": "[data-slot=\"sheet-body\"]"
			},
			{
				"n": 5,
				"label": "Footer: the actions, safe-area padded",
				"selector": "[data-slot=\"sheet-footer\"]"
			},
			{
				"n": 6,
				"label": "Close: the CloseButton on the title line, first in the tab order",
				"selector": "[data-overlay-close=\"sheet\"]"
			}
		],
		"keymap": [
			{
				"keys": "Esc",
				"effect": "Closes the sheet; focus returns to the trigger.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Tab / Shift+Tab",
				"effect": "Cycles inside the sheet (focus trap); the X comes first.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Back (browser or Android)",
				"effect": "Closes the sheet instead of leaving the page (closeOnBack, historyEntry).",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "start / end",
				"classes": "inline size sm 20rem, md 24rem, lg 32rem, at most the box minus 3rem (48px at most); full height",
				"guard": "overlay-canon.test.ts"
			},
			{
				"size": "top / bottom",
				"classes": "full width up to 40rem; block size up to sm 50 %, md 85 %, lg the box minus 3rem",
				"guard": "overlay-canon.test.ts"
			}
		],
		"tokens": [
			"--popover",
			"--au-scrim",
			"--elev-4",
			"--overlay-radius",
			"--overlay-radius-docked"
		],
		"related": [
			"Components/Overlays/Dialog",
			"Components/Overlays/BottomSheet",
			"Foundations/Overlay motion"
		],
		"guards": [
			"tests/unit/overlay-canon.test.ts",
			"apps/docs/tests/kit/overlay-contract.spec.ts",
			"packages/svelte/src/lib/components/ui/overlay-motion/overlay-motion.test.ts"
		],
		"knownIssues": [],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "--elev-4 instead of the card-edge lift, the page-facing edge on the overlay corner knob, header and footer on the 20/24 px inset, title text-title-s, the shared CloseButton placement, one spring.",
				"ref": "sheet-content.svelte"
			}
		]
	};

	const GRABBERS: OverlayGrabber[] = ["all", "bottom-sheet", "none"];
	/** The header with a tile, side by side. */
	const LEADS: { label: string; side: "start" | "end" | "top" | "bottom"; body?: false; tone?: Tone; description?: string; short?: boolean }[] = [
		{ label: 'side="end" · title and description', side: "end", description: "Status, customer and period." },
		{ label: 'side="end" · a title alone', side: "end" },
		{ label: 'side="start" · no Sheet.Body, the sheet scrolls', side: "start", body: false },
		{ label: 'side="top" · a title alone', side: "top" },
		{ label: 'side="bottom" · tone="neutral"', side: "bottom", tone: "neutral", description: "Status, customer and period." },
		{ label: "A low window · a smaller tile", side: "bottom", description: "Status, customer and period.", short: true },
	];
	const SIDES = ["start", "end", "bottom", "top"] as const;
	const SIZES = ["sm", "md", "lg"] as const;
	const FIELDS = ["Customer", "Invoice number", "Amount from", "Amount to", "Issued after", "Issued before", "Status", "Payment method", "Notes"];
	const ROWS = Array.from({ length: 30 }, (_, i) => `Invoice INV-2026-${String(1001 + i).padStart(4, "0")}`);

	const SURFACE = '[data-slot="sheet-content"]';

	/** The open sheet surface; it portals itself, outside `canvasElement`. */
	async function opened(): Promise<HTMLElement> {
		return waitFor(
			() => {
				const el = document.querySelector<HTMLElement>(SURFACE);
				if (!el) throw new Error("The sheet did not open");
				if (!el.contains(document.activeElement)) throw new Error("Focus has not landed in the sheet");
				return el;
			},
			{ timeout: 3000 },
		);
	}

	const { Story } = defineMeta({
		title: "Components/Overlays/Sheet",
		component: Sheet.Root,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

<script lang="ts">
	// One piece of state per story: Sheet.Root binds `open`, so a shared flag
	// would let two specimens on the same docs page open each other.
	let playgroundOpen = $state(false);
	let keyboardOpen = $state(false);
	let dragOpen = $state(false);
	let dragDismissals = $state<string[]>([]);
</script>

{#snippet panel(to: HTMLElement, side: (typeof SIDES)[number] = "end", size: (typeof SIZES)[number] = "md", title = "Filter")}
	<Sheet.Root open>
		<Sheet.Content {side} {size} portal={to}>
			<Sheet.Header>
				<Sheet.Title>{title}</Sheet.Title>
				<Sheet.Description>Status, Sphäre und Zeitraum der Ausgaben.</Sheet.Description>
			</Sheet.Header>
			<Sheet.Body class="text-body text-ink-700">
				<span>Status: offen, in Prüfung</span>
				<span>Sphäre: ideeller Bereich</span>
			</Sheet.Body>
			<Sheet.Footer>
				<Button size="cta" variant="ghost">Zurücksetzen</Button>
				<Button size="cta">Filter anwenden</Button>
			</Sheet.Footer>
		</Sheet.Content>
	</Sheet.Root>
{/snippet}

<!-- Framed: the sheet opens inside its frame, as tall as a short phone. -->
{#snippet overview()}
	<OverlayFrame page height="26rem">{#snippet children(to)}{@render panel(to, "end")}{/snippet}</OverlayFrame>
{/snippet}
{#snippet anatomy()}
	<OverlayFrame page height="26rem">{#snippet children(to)}{@render panel(to, "start")}{/snippet}</OverlayFrame>
{/snippet}
{#snippet dodont()}
	<DoDont
		goodWhy="A sheet holds a task beside the page: the filters stay next to the list they change."
		badWhy="A one-line question in a full-height sheet: the person reads a wall of empty panel for one sentence. That is a ConfirmDialog."
	>
		{#snippet good()}<span class="text-body text-ink-700">Filter, Details einer Buchung, ein längeres Formular</span>{/snippet}
		{#snippet bad()}<span class="text-body text-ink-700">„Wirklich löschen?“ in einem Sheet</span>{/snippet}
	</DoDont>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<Sheet.Root bind:open={playgroundOpen}>
			<Button variant="secondary" onclick={() => (playgroundOpen = true)}>Filter</Button>
			<Sheet.Content side="end">
				<Sheet.Header>
					<Sheet.Title>Filter</Sheet.Title>
					<Sheet.Description>Status, Sphäre und Zeitraum der Ausgaben.</Sheet.Description>
				</Sheet.Header>
				<!-- Sheet.Body is the one scroll region; the footer hands it its
				     clearance, so a field reached with Tab is never under the footer. -->
				<Sheet.Body>
					<!-- A range is one row: both ends share its width. -->
					<div class="grid grid-cols-2 gap-3">
						<FieldGroup label="Betrag ab" for="sheet-pg-from">
							{#snippet children({ describedBy })}<Input id="sheet-pg-from" class="w-full tabular-nums" inputmode="decimal" aria-describedby={describedBy} />{/snippet}
						</FieldGroup>
						<FieldGroup label="Betrag bis" for="sheet-pg-to">
							{#snippet children({ describedBy })}<Input id="sheet-pg-to" class="w-full tabular-nums" inputmode="decimal" aria-describedby={describedBy} />{/snippet}
						</FieldGroup>
					</div>
				</Sheet.Body>
				<Sheet.Footer>
					<Button variant="ghost" size="cta" onclick={() => (playgroundOpen = false)}>Zurücksetzen</Button>
					<Button size="cta" onclick={() => (playgroundOpen = false)}>Filter anwenden</Button>
				</Sheet.Footer>
			</Sheet.Content>
		</Sheet.Root>
	{/snippet}
</Story>

<!-- Every side, each in its own frame: start and end run full height and
     follow `dir`, top and bottom full width; the edge that faces the page is
     rounded. Only the bottom side wears a grabber. -->
<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 md:grid-cols-2">
			{#each SIDES as side (side)}
				<OverlayFrame page label={`side="${side}"`} height="22rem">
					{#snippet children(to)}{@render panel(to, side, "md", `Filter (${side})`)}{/snippet}
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Right to left: start is the right edge, end the left; the X stays at the
     inline end of the title line and comes first in the tab order. -->
<Story name="RTL" exportName="RTL">
	{#snippet template()}
		<div dir="rtl" class="grid max-w-5xl gap-6 md:grid-cols-2">
			{#each ["start", "end"] as const as side (side)}
				<OverlayFrame page label={`dir=rtl · side="${side}"`} height="22rem">
					{#snippet children(to)}
						<Sheet.Root open>
							<Sheet.Content {side} portal={to}>
								<Sheet.Header>
									<Sheet.Title>تصفية الفواتير</Sheet.Title>
									<Sheet.Description>الحالة والعميل وفترة الإصدار.</Sheet.Description>
								</Sheet.Header>
								<Sheet.Body class="text-body text-ink-700">
									<span>الحالة: مفتوحة</span>
								</Sheet.Body>
								<Sheet.Footer>
									<Button size="cta" variant="ghost">إعادة تعيين</Button>
									<Button size="cta">تطبيق</Button>
								</Sheet.Footer>
							</Sheet.Content>
						</Sheet.Root>
					{/snippet}
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- An icon in a tile beside the title, on every kind of sheet. -->
<Story name="Icon tile" exportName="IconTile">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 md:grid-cols-2">
			{#each LEADS as row (row.label)}
				<OverlayFrame page short={row.short} height={row.short ? "14rem" : "22rem"} label={row.label}>
					{#snippet children(to)}
						<Sheet.Root open>
							<Sheet.Content side={row.side} portal={to}>
								<Sheet.Header icon={Filter} tone={row.tone}>
									<Sheet.Title>Filter invoices</Sheet.Title>
									{#if row.description}<Sheet.Description>{row.description}</Sheet.Description>{/if}
								</Sheet.Header>
								{#if row.body !== false}<Sheet.Body class="text-body text-ink-700">Status: open</Sheet.Body>{/if}
								<Sheet.Footer>
									<Button size="cta" variant="ghost">Reset</Button>
									<Button size="cta">Apply</Button>
								</Sheet.Footer>
							</Sheet.Content>
						</Sheet.Root>
					{/snippet}
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- The three sizes: an inline size on start and end, a block size cap on top
     and bottom. Never wider or taller than the box minus 3rem. The bottom
     frames are tall enough for the caps to show: under 30rem a sheet is
     short and may take all but 1rem. -->
<Story name="Sizes" exportName="Sizes">
	{#snippet template()}
		<div class="flex max-w-5xl flex-col gap-6">
			{#each SIZES as size (size)}
				<OverlayFrame page label={`side="end" size="${size}"`} height="26rem">
					{#snippet children(to)}{@render panel(to, "end", size, `Filter (end, ${size})`)}{/snippet}
				</OverlayFrame>
			{/each}
			{#each SIZES as size (size)}
				<OverlayFrame page label={`side="bottom" size="${size}"`} height="32rem">
					{#snippet children(to)}{@render panel(to, "bottom", size, `Filter (bottom, ${size})`)}{/snippet}
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- A long form: Sheet.Body scrolls, the header with the X and the footer stay
     pinned. -->
<Story name="Long form" exportName="LongForm">
	{#snippet template()}
		<OverlayFrame page short height="min(32rem, calc(100dvh - 4rem))" label="Sheet.Body scrolls; header, X and footer stay in place">
			{#snippet children(to)}
				<Sheet.Root open>
					<Sheet.Content side="end" size="lg" portal={to}>
						<Sheet.Header>
							<Sheet.Title>Filter invoices</Sheet.Title>
							<Sheet.Description>Everything below scrolls; this header does not.</Sheet.Description>
						</Sheet.Header>
						<Sheet.Body>
							{#each FIELDS as label, i (label)}
								<FieldGroup {label} for="sheet-long-{i}">
									{#snippet children({ describedBy })}
										<Input id="sheet-long-{i}" class="w-full" aria-describedby={describedBy} />
									{/snippet}
								</FieldGroup>
							{/each}
						</Sheet.Body>
						<Sheet.Footer>
							<Button variant="ghost" size="cta">Reset</Button>
							<Button size="cta">Show 12 invoices</Button>
						</Sheet.Footer>
					</Sheet.Content>
				</Sheet.Root>
			{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<!-- Short window: a box under 30rem tall (400 % zoom, a phone on its side).
     Nothing pinned but the X; the footer stands at the end of the content. -->
<Story name="Short window" exportName="ShortWindow">
	{#snippet template()}
		<div class="flex max-w-5xl flex-col gap-6">
			<p class="text-meta text-ink-500">Every frame is 16rem tall: under 30rem the sheet stamps <code>data-short</code> and the whole surface scrolls as one.</p>
			{#each [
				{ label: "20rem x 16rem box: side=end, docked", width: "20rem", side: "end" },
				{ label: "20rem x 16rem box: side=bottom, docked", width: "20rem", side: "bottom" },
				{ label: "44rem x 16rem box: side=end", width: "44rem", side: "end" },
			] as const as row (row.label)}
				<div style:width="min(100%, {row.width})">
					<OverlayFrame page short height="16rem" label={row.label}>
						{#snippet children(to)}
							<Sheet.Root open>
								<Sheet.Content side={row.side} portal={to}>
									<Sheet.Header>
										<Sheet.Title>Filter invoices</Sheet.Title>
										<Sheet.Description>The title scrolls away, the X stays.</Sheet.Description>
									</Sheet.Header>
									<Sheet.Body>
										{#each FIELDS.slice(0, 3) as label, i (label)}
											<FieldGroup {label} for="sheet-short-{row.width}-{row.side}-{i}">
												{#snippet children({ describedBy })}
													<Input id="sheet-short-{row.width}-{row.side}-{i}" class="w-full" aria-describedby={describedBy} />
												{/snippet}
											</FieldGroup>
										{/each}
									</Sheet.Body>
									<Sheet.Footer>
										<Button variant="ghost" size="cta">Reset</Button>
										<Button size="cta">Show 12 invoices</Button>
									</Sheet.Footer>
								</Sheet.Content>
							</Sheet.Root>
						{/snippet}
					</OverlayFrame>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- A form that brings its own footer: pinned in the Body, on the sheet's
     colour, and the fields dissolve into it. -->
<Story name="Pinned form footer" exportName="PinnedFormFooter">
	{#snippet template()}
		<OverlayFrame page short height="min(32rem, calc(100dvh - 4rem))" label="FormFooter sticky inside Sheet.Body">
			{#snippet children(to)}
				<Sheet.Root open>
					<Sheet.Content side="end" size="lg" portal={to}>
						<Sheet.Header>
							<Sheet.Title>Edit invoice</Sheet.Title>
							<Sheet.Description>The form keeps its own submit in view.</Sheet.Description>
						</Sheet.Header>
						<Sheet.Body>
							<form class="flex flex-col gap-4" onsubmit={(event) => event.preventDefault()}>
								{#each FIELDS as label, i (label)}
									<FieldGroup {label} for="sheet-form-{i}">
										{#snippet children({ describedBy })}
											<Input id="sheet-form-{i}" class="w-full" aria-describedby={describedBy} />
										{/snippet}
									</FieldGroup>
								{/each}
								<FormFooter sticky submitLabel="Save invoice" />
							</form>
						</Sheet.Body>
					</Sheet.Content>
				</Sheet.Root>
			{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<!-- pending: in flight, Esc, the scrim, a drag, Back and the X refuse and the
     grabber hides. dismissible={false}: a sheet that must be answered, with no
     X and no grabber. -->
<Story name="Pending" exportName="Pending">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 md:grid-cols-2">
			{#each [
				{ label: "pending · the X is aria-disabled, the grabber hidden", pending: true, dismissible: true },
				{ label: "dismissible={false} · no X, no grabber", pending: false, dismissible: false },
			] as row (row.label)}
				<OverlayFrame page label={row.label} height="22rem">
					{#snippet children(to)}
						<Sheet.Root open>
							<Sheet.Content side="bottom" pending={row.pending} dismissible={row.dismissible} portal={to}>
								<Sheet.Header>
									<Sheet.Title>Send reminders</Sheet.Title>
									<Sheet.Description>Three customers get a payment reminder.</Sheet.Description>
								</Sheet.Header>
								<Sheet.Footer>
									<Button size="cta" variant="ghost" disabled={row.pending}>Cancel</Button>
									<Button size="cta" loading={row.pending}>Send reminders</Button>
								</Sheet.Footer>
							</Sheet.Content>
						</Sheet.Root>
					{/snippet}
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Drag to dismiss: the bottom side wears a grabber; pull it down (or flick)
     to close. A real sheet over a long page, so a mouse can try it. The arg
     compares the grabber policy's three options: under `bottom-sheet` only
     the BottomSheet preset wears one. -->
<Story
	name="Drag"
	exportName="Drag"
	args={{ grabber: GRABBER }}
	argTypes={{
		grabber: {
			control: "radio",
			options: GRABBERS,
			description: "Which bottom surfaces wear a grabber and take a drag to dismiss (the overlay policy).",
		},
	}}
>
	{#snippet template(args)}
		{@const grabber = (args["grabber"] as OverlayGrabber | undefined) ?? GRABBER}
		<!-- The policy is read once per component: a new value mounts a new probe. -->
		{#key grabber}
			<PolicyProbe policy={{ grabber }}>
				<div class="flex max-w-xl flex-col gap-3">
					<Sheet.Root bind:open={dragOpen}>
						<Sheet.Trigger>
							{#snippet child({ props })}<Button {...props}>Filter invoices</Button>{/snippet}
						</Sheet.Trigger>
						<Sheet.Content side="bottom" onDismiss={({ reason }) => (dragDismissals = [...dragDismissals, reason])}>
							<Sheet.Header>
								<Sheet.Title>Filter invoices</Sheet.Title>
								<Sheet.Description>Pull the grabber down to close, or press Esc.</Sheet.Description>
							</Sheet.Header>
							<Sheet.Body>
								<FieldGroup label="Customer" for="sheet-drag-customer">
									{#snippet children({ describedBy })}
										<Input id="sheet-drag-customer" class="w-full" aria-describedby={describedBy} />
									{/snippet}
								</FieldGroup>
							</Sheet.Body>
							<Sheet.Footer>
								<Sheet.Close>
									{#snippet child({ props })}<Button {...props} size="cta">Apply</Button>{/snippet}
								</Sheet.Close>
							</Sheet.Footer>
						</Sheet.Content>
					</Sheet.Root>
					<p class="text-meta m-0 text-ink-500" aria-live="polite" data-drag-dismissals={dragDismissals.join(" ")}>Dismissals so far: {dragDismissals.length ? dragDismissals.join(", ") : "none"}</p>
					<!-- A long page under the scrim, so the drag runs over real content. -->
					<ul class="m-0 flex list-none flex-col gap-2 p-0" data-drag-page>
						{#each ROWS as row (row)}
							<li class="flex items-center justify-between rounded-control bg-card px-4 py-3 shadow-elev-1">
								<span class="text-body text-ink-900">{row}</span>
								<span class="text-meta text-ink-500 tabular-nums">Draft</span>
							</li>
						{/each}
					</ul>
				</div>
			</PolicyProbe>
		{/key}
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent, step }) => {
		const trigger = canvas.getByRole("button", { name: "Filter" });

		await step("Opening moves focus inside and traps it", async () => {
			await userEvent.click(trigger);
			const sheet = await opened();
			for (let i = 0; i < 4; i++) {
				await userEvent.tab();
				await expect(sheet.contains(document.activeElement)).toBe(true);
			}
			await userEvent.tab({ shift: true });
			await expect(sheet.contains(document.activeElement)).toBe(true);
		});

		await step("The X comes first in the tab order", async () => {
			const sheet = await opened();
			const close = sheet.querySelector<HTMLElement>("[data-overlay-close]");
			if (!close) throw new Error("No X in the sheet");
			const tabbables = [...sheet.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [href]")];
			await expect(tabbables[0]).toBe(close);
		});

		await step("Esc closes it and focus returns to the trigger", async () => {
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(document.querySelector(SURFACE)).toBeNull(), { timeout: 3000 });
			await waitFor(() => expect(document.activeElement).toBe(trigger));
		});
	}}
>
	{#snippet template()}
		<Sheet.Root bind:open={keyboardOpen}>
			<Sheet.Trigger>
				{#snippet child({ props })}<Button {...props} variant="secondary">Filter</Button>{/snippet}
			</Sheet.Trigger>
			<Sheet.Content side="end">
				<Sheet.Header><Sheet.Title>Filter</Sheet.Title></Sheet.Header>
				<Sheet.Body>
					<Input aria-label="Customer" />
				</Sheet.Body>
				<Sheet.Footer><Button size="cta">Filter anwenden</Button></Sheet.Footer>
			</Sheet.Content>
		</Sheet.Root>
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
