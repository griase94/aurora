<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect } from "storybook/test";
	import { SWITCH_THUMB_GLYPH, Switch, type SwitchThumbGlyph } from "./index.js";
	import * as Field from "../field/index.js";
	import { CONTROL_SIZES } from "../density/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { Switch } from "@aurora/svelte/switch";';
	const GLYPHS: SwitchThumbGlyph[] = ["check", "plain", "marks"];

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Turns one setting on or off, at once, with a pending state while it saves.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/switch/Switch.svelte",
		anatomy: [
			{ n: 1, label: "Root: the label around control and text", selector: '[data-slot="switch"]' },
			{ n: 2, label: "Track: drawn over the native input (role switch)", selector: '[data-slot="switch-track"]' },
			{ n: 3, label: "Thumb: holds the check, or the spinner while pending", selector: '[data-slot="switch-thumb"]' },
			{ n: 4, label: "Text: label and description", selector: '[data-slot="switch-text"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Reaches the switch; pending and read-only switches stay in the tab order.", provenBy: "Keyboard" },
			{ keys: "Space", effect: "Turns it on or off (the native input); ignored while pending or read-only.", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Does nothing: it neither toggles nor submits the form.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "track 28×16, thumb 12", guard: "switch.test.ts" },
			{ size: "md", classes: "track 36×20, thumb 16", guard: "switch.test.ts" },
			{ size: "lg", classes: "track 44×24, thumb 20", guard: "switch.test.ts" },
			{ size: "xl", classes: "track 60×34, thumb 28", guard: "switch.test.ts" },
		],
		tokens: ["--au-selected", "--au-on-selected", "--control-border"],
		related: ["Components/Choice/Checkbox", "Components/Choice/RadioGroup", "Components/Fields/Field"],
		guards: ["packages/svelte/src/lib/components/ui/switch/switch.test.ts"],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/Switch",
		component: Switch,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			layout: { control: "inline-radio", options: ["inline", "row"] },
			size: { control: "inline-radio", options: [...CONTROL_SIZES] },
			thumbGlyph: { control: "inline-radio", options: GLYPHS },
		},
		args: {
			layout: "inline",
			size: "md",
			stateLabel: false,
			pending: false,
			readonly: false,
			disabled: false,
			thumbGlyph: SWITCH_THUMB_GLYPH,
		},
	});

	let playground = $state(true);
	let keyboard = $state(false);
	let saving = $state(false);
	let digest = $state(true);
	async function save(next: boolean) {
		digest = next;
		saving = true;
		await new Promise((r) => setTimeout(r, 1200));
		digest = !next; // this demo's server always refuses
		saving = false;
	}
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-md">
			<Switch {...args} bind:checked={playground} description="Sent every Monday morning.">Weekly digest</Switch>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex w-80 max-w-full flex-col">
					<Switch layout="row" checked description="Sent every Monday morning.">Weekly digest</Switch>
					<Switch layout="row">Reminders by text message</Switch>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<Switch checked description="Sent every Monday morning.">Weekly digest</Switch>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The three thumb looks side by side, every size, off and on, and mirrored. -->
