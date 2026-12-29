<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import * as DropdownMenu from "./index.js";
	import { Button } from "../button/index.js";
	import { FRAMED } from "../overlay-motion/framed.js";
	import Pencil from "@lucide/svelte/icons/pencil";
	import Copy from "@lucide/svelte/icons/copy";
	import Undo2 from "@lucide/svelte/icons/undo-2";
	import Banknote from "@lucide/svelte/icons/banknote";
	import Mail from "@lucide/svelte/icons/mail";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";
	import type { Snippet } from "svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/dropdown-menu",
		importLine: 'import * as DropdownMenu from "@aurora/svelte/dropdown-menu";',
		"status": "stable",
		"purpose": "A list of actions, switches or one choice behind a trigger: 36 px rows under a mouse, 44 px under touch, labels in one column.",
		"lineage": "bits-ui",
		"source": "packages/svelte/src/lib/components/ui/dropdown-menu/dropdown-menu-content.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "Surface: --elev-3, scales out of its trigger",
				"selector": "[data-slot=\"dropdown-menu-content\"]"
			},
			{
				"n": 2,
				"label": "Label: the heading of the rows below it",
				"selector": "[data-slot=\"dropdown-menu-label\"]"
			},
			{
				"n": 3,
				"label": "Row: icon, label with a second line, shortcut or state",
				"selector": "[data-slot=\"dropdown-menu-item\"]"
			}
		],
		"keymap": [
			{
				"keys": "Enter / Space / ArrowDown",
				"effect": "Opens the menu from the trigger.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "ArrowUp / ArrowDown",
				"effect": "Moves between items. A disabled one is skipped, unless its `description` says why it is off.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Enter / Space on a CheckboxItem",
				"effect": "Switches it; the menu stays open.",
				"provenBy": "Keyboard"
			},
			{
				"keys": "Esc",
				"effect": "Closes; focus returns to the trigger.",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "item",
				"classes": "36 px, 44 px with a touch screen; corner 9 px, the menu's 14 less its inset of 5; 10 px side padding",
				"guard": "overlay-canon.test.ts"
			},
			{
				"size": "item in a sheet",
				"classes": "48 px, 16 px text, 20 px icons; it reaches 10 px past the title on both sides, so the labels start under it",
				"guard": "menu-sheet.spec.ts"
			}
		],
		"tokens": [
			"--popover",
			"--elev-3",
			"--muted",
			"--au-press",
			"--control-border",
			"--primary",
			"--sev-critical-tint",
			"--sev-critical-on-tint",
			"--radius-surface"
		],
		"related": [
			"Components/Overlays/Popover",
			"Components/Overlays/RowActionsMenu"
		],
		"guards": [
			"tests/unit/overlay-canon.test.ts",
			"packages/svelte/src/lib/components/ui/dropdown-menu/dropdown-menu.test.ts",
			"packages/svelte/src/lib/components/ui/dropdown-menu/dropdown-menu-sheet.test.ts",
			"apps/docs/tests/kit/menu-rows.spec.ts",
			"apps/docs/tests/kit/menu-sheet.spec.ts"
		],
		"knownIssues": [
			{
				"date": "2026-10-26",
				"kind": "note",
				"what": "By default the menu stays beside its trigger on a phone, at any length. A menu of more than six rows says `presentation=\"auto\"` or has a phone sheet of its own (SortButton, ToolbarOverflow, CreateMenu/CreateSheet). dropdown-menu-size.test.ts fails one that does neither, so the rule cannot rot.",
				"where": "dropdown-menu-size.test.ts"
			}
		],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "Items 36 px under a mouse and 44 px under touch on a nested-radius well; --elev-3; fade and scale from the trigger; the destructive item highlights on the critical tint with its on-tint ink; disabled is ink-500, never a fade.",
				"ref": "dropdown-menu-item.svelte"
			}
		]
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/DropdownMenu",
		component: DropdownMenu.Root,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

<script lang="ts">
	let columns = $state({ amount: true, project: false, dates: false });
	let density = $state("comfortable");
	let pinned = $state(false);
	let order = $state("newest");
</script>

