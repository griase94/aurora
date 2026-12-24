<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, within } from "storybook/test";
	import * as Field from "@aurora/svelte/field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { NumberField } from "@aurora/svelte/number-field";
	import type { KitParameters } from "$kit/kit-parameters";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import Stage from "$kit/handbuch/Stage.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";

	const SIZES = ["sm", "md", "lg", "xl"] as const;
	const STEPPERS = ["auto", "trailing", "split", "stacked", "none"] as const;

	const kit: KitParameters = {
		importLine: 'import { NumberField } from "@aurora/svelte/number-field";',
		status: "unverified",
		purpose: "Take a number as the reader's language writes it, typed or stepped.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/number-field/NumberField.svelte",
		anatomy: [
			{ n: 1, label: "Number: the native input", selector: "input" },
			{ n: 2, label: "Unit", selector: '[data-slot="number-field-unit"]' },
			{ n: 3, label: "Step buttons", selector: '[data-slot="number-field-increase"]' },
		],
		keymap: [
			{ keys: "↑ ↓", effect: "One step up or down.", provenBy: "Keyboard" },
			{ keys: "Shift+↑ Shift+↓ PageUp PageDown", effect: "Ten steps, or `largeStep`.", provenBy: "Keyboard" },
			{ keys: "Home End", effect: "The smallest and the largest value, where one is set.", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Takes the typed number, then submits the form.", provenBy: "Keyboard" },
		],
		canon: [],
		tokens: [],
		related: ["Components/Fields/Input", "Components/Fields/MoneyField", "Components/Fields/Field"],
		guards: ["packages/svelte/src/lib/components/ui/number-field/NumberField.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/NumberField",
		component: NumberField,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			steppers: { control: "inline-radio", options: [...STEPPERS] },
			size: { control: "inline-radio", options: [...SIZES] },
			align: { control: "inline-radio", options: [undefined, "start", "end"] },
			commitBehavior: { control: "inline-radio", options: ["clamp", "validate"] },
			unit: { control: "text" },
		},
		args: { value: 1.5, min: 0, max: 24, step: 0.25, unit: "h", steppers: "auto", size: "md", "aria-label": "Hours" },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<NumberField {...args} />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<FieldGroup label="Hours" for="{ctx.id}-hours">
					{#snippet children({ describedBy })}
						<NumberField id="{ctx.id}-hours" value={1.5} min={0} max={24} step={0.25} unit="h" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<NumberField value={1.5} min={0} max={24} step={0.25} unit="h" steppers="trailing" aria-label="Hours" />{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Kinds" exportName="Kinds" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-6">
			<Field.Root><Field.Label>Guests</Field.Label><NumberField value={12} min={1} max={80} step={1} /></Field.Root>
			<Field.Root><Field.Label>Discount</Field.Label><NumberField value={0.15} min={0} max={1} format={{ style: "percent" }} /></Field.Root>
			<Field.Root><Field.Label>Power used</Field.Label><NumberField value={1234.5} min={0} unit="kWh" /></Field.Root>
			<Field.Root><Field.Label>Temperature</Field.Label><NumberField value={-4} min={-40} max={60} unit="°C" /></Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-6">
			{#each STEPPERS as steppers (steppers)}
				<div class="flex flex-col gap-1.5">
					<span class="text-meta text-ink-500">{steppers}</span>
					<NumberField value={1.5} min={0} max={24} step={0.25} unit="h" {steppers} aria-label="Hours, {steppers}" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="The frame and its states are Input's; a read-only field shows no step buttons, a disabled one shows them unavailable."
		>
			{#snippet specimen(state)}
				<NumberField
					value={12}
					min={0}
					max={24}
					unit="h"
					invalid={state === "ungueltig" || state === "fokus-ungueltig" ? true : undefined}
					disabled={state === "gesperrt"}
					readonly={state === "lesen"}
					aria-label="Hours"
				/>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-6">
			{#each SIZES as size (size)}
				<div class="flex flex-col gap-1.5">
					<span class="text-meta text-ink-500">{size}</span>
					<NumberField value={1.5} min={0} max={24} step={0.25} unit="h" {size} aria-label="Hours, {size}" />
					<NumberField value={1.5} min={0} max={24} step={0.25} unit="h" steppers="split" {size} aria-label="Hours, split, {size}" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Narrow and long" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-start gap-6">
			{#each ["w-64", "w-44", "w-32"] as column (column)}
				<div class="flex {column} flex-col gap-3">
					<NumberField value={1234567.891} min={0} unit="kWh" aria-label="Power used, {column}" />
					<NumberField value={1234567.891} min={0} unit="kWh" steppers="split" aria-label="Power used, split, {column}" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Right to left" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" class="flex flex-wrap gap-6">
			<NumberField value={-12.5} max={24} unit="h" steppers="trailing" aria-label="Hours" />
			<NumberField value={-12.5} max={24} unit="h" steppers="split" aria-label="Hours, split" />
		</div>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="form-rows flex w-80 max-w-full flex-col">
			<Field.Root for="{ctx.id}-empty">
				<Field.Label>Seed packets</Field.Label>
				<NumberField value={null} min={0} />
			</Field.Root>
			<Field.Root for="{ctx.id}-min">
				<Field.Label>Hours, at the minimum</Field.Label>
				<NumberField value={0} min={0} max={24} unit="h" />
			</Field.Root>
			<Field.Root for="{ctx.id}-max">
				<Field.Label>Hours, at the maximum</Field.Label>
				<NumberField value={24} min={0} max={24} unit="h" />
			</Field.Root>
			<Field.Root for="{ctx.id}-negative">
				<Field.Label>Stock correction</Field.Label>
				<NumberField value={-12.5} unit="kg" />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The unit stands in the field and the label names what is counted."
			badWhy="The unit only in the label: the number stands alone, and in a row of fields nobody knows which is which."
		>
			{#snippet good()}
				<Field.Root><Field.Label>Working time</Field.Label><NumberField value={7.5} min={0} max={24} step={0.25} unit="h" /></Field.Root>
			{/snippet}
			{#snippet bad()}
				<Field.Root><Field.Label>Working time (hours)</Field.Label><NumberField value={7.5} min={0} max={24} step={0.25} /></Field.Root>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvasElement, step }) => {
		const input = within(canvasElement).getByRole<HTMLInputElement>("spinbutton");
		input.focus();
		await step("The arrows step", async () => {
			await userEvent.keyboard("{ArrowUp}");
			await expect(input).toHaveAttribute("aria-valuenow", "6");
			await userEvent.keyboard("{ArrowDown}{ArrowDown}");
			await expect(input).toHaveAttribute("aria-valuenow", "4");
		});
		await step("Shift and the page keys take ten steps", async () => {
			await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
			await expect(input).toHaveAttribute("aria-valuenow", "14");
			await userEvent.keyboard("{PageDown}");
			await expect(input).toHaveAttribute("aria-valuenow", "4");
		});
		await step("Home and End go to the bounds", async () => {
			await userEvent.keyboard("{End}");
			await expect(input).toHaveAttribute("aria-valuenow", "24");
			await userEvent.keyboard("{Home}");
			await expect(input).toHaveAttribute("aria-valuenow", "0");
		});
		await step("Enter takes what is typed", async () => {
			await userEvent.clear(input);
			await userEvent.type(input, "30{Enter}");
			await expect(input).toHaveAttribute("aria-valuenow", "24");
		});
	}}
>
	{#snippet template()}<NumberField value={5} min={0} max={24} unit="h" aria-label="Hours" />{/snippet}
</Story>
