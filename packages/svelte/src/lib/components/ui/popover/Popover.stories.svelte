<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { waitFor } from "storybook/test";
	import * as Popover from "./index.js";
	import { Button } from "../button/index.js";
	import { FRAMED } from "../overlay-motion/framed.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/popover",
		importLine: 'import * as Popover from "@aurora/svelte/popover";',
		"status": "stable",
		"purpose": "A small surface anchored to its trigger, for a few controls or a short explanation; no scrim, focus stays inside until Esc returns it to the trigger.",
		"lineage": "bits-ui",
		"source": "packages/svelte/src/lib/components/ui/popover/popover-content.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "Surface: --elev-3, scales out of its trigger",
				"selector": "[data-slot=\"popover-content\"]"
			},
			{
				"n": 2,
				"label": "Trigger",
				"selector": "[data-popover-trigger]"
			}
		],
		"keymap": [
			{
				"keys": "Enter / Space",
				"effect": "Opens it from the trigger.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Tab / Shift+Tab",
				"effect": "Cycles the popover's own controls; focus stays inside until it closes.",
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
				"size": "only",
				"classes": "w-72, max-w calc(100vw - 2rem), p-4, rounded-surface",
				"guard": "overlay-canon.test.ts"
			}
		],
		"tokens": [
			"--popover",
			"--elev-3",
			"--radius-surface"
		],
		"related": [
			"Components/Overlays/DropdownMenu",
			"Foundations/Overlay motion"
		],
		"guards": [
			"packages/svelte/src/lib/components/ui/popover/popover.test.ts",
			"tests/unit/overlay-canon.test.ts"
		],
		"knownIssues": [],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "--elev-3 and the surface radius; fade and scale from .97 out of the trigger's transform origin (150 ms in on --ease-out-expo, 90 ms out); never wider than the screen.",
				"ref": "popover-content.svelte"
			}
		]
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/Popover",
		component: Popover.Root,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

{#snippet pop(open = false)}
	<div class="flex min-h-56 items-start">
		<Popover.Root {open}>
			<Popover.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Was heißt Sphäre?</Button>{/snippet}</Popover.Trigger>
			<Popover.Content {...(open ? FRAMED : {})}>
				<p class="text-body m-0 text-ink-700">
					Jede Einnahme und Ausgabe gehört zu einer der vier Sphären eines gemeinnützigen Vereins. Sie steht ausdrücklich an der Buchung.
				</p>
				<!-- One control inside, so Tab has somewhere to go and the trap
				     can be seen holding it. -->
				<a href="#sphaeren" class="text-action mt-2 inline-block rounded-control text-primary-text underline underline-offset-4 hover:text-ink-900 focus-visible:focus-ring">Die vier Sphären im Überblick</a>
			</Popover.Content>
		</Popover.Root>
	</div>
{/snippet}
{#snippet overview()}{@render pop(true)}{/snippet}
{#snippet anatomy()}{@render pop(true)}{/snippet}
{#snippet dodont()}
	<DoDont
		goodWhy="A short explanation or two or three controls, next to the thing they belong to."
		badWhy="A form with a submit inside a popover: it closes on the first click elsewhere and the input is gone."
	>
		{#snippet good()}<span class="text-body text-ink-700">„Was heißt Sphäre?“, eine Spaltenauswahl</span>{/snippet}
		{#snippet bad()}<span class="text-body text-ink-700">Ein Buchungsformular im Popover</span>{/snippet}
	</DoDont>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}{@render pop()}{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}{@render pop(true)}{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "Was heißt Sphäre?" });
		trigger.focus();
		await userEvent.keyboard("{Enter}");
		// Wait on the surface: open, with focus moved inside it.
		const content = await waitFor(
			() => {
				const c = document.querySelector<HTMLElement>('[data-slot="popover-content"]');
				if (!c || c.getAttribute("data-state") !== "open") throw new Error("Popover did not open");
				if (!c.contains(document.activeElement)) throw new Error("Focus did not move into the popover");
				return c;
			},
			{ timeout: 2000 },
		);
		// Tab reaches the link inside; a second Tab, past the last control,
		// wraps inside instead of leaving for the page behind.
		const link = content.querySelector<HTMLElement>("a[href]")!;
		await userEvent.tab();
		await waitFor(() => {
			if (document.activeElement !== link) throw new Error("Tab did not reach the link inside the popover");
		});
		await userEvent.tab();
		await waitFor(() => {
			if (!content.contains(document.activeElement)) throw new Error("Tab left the popover");
		});
		await userEvent.keyboard("{Escape}");
		await waitFor(() => {
			if (document.activeElement !== trigger) throw new Error("Esc did not return focus to the trigger");
		});
	}}
>
	{#snippet template()}{@render pop()}{/snippet}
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
