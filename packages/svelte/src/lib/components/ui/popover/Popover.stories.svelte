<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import * as Popover from "./index.js";
	import type { PopoverPresentation, PopoverSide, PopoverSize } from "./index.js";
	import { Button } from "../button/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import * as Dialog from "../dialog/index.js";
	import { Input } from "../input/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/popover",
		importLine: 'import * as Popover from "@aurora/svelte/popover";',
		"status": "stable",
		"purpose": "A small surface beside its trigger for a few controls or a short explanation; under a finger on a small screen the same content is a bottom sheet.",
		"lineage": "bits-ui",
		"source": "packages/svelte/src/lib/components/ui/popover/popover-content.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "Trigger",
				"selector": "[data-popover-trigger]"
			},
			{
				"n": 2,
				"label": "Surface: --elev-3, scales out of its trigger",
				"selector": "[data-slot=\"popover-content\"]"
			},
			{
				"n": 3,
				"label": "Header: title and description",
				"selector": "[data-slot=\"popover-header\"]"
			},
			{
				"n": 4,
				"label": "Body: the one scroll region",
				"selector": "[data-slot=\"popover-body\"]"
			},
			{
				"n": 5,
				"label": "Footer: the actions, the act last",
				"selector": "[data-slot=\"popover-footer\"]"
			}
		],
		"keymap": [
			{
				"keys": "Enter / Space",
				"effect": "Opens it from the trigger; focus moves to its first control.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Tab",
				"effect": "Moves through its controls; past the last one it closes and focus goes on after the trigger. A sheet keeps Tab inside.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Shift+Tab",
				"effect": "From its first control it closes and focus is back on the trigger.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Esc",
				"effect": "Closes it; focus returns to the trigger.",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "sm",
				"classes": "16rem wide, 16px padding, rounded-surface",
				"guard": "never wider than the screen minus 2rem"
			},
			{
				"size": "md",
				"classes": "18rem wide (default)",
				"guard": "never wider than the screen minus 2rem"
			},
			{
				"size": "lg",
				"classes": "24rem wide",
				"guard": "never wider than the screen minus 2rem"
			}
		],
		"tokens": [
			"--popover",
			"--elev-3",
			"--radius-surface"
		],
		"related": [
			"Components/Overlays/Toggletip",
			"Components/Overlays/Dialog",
			"Components/Overlays/Sheet",
			"Components/Overlays/DropdownMenu",
			"Foundations/Overlay motion"
		],
		"guards": [
			"packages/svelte/src/lib/components/ui/popover/popover.test.ts",
			"apps/docs/tests/kit/overlay-focus.spec.ts",
			"tests/unit/overlay-canon.test.ts"
		],
		"knownIssues": [],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "--elev-3 and the surface radius; fade and scale from .97 out of the trigger's transform origin (150 ms in on --ease-out-expo, 90 ms out); never wider than the screen.",
				"ref": "popover-surface.svelte"
			}
		]
	};

	const PRESENTATIONS: PopoverPresentation[] = ["auto", "anchored", "sheet"];
	const SIZES: PopoverSize[] = ["sm", "md", "lg"];
	const SIDES: PopoverSide[] = ["top", "bottom", "start", "end"];
	const CONTENTS = ["text", "parts", "long"] as const;
	type Contents = (typeof CONTENTS)[number];
	const RATES = Array.from({ length: 24 }, (_, i) => ({
		name: `Rate ${String.fromCharCode(65 + i)}`,
		value: `${60 + i * 5}.00`,
	}));
	const ROWS = [
		{ name: "Design review", hours: ["4", "2", "6"] },
		{ name: "Prototype", hours: ["8", "8", "3"] },
		{ name: "Handover", hours: ["0", "1", "5"] },
	];
	const DAYS = ["Mon", "Tue", "Wed"];
	const CORNERS = [
		{ label: "top start", at: "start-3 top-3", side: "top", align: "end" },
		{ label: "top end", at: "end-3 top-3", side: "end", align: "start" },
		{ label: "bottom start", at: "start-3 bottom-3", side: "start", align: "end" },
		{ label: "bottom end", at: "end-3 bottom-3", side: "bottom", align: "start" },
	] as const;

	const surface = () => document.querySelector<HTMLElement>("[data-popover-content]");
	async function opened(): Promise<HTMLElement> {
		return waitFor(
			() => {
				const el = surface();
				if (!el || el.getAttribute("data-state") !== "open") throw new Error("The popover did not open");
				if (!el.contains(document.activeElement)) throw new Error("Focus has not landed in the popover");
				return el;
			},
			{ timeout: 3000 },
		);
	}
	const gone = () => waitFor(() => expect(surface()).toBeNull());

	const { Story } = defineMeta({
		title: "Components/Overlays/Popover",
		component: Popover.Root,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

<script lang="ts">
	// The cell editor: one popover for the whole table, anchored to the cell
	// that opened it.
	let hours = $state(ROWS.map((r) => [...r.hours]));
	let cell = $state<{ row: number; day: number } | null>(null);
	let cellEl = $state<HTMLElement | null>(null);
	let editing = $state(false);
	let draft = $state("");
	function edit(row: number, day: number, el: HTMLElement) {
		cell = { row, day };
		cellEl = el;
		draft = hours[row]![day]!;
		editing = true;
	}
	function save(e: SubmitEvent) {
		e.preventDefault();
		if (cell) hours[cell.row]![cell.day] = draft.trim() || "0";
		editing = false;
	}
</script>

{#snippet text()}
	<p class="text-body m-0 text-ink-700">The hourly rate is agreed once a year and applies to every project of the customer.</p>
	<!-- One control inside, so Tab has somewhere to go. -->
	<a href="#rates" class="text-action mt-2 inline-block rounded-control text-primary-text underline underline-offset-4 hover:text-ink-900 focus-visible:focus-ring">How rates are set</a>
{/snippet}

<!-- A popover with another one as its last control. -->
{#snippet nested()}
	<Popover.Root>
		<Popover.Trigger>
			{#snippet child({ props })}<Button {...props} variant="secondary">Rate details</Button>{/snippet}
		</Popover.Trigger>
		<Popover.Content presentation="anchored" aria-label="Rate details">
			<div class="flex flex-col items-start gap-3">
				{@render text()}
				<Popover.Root>
					<Popover.Trigger>
						{#snippet child({ props })}<Button {...props} variant="secondary" size="sm">Exceptions</Button>{/snippet}
					</Popover.Trigger>
					<Popover.Content presentation="anchored" size="sm" aria-label="Exceptions">
						{@render text()}
					</Popover.Content>
				</Popover.Root>
			</div>
		</Popover.Content>
	</Popover.Root>
{/snippet}

{#snippet footer(act: string)}
	<Popover.Footer>
		<Popover.Close data-dialog-cancel="">
			{#snippet child({ props })}<Button {...props} variant="ghost" size="sm">Cancel</Button>{/snippet}
		</Popover.Close>
		<Popover.Close>
			{#snippet child({ props })}<Button {...props} size="sm">{act}</Button>{/snippet}
		</Popover.Close>
	</Popover.Footer>
{/snippet}

{#snippet parts(id: string)}
	<Popover.Header>
		<Popover.Title>Hourly rate</Popover.Title>
		<Popover.Description>Applies to new entries only.</Popover.Description>
	</Popover.Header>
	<Popover.Body>
		<FieldGroup label="Rate per hour" for={id}>
			{#snippet children({ describedBy })}
				<Input {id} class="w-full tabular-nums" inputmode="decimal" value="85.00" aria-describedby={describedBy} />
			{/snippet}
		</FieldGroup>
	</Popover.Body>
	{@render footer("Save rate")}
{/snippet}

{#snippet long(title = "Choose a rate")}
	<Popover.Header>
		<Popover.Title>{title}</Popover.Title>
		<Popover.Description>The list scrolls; this line and the actions stay.</Popover.Description>
	</Popover.Header>
	<Popover.Body>
		<ul class="m-0 flex list-none flex-col gap-2 p-0">
			{#each RATES as rate (rate.name)}
				<li class="flex justify-between gap-4 text-body text-ink-700">
					<span>{rate.name}</span><span class="tabular-nums">{rate.value}</span>
				</li>
			{/each}
		</ul>
	</Popover.Body>
	{@render footer("Use Rate A")}
{/snippet}

{#snippet contents(kind: Contents, id: string, title?: string)}
	{#if kind === "parts"}{@render parts(id)}
	{:else if kind === "long"}{@render long(title)}
	{:else}{@render text()}{/if}
{/snippet}

<!-- A still of an open popover: framed, so it neither takes focus nor closes.
     Anchored it stays put: placed by the window it turned over its trigger
     where the page's fold ran below it, and the frame cut it off. -->
{#snippet still(
	id: string,
	kind: Contents,
	o: { presentation?: PopoverPresentation; size?: PopoverSize; label?: string; height?: string; title?: string } = {},
)}
	<OverlayFrame height={o.height ?? "20rem"} label={o.label}>
		<div class="p-4">
			<Popover.Root open>
				<Popover.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Hourly rate</Button>{/snippet}
				</Popover.Trigger>
				<Popover.Content
					presentation={o.presentation ?? "anchored"}
					size={o.size}
					avoidCollisions={false}
					hideWhenDetached={false}
					class={o.presentation === "sheet" ? undefined : kind === "long" ? "max-h-[17rem]" : "max-h-none"}
					aria-label={kind === "text" ? "About the hourly rate" : undefined}
				>
					{@render contents(kind, id, o.title)}
				</Popover.Content>
			</Popover.Root>
		</div>
	</OverlayFrame>
{/snippet}

<Story
	name="Playground"
	exportName="Playground"
	args={{ presentation: "auto", size: "md", side: "bottom", content: "parts" }}
	argTypes={{
		presentation: { control: "inline-radio", options: PRESENTATIONS },
		size: { control: "inline-radio", options: SIZES },
		side: { control: "inline-radio", options: SIDES },
		content: { control: "inline-radio", options: CONTENTS },
	}}
>
	{#snippet template(args, ctx)}
		{@const kind = (args["content"] as Contents | undefined) ?? "parts"}
		<div class="grid min-h-80 place-items-center">
			<Popover.Root>
				<Popover.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Hourly rate</Button>{/snippet}
				</Popover.Trigger>
				<Popover.Content
					presentation={args["presentation"] as PopoverPresentation | undefined}
					size={args["size"] as PopoverSize | undefined}
					side={args["side"] as PopoverSide | undefined}
					aria-label={kind === "text" ? "About the hourly rate" : undefined}
				>
					{@render contents(kind, `${ctx.id}-rate`)}
				</Popover.Content>
			</Popover.Root>
		</div>
	{/snippet}
</Story>

<!-- Plain text, the parts, and the narrow and wide sizes, each open beside its
     trigger. -->
<Story name="States" exportName="States">
	{#snippet template(_args, ctx)}
		<div class="grid max-w-5xl gap-6 md:grid-cols-2">
			{@render still(`${ctx.id}-a`, "text", { label: "plain content" })}
			{@render still(`${ctx.id}-b`, "parts", { label: "header, body and footer" })}
			{@render still(`${ctx.id}-c`, "parts", { size: "sm", label: 'size="sm"' })}
			{@render still(`${ctx.id}-d`, "parts", { size: "lg", label: 'size="lg"' })}
		</div>
	{/snippet}
</Story>

<!-- The same children in both presentations. A phone gets the sheet by itself;
     here it is forced, in a frame as wide as a phone. -->
<Story name="As a sheet" exportName="AsSheet">
	{#snippet template(_args, ctx)}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["parts", "text"] as const as kind (kind)}
				{#each ["anchored", "sheet"] as const as presentation (presentation)}
					<div class="w-[390px] max-w-full">
						{@render still(`${ctx.id}-${kind}-${presentation}`, kind, {
							presentation,
							height: "26rem",
							label: `${kind === "parts" ? "with parts" : "plain content"} · ${presentation}`,
						})}
					</div>
				{/each}
			{/each}
		</div>
	{/snippet}
</Story>

<!-- A small form anchored to a table cell. Enter or a press on a figure opens
     it, Enter in the field saves, and focus is back on the figure. -->
<Story
	name="Cell editor"
	exportName="CellEditor"
	play={async ({ canvas, userEvent, step }) => {
		const target = canvas.getByRole("button", { name: /Prototype, Tue/ });
		await step("Opens on the cell, focus in the field", async () => {
			target.focus();
			await userEvent.keyboard("{Enter}");
			const el = await opened();
			await waitFor(() => expect(el.querySelector("input")).toHaveFocus());
		});
		await step("Enter saves and focus returns to the cell", async () => {
			const field = surface()!.querySelector("input")!;
			await userEvent.clear(field);
			await userEvent.type(field, "7{Enter}");
			await gone();
			await waitFor(() => expect(target).toHaveFocus());
			await expect(target).toHaveTextContent("7");
		});
	}}
>
	{#snippet template(_args, ctx)}
		<div class="min-h-96 max-w-xl overflow-x-auto">
			<table class="w-full border-collapse text-body text-ink-900">
				<caption class="text-meta pb-2 text-start text-ink-500">Hours per day. Press a figure to change it.</caption>
				<thead>
					<tr class="border-b border-hairline text-meta text-ink-500">
						<th scope="col" class="py-2 text-start font-medium">Task</th>
						{#each DAYS as day (day)}<th scope="col" class="px-2 py-2 text-end font-medium">{day}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each ROWS as row, r (row.name)}
						<tr class="border-b border-hairline">
							<th scope="row" class="py-1 text-start font-medium">{row.name}</th>
							{#each DAYS as day, d (day)}
								<td class="p-0 text-end">
									<button
										type="button"
										class="min-h-11 min-w-16 rounded-control px-2 text-end tabular-nums hover:bg-muted focus-visible:focus-ring"
										aria-label="{row.name}, {day}: {hours[r]![d]} hours"
										aria-haspopup="dialog"
										onclick={(e) => edit(r, d, e.currentTarget)}>{hours[r]![d]}</button
									>
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
			<Popover.Root bind:open={editing}>
				<Popover.Content anchor={cellEl} align="end" size="sm">
					<form class="contents" onsubmit={save}>
						<Popover.Header>
							<Popover.Title>{cell ? `${ROWS[cell.row]!.name}, ${DAYS[cell.day]}` : "Hours"}</Popover.Title>
						</Popover.Header>
						<Popover.Body>
							<FieldGroup label="Hours" for="{ctx.id}-hours">
								{#snippet children({ describedBy })}
									<Input id="{ctx.id}-hours" class="w-full tabular-nums" inputmode="decimal" bind:value={draft} aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
						</Popover.Body>
						<Popover.Footer>
							<Popover.Close data-dialog-cancel="">
								{#snippet child({ props })}<Button {...props} variant="ghost" size="sm">Cancel</Button>{/snippet}
							</Popover.Close>
							<Button type="submit" size="sm">Save</Button>
						</Popover.Footer>
					</form>
				</Popover.Content>
			</Popover.Root>
		</div>
	{/snippet}
</Story>

<!-- A trigger in each corner asks for the side that has no room: the surface
     flips or shifts and keeps 8px to the edge. -->
<Story name="Near edges" exportName="NearEdges">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 md:grid-cols-2">
			{#each CORNERS as c (c.label)}
				<OverlayFrame height="18rem" label={`${c.label} · side="${c.side}" align="${c.align}"`}>
					<div class="absolute {c.at}">
						<Popover.Root open>
							<Popover.Trigger>
								{#snippet child({ props })}<Button {...props} variant="secondary" size="sm">Rate</Button>{/snippet}
							</Popover.Trigger>
							<Popover.Content presentation="anchored" size="sm" side={c.side} align={c.align} aria-label="About the hourly rate">
								{@render text()}
							</Popover.Content>
						</Popover.Root>
					</div>
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- More than fits: the surface stops at the room it has, the body scrolls,
     the header and the actions stay. -->
<Story name="Long content" exportName="LongContent">
	{#snippet template(_args, ctx)}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["anchored", "sheet"] as const as presentation (presentation)}
				<div class="w-[390px] max-w-full">
					<!-- A name each: two scroll regions on one page must be told apart. -->
					{@render still(`${ctx.id}-${presentation}`, "long", {
						presentation,
						height: "24rem",
						label: presentation,
						title: presentation === "sheet" ? "Choose a rate, docked" : "Choose a rate",
					})}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Tab out of a popover inside another surface: the dialog goes round, the
     outer popover closes too (overlay-focus.spec.ts presses the keys). -->
<Story name="Nested" exportName="Nested" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex min-h-96 flex-wrap content-start items-start gap-3">
			{@render nested()}
			<Button variant="ghost">Next control</Button>
			<Dialog.Root>
				<Dialog.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Edit the rate</Button>{/snippet}
				</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Header><Dialog.Title>Edit the rate</Dialog.Title></Dialog.Header>
					{@render nested()}
				</Dialog.Content>
			</Dialog.Root>
		</div>
	{/snippet}
</Story>

<!-- `start` and `end` follow the writing direction, and so does the content. -->
<Story name="RTL" exportName="RTL">
	{#snippet template()}
		<div dir="rtl" class="grid max-w-5xl gap-6 md:grid-cols-2">
			{#each ["start", "end"] as const as side (side)}
				<OverlayFrame height="16rem" label={`dir=rtl · side="${side}"`}>
					<div class="grid h-full place-items-center">
						<Popover.Root open>
							<Popover.Trigger>
								{#snippet child({ props })}<Button {...props} variant="secondary" size="sm">السعر</Button>{/snippet}
							</Popover.Trigger>
							<Popover.Content presentation="anchored" {side} class="w-36">
								<Popover.Header>
									<Popover.Title>السعر بالساعة</Popover.Title>
									<Popover.Description>يشمل السعر الضريبة.</Popover.Description>
								</Popover.Header>
							</Popover.Content>
						</Popover.Root>
					</div>
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent, step }) => {
		const trigger = canvas.getByRole("button", { name: "Hourly rate" });
		const open = async (key: string) => {
			trigger.focus();
			await userEvent.keyboard(key);
			const el = await opened();
			await waitFor(() => expect(el.querySelector("a[href]")).toHaveFocus());
			await expect(trigger).toHaveAttribute("aria-expanded", "true");
			await expect(trigger).toHaveAttribute("aria-controls", el.id);
		};
		// Storybook's `userEvent.tab` goes on from the control the key was pressed
		// on, not from the trigger that has focus by then, so where a real Tab
		// lands is proven with real keys (overlay-focus.spec.ts).
		await step("Enter opens it; Tab past the last control closes it", async () => {
			await open("{Enter}");
			await userEvent.tab();
			await gone();
		});
		await step("Space opens it; Shift+Tab from the first control is back on the trigger", async () => {
			await open(" ");
			await userEvent.tab({ shift: true });
			await gone();
			await waitFor(() => expect(trigger).toHaveFocus());
		});
		await step("Esc closes it and returns focus", async () => {
			await open("{Enter}");
			await userEvent.keyboard("{Escape}");
			await gone();
			await waitFor(() => expect(trigger).toHaveFocus());
		});
	}}
>
	{#snippet template()}
		<div class="flex min-h-56 items-start gap-3">
			<Popover.Root>
				<Popover.Trigger>
					{#snippet child({ props })}<Button {...props} variant="secondary">Hourly rate</Button>{/snippet}
				</Popover.Trigger>
				<Popover.Content presentation="anchored" aria-label="About the hourly rate">{@render text()}</Popover.Content>
			</Popover.Root>
			<Button variant="ghost">Next control</Button>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render still(`${ctx.id}-o`, "parts", { height: "24rem" })}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- A width of its own: the surface is fixed and gives the frame none. -->
				<div class="w-[26rem] max-w-full">{@render still(`${ctx.id}-n`, "parts")}</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A short explanation or a few controls, next to the thing they belong to."
			badWhy="A long form in a popover: it closes on a press elsewhere and the input is gone. That is a Dialog or a Sheet."
		>
			{#snippet good()}<span class="text-body text-ink-700">The hours of one cell, a column picker</span>{/snippet}
			{#snippet bad()}<span class="text-body text-ink-700">A new customer with address and bank details</span>{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- A label of forty characters in the footer, anchored and docked, and loose
     content longer than the room beside its anchor. -->
<Story name="Long words" exportName="LongWords">
	{#snippet template()}
		<div class="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2">
			{#each ["anchored", "sheet"] as const as presentation (presentation)}
				<div data-testid={presentation} lang="de">
					<OverlayFrame height="22rem" label={presentation}>
						<div class="p-4">
							<Popover.Root open>
								<Popover.Trigger>
									{#snippet child({ props })}<Button {...props} variant="secondary">Formular</Button>{/snippet}
								</Popover.Trigger>
								<Popover.Content {presentation} size="sm">
									<Popover.Header>
										<Popover.Title>Zuwendungsbestätigungsformular</Popover.Title>
									</Popover.Header>
									{@render footer("Zuwendungsbestätigung erneut verschicken")}
								</Popover.Content>
							</Popover.Root>
						</div>
					</OverlayFrame>
				</div>
			{/each}
			<div data-testid="loose">
				<OverlayFrame height="16rem" label="loose content">
					<div class="p-4">
						<Popover.Root open>
							<Popover.Trigger>
								{#snippet child({ props })}<Button {...props} variant="secondary">Hourly rate</Button>{/snippet}
							</Popover.Trigger>
							<Popover.Content presentation="anchored" aria-label="All rates">
								<ul class="m-0 flex list-none flex-col gap-2 p-0">
									{#each RATES as rate (rate.name)}
										<li class="flex justify-between gap-4 text-body text-ink-700">
											<span>{rate.name}</span><span class="tabular-nums">{rate.value}</span>
										</li>
									{/each}
								</ul>
							</Popover.Content>
						</Popover.Root>
					</div>
				</OverlayFrame>
			</div>
		</div>
	{/snippet}
</Story>
