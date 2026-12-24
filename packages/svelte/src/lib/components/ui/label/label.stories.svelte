<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Label } from "./index.js";
	import { Input } from "../input/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { Label } from "@aurora/svelte/label";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Names a control that stands without a FieldGroup.",
		lineage: "bits-ui",
		source: "packages/svelte/src/lib/components/ui/label/label.svelte",
		anatomy: [{ n: 1, label: "Label: a native <label>", selector: '[data-slot="label"]' }],
		keymap: [],
		canon: [{ size: "only", classes: "text-body font-medium text-ink-700 gap-2", guard: "—" }],
		// Today (label.svelte:59): ink-700 at rest, ink-500 when its
		// control is disabled; no opacity step.
		tokens: ["--ink-700", "--ink-500"],
		related: ["Components/Fields/FieldGroup", "Components/Fields/Input", "Components/Choice/Checkbox"],
		guards: [],
		knownIssues: [
			{
				date: "2026-09-15",
				what: "One caller, no test. Almost every surface in the app takes FieldGroup, which wires label, hint and error together; this component is what is left over.",
				where: "packages/svelte/src/lib/components/ui/label/label.svelte",
			},
		],
		history: [
			{ date: "2026-05-18", ruling: "Taken over from the shadcn scaffold." },
			{ date: "2026-08-18", ruling: "ELEVATION-PASS moves the line height from leading-none to leading-snug." },
			{ date: "2026-10-26", ruling: "The one app caller no longer draws an aria-hidden * in the label: Aurora marks an optional field with the word „optional“, and AuslagenForm follows it." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/Label",
		component: Label,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: { for: { control: "text", description: "The id of the control this label names." } },
		args: { for: "verwendungszweck" },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="flex w-72 flex-col gap-1.5">
			<Label {...args}>Verwendungszweck</Label>
			<Input id="verwendungszweck" placeholder="Beitrag 2026, Marlene Haberl" />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex w-64 flex-col gap-1.5">
					<Label for="buehne-feld">Verwendungszweck</Label>
					<Input id="buehne-feld" placeholder="Beitrag 2026" />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<Label for="anatomie-feld">Verwendungszweck</Label>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["only"]} sizes={[]}>
			{#snippet cell()}<Label for="matrix-feld">Verwendungszweck</Label>{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			The label has one real state, and it follows its control: disabled
			quiets the ink to ink-500, never the opacity. The label sits ABOVE its
			field here, the order every form uses; the `disabled` prop carries the
			state there, since `peer-disabled` only reaches a label after its field.
		-->
		<StatesRow
			states={["ruhe", "gesperrt"]}
			rule="Disabled sets `text-ink-500` and the `not-allowed` cursor, also when it comes from a `group/field` wrapper or `peer-disabled`."
			ruleSource="label.svelte"
		>
			{#snippet specimen(state)}
				<div class="flex w-64 max-w-full flex-col gap-1.5">
					<Label for="zustand-{state}" disabled={state === "gesperrt"}>Verwendungszweck</Label>
					<Input id="zustand-{state}" disabled={state === "gesperrt"} value="Beitrag 2026" />
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="form-rows flex w-48 max-w-full flex-col">
			<div class="flex flex-col gap-1.5">
				<Label for="{ctx.id}-optional" optional>Notiz</Label>
				<Input id="{ctx.id}-optional" value="Quittung folgt" />
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="{ctx.id}-required">Verwendungszweck</Label>
				<Input id="{ctx.id}-required" required value="Saatgut" />
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="{ctx.id}-long">Name der Person, die das Saatgut bezahlt hat</Label>
				<Input id="{ctx.id}-long" value="Marlene Haberl" />
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A form field takes FieldGroup: label, hint and error are wired, and the field gets describedBy and invalid handed to it without the callsite building anything."
			badWhy="A bare label leaves open exactly the wiring that once produced 37 different label chains and eight error chains in three red families."
		>
			{#snippet good()}
				<div class="w-64">
					<FieldGroup label="Verwendungszweck" for="gut-feld" hint="Steht später auf dem Kontoauszug.">
						{#snippet children({ describedBy, invalid })}
							<Input id="gut-feld" placeholder="Beitrag 2026" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex w-64 flex-col gap-1.5">
					<Label for="schlecht-feld">Verwendungszweck</Label>
					<Input id="schlecht-feld" placeholder="Beitrag 2026" />
					<p class="text-xs text-muted-foreground">Steht später auf dem Kontoauszug.</p>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
