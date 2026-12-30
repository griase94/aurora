<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect } from "storybook/test";
	import { CHOICE_CARD_VARIANT, RadioGroup, type ChoiceCardVariant } from "./index.js";
	import ChoiceCards from "./ChoiceCards.demo.svelte";
	import * as Field from "../field/index.js";
	import { Button } from "../button/index.js";
	import { Switch } from "../switch/index.js";
	import { CONTROL_SIZES } from "../density/index.js";
	import { RADIO_INDICATOR, type RadioIndicator } from "./indicator.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { RadioGroup } from "@aurora/svelte/radio-group";';
	const INDICATORS: RadioIndicator[] = ["filled", "ring"];
	const VARIANTS: ChoiceCardVariant[] = ["dot", "ring"];

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "One answer from a short list, as native radios: a list of rows or a grid of cards.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/radio-group/RadioGroup.svelte",
		anatomy: [
			{ n: 1, label: "Root: a fieldset with role radiogroup", selector: '[data-slot="radio-group"]' },
			{ n: 2, label: "Legend: the group's name", selector: '[data-slot="radio-group-legend"]' },
			{ n: 3, label: "Item: a label around one native radio", selector: '[data-slot="radio-group-item"]' },
			{ n: 4, label: "Indicator: the drawn circle over the radio", selector: '[data-slot="radio-group-indicator"]' },
			{ n: 5, label: "Item description: linked to its radio", selector: '[data-slot="radio-group-item-description"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Enters the group at the answer, or at the first radio when there is none.", provenBy: "Keyboard" },
			{ keys: "↓ ↑ → ←", effect: "Move to the next or previous radio and choose it; disabled radios are skipped.", provenBy: "Keyboard" },
			{ keys: "Space", effect: "Chooses the focused radio when none is chosen.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "indicator 16", guard: "radio-group.test.ts" },
			{ size: "md", classes: "indicator 20; card min-height 56, 44 with ring", guard: "radio-group.test.ts" },
			{ size: "lg", classes: "indicator 24; card min-height 64, 52 with ring", guard: "radio-group.test.ts" },
			{ size: "xl", classes: "indicator 32; card min-height 88, 76 with ring", guard: "radio-group.test.ts" },
		],
		tokens: ["--au-selected", "--au-on-selected", "--au-selected-tint", "--control-border", "--field-edge"],
		related: ["Components/Choice/Checkbox", "Components/Choice/Switch", "Components/Choice/OptionGrid", "Components/Fields/Field"],
		guards: [
			"packages/svelte/src/lib/components/ui/radio-group/radio-group.test.ts",
			"packages/svelte/src/lib/components/ui/radio-group/choice-card.test.ts",
			"apps/docs/tests/kit/choice-card.spec.ts",
		],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/RadioGroup",
		component: RadioGroup,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			layout: { control: "inline-radio", options: ["list", "cards"] },
			variant: { control: "inline-radio", options: VARIANTS },
			orientation: { control: "inline-radio", options: ["vertical", "horizontal"] },
			size: { control: "inline-radio", options: [...CONTROL_SIZES] },
			indicator: { control: "inline-radio", options: INDICATORS },
		},
		args: {
			layout: "list",
			variant: CHOICE_CARD_VARIANT,
			orientation: "vertical",
			size: "md",
			required: false,
			readonly: false,
			disabled: false,
			indicator: RADIO_INDICATOR,
		},
	});

	const plans = [
		{ value: "monthly", label: "Monthly", description: "Billed on the first of each month." },
		{ value: "quarterly", label: "Quarterly", description: "Four payments a year." },
		{ value: "yearly", label: "Yearly", description: "One payment, two months free." },
		{ value: "lifetime", label: "Lifetime", disabled: "Not offered this year" },
	];
	const contact = [
		{ value: "email", label: "Email" },
		{ value: "post", label: "Letter by post" },
		{ value: "phone", label: "Phone call" },
		{ value: "none", label: "Do not contact me", description: "We only write when the law requires it." },
	];
	let playground = $state<string | null>("yearly");
	let keyboard = $state<string | null>(null);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-2xl">
			<RadioGroup {...args} label="Membership plan" items={plans} bind:value={playground} />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-96 max-w-full">
					<RadioGroup label="Membership plan" layout="cards" items={plans.slice(0, 3)} value="yearly" />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-72 max-w-full"><RadioGroup label="Membership plan" items={plans.slice(0, 2)} value="monthly" /></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The looks of the chosen mark: switch `indicator` and compare. -->
