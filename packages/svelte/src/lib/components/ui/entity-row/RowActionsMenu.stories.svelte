<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { expect, fn, userEvent, waitFor, within } from "storybook/test";
	import RowActionsMenu from "./RowActionsMenu.svelte";
	import EntityRow from "./EntityRow.svelte";
	import EntityList from "./EntityList.svelte";
	import { DropdownMenuItem, DropdownMenuSeparator } from "../dropdown-menu/index.js";
	import { MEMBERS } from "$kit/fixtures/verein.js";

	/** Proof for the Enter row of the keymap table. */
	async function proveMenuOpens({ canvasElement }: { canvasElement: HTMLElement }) {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "Aktionen für Anna Huber" });
		trigger.focus();
		await userEvent.keyboard("{Enter}");
		// A state wait: the menu fades in.
		await waitFor(() => expect(within(document.body).getByRole("menu")).toBeVisible());
		await userEvent.keyboard("{Escape}");
		await expect(trigger).toHaveFocus();
	}

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { RowActionsMenu } from "@aurora/svelte/entity-row";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "The one row kebab: 44 px on touch, 36 from md up, and a name that names the row.",
		source: "packages/svelte/src/lib/components/ui/entity-row/RowActionsMenu.svelte",
		lineage: "bits-ui",
		anatomy: [
			{ n: 1, label: "The trigger — KEBAB_TRIGGER, with an aria-label per row", selector: '[data-slot="row-actions-trigger"]' },
			{ n: 2, label: "The surface — w-52, align=end", selector: '[data-slot="row-actions-content"]' },
		],
		keymap: [
			{ keys: "Enter / Space", effect: "Opens the menu and moves focus to the first entry.", provenBy: "Keyboard" },
			{ keys: "Escape", effect: "Closes it and returns focus to the trigger.", provenBy: "Keyboard" },
			{ keys: "↑ / ↓", effect: "Moves through the entries — that is bits-ui, not hand-written.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "Trigger", classes: "h-11 w-11 md:h-9 md:w-9 — min-h-11 needs its md:min-h-9, or it stays 44 everywhere", guard: "packages/svelte/src/lib/components/ui/entity-row/entity-row.test.ts" },
		],
		tokens: ["--secondary", "--ink-500", "--ink-900", "--ring", "--popover"],
		related: ["EntityRow", "DropdownMenu", "InlineConfirm", "LockChip"],
		guards: ["packages/svelte/src/lib/components/ui/entity-row/entity-row.test.ts"],
		history: [
			{
				date: "2026-09-15",
				ruling:
					"Five hand-rolled copies drew the same three dots — two sizes, two glyph dialects, three menu widths.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/RowActionsMenu.svelte:54",
			},
			{
				date: "2026-09-15",
				ruling:
					"Kebab ruling: an action that does not exist for this row is NOT rendered — no greyed-out entry. Exception: temporarily locked (Festschreibung).",
				ref: "packages/svelte/src/lib/components/ui/entity-row/RowActionsMenu.svelte:61",
			},
			{
				date: "2026-09-15",
				ruling: "md:min-h-9 is not decoration: min-h-11 without an md counterpart outranks md:h-9 and makes every kebab 44 px on the desktop.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/RowActionsMenu.svelte:11",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/RowActionsMenu",
		component: RowActionsMenu,
		tags: ["status:gap"],
		parameters: {
			kit,
		},
		argTypes: {
			label: { control: "text" },
			align: { control: "inline-radio", options: ["start", "end"] },
			open: { control: "boolean" },
			items: { control: false },
		},
		args: { label: "Aktionen für Anna Huber", align: "end" },
	});
</script>

{#snippet items({ close }: { close: () => void })}
	<DropdownMenuItem onSelect={fn()}>Bearbeiten</DropdownMenuItem>
	<DropdownMenuItem onSelect={fn()}>Beitrag buchen</DropdownMenuItem>
	<DropdownMenuItem onSelect={close}>Erinnerung senden</DropdownMenuItem>
{/snippet}

<!-- The locked entry is the ONE exception the Kebab-Ruling allows: the action
     exists, it is temporarily locked, and it says so in LockChip language. -->
{#snippet lockedItems()}
	<DropdownMenuItem onSelect={fn()}>Ansehen</DropdownMenuItem>
	<DropdownMenuSeparator />
	<DropdownMenuItem disabled description="2025 ist festgeschrieben">Bearbeiten</DropdownMenuItem>
{/snippet}

{#snippet rowMeta()}
	<span>Ordentliches Mitglied</span>
{/snippet}

<Story name="Playground" exportName="Playground" args={{ items }} />

<Story name="All variants" exportName="AllVariants" asChild>
	<!-- Wraps on a narrow canvas: at 320 three specimens side by side ran
	     18px past the edge. -->
	<div class="flex flex-wrap items-start justify-center gap-x-8 gap-y-4">
		<div class="flex flex-col items-center gap-2">
			<RowActionsMenu label="Aktionen für Anna Huber" {items} />
			<span class="text-center font-mono text-micro text-pretty text-ink-600">align="end"</span>
		</div>
		<div class="flex flex-col items-center gap-2">
			<RowActionsMenu label="Aktionen für Bernd Kaltenbrunner" align="start" {items} />
			<span class="text-center font-mono text-micro text-pretty text-ink-600">align="start"</span>
		</div>
		<div class="flex flex-col items-center gap-2">
			<RowActionsMenu label="Aktionen für Sepp Obermeier" items={lockedItems} />
			<span class="text-center text-micro text-pretty text-ink-600">Row in a festgeschrieben year</span>
		</div>
	</div>
</Story>

<Story name="States" exportName="States" asChild>
	<!-- As wide as a list: on an ultrawide window the menus stay near their names. -->
	<div class="max-w-5xl">
	<EntityList label="Mitgliederliste">
		{#each MEMBERS.slice(0, 3) as member (member.id)}
			<!-- Each kebab names its own row, as 07 demands of every caller. -->
			{#snippet rowActions()}
				<RowActionsMenu label="Aktionen für {member.vorname} {member.nachname}" {items} />
			{/snippet}
			<EntityRow
				role="listitem"
				title="{member.nachname}, {member.vorname}"
				href="/app/mitglieder/{member.id}"
				meta={rowMeta}
				actions={rowActions}
			/>
		{/each}
	</EntityList>
	</div>
</Story>

<Story name="Keyboard" exportName="Keyboard" play={proveMenuOpens} args={{ items }} />

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check
	still sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<RowActionsMenu label="Aktionen für Anna Huber" {items} />
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<RowActionsMenu label="Aktionen für Anna Huber" {items} />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The name names the row: a screen reader reads „Aktionen für Anna Huber“ and knows which of the twenty rows is meant."
			badWhy="A bare „Aktionen“ says the same thing twenty times in a list of twenty rows — keyboard navigation becomes useless."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<RowActionsMenu label="Aktionen für Anna Huber" {items} />
{/snippet}

{#snippet dodontBad()}
	<RowActionsMenu label="Aktionen" {items} />
{/snippet}
