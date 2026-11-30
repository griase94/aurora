<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import { BottomSheet } from "./index.js";
	import { Button } from "../button/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { FRAMED } from "../overlay-motion/framed.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { BottomSheet } from "@aurora/svelte/bottom-sheet";';

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/bottom-sheet",
		importLine: IMPORT_LINE,
		"status": "stable",
		"purpose": "The phone's menu of choices from the bottom edge: history-backed, drag to dismiss, clear of the home indicator.",
		"lineage": "kit-original",
		"source": "packages/svelte/src/lib/components/ui/bottom-sheet/BottomSheet.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "Surface: docked, top corners on the overlay corner knob",
				"selector": "[data-slot=\"sheet-content\"]"
			},
			{
				"n": 2,
				"label": "Grabber: the drag handle (96 px or a flick dismisses)",
				"selector": "[data-testid=\"sheet-grabber\"]"
			}
		],
		"keymap": [
			{
				"keys": "Esc",
				"effect": "Closes the sheet and pops its history entry once.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Tab, Enter",
				"effect": "Reaches the named close control last and closes the sheet with it.",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "only",
				"classes": "full width, height of its content, pb safe-area, 24 px bleed below",
				"guard": "overlay-motion.test.ts"
			}
		],
		"tokens": [
			"--background",
			"--ink-300",
			"--overlay-radius-docked"
		],
		"related": [
			"Components/Overlays/Sheet",
			"Foundations/Overlay motion"
		],
		"guards": [
			"packages/svelte/src/lib/components/ui/bottom-sheet/BottomSheet.test.ts",
			"packages/svelte/src/lib/components/ui/overlay-motion/overlay-motion.test.ts"
		],
		"knownIssues": [],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "A 24 px bleed of the sheet's own ground below its edge, so the spring's 1 % past rest never uncovers the screen; the grabber is an opaque ink-300 mark; the overshoot variant is gone.",
				"ref": "BottomSheet.svelte"
			}
		]
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/BottomSheet",
		component: BottomSheet,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

<script lang="ts">
	let playgroundOpen = $state(false);
	let keyboardOpen = $state(false);
</script>

{#snippet choices()}
	<div class="flex flex-col gap-2 px-5 pt-3 pb-2">
		<Button variant="secondary" size="cta">Auslage</Button>
		<Button variant="secondary" size="cta">Einnahme</Button>
		<Button variant="secondary" size="cta">Spende</Button>
	</div>
{/snippet}
{#snippet framed(to: HTMLElement)}
	<BottomSheet isOpen={() => true} onclose={() => {}} title="Neu anlegen" description="Was möchtest du erfassen?" portalProps={{ to }} contentProps={FRAMED}>
		{@render choices()}
	</BottomSheet>
{/snippet}
{#snippet overview()}
	<OverlayFrame fit height="24rem">{#snippet children(to)}{@render framed(to)}{/snippet}</OverlayFrame>
{/snippet}
{#snippet anatomy()}
	<OverlayFrame fit height="24rem">{#snippet children(to)}{@render framed(to)}{/snippet}</OverlayFrame>
{/snippet}
{#snippet dodont()}
	<DoDont
		goodWhy="Three to six choices a thumb picks from: the sheet rises where the thumb already is."
		badWhy="A long form in a BottomSheet: the keyboard covers half of it. That is a page or a Dialog."
	>
		{#snippet good()}<span class="text-body text-ink-700">„Neu anlegen“: Auslage, Einnahme, Spende</span>{/snippet}
		{#snippet bad()}<span class="text-body text-ink-700">Ein Formular mit zehn Feldern</span>{/snippet}
	</DoDont>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}
		<Button onclick={() => (playgroundOpen = true)}>Neu anlegen</Button>
		<BottomSheet isOpen={() => playgroundOpen} onclose={() => (playgroundOpen = false)} title="Neu anlegen" description="Was möchtest du erfassen?">
			{@render choices()}
		</BottomSheet>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-3xl gap-6 sm:grid-cols-2">
			<OverlayFrame label="Open" height="24rem">{#snippet children(to)}{@render framed(to)}{/snippet}</OverlayFrame>
			<OverlayFrame label="Title for screen readers only (srOnlyHeader)" height="24rem">
				{#snippet children(to)}
					<BottomSheet isOpen={() => true} onclose={() => {}} title="Mehr" srOnlyHeader portalProps={{ to }} contentProps={FRAMED}>
						{@render choices()}
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		// Open and settled: the close control exists and the spring has ended
		// (a state wait, not a sleep: a loaded CI runner may take longer).
		const settledOpen = () =>
			waitFor(
				() => {
					const close = document.querySelector('[data-testid="sheet-close"]');
					expect(close).toBeTruthy();
					const surface = close!.closest('[role="dialog"]') ?? close!.parentElement!;
					expect(surface.getAnimations({ subtree: true }).every((a) => a.playState !== "running")).toBe(true);
				},
				{ timeout: 3000 }
			);
		await userEvent.click(canvas.getByRole("button", { name: "Neu anlegen" }));
		await settledOpen();
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(document.querySelector('[data-testid="sheet-close"]')).toBeNull());
		// The exit transition holds pointer-events off the page until it ends.
		await waitFor(() => expect(getComputedStyle(canvas.getByRole("button", { name: "Neu anlegen" })).pointerEvents).not.toBe("none"), { timeout: 2000 });
		// The named close control: last in the tab order, Enter closes.
		await userEvent.click(canvas.getByRole("button", { name: "Neu anlegen" }));
		await settledOpen();
		for (let i = 0; i < 12 && document.activeElement?.getAttribute("data-testid") !== "sheet-close"; i++) {
			await userEvent.keyboard("{Tab}");
		}
		await expect(document.activeElement).toHaveAttribute("data-testid", "sheet-close");
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(document.querySelector('[data-testid="sheet-close"]')).toBeNull());
	}}
>
	{#snippet template()}
		<Button onclick={() => (keyboardOpen = true)}>Neu anlegen</Button>
		<BottomSheet isOpen={() => keyboardOpen} onclose={() => (keyboardOpen = false)} title="Neu anlegen">
			{@render choices()}
		</BottomSheet>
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
