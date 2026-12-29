<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import { BottomSheet, SheetTile } from "./index.js";
	import { Button } from "../button/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import { AuroraRoot, historyRouter } from "../context/index.js";
	import Receipt from "@lucide/svelte/icons/receipt-euro";
	import HandCoins from "@lucide/svelte/icons/hand-coins";
	import Copy from "@lucide/svelte/icons/copy";
	import Folder from "@lucide/svelte/icons/folder";
	import Share from "@lucide/svelte/icons/share";
	import Trash from "@lucide/svelte/icons/trash-2";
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
				"selector": "[data-slot=\"sheet-grabber\"]"
			},
			{
				"n": 3,
				"label": "Close: the named X at the inline end of the title line, first in the tab order",
				"selector": "[data-overlay-close]"
			}
		],
		"keymap": [
			{
				"keys": "Esc",
				"effect": "Closes the sheet; with historyEntry it pops its own entry once.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Shift+Tab, Enter",
				"effect": "Reaches the named close control (first in the tab order) and closes the sheet with it.",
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
		"history": []
	};

	const FOLDERS = ["Bank statements", "Contracts", "Donation receipts", "Events 2025", "Events 2026", "Grant applications", "Insurance", "Invoices out", "Membership", "Office supplies", "Payroll", "Rent and utilities", "Tax office", "Travel"];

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
	let historyOpen = $state(false);
	let historyChanges = $state<string[]>([]);
</script>

{#snippet choices()}
	<div class="flex flex-col gap-2 px-5 pt-3 pb-2">
		<Button variant="secondary" size="cta">Auslage</Button>
		<Button variant="secondary" size="cta">Einnahme</Button>
		<Button variant="secondary" size="cta">Spende</Button>
	</div>
{/snippet}
{#snippet actions()}
	<ul class="m-0 flex list-none flex-col p-0 pb-2" aria-label="Actions">
		{#each [
			{ label: "Duplicate invoice", icon: Copy, tone: "text-ink-900" },
			{ label: "Share link", icon: Share, tone: "text-ink-900" },
			{ label: "Delete draft", icon: Trash, tone: "text-destructive-text" },
		] as row (row.label)}
			{@const Icon = row.icon}
			<li>
				<button type="button" class="flex min-h-12 w-full items-center gap-3 px-5 text-start text-body {row.tone} hover:bg-secondary focus-visible:focus-ring-inset">
					<Icon size={20} strokeWidth={2} aria-hidden="true" />
					<span>{row.label}</span>
				</button>
			</li>
		{/each}
	</ul>
{/snippet}
{#snippet framed(to: HTMLElement)}
	<BottomSheet open title="Neu anlegen" description="Was möchtest du erfassen?" portal={to}>
		{@render choices()}
	</BottomSheet>
{/snippet}
{#snippet overview()}
	<OverlayFrame page fit height="24rem">{#snippet children(to)}{@render framed(to)}{/snippet}</OverlayFrame>
{/snippet}
{#snippet anatomy()}
	<OverlayFrame page fit height="24rem">{#snippet children(to)}{@render framed(to)}{/snippet}</OverlayFrame>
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
		<BottomSheet bind:open={playgroundOpen} title="Neu anlegen" description="Was möchtest du erfassen?">
			{@render choices()}
		</BottomSheet>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-3xl gap-6 sm:grid-cols-2">
			<OverlayFrame page label="Open" height="24rem">{#snippet children(to)}{@render framed(to)}{/snippet}</OverlayFrame>
			<OverlayFrame page label="An icon beside the title (icon, tone)" height="24rem">
				{#snippet children(to)}
					<BottomSheet open title="Neu anlegen" description="Was möchtest du erfassen?" icon={Folder} portal={to}>
						{@render choices()}
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page label="Title for screen readers only (srOnlyHeader)" height="24rem">
				{#snippet children(to)}
					<BottomSheet open title="Mehr" srOnlyHeader portal={to}>
						{@render choices()}
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page label="One choice is not available" height="24rem">
				{#snippet children(to)}
					<BottomSheet open title="Neu anlegen" description="Spenden sind für 2025 abgeschlossen." portal={to}>
						<div class="flex flex-col gap-2 px-5 pt-3 pb-2">
							<Button variant="secondary" size="cta">Auslage</Button>
							<Button variant="secondary" size="cta">Einnahme</Button>
							<Button variant="secondary" size="cta" disabled>Spende</Button>
						</div>
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- An action list: one row per act, 48 px tall, the destructive one last in
     its own tone. The grabber and the X frame the title line. -->
<Story name="Action list" exportName="ActionList">
	{#snippet template()}
		<div class="max-w-[390px]">
			<OverlayFrame page fit height="22rem" label="Actions on invoice INV-2026-1004">
				{#snippet children(to)}
					<BottomSheet open title="Invoice INV-2026-1004" description="Draft, issued today" portal={to}>
						{@render actions()}
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- More choices than fit: they scroll under the title, and the title, the
     grabber and the X stay. -->
<Story name="Long list" exportName="LongList">
	{#snippet template()}
		<div class="max-w-[390px]">
			<OverlayFrame page height="32rem" label="Move INV-2026-1004 to another folder">
				{#snippet children(to)}
					<BottomSheet open title="Move to a folder" description="INV-2026-1004" portal={to}>
						<ul class="m-0 flex list-none flex-col p-0" aria-label="Folders">
							{#each FOLDERS as folder (folder)}
								<li>
									<button type="button" class="flex min-h-12 w-full items-center gap-3 px-5 text-start text-body text-ink-900 hover:bg-secondary focus-visible:focus-ring-inset">
										<Folder size={20} strokeWidth={2} aria-hidden="true" />
										<span>{folder}</span>
									</button>
								</li>
							{/each}
						</ul>
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- SheetTile: a create menu as a grid of tiles, an icon chip over a short
     label. `chipProps` tints the chip; `aria-label` names a tile whose label
     alone is too short. -->
<Story name="Tiles" exportName="Tiles">
	{#snippet template()}
		<div class="max-w-[390px]">
			<OverlayFrame page fit height="20rem" label="SheetTile in a two-column grid">
				{#snippet children(to)}
					<BottomSheet open title="Neu anlegen" portal={to}>
						<div class="grid grid-cols-2 gap-2 px-5 pt-3 pb-2">
							<SheetTile href="#expense" label="Auslage" icon={Receipt} aria-label="Neue Auslage" />
							<SheetTile href="#income" label="Einnahme" icon={HandCoins} aria-label="Neue Einnahme" chipProps={{ class: "bg-none bg-positive-tint text-positive-text" }} />
						</div>
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- historyEntry: the sheet owns a shallow history entry while open, so
     Back closes it instead of leaving the page, and a dismissal pops the
     entry once. The Handbook's own router keeps no history, so this story
     runs under the History API router an app without a client router gets. -->
<Story name="History entry" exportName="HistoryEntry">
	{#snippet template()}
		<AuroraRoot router={historyRouter()}>
			<div class="flex flex-col gap-3">
				<Button onclick={() => (historyOpen = true)}>Actions</Button>
				<p class="text-meta m-0 text-ink-500" aria-live="polite" data-history-changes={historyChanges.join(" ")}>Open changes: {historyChanges.length ? historyChanges.join(", ") : "none"}</p>
			</div>
			<BottomSheet
				bind:open={historyOpen}
				historyEntry="actions"
				title="Invoice INV-2026-1004"
				onOpenChange={(next) => (historyChanges = [...historyChanges, next ? "open" : "closed"])}
			>
				{@render actions()}
			</BottomSheet>
		</AuroraRoot>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "Neu anlegen" });
		const close = () => document.querySelector<HTMLElement>('[data-slot="sheet-content"] [data-overlay-close]');
		// Open and settled: the close control exists and the spring has ended
		// (a state wait, not a sleep: a loaded CI runner may take longer).
		const settledOpen = () =>
			waitFor(
				() => {
					const x = close();
					expect(x).toBeTruthy();
					const surface = x!.closest('[data-slot="sheet-content"]')!;
					expect(surface.contains(document.activeElement)).toBe(true);
					expect(surface.getAnimations({ subtree: true }).every((a) => a.playState !== "running")).toBe(true);
				},
				{ timeout: 3000 }
			);
		await userEvent.click(trigger);
		await settledOpen();
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(close()).toBeNull());
		await waitFor(() => expect(document.activeElement).toBe(trigger));
		// The exit transition holds pointer-events off the page until it ends.
		await waitFor(() => expect(getComputedStyle(trigger).pointerEvents).not.toBe("none"), { timeout: 2000 });
		// The named close control: first in the tab order, Enter closes.
		await userEvent.click(trigger);
		await settledOpen();
		for (let i = 0; i < 12 && document.activeElement !== close(); i++) {
			await userEvent.tab({ shift: true });
		}
		await expect(document.activeElement).toBe(close());
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(close()).toBeNull());
	}}
>
	{#snippet template()}
		<Button onclick={() => (keyboardOpen = true)}>Neu anlegen</Button>
		<BottomSheet bind:open={keyboardOpen} title="Neu anlegen">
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