{#snippet menu(open = false, inPlace = false)}
	<!-- Tall enough for the whole open menu at 44px touch rows, so the
	     specimen never turns the menu into a scroll region. In place it always
	     opens downwards: the pins do not follow a menu that changes its side. -->
	<div class="flex min-h-[22rem] items-start">
		<DropdownMenu.Root {open}>
			<DropdownMenu.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Aktionen</Button>{/snippet}</DropdownMenu.Trigger>
			<DropdownMenu.Content {...(open ? FRAMED : {})} portalProps={inPlace ? { disabled: true } : undefined} avoidCollisions={!inPlace}>
				<DropdownMenu.Label>Rechnung RE-2026-031</DropdownMenu.Label>
				<DropdownMenu.Item icon={Pencil}>Bearbeiten</DropdownMenu.Item>
				<DropdownMenu.Item icon={Copy}>Duplizieren</DropdownMenu.Item>
				<DropdownMenu.Item icon={Banknote} disabled description="Erst wenn sie verschickt ist">Als bezahlt markieren</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item icon={Undo2} tone="critical">Rechnung stornieren</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
{/snippet}
<!-- One menu standing open in a frame of its own. -->
{#snippet framed(rows: Snippet, height: string, label?: string, width?: string)}
	<OverlayFrame {height} label={label}>
		{#snippet children(to)}
			<div class="p-4">
				<DropdownMenu.Root open>
					<DropdownMenu.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Actions</Button>{/snippet}</DropdownMenu.Trigger>
					<DropdownMenu.Content class={width} portalProps={{ to }} {...FRAMED}>{@render rows()}</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		{/snippet}
	</OverlayFrame>
{/snippet}
<!-- The same rows in one form of the menu, in a frame as wide as a phone. -->
{#snippet form(presentation: "anchored" | "sheet", rows: Snippet, height: string)}
	<div class="w-[390px] max-w-full">
		<OverlayFrame {height} label={presentation} page={presentation === "sheet"}>
			{#snippet children(to)}
				<div class="p-4">
					<DropdownMenu.Root open>
						<DropdownMenu.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Invoice 2026-031</Button>{/snippet}</DropdownMenu.Trigger>
						<DropdownMenu.Content {presentation} portalProps={{ to }} {...presentation === "anchored" ? FRAMED : {}}>{@render rows()}</DropdownMenu.Content>
					</DropdownMenu.Root>
				</div>
			{/snippet}
		</OverlayFrame>
	</div>
{/snippet}
{#snippet sheetRows()}
	<DropdownMenu.Item icon={Pencil}>Edit</DropdownMenu.Item>
	<DropdownMenu.Item icon={Copy}>Duplicate</DropdownMenu.Item>
	<DropdownMenu.Item icon={Mail} disabled description="Add an email address first">Send to the customer</DropdownMenu.Item>
	<DropdownMenu.Item>Copy the link</DropdownMenu.Item>
	<DropdownMenu.CheckboxItem bind:checked={pinned}>Keep at the top</DropdownMenu.CheckboxItem>
	<DropdownMenu.Separator />
	<DropdownMenu.Item icon={Trash2} tone="critical" description="It leaves every list and report">Delete the invoice</DropdownMenu.Item>
{/snippet}
{#snippet orders()}
	<DropdownMenu.RadioGroup bind:value={order}>
		{#each [["newest", "Newest first"], ["oldest", "Oldest first"], ["largest", "Largest amount first"], ["smallest", "Smallest amount first"], ["name", "Name, A to Z"], ["due", "Due soonest"], ["paid", "Paid last"], ["project", "By project"]] as [value, label] (value)}
			<DropdownMenu.RadioItem value={value!}>{label}</DropdownMenu.RadioItem>
		{/each}
	</DropdownMenu.RadioGroup>
{/snippet}
{#snippet everyRow()}
	<DropdownMenu.Group>
		<DropdownMenu.Label>Invoice 2026-031</DropdownMenu.Label>
		<DropdownMenu.Item icon={Pencil} shortcut={["mod", "E"]}>Edit</DropdownMenu.Item>
		<DropdownMenu.Item icon={Copy} shortcut={["mod", "D"]}>Duplicate</DropdownMenu.Item>
		<DropdownMenu.Item icon={Mail} disabled description="Add an email address first">Send to the customer</DropdownMenu.Item>
		<DropdownMenu.Item>Copy the link</DropdownMenu.Item>
	</DropdownMenu.Group>
	<DropdownMenu.Separator />
	<DropdownMenu.Group>
		<DropdownMenu.Label>Columns</DropdownMenu.Label>
		<DropdownMenu.CheckboxItem bind:checked={columns.amount}>Amount</DropdownMenu.CheckboxItem>
		<DropdownMenu.CheckboxItem bind:checked={columns.project}>Project</DropdownMenu.CheckboxItem>
		<DropdownMenu.CheckboxItem bind:checked={columns.dates} indeterminate description="Issued, but not due">Dates</DropdownMenu.CheckboxItem>
	</DropdownMenu.Group>
	<DropdownMenu.Separator />
	<DropdownMenu.RadioGroup bind:value={density}>
		<DropdownMenu.Label>Row height</DropdownMenu.Label>
		<DropdownMenu.RadioItem value="comfortable">Comfortable</DropdownMenu.RadioItem>
		<DropdownMenu.RadioItem value="compact">Compact</DropdownMenu.RadioItem>
	</DropdownMenu.RadioGroup>
	<DropdownMenu.Separator />
	<DropdownMenu.Item icon={Trash2} tone="critical" shortcut={["backspace"]} description="It leaves every list and report">Delete the invoice</DropdownMenu.Item>
{/snippet}
{#snippet someIcons()}
	<DropdownMenu.Item icon={Pencil}>Edit</DropdownMenu.Item>
	<DropdownMenu.Item>Copy the link</DropdownMenu.Item>
	<DropdownMenu.CheckboxItem checked>Pinned</DropdownMenu.CheckboxItem>
{/snippet}
{#snippet noIcons()}
	<DropdownMenu.Item>Edit</DropdownMenu.Item>
	<DropdownMenu.CheckboxItem checked>Pinned</DropdownMenu.CheckboxItem>
	<DropdownMenu.RadioGroup value="a">
		<DropdownMenu.RadioItem value="a">Newest first</DropdownMenu.RadioItem>
	</DropdownMenu.RadioGroup>
{/snippet}
{#snippet childIcons()}
	<DropdownMenu.Item><Pencil />Edit</DropdownMenu.Item>
	<DropdownMenu.Item>Copy the link</DropdownMenu.Item>
	<DropdownMenu.Item icon={Copy}>Duplicate</DropdownMenu.Item>
{/snippet}
{#snippet longRows()}
	<DropdownMenu.Label>Zuwendungsbestätigung für das Geschäftsjahr 2026</DropdownMenu.Label>
	<DropdownMenu.Item icon={Mail} shortcut={["mod", "shift", "M"]}>Zuwendungsbestätigung an alle Mitglieder per E‑Mail verschicken</DropdownMenu.Item>
	<DropdownMenu.CheckboxItem checked>Abgeschlossene Geschäftsjahre in der Übersicht anzeigen</DropdownMenu.CheckboxItem>
	<DropdownMenu.Item icon={Pencil} disabled description="Das Geschäftsjahr 2025 ist festgeschrieben und lässt sich nicht mehr ändern">Buchungen nachträglich bearbeiten</DropdownMenu.Item>
	<DropdownMenu.Item>Aufwandsentschädigungsverzichtserklärungsvorlagenverzeichnis</DropdownMenu.Item>
	<DropdownMenu.Separator />
	<DropdownMenu.Item icon={Trash2} tone="critical">Entwurf endgültig löschen</DropdownMenu.Item>
{/snippet}
{#snippet mirrored()}
	<DropdownMenu.Label>الفاتورة 2026-031</DropdownMenu.Label>
	<DropdownMenu.Item icon={Pencil} shortcut={["mod", "E"]}>تعديل</DropdownMenu.Item>
	<DropdownMenu.Item>نسخ الرابط</DropdownMenu.Item>
	<DropdownMenu.CheckboxItem checked>عرض المبلغ</DropdownMenu.CheckboxItem>
	<DropdownMenu.RadioGroup value="a">
		<DropdownMenu.RadioItem value="a">الأحدث أولاً</DropdownMenu.RadioItem>
	</DropdownMenu.RadioGroup>
	<DropdownMenu.Separator />
	<DropdownMenu.Item icon={Trash2} tone="critical" description="لا يمكن التراجع">حذف</DropdownMenu.Item>
{/snippet}
{#snippet overview()}{@render menu(true)}{/snippet}
{#snippet anatomy()}<div class="px-16">{@render menu(true, true)}</div>{/snippet}
{#snippet dodont()}
	<DoDont
		goodWhy="Each item is a verb with its object; the destructive one sits last, behind a separator."
		badWhy="The destructive item first and in the same ink as the rest: a slip of the thumb deletes."
	>
		{#snippet good()}<span class="text-body text-ink-700">Bearbeiten · Duplizieren · ─ · Rechnung stornieren</span>{/snippet}
		{#snippet bad()}<span class="text-body text-ink-700">Löschen · Bearbeiten · Duplizieren</span>{/snippet}
	</DoDont>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}{@render menu()}{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}{@render menu(true)}{/snippet}
</Story>

<Story name="Rows" exportName="Rows">
	{#snippet template()}{@render framed(everyRow, "46rem")}{/snippet}
</Story>

<!-- The same rows in both forms. With `presentation="auto"` a phone gets the
     sheet by itself; here each is forced, in a frame as wide as a phone. -->
<Story name="As a sheet" exportName="AsSheet">
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{@render form("sheet", sheetRows, "38rem")}
			{@render form("anchored", sheetRows, "38rem")}
			<div lang="de" class="contents">{@render form("sheet", longRows, "42rem")}</div>
		</div>
	{/snippet}
</Story>

<!-- Live: a sheet under a finger on a small screen, beside its trigger for a
     mouse. Two menus of a page, one of them longer than six rows. -->
<Story name="Auto" exportName="Auto">
	{#snippet template()}
		<div class="flex min-h-[24rem] flex-wrap items-start gap-3">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger aria-label="Actions for invoice 2026-031">{#snippet child({ props })}<Button {...props} variant="secondary">Actions</Button>{/snippet}</DropdownMenu.Trigger>
				<DropdownMenu.Content presentation="auto">{@render sheetRows()}</DropdownMenu.Content>
			</DropdownMenu.Root>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Sort the invoices</Button>{/snippet}</DropdownMenu.Trigger>
				<DropdownMenu.Content presentation="auto">{@render orders()}</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	{/snippet}
</Story>

<Story name="Lead column" exportName="LeadColumn" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))]">
			{@render framed(someIcons, "15rem", "One row has an icon: every label starts behind it")}
			{@render framed(noIcons, "15rem", "No icon: no column")}
			{@render framed(childIcons, "15rem", "An icon placed as a child stands in the same column")}
		</div>
	{/snippet}
</Story>

<!-- The menu's place in the frame is 4rem narrower than the window, so its
     limit is too: a frame cuts what a page would not. -->
<Story name="Long labels" exportName="LongLabels" tags={["!dev"]}>
	{#snippet template()}<div lang="de">{@render framed(longRows, "34rem", undefined, "max-w-[min(20rem,calc(100vw-4rem))]")}</div>{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}<div dir="rtl">{@render framed(mirrored, "25rem")}</div>{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "Aktionen" });
		trigger.focus();
		await userEvent.keyboard("{Enter}");
		// A state wait, not a sleep: the menu exists and focus moved into it.
		await waitFor(
			() => {
				const content = document.querySelector('[data-slot="dropdown-menu-content"]');
				expect(content, "the menu opens on Enter").toBeTruthy();
				expect(content!.contains(document.activeElement)).toBe(true);
			},
			{ timeout: 3000 }
		);
		// Onto the locked row, whose second line is read out: Enter does nothing there.
		await userEvent.keyboard("{ArrowDown}{ArrowDown}");
		const locked = document.querySelector("[data-locked]")!;
		await waitFor(() => expect(document.activeElement).toBe(locked));
		await userEvent.keyboard("{Enter}");
		expect(document.activeElement).toBe(locked);
		// One further, onto the checkbox: Space switches it, the menu stays.
		await userEvent.keyboard("{ArrowDown}");
		const row = document.querySelector('[role="menuitemcheckbox"]')!;
		await waitFor(() => expect(document.activeElement).toBe(row));
		await userEvent.keyboard(" ");
		await waitFor(() => expect(row.getAttribute("aria-checked")).toBe("true"));
		expect(document.querySelector('[data-slot="dropdown-menu-content"]')).toBeTruthy();
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(document.querySelector('[data-slot="dropdown-menu-content"]')).toBeNull());
		await waitFor(() => expect(document.activeElement).toBe(trigger));
	}}
>
	{#snippet template()}
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Aktionen</Button>{/snippet}</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				<DropdownMenu.Item icon={Pencil}>Bearbeiten</DropdownMenu.Item>
				<DropdownMenu.Item icon={Copy}>Duplizieren</DropdownMenu.Item>
				<DropdownMenu.Item icon={Banknote} disabled description="Erst wenn sie verschickt ist">Als bezahlt markieren</DropdownMenu.Item>
				<DropdownMenu.CheckboxItem bind:checked={pinned}>Angeheftet</DropdownMenu.CheckboxItem>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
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