<Story name="Thumb looks" exportName="ThumbLooks" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-full flex-wrap gap-x-12 gap-y-8">
			{#each GLYPHS as glyph (glyph)}
				<div class="grid items-center gap-x-4 gap-y-3" style="grid-template-columns: repeat(3, max-content)" data-thumb-look={glyph}>
					<p class="col-span-3 text-meta text-ink-500">thumbGlyph="{glyph}"</p>
					{#each CONTROL_SIZES as size (size)}
						<span class="text-meta text-ink-500">{size}</span>
						<Switch {size} thumbGlyph={glyph} aria-label="{glyph}, {size}, off" />
						<Switch {size} thumbGlyph={glyph} checked aria-label="{glyph}, {size}, on" />
					{/each}
					<span class="text-meta text-ink-500">rtl</span>
					<span dir="rtl"><Switch thumbGlyph={glyph} aria-label="{glyph}, rtl, off" /></span>
					<span dir="rtl"><Switch thumbGlyph={glyph} checked aria-label="{glyph}, rtl, on" /></span>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- The thumb while off, as it ships and with the hook set to a white one. -->
<Story name="Thumb while off" exportName="ThumbWhileOff" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap gap-x-12 gap-y-6">
			<div class="flex flex-col gap-3" data-thumb-off="default">
				<p class="text-meta text-ink-500">Default</p>
				<Switch>Zahlungserinnerung</Switch>
				<Switch checked>Monatsbericht</Switch>
				<Switch disabled>Mahnlauf</Switch>
			</div>
			<div class="flex flex-col gap-3" data-thumb-off="card" style="--au-switch-thumb-off: light-dark(var(--card), var(--ink-500)); --au-switch-spinner-off: var(--au-selected)">
				<p class="text-meta text-ink-500">--au-switch-thumb-off: white in Light</p>
				<Switch>Zahlungserinnerung</Switch>
				<Switch pending>Wird gespeichert</Switch>
				<Switch checked>Monatsbericht</Switch>
				<Switch disabled>Mahnlauf</Switch>
			</div>
		</div>
	{/snippet}
</Story>

<!-- Every state at every size; `thumbGlyph` switches the look. -->
<Story name="States" exportName="States" args={{ thumbGlyph: SWITCH_THUMB_GLYPH }}>
	{#snippet template(args)}
		{@const glyph = args.thumbGlyph as SwitchThumbGlyph}
		<div class="grid max-w-4xl gap-6 sm:grid-cols-2">
			{#each CONTROL_SIZES as size (size)}
				<div class="flex flex-col gap-3" data-size-column={size}>
					<p class="text-meta text-ink-500">size="{size}"</p>
					<Switch {size} thumbGlyph={glyph}>Off</Switch>
					<Switch {size} thumbGlyph={glyph} checked>On</Switch>
					<Switch {size} thumbGlyph={glyph} disabled>Disabled</Switch>
					<Switch {size} thumbGlyph={glyph} disabled checked>Disabled, on</Switch>
					<Switch {size} thumbGlyph={glyph} pending checked>Pending</Switch>
					<Switch {size} thumbGlyph={glyph} pending>Pending, off</Switch>
					<Switch {size} thumbGlyph={glyph} readonly checked>Read-only, on</Switch>
					<Switch {size} thumbGlyph={glyph} readonly>Read-only, off</Switch>
					<Switch {size} thumbGlyph={glyph} invalid required>Invalid</Switch>
					<Switch {size} thumbGlyph={glyph} stateLabel checked>With its state</Switch>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Pending" exportName="Pending" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-80 max-w-full">
			<Switch
				layout="row"
				bind:checked={() => digest, (v) => void save(v)}
				pending={saving}
				description="This demo's save always fails: the switch travels back."
			>
				Weekly digest
			</Switch>
		</div>
	{/snippet}
</Story>

<Story name="In a Field" exportName="InField" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="w-80 max-w-full">
			<Field.Root for="{ctx.id}-terms" required error="Accept the house rules to continue.">
				<Field.Label>House rules</Field.Label>
				<Switch stateLabel />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const sw = canvas.getByRole("switch", { name: "Weekly digest" }) as HTMLInputElement;
	await userEvent.tab();
	await expect(document.activeElement).toBe(sw);
	await userEvent.keyboard(" ");
	await expect(sw.checked).toBe(true);
	await userEvent.keyboard("{Enter}");
	await expect(sw.checked).toBe(true);
	const ro = canvas.getByRole("switch", { name: "Locked" }) as HTMLInputElement;
	await userEvent.tab();
	await expect(document.activeElement).toBe(ro);
	await userEvent.keyboard(" ");
	await expect(ro.checked).toBe(true);
}}>
	{#snippet template()}
		<div class="flex flex-col gap-3">
			<Switch bind:checked={keyboard}>Weekly digest</Switch>
			<Switch readonly checked>Locked</Switch>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths">
	{#snippet template()}
		<div class="flex max-w-full flex-col gap-6">
			{#each [280, 360, 600, 960] as w (w)}
				<figure class="m-0 flex max-w-full flex-col gap-2" style="width: {w}px">
					<figcaption class="text-meta text-ink-500">{w}px</figcaption>
					<div data-fit-part="row">
						<Switch layout="row" stateLabel checked description="A description long enough to wrap onto a second line in a narrow column.">
							Notifications for every new membership application
						</Switch>
					</div>
					<div data-fit-part="inline">
						<Switch>Weekly digest of everything that changed since the last one</Switch>
					</div>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template()}
		<div class="grid max-w-full gap-4 sm:grid-cols-[1fr_2fr]">
			{#each ["narrow", "wide"] as box (box)}
				<div class="min-w-0 rounded-surface border border-hairline bg-card p-4">
					<Switch layout="row" description="Sent every Monday morning.">Weekly digest</Switch>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Bind checked while a save is pending: when the save fails, writing the old value back reaches the switch, which travels back."
			badWhy="A one-way checked prop cannot be reverted: setting the value to the value it already had pushes no update, and the switch stays flipped."
		>
			{#snippet good()}<Switch checked>bind:checked</Switch>{/snippet}
			{#snippet bad()}<Switch checked>One-way checked</Switch>{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="w-80 max-w-full">
			<Switch checked description="يظهر اسمك لبقية الأعضاء.">إظهار اسمي في قائمة الأعضاء</Switch>
		</div>
	{/snippet}
</Story>
