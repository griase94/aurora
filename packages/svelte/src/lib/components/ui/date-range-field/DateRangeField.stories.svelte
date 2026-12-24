<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, within } from "storybook/test";
	import { DateField } from "@aurora/svelte/date-field";
	import { DateRangeField, type DateRangePreset } from "@aurora/svelte/date-range-field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import type { KitParameters } from "$kit/kit-parameters";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import Stage from "$kit/handbuch/Stage.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DateRangeCalendar from "./DateRangeCalendar.demo.svelte";

	const TODAY = "2026-10-15";
	const STAY = { from: "2026-10-05", to: "2026-10-09" };
	const NAMED: DateRangePreset[] = [
		"this-month",
		"last-month",
		"this-quarter",
		"last-quarter",
		"this-year",
		"last-year",
		"last-30-days",
		"next-30-days",
	];

	const kit: KitParameters = {
		importLine: 'import { DateRangeField } from "@aurora/svelte/date-range-field";',
		status: "unverified",
		purpose: "Take a period of days, from and to, as one answer.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/date-range-field/DateRangeField.svelte",
		anatomy: [
			{ n: 1, label: "The two labels", selector: "label" },
			{ n: 2, label: "A day: a DateField", selector: "input" },
			{ n: 3, label: "Ready periods", selector: '[data-slot="date-range-field-presets"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "From the first day to its calendar, the last day, its calendar, then the ready periods.", provenBy: "Keyboard" },
			{ keys: "Enter / Space (on a ready period)", effect: "Fills both days; the focus stays where it is.", provenBy: "Keyboard" },
		],
		canon: [],
		tokens: [],
		related: ["Components/Fields/DateField", "Components/Fields/PostcodeCity", "Components/Fields/FieldGroup"],
		guards: ["packages/svelte/src/lib/components/ui/date-range-field/date-range-field.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/DateRangeField",
		component: DateRangeField,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			width: { control: "inline-radio", options: ["sm", "md", "lg", "full"] },
			presets: { control: "object" },
		},
		args: { value: STAY, today: TODAY, presets: ["this-month", "last-month"], required: false, disabled: false, readonly: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<DateRangeField {...args} />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-md"><DateRangeField value={STAY} today={TODAY} presets={["this-month", "last-month"]} /></div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-full max-w-md"><DateRangeField value={STAY} today={TODAY} presets={["this-month", "last-month"]} /></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The widths of a phone's column (18rem), a narrower one, a card and a wide form. -->
<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			{#each [["15rem", "two rows"], ["18rem", "a phone's column"], ["28rem", "a card"], ["100%", "a wide form"], ["100%", 'width="md"']] as [column, note] (note)}
				<div class="flex max-w-full flex-col gap-2" style:width={column} data-width={note}>
					<span class="text-meta text-ink-500">{note}</span>
					<DateRangeField value={STAY} today={TODAY} width={note === 'width="md"' ? "md" : undefined} label="Period, {note}" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			captionFirst
			states={["ruhe", "hover", "fokus", "ungueltig", "gesperrt", "lesen"]}
			rule="Each field has its own states, as every date field; the sentence stands under the half it is about."
		>
			{#snippet specimen(state)}
				<div class="w-72 max-w-full">
					<DateRangeField
						value={STAY}
						today={TODAY}
						errors={state === "ungueltig" ? { to: "The house is closed that week." } : undefined}
						disabled={state === "gesperrt"}
						readonly={state === "lesen"}
					/>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Calendar" exportName="Calendar" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap gap-6">
			<DateRangeCalendar from="2026-10-07" to="2026-10-20" />
			<DateRangeCalendar half="from" from="2026-10-05" to="2026-10-09" />
		</div>
	{/snippet}
</Story>

<Story name="Presets" exportName="Presets" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-lg flex-col gap-8">
			<DateRangeField value={{ from: "2026-09-01", to: "2026-09-30" }} today={TODAY} presets={NAMED} label="Named periods" />
			<DateRangeField
				today={TODAY}
				label="The app's own periods"
				presets={[
					{ label: "Autumn camp", from: "2026-10-26", to: "2026-10-30" },
					{ label: "Rest of the year", from: (today) => today, to: (today) => `${today.slice(0, 4)}-12-31` },
				]}
			/>
		</div>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template()}
		<div class="form-rows flex w-72 max-w-full flex-col">
			<DateRangeField today={TODAY} label="Empty" />
			<DateRangeField value={{ from: "2026-10-05", to: "" }} today={TODAY} label="Open end" />
			<div class="contents" data-case="order">
				<DateRangeField value={{ from: "2026-10-12", to: "2026-10-09" }} today={TODAY} label="End before start" />
			</div>
			<div class="contents" data-case="long-labels">
				<DateRangeField
					value={STAY}
					today={TODAY}
					label="Long labels"
					labels={{ from: "First day of the parental leave", to: "Last day" }}
					hints={{ to: "The day before the first day back at work." }}
				/>
			</div>
			<div class="contents" data-case="presets">
				<DateRangeField value={{ from: "2026-10-12", to: "2026-10-09" }} today={TODAY} label="A sentence above ready periods" presets={["this-month", "last-month", "this-quarter"]} />
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Right to left" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" class="flex max-w-md flex-col gap-6">
			<DateRangeField value={STAY} today={TODAY} presets={NAMED} />
			<DateRangeCalendar from="2026-10-07" to="2026-10-20" />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<DoDont
			goodWhy="One component: the end knows the start, and each calendar shows the period."
			badWhy="Two separate fields: an end before the start goes through, and the second calendar opens far from the first day."
		>
			{#snippet good()}
				<DateRangeField value={{ from: "2027-02-08", to: "2027-02-12" }} today={TODAY} />
			{/snippet}
			{#snippet bad()}
				<div class="grid grid-cols-2 gap-3">
					<FieldGroup label="From" for="{ctx.id}-bad-from">
						{#snippet children({ describedBy })}<DateField id="{ctx.id}-bad-from" value="2027-02-08" today={TODAY} aria-describedby={describedBy} />{/snippet}
					</FieldGroup>
					<FieldGroup label="To" for="{ctx.id}-bad-to">
						{#snippet children({ describedBy })}<DateField id="{ctx.id}-bad-to" value="2027-02-01" today={TODAY} aria-describedby={describedBy} />{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- In German, so the typed order of day and month is fixed. -->
<Story
	name="Keyboard"
	exportName="Keyboard"
	globals={{ locale: "de" }}
	play={async ({ canvasElement, step }) => {
		const canvas = within(canvasElement);
		const from = canvas.getByRole<HTMLInputElement>("textbox", { name: "Von" });
		const to = canvas.getByRole<HTMLInputElement>("textbox", { name: "Bis" });
		await step("Tab reaches the first day, its calendar, then the last day", async () => {
			await userEvent.tab();
			await expect(from).toHaveFocus();
			await userEvent.keyboard("05.10.2026");
			await userEvent.tab();
			await userEvent.tab();
			await expect(to).toHaveFocus();
			await expect(from).toHaveValue("05.10.2026");
		});
		await step("An end before the start is refused at the end", async () => {
			await userEvent.keyboard("02.10.2026");
			await userEvent.tab();
			await userEvent.tab();
			await expect(to).toHaveAttribute("aria-invalid", "true");
			await expect(from).not.toHaveAttribute("aria-invalid", "true");
		});
		await step("Enter on a ready period fills both and keeps the focus", async () => {
			const month = canvas.getByRole("button", { name: "Dieser Monat" });
			await expect(month).toHaveFocus();
			await userEvent.keyboard("{Enter}");
			await expect(from).toHaveValue("01.10.2026");
			await expect(to).toHaveValue("31.10.2026");
			await expect(to).not.toHaveAttribute("aria-invalid", "true");
			await expect(month).toHaveAttribute("aria-pressed", "true");
			await expect(month).toHaveFocus();
		});
	}}
>
	{#snippet template()}
		<div class="max-w-md"><DateRangeField today={TODAY} presets={["this-month", "last-month"]} /></div>
	{/snippet}
</Story>
