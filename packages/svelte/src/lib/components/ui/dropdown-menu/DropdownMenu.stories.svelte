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
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/dropdown-menu",
		importLine: 'import * as DropdownMenu from "@aurora/svelte/dropdown-menu";',
		"status": "stable",
		"purpose": "A list of actions anchored to a trigger: 36 px rows under a mouse, 44 px under touch, the destructive one in critical ink.",
		"lineage": "bits-ui",
		"source": "packages/svelte/src/lib/components/ui/dropdown-menu/dropdown-menu-content.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "Surface: --elev-3, scales out of its trigger",
				"selector": "[data-slot=\"dropdown-menu-content\"]"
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
				"effect": "Moves between items.",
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
				"classes": "min-h-9, any-pointer-coarse:min-h-11, rounded-nested, px-2.5",
				"guard": "overlay-canon.test.ts"
			}
		],
		"tokens": [
			"--popover",
			"--elev-3",
			"--muted",
			"--sev-critical-tint",
			"--sev-critical-on-tint",
			"--radius-nested"
		],
		"related": [
			"Components/Overlays/Popover",
			"Components/Overlays/RowActionsMenu"
		],
		"guards": [
			"tests/unit/overlay-canon.test.ts"
		],
		"knownIssues": [
			{
				"date": "2026-10-26",
				"kind": "note",
				"what": "The primitive itself stays anchored on a phone at any length. A list longer than six (sort options, toolbar overflow, the create menu) switches to a BottomSheet below md at its composition (SortButton, ToolbarOverflow, CreateMenu/CreateSheet); every static menu has at most four items. dropdown-menu-size.test.ts fails a static menu above six and a dynamic one without a phone sheet, so the rule cannot rot.",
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

{#snippet menu(open = false, inPlace = false)}
	<!-- Tall enough for the whole open menu at 44px touch rows, so the
	     specimen never turns the menu into a scroll region. -->
	<div class="flex min-h-[22rem] items-start">
		<DropdownMenu.Root {open}>
			<DropdownMenu.Trigger>{#snippet child({ props })}<Button {...props} variant="secondary">Aktionen</Button>{/snippet}</DropdownMenu.Trigger>
			<DropdownMenu.Content {...(open ? FRAMED : {})} portalProps={inPlace ? { disabled: true } : undefined}>
				<DropdownMenu.Label>Rechnung RE-2026-031</DropdownMenu.Label>
				<DropdownMenu.Item><Pencil />Bearbeiten</DropdownMenu.Item>
				<DropdownMenu.Item><Copy />Duplizieren</DropdownMenu.Item>
				<!-- Disabled keeps its icon (the label column stays aligned) and
				     says why on a second line, never a bare greyed row. -->
				<DropdownMenu.Item disabled>
					<Banknote />
					<span class="flex min-w-0 flex-col">
						Als bezahlt markieren
						<!-- The reason is the information: readable ink, while the label stays disabled. -->
						<span class="text-meta text-ink-700">Erst wenn sie verschickt ist</span>
					</span>
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item variant="destructive"><Undo2 />Rechnung stornieren</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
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
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(document.querySelector('[data-slot="dropdown-menu-content"]')).toBeNull());
		await waitFor(() => expect(document.activeElement).toBe(trigger));
	}}
>
	{#snippet template()}{@render menu()}{/snippet}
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
