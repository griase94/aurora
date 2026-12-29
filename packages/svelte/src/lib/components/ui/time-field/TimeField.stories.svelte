<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor, within } from "storybook/test";
	import { AuroraRoot } from "@aurora/svelte/aurora-root";
	import { DateField } from "@aurora/svelte/date-field";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { TimeField, type TimeFieldProps } from "@aurora/svelte/time-field";
	import type { KitParameters } from "$kit/kit-parameters";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import Stage from "$kit/handbuch/Stage.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import Meeting from "./TimeField.demo.svelte";

	const SIZES = ["sm", "md", "lg", "xl"] as const;

	/** Typed text and what it means, on both clocks. */
	const READS = [
		["9", "9:00 AM", "09:00"],
		["930", "9:30 AM", "09:30"],
		["9.30", "9:30 AM", "09:30"],
		["2130", "9:30 PM", "21:30"],
		["9:30p", "9:30 PM", "21:30"],
		["noon", "12:00 PM", "12:00"],
	] as const;

	const kit: KitParameters = {
		importLine: 'import { TimeField } from "@aurora/svelte/time-field";',
		status: "unverified",
		purpose: "Take a time of day the way it is typed: 930, 9:30 or 9pm.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/time-field/TimeField.svelte",
		anatomy: [
			{ n: 1, label: "Time: the native input", selector: "input" },
			{ n: 2, label: "Clock: opens the list of times", selector: '[data-slot="time-field-trigger"]' },
		],
		keymap: [
			{ keys: "↑ ↓", effect: "The next or the last quarter of an hour, or `step`.", provenBy: "Keyboard" },
			{ keys: "Shift+↑ Shift+↓ PageUp PageDown", effect: "One hour.", provenBy: "Keyboard" },
			{ keys: "→ End", effect: "Takes the completion drawn after the text.", provenBy: "Keyboard" },
			{ keys: "Alt+↓", effect: "Opens the list; Enter picks, Esc closes.", provenBy: "Keyboard" },
			{ keys: "A–Z", effect: "On the 12-hour clock, A or P switches the half of a whole time.", provenBy: "Keyboard" },
		],
		canon: [],
		tokens: [],
		related: ["Components/Fields/DateField", "Components/Fields/NumberField", "Components/Fields/FieldGroup"],
		guards: [
			"packages/svelte/src/lib/components/ui/time-field/TimeField.test.ts",
			"packages/svelte/src/lib/components/ui/time-field/time-reading.test.ts",
			"apps/docs/tests/kit/fit/time-field.spec.ts",
		],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/TimeField",
		component: TimeField,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			choices: { control: "inline-radio", options: ["quarter-hour", "half-hour", "hour", "none"] },
			hourCycle: { control: "inline-radio", options: [undefined, 12, 24] },
			size: { control: "inline-radio", options: [...SIZES] },
			min: { control: "text" },
			max: { control: "text" },
			step: { control: "number" },
			durationFrom: { control: "text" },
		},
		args: { value: "09:30", choices: "half-hour", size: "md", "aria-label": "Start" },
	});
</script>

