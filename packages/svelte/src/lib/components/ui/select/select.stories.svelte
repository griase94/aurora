<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Select } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import { FieldGroup } from "../field-group/index.js";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SPHAEREN = [
		{ value: "ideeller", label: "Ideeller Bereich" },
		{ value: "zweckbetrieb", label: "Zweckbetrieb" },
		{ value: "vermoegen", label: "Vermögensverwaltung" },
		{ value: "wirtschaftlich", label: "Wirtschaftlicher Geschäftsbetrieb" },
	];

	const IMPORT_LINE = 'import { Select } from "@aurora/svelte/select";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "One choice from a short, fixed list — native, so every device shows it the way that device knows it.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/select/select.svelte",
		anatomy: [
			{ n: 1, label: "Field — a native select, wears FIELD_CLASS", selector: "select[data-slot]" },
			{ n: 2, label: "Chevron — ours, drawn over the field, aria-hidden", selector: 'svg[aria-hidden="true"]' },
		],
		keymap: [
			{ keys: "↑ / ↓", effect: "Changes the value. The browser does this, not us.", provenBy: "Keyboard" },
			{ keys: "Letter", effect: "Jumps to the first option that starts with it.", provenBy: "Keyboard" },
		],
		canon: [{ size: "only", classes: "h-11 min-h-11 appearance-none pr-9 — flat, no md: step", guard: "control-height-canon.test.ts" }],
		tokens: ["--hairline", "--card", "--ring", "--sev-critical", "--ink-500"],
		related: ["Components/Fields/Combobox", "Components/Choice/SegmentedControl", "Components/Choice/OptionGrid", "Components/Fields/Input"],
		guards: ["tests/unit/field-primitives-guard.test.ts", "tests/unit/control-height-canon.test.ts"],
		knownIssues: [
			{
				date: "2026-10-30",
				what: "`class` lands on the <select>, while the chevron sits in the wrapper around it: `<Select class=\"w-56\">` draws a 224 px field with its chevron at the wrapper's far edge. Size a Select by its parent or with `--au-field-width`, which the wrapper follows.",
				where: "packages/svelte/src/lib/components/ui/select/select.svelte:36",
			},
			{
				date: "2026-09-15",
				what: "Many callers and no render test. Of all the field primitives this is the largest uncovered surface: field-primitives-guard.test.ts names the file only as a path string and never renders it.",
				where: "packages/svelte/src/lib/components/ui/select/select.svelte",
			},
		],
		history: [
			{
				date: "2026-08-07",
				ruling:
					"29 raw <select> elements in about a dozen anatomies become one. One of them was styled entirely in scoped CSS.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/Select",
		component: Select,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: { disabled: { control: "boolean" }, "aria-invalid": { control: "boolean" } },
		args: { disabled: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-72">
			<Select {...args} aria-label="Sphäre">
				{#each SPHAEREN as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
			</Select>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-64">
					<Select aria-label="Sphäre">
						{#each SPHAEREN as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
					</Select>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []} owningConstant="FIELD_CLASS">
			{#snippet specimen()}
				<div class="w-64">
					<Select aria-label="Sphäre">
						{#each SPHAEREN as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
					</Select>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["only"]} sizes={[]}>
			{#snippet cell()}
				<div style:width="min(16rem, 100vw - 12rem)">
					<Select aria-label="Sphäre">
						{#each SPHAEREN as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
					</Select>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			A native select has no read-only state (the attribute does nothing on
			it), so the row stops at Disabled. Invalid shows the icon just inside
			the chevron and the sentence under the field.
		-->
		<StatesRow
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt"]}
			rule="`appearance-none` with `pr-9`; invalid puts the alert icon at `right 2.25rem`, beside the chevron."
			ruleSource="select.svelte"
		>
			{#snippet specimen(state)}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div class="w-56 max-w-full">
					<FieldGroup
						label="Sphäre"
						for="select-state-{state}"
						error={invalid ? "Wähl die Sphäre, zu der die Buchung gehört." : undefined}
					>
						{#snippet children({ describedBy })}
							<Select
								id="select-state-{state}"
								disabled={state === "gesperrt"}
								aria-describedby={describedBy}
								aria-invalid={invalid ? "true" : undefined}
							>
								{#each SPHAEREN as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
							</Select>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const feld = canvas.getByRole("combobox", { name: "Sphäre" });
	await userEvent.tab();
	if (document.activeElement !== feld) {
		throw new Error("The select must be reachable with a single Tab");
	}
	// Arrow keys and type-ahead belong to the browser's own select. The page
	// proves reachability and says so, rather than re-implementing a listbox to
	// have something to assert.
}}>
	{#snippet template()}
		<div class="w-64">
			<Select aria-label="Sphäre">
				{#each SPHAEREN as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
			</Select>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Four Sphären are a short, fixed list. A native select shows them on every device the way that device knows it — and on a phone as a wheel you turn with your thumb."
			badWhy="A long list in a select. From about a dozen options on, people search instead of choose, and a native select cannot search."
		>
			{#snippet good()}
				<div class="w-64">
					<Select aria-label="Sphäre">
						{#each SPHAEREN as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
					</Select>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-64">
					<Select aria-label="Mitglied">
						{#each ["Marlene Haberl", "Tobias Ostermeier", "Sieglinde Vogl", "Korbinian Riedl", "Annemarie Stadler", "Ludwig Aigner", "Rosa Brandstetter", "Xaver Huber"] as n (n)}
							<option value={n}>{n}</option>
						{/each}
					</Select>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