<Story name="Layouts" exportName="Layouts" args={{ indicator: RADIO_INDICATOR }}>
	{#snippet template(args, ctx)}
		{@const indicator = args.indicator as RadioIndicator}
		<div class="flex max-w-full flex-col gap-8">
			<div class="grid gap-8 sm:grid-cols-2">
				<RadioGroup {indicator} label="List" description="The default." items={plans} value="yearly" name="{ctx.id}-list" />
				<RadioGroup {indicator} label="List, horizontal" orientation="horizontal" items={contact} value="email" name="{ctx.id}-h" />
			</div>
			<RadioGroup layout="cards" label="Cards" items={plans} value="yearly" name="{ctx.id}-cards" />
			<RadioGroup
				layout="cards"
				label="Cards with a wide item"
				items={contact}
				value="none"
				getWide={(it) => it.value === "none"}
				name="{ctx.id}-wide"
			/>
		</div>
	{/snippet}
</Story>

<Story name="Choice cards" exportName="ChoiceCards" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<ChoiceCards id={ctx.id} />
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-4xl gap-8 sm:grid-cols-2">
			<RadioGroup label="Unanswered, required" required items={plans} name="{ctx.id}-a" />
			<RadioGroup label="Invalid" items={plans} error="Choose a plan to continue." name="{ctx.id}-b" />
			<RadioGroup label="Disabled" disabled items={plans} value="monthly" name="{ctx.id}-c" />
			<RadioGroup label="Read-only" readonly items={plans} value="quarterly" name="{ctx.id}-d" />
			<RadioGroup label="Read-only, unanswered" readonly items={plans} name="{ctx.id}-g" />
			<RadioGroup label="Cards, invalid" layout="cards" items={plans} error="Choose a plan to continue." name="{ctx.id}-e" />
			<RadioGroup label="Cards, read-only" layout="cards" readonly items={plans} value="yearly" name="{ctx.id}-f" />
			<RadioGroup label="Cards" layout="cards" items={plans} value="yearly" name="{ctx.id}-h" />
		</div>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-4xl gap-8 sm:grid-cols-2">
			{#each CONTROL_SIZES as size (size)}
				<RadioGroup {size} label={`size="${size}"`} items={plans.slice(0, 2)} value="monthly" name="{ctx.id}-{size}" />
			{/each}
			{#each CONTROL_SIZES as size (size)}
				<RadioGroup {size} layout="cards" label={`Cards, size="${size}"`} items={contact} value="post" name="{ctx.id}-cards-{size}" />
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="In a Field" exportName="InField" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-96 max-w-full">
			<Field.Root labelable={false} required description="You can change it at any time.">
				<Field.Label>Membership plan</Field.Label>
				<RadioGroup items={plans} />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Reset" exportName="Reset" tags={["!dev"]}>
	{#snippet template()}
		<form class="form-rows flex w-96 max-w-full flex-col" onsubmit={(e) => e.preventDefault()}>
			<RadioGroup label="Membership plan" name="plan" items={plans} value="yearly" />
			<Switch name="reminder" checked>Remind me before it renews</Switch>
			<Button type="reset" variant="secondary">Undo changes</Button>
		</form>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const first = canvas.getByRole("radio", { name: "Monthly" }) as HTMLInputElement;
	await userEvent.tab();
	await expect(document.activeElement).toBe(first);
	await userEvent.keyboard(" ");
	await expect(first.checked).toBe(true);
	await userEvent.keyboard("{ArrowDown}");
	const next = canvas.getByRole("radio", { name: "Quarterly" }) as HTMLInputElement;
	await expect(document.activeElement).toBe(next);
	await expect(next.checked).toBe(true);
}}>
	{#snippet template()}
		<RadioGroup label="Membership plan" items={plans} bind:value={keyboard} />
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths">
	{#snippet template(_args, ctx)}
		<div class="flex max-w-full flex-col gap-6">
			{#each [280, 360, 600, 960] as w (w)}
				<figure class="m-0 flex max-w-full flex-col gap-2" style="width: {w}px">
					<figcaption class="text-meta text-ink-500">{w}px</figcaption>
					<div data-fit-part="cards">
						<RadioGroup layout="cards" label="Membership plan" items={plans} value="yearly" name="{ctx.id}-c{w}" />
					</div>
					<div data-fit-part="list">
						<RadioGroup orientation="horizontal" label="Contact" items={contact} value="email" name="{ctx.id}-l{w}" />
					</div>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template(_args, ctx)}
		<div class="grid max-w-full gap-4 sm:grid-cols-[1fr_2fr]">
			{#each ["narrow", "wide"] as box (box)}
				<div class="min-w-0 rounded-surface border border-hairline bg-card p-4">
					<RadioGroup layout="cards" label="Membership plan" items={plans} value="monthly" name="{ctx.id}-{box}" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="w-56 max-w-full">
			<RadioGroup
				label="Membership fee"
				name="{ctx.id}-fee"
				value="debit"
				items={[
					{ value: "debit", label: "Collected by direct debit from the account on file at the start of every year" },
					{ value: "transfer", label: "Paid by bank transfer within two weeks of the invoice that arrives in January" },
				]}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<DoDont
			goodWhy="A handful of answers, each visible, each with the words that tell them apart."
			badWhy="Twenty answers in a radio list push the form off the screen: a Select or a Combobox holds them."
		>
			{#snippet good()}<RadioGroup label="Plan" items={plans.slice(0, 3)} name="{ctx.id}-good" />{/snippet}
			{#snippet bad()}
				<RadioGroup
					label="Country"
					items={["Austria", "Belgium", "Croatia", "Denmark", "Estonia", "Finland", "…"].map((c) => ({ value: c, label: c }))}
					name="{ctx.id}-bad"
				/>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div dir="rtl" lang="ar" class="w-80 max-w-full">
			<RadioGroup
				label="نوع العضوية"
				items={[
					{ value: "monthly", label: "شهرية", description: "يمكن إلغاؤها في أي شهر." },
					{ value: "yearly", label: "سنوية", description: "تُدفع مقدمًا مرة واحدة." },
				]}
				value="monthly"
				name="{ctx.id}-rtl"
			/>
		</div>
	{/snippet}
</Story>
