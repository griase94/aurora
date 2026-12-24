<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Textarea } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import { FieldGroup } from "../field-group/index.js";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { Textarea } from "@aurora/svelte/textarea";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "The Kit multi-line field — FIELD_CLASS without its height, because a textarea grows by rows.",
		lineage: "kit-modified",
		source: "packages/svelte/src/lib/components/ui/textarea/textarea.svelte",
		anatomy: [{ n: 1, label: "Field — FIELD_CLASS minus h-11, plus min-h-20 resize-y", selector: "textarea[data-slot]" }],
		keymap: [],
		canon: [{ size: "only", classes: "min-h-20 resize-y py-2.5 leading-relaxed", guard: "field-primitives-guard.test.ts" }],
		tokens: ["--field-edge", "--field-edge-hover", "--card", "--ring", "--sev-critical", "--placeholder"],
		related: ["Components/Fields/Input", "Components/Fields/FieldGroup", "Components/Fields/Select"],
		guards: ["tests/unit/field-primitives-guard.test.ts"],
		knownIssues: [
			{
				date: "2026-10-29",
				what: "Where the browser sizes a field to its content (field-sizing), `rows` sets no height: every textarea starts at the 80 px floor, so rows={4} looks like rows={3}. Two admin fields ask for four rows.",
				where: "packages/svelte/src/lib/components/ui/textarea/textarea.svelte:58",
			},
			{
				date: "2026-09-15",
				what: "No render test, for many callers: only field-primitives-guard.test.ts reads its class string.",
				where: "packages/svelte/src/lib/components/ui/textarea/textarea.svelte:32",
			},
		],
		history: [
			{
				date: "2026-10-26",
				ruling: "The height no longer comes from a string replacement on FIELD_CLASS: the textarea wears FIELD_SURFACE, and field-class.test.ts pins FIELD_CLASS = FIELD_HEIGHT + FIELD_SURFACE.",
			},
			{
				date: "2026-08-07",
				ruling:
					"15 raw textareas become one; several had hand-copied FIELD_CLASS-minus-height, drifting apart between py-2 and py-2.5.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/Textarea",
		component: Textarea,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			placeholder: { control: "text" },
			rows: { control: { type: "number", min: 2, max: 12 } },
			disabled: { control: "boolean" },
			"aria-invalid": { control: "boolean" },
		},
		args: { placeholder: "Warum wurde die Auslage abgelehnt?", rows: 4, disabled: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<div class="w-80 max-w-full"><Textarea {...args} /></div>{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-72 max-w-full"><Textarea rows={3} placeholder="Warum wurde die Auslage abgelehnt?" /></div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []} owningConstant="FIELD_CLASS (minus h-11 min-h-11)">
			{#snippet specimen()}<div class="w-72 max-w-full"><Textarea rows={3} placeholder="Was ist passiert?" /></div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- No variants. What changes is the row count, and that is a statement
		     about how much text is expected. -->
		<VariantMatrix variants={["2 rows", "4 rows", "8 rows"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				<div style:width="min(18rem, 100vw - 12rem)">
					<Textarea rows={v === "2 rows" ? 2 : v === "4 rows" ? 4 : 8} placeholder={v as string} />
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			With a typed value and the FieldGroup a form gives it: Invalid shows
			the icon on the first line and the sentence under the field. A
			disabled or read-only textarea never resizes.
		-->
		<StatesRow
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="`FIELD_SURFACE` without a height. The field grows with its text (`field-sizing: content`) up to 20 lines; a browser without that keeps a grip drawn in the edge colour. Disabled and read-only never resize."
			ruleSource="textarea.svelte"
		>
			{#snippet specimen(state)}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div class="w-56 max-w-full">
					<FieldGroup
						label="Begründung"
						for="textarea-state-{state}"
						error={invalid ? "Ein paar Worte mehr, bitte: mindestens fünf Zeichen." : undefined}
					>
						{#snippet children({ describedBy })}
							<Textarea
								id="textarea-state-{state}"
								rows={3}
								value={state === "ruhe" || state === "hover" ? "" : "Quittung beim Umzug verloren, Betrag laut Kontoauszug."}
								placeholder="Was ist passiert?"
								disabled={state === "gesperrt"}
								readonly={state === "lesen"}
								aria-describedby={describedBy}
								aria-invalid={invalid ? "true" : undefined}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="form-rows flex w-80 max-w-full flex-col">
			<FieldGroup label="Begründung" for="{ctx.id}-near">
				{#snippet children({ describedBy })}
					<Textarea id="{ctx.id}-near" rows={3} limit={120} value="Saatgut für den Vereinsgarten gekauft, die Quittung ging beim Umzug verloren, Betrag laut Kontoauszug." aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Kurznotiz" for="{ctx.id}-over">
				{#snippet children({ describedBy })}
					<Textarea id="{ctx.id}-over" rows={3} limit={60} value="Saatgut für den Vereinsgarten gekauft, die Quittung ging beim Umzug verloren." aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Protokoll" for="{ctx.id}-tall">
				{#snippet children({ describedBy })}
					<Textarea
						id="{ctx.id}-tall"
						rows={3}
						value={Array.from({ length: 24 }, (_, i) => `${i + 1}. Beleg geprüft und im Vereinskonto gebucht.`).join("\n")}
						aria-describedby={describedBy}
					/>
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The row count says how much text is expected. Three rows for a reason are an invitation to write two sentences."
			badWhy="A textarea with rows=1 is an input in disguise — it looks like a one-line field but accepts line breaks nobody can see any more."
		>
			{#snippet good()}<div class="w-64"><Textarea rows={3} placeholder="Warum wurde die Auslage abgelehnt?" /></div>{/snippet}
			{#snippet bad()}<div class="w-64"><Textarea rows={1} placeholder="Warum wurde die Auslage abgelehnt?" /></div>{/snippet}
		</DoDont>
	{/snippet}
</Story>
