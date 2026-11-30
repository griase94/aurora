<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import * as Sheet from "./index.js";
	import { Button } from "../button/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { FRAMED } from "../overlay-motion/framed.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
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
				"label": "Footer: the actions, safe-area padded",
				"selector": "[data-slot=\"sheet-footer\"]"
			},
			{
				"n": 5,
				"label": "Close: the CloseButton on the title line",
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
				"effect": "Cycles inside the sheet (focus trap).",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "right / left",
				"classes": "w-3/4, sm:max-w-sm, full height",
				"guard": "overlay-canon.test.ts"
			},
			{
				"size": "top / bottom",
				"classes": "full width, height of its content",
				"guard": "overlay-canon.test.ts"
			}
		],
		"tokens": [
			"--popover",
			"--overlay-scrim",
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

	const { Story } = defineMeta({
		title: "Components/Overlays/Sheet",
		component: Sheet.Root,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

<script lang="ts">
	let playgroundOpen = $state(false);
	let keyboardOpen = $state(false);
</script>

{#snippet panel(to?: HTMLElement, side: "right" | "left" | "bottom" | "top" = "right")}
	<Sheet.Root open>
		<Sheet.Content {side} portalProps={to ? { to } : undefined} {...(to ? FRAMED : {})}>
			<Sheet.Header>
				<Sheet.Title>Filter</Sheet.Title>
				<Sheet.Description>Status, Sphäre und Zeitraum der Ausgaben.</Sheet.Description>
			</Sheet.Header>
			<div class="text-body flex flex-col gap-2 px-5 text-ink-700 sm:px-6">
				<span>Status: offen, in Prüfung</span>
				<span>Sphäre: ideeller Bereich</span>
			</div>
			<Sheet.Footer>
				<Button size="cta" variant="ghost">Zurücksetzen</Button>
				<Button size="cta">Filter anwenden</Button>
			</Sheet.Footer>
		</Sheet.Content>
	</Sheet.Root>
{/snippet}

<!-- Framed: the sheet opens inside its frame, as tall as a short phone. -->
{#snippet overview()}
	<OverlayFrame height="26rem">{#snippet children(to)}{@render panel(to, "right")}{/snippet}</OverlayFrame>
{/snippet}
{#snippet anatomy()}
	<OverlayFrame height="26rem">{#snippet children(to)}{@render panel(to, "left")}{/snippet}</OverlayFrame>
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
			<Sheet.Content side="right">
				<Sheet.Header>
					<Sheet.Title>Filter</Sheet.Title>
					<Sheet.Description>Status, Sphäre und Zeitraum der Ausgaben.</Sheet.Description>
				</Sheet.Header>
				<!-- A tall body scrolls in its own region; the footer reads it and
				     hands it its clearance, so a field reached with Tab is never
				     under the footer. -->
				<div data-scroll-region class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-1 sm:px-6">
					<FieldGroup label="Betrag ab" for="sheet-pg-from">
						{#snippet children({ describedBy })}<Input id="sheet-pg-from" class="w-32 tabular-nums" inputmode="decimal" aria-describedby={describedBy} />{/snippet}
					</FieldGroup>
					<FieldGroup label="Betrag bis" for="sheet-pg-to">
						{#snippet children({ describedBy })}<Input id="sheet-pg-to" class="w-32 tabular-nums" inputmode="decimal" aria-describedby={describedBy} />{/snippet}
					</FieldGroup>
				</div>
				<Sheet.Footer>
					<Button variant="ghost" size="cta" onclick={() => (playgroundOpen = false)}>Zurücksetzen</Button>
					<Button size="cta" onclick={() => (playgroundOpen = false)}>Filter anwenden</Button>
				</Sheet.Footer>
			</Sheet.Content>
		</Sheet.Root>
	{/snippet}
</Story>

<!-- Every side, each in its own frame: right and left run full height, top and
     bottom full width; the edge that faces the page is rounded. -->
<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 md:grid-cols-2">
			{#each ["right", "left", "bottom", "top"] as side (side)}
				<OverlayFrame label={`side="${side}"`} height="22rem">
					{#snippet children(to)}{@render panel(to, side as "right" | "left" | "bottom" | "top")}{/snippet}
				</OverlayFrame>
			{/each}
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Filter" }));
		const deadline = Date.now() + 1500;
		let sheet: Element | null = null;
		while (!sheet && Date.now() < deadline) {
			sheet = document.querySelector('[data-slot="sheet-content"]');
			await new Promise((r) => setTimeout(r, 50));
		}
		if (!sheet) throw new Error("Sheet did not open");
		await userEvent.tab();
		if (!sheet.contains(document.activeElement)) throw new Error("Focus left the sheet");
		await userEvent.keyboard("{Escape}");
	}}
>
	{#snippet template()}
		<Sheet.Root bind:open={keyboardOpen}>
			<Button variant="secondary" onclick={() => (keyboardOpen = true)}>Filter</Button>
			<Sheet.Content side="right">
				<Sheet.Header><Sheet.Title>Filter</Sheet.Title></Sheet.Header>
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