{#snippet labelled(id: string, label: string, props: Omit<TimeFieldProps, "value"> & { value?: string }, hint?: string)}
	<FieldGroup {label} {hint} for={id}>
		{#snippet children({ describedBy, invalid })}
			<TimeField {id} aria-describedby={describedBy} {invalid} {...props} />
		{/snippet}
	</FieldGroup>
{/snippet}

{#snippet dateAndTime(id: string, words: { day: string; time: string })}
	<div class="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] items-start gap-3">
		<FieldGroup label={words.day} for="{id}-day">
			{#snippet children({ describedBy })}
				<DateField id="{id}-day" value="2026-03-16" quick={[]} aria-describedby={describedBy} />
			{/snippet}
		</FieldGroup>
		{@render labelled(`${id}-time`, words.time, { value: "09:30" })}
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<div class="max-w-xs"><TimeField {...args} /></div>{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<div class="w-full max-w-xs">{@render labelled(`${ctx.id}-start`, "Start", { value: "09:30" })}</div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="w-60"><TimeField value="09:30" aria-label="Start" /></div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="What it reads" exportName="Reads" tags={["!dev"]}>
	{#snippet template()}
		<table class="w-full max-w-md text-start text-body text-ink-900 tabular-nums">
			<thead class="text-meta font-medium text-ink-500">
				<tr>
					<th scope="col" class="py-2 text-start font-medium">Typed</th>
					<th scope="col" class="py-2 text-start font-medium">12 hours</th>
					<th scope="col" class="py-2 text-start font-medium">24 hours</th>
				</tr>
			</thead>
			<tbody>
				{#each READS as [typed, twelve, full] (typed)}
					<tr class="border-t border-hairline">
						<td class="py-2 font-semibold">{typed}</td>
						<td class="py-2">{twelve}</td>
						<td class="py-2">{full}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/snippet}
</Story>

<Story name="Choices" exportName="Choices" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-2xl gap-6 sm:grid-cols-2">
			{@render labelled(`${ctx.id}-half`, "Every half hour", { value: "09:30" })}
			{@render labelled(`${ctx.id}-quarter`, "Every quarter", { value: "09:15", choices: "quarter-hour" })}
			{@render labelled(`${ctx.id}-hour`, "Every full hour", { value: "09:00", choices: "hour" })}
			{@render labelled(`${ctx.id}-ten`, "Every ten minutes", { value: "09:10", choices: 10 })}
			{@render labelled(`${ctx.id}-named`, "Three times only", { value: "12:30", choices: ["08:00", "12:30", "18:00"] })}
			{@render labelled(`${ctx.id}-none`, "Typed only", { value: "09:07", choices: "none" })}
		</div>
	{/snippet}
</Story>

<Story name="End of a meeting" exportName="Meeting" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="flex max-w-md flex-col gap-6">
			<Meeting id="{ctx.id}-day" />
			<Meeting id="{ctx.id}-night" from="22:00" to="06:00" allowNextDay words={{ from: "Night shift from", to: "Until" }} />
		</div>
	{/snippet}
</Story>

<Story name="Bounds and steps" exportName="Bounds" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-2xl gap-6 sm:grid-cols-2">
			{@render labelled(`${ctx.id}-open`, "Pick-up", { min: "08:00", max: "18:00", openAt: "08:00" }, "From 8 in the morning to 6 in the evening")}
			{@render labelled(`${ctx.id}-grid`, "Slot", { value: "09:15", step: 15 }, "Every quarter of an hour")}
		</div>
	{/snippet}
</Story>

<Story name="With a date" exportName="WithDate" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="max-w-md">{@render dateAndTime(ctx.id, { day: "Day", time: "Time" })}</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="The frame and its states are the smart fields'; a read-only time has a lock where the clock was."
		>
			{#snippet specimen(state)}
				<TimeField
					value="09:30"
					invalid={state === "ungueltig" || state === "fokus-ungueltig" ? true : undefined}
					disabled={state === "gesperrt"}
					readonly={state === "lesen"}
					aria-label="Start"
				/>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-60 flex-col gap-4">
			{#each SIZES as size (size)}<TimeField value="09:30" {size} aria-label="Start, {size}" />{/each}
		</div>
		<!-- A cap needs a column at least a quarter wider. -->
		<div class="mt-6 flex w-[28rem] max-w-full flex-col gap-4">
			<TimeField value="22:30" hourCycle={12} width="sm" aria-label="Start, 10rem wide" />
			<TimeField value="22:30" hourCycle={12} width="md" aria-label="Start, 20rem wide" />
		</div>
	{/snippet}
</Story>

<Story name="12 hours" exportName="TwelveHours" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-2xl gap-6 sm:grid-cols-2">
			{@render labelled(`${ctx.id}-morning`, "Opens", { value: "09:30", hourCycle: 12 })}
			{@render labelled(`${ctx.id}-evening`, "Closes", { value: "21:30", hourCycle: 12 })}
		</div>
	{/snippet}
</Story>

<Story name="German" exportName="German" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template(_args, ctx)}
		<div class="flex max-w-md flex-col gap-6">
			{@render dateAndTime(ctx.id, { day: "Tag", time: "Uhrzeit" })}
			<Meeting id="{ctx.id}-meeting" words={{ from: "Beginn", to: "Ende" }} />
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div dir="rtl" lang="ar" class="grid max-w-md grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3">
			{@render labelled(`${ctx.id}-from`, "من", { value: "09:30" })}
			{@render labelled(`${ctx.id}-to`, "إلى", { value: "11:00" })}
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="flex flex-wrap items-start gap-6">
			{#each [["8rem", "narrow"], ["14rem", "medium"], ["28rem", "wide"]] as [width, id] (id)}
				<div class="flex max-w-full min-w-0 flex-col gap-4" style:width>
					{@render labelled(`${ctx.id}-${id}-24`, "Start", { value: "09:30", hourCycle: 24 })}
					{@render labelled(`${ctx.id}-${id}-12`, "End", { value: "22:30", hourCycle: 12, durationFrom: "09:00" })}
					{@render labelled(`${ctx.id}-${id}-empty`, "Doors", {})}
					{@render labelled(`${ctx.id}-${id}-wrong`, "Last entry", { value: "22:30", hourCycle: 12, invalid: true })}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Dark" exportName="Dark" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<!-- With an `id` the root is a token scope, so its mode repaints. -->
		<AuroraRoot brand={{ name: "Fieldwork", id: "fieldwork" }} mode="dark" class="flex max-w-md flex-col gap-6 rounded-xl bg-(--au-surface) p-4">
			<Meeting id="{ctx.id}-meeting" />
		</AuroraRoot>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<DoDont
			goodWhy="The end knows its start: the list begins after it, and the field says how long it takes."
			badWhy="Two times that do not know each other. Nobody notices an end before its start until it is saved."
		>
			{#snippet good()}<Meeting id="{ctx.id}-good" />{/snippet}
			{#snippet bad()}
				<div class="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] items-start gap-3">
					{@render labelled(`${ctx.id}-bad-from`, "Start", { value: "09:00" })}
					{@render labelled(`${ctx.id}-bad-to`, "End", { value: "08:30" })}
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvasElement, step }) => {
		const input = within(canvasElement).getByRole<HTMLInputElement>("textbox");
		await userEvent.click(input);
		await step("An hour alone is finished by End", async () => {
			await userEvent.keyboard("9");
			await userEvent.keyboard("{End}");
			await expect(input).toHaveValue("9:00 AM");
		});
		await step("One letter switches the half of the day", async () => {
			await userEvent.keyboard("p");
			await expect(input).toHaveValue("9:00 PM");
		});
		await step("The arrows step a quarter, with Shift an hour", async () => {
			await userEvent.keyboard("{ArrowUp}");
			await expect(input).toHaveValue("9:15 PM");
			await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
			await expect(input).toHaveValue("8:15 PM");
			await userEvent.keyboard("{PageUp}{ArrowDown}");
			await expect(input).toHaveValue("9:00 PM");
		});
		await step("Alt and the arrow open the list at the time, Enter picks", async () => {
			await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
			const list = await within(document.body).findByRole("listbox");
			await waitFor(() => expect(list).toHaveFocus());
			await userEvent.keyboard("{ArrowDown}{Enter}");
			await waitFor(() => expect(input).toHaveValue("9:30 PM"));
			await waitFor(() => expect(input).toHaveFocus());
		});
	}}
>
	{#snippet template()}<div class="max-w-xs"><TimeField hourCycle={12} aria-label="Start" /></div>{/snippet}
</Story>
