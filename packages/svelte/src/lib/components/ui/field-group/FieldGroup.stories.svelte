<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { FieldGroup } from "./index.js";
	import { Input } from "../input/index.js";
	import { MoneyField } from "../money-field/index.js";
	import { Textarea } from "../textarea/index.js";
	import AmountField from "../hero-field/AmountField.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import FormRhythmDemo from "./FormRhythm.demo.svelte";
	import FormRhythmKindsDemo from "./FormRhythmKinds.demo.svelte";
	import { FORM_RHYTHMS, type FormRhythm } from "./index.js";

	const IMPORT_LINE = 'import { FieldGroup } from "@aurora/svelte/field-group";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"Label, control and hint or error in ONE anatomy — with the a11y wiring included.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/field-group/FieldGroup.svelte",
		anatomy: [
			{ n: 1, label: "The stack — label, control and message, held close together", selector: '[data-slot="field-group"]' },
			{ n: 2, label: "Error — replaces the hint; announced politely, or by the form's ErrorSummary when it has one", selector: '[data-slot="field-error"]' },
			{ n: 3, label: "Optional — the quiet word beside the label, inside it; a required field draws nothing", selector: '[data-slot="field-optional"]' },
			{ n: 4, label: "Hint — help under the control, never the place for „optional“", selector: '[data-slot="field-hint"]' },
		],
		keymap: [],
		canon: [{ size: "only", classes: "flex flex-col gap-1.5", guard: "field-group.test.ts" }],
		tokens: ["--ink-700", "--ink-500", "--sev-critical-text"],
		related: ["Components/Fields/Input", "Components/Fields/Textarea", "Components/Fields/Select", "Components/Fields/Label", "Components/Fields/AmountField"],
		guards: [
			"packages/svelte/src/lib/components/ui/field-group/field-group.test.ts",
			"apps/docs/tests/kit/form-rhythm.spec.ts",
			"tests/unit/aurora-theme-contrast.test.ts",
		],
		knownIssues: [],
		history: [
			{
				date: "2026-08-07",
				ruling:
					"37 label class chains, 8+ error chains in THREE red families and 7 ways of drawing a required asterisk become one anatomy.",
			},
			{
				date: "2026-09-04",
				ruling:
					"Which red: --sev-critical is the FILL (4.83:1 light / 3.37:1 dark as 12px ink, so under AA), --sev-critical-text is the reading tone (6.47:1 / 6.52:1).",
				ref: "the theme contrast test",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/FieldGroup",
		component: FieldGroup,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			required: { control: "boolean", description: "Mirrors the control's own `required`; draws nothing (the optional field is the one that gets marked)." },
			optional: { control: "boolean", description: "Renders the word „optional“ beside the label, where an error cannot replace it — FieldGroup.svelte:503." },
			hint: { control: "text" },
			error: { control: "text", description: "Replaces the hint while it is present." },
		},
		args: {
			label: "Verwendungszweck",
			for: "vz",
			required: false,
			optional: false,
			hint: "Steht später auf dem Kontoauszug.",
			error: "",
		},
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-80 max-w-full">
			<FieldGroup {...args} error={args.error || undefined}>
				{#snippet children({ describedBy, invalid })}
					<Input id="vz" placeholder="Beitrag 2026, Marlene Haberl" aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-72 max-w-full">
					<FieldGroup label="Verwendungszweck" for="buehne-vz" hint="Steht später auf dem Kontoauszug.">
						{#snippet children({ describedBy, invalid })}
							<Input id="buehne-vz" placeholder="Beitrag 2026" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="form-rows flex w-72 max-w-full flex-col">
					<FieldGroup label="Verwendungszweck" for="anat-vz" required error="Sag kurz, wofür das Geld ist.">
						{#snippet children({ describedBy, invalid })}
							<Input id="anat-vz" placeholder="Beitrag 2026" required aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Notiz" for="anat-notiz" optional hint="Steht nur intern, nicht auf dem Kontoauszug.">
						{#snippet children({ describedBy, invalid })}
							<Input id="anat-notiz" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!--
			No variants — four STATEMENTS, shown on the label and the hint line.
			Those exact four used to be drawn seven different ways.
		-->
		<VariantMatrix variants={["plain", "required", "optional", "error"]} sizes={[]}>
			{#snippet cell(v)}
				<div style:width="min(16rem, 100vw - 12rem)">
					<FieldGroup
						label="Verwendungszweck"
						for="var-{v}"
						required={v === "required"}
						optional={v === "optional"}
						hint={v === "error" ? undefined : "Steht später auf dem Kontoauszug."}
						error={v === "error" ? "Ohne Verwendungszweck findet der Vorstand die Buchung nicht wieder." : undefined}
					>
						{#snippet children({ describedBy, invalid })}
							<Input id="var-{v}" placeholder="Beitrag 2026" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "fokus", "ungueltig", "fokus-ungueltig"]}
			rule="The error replaces the hint rather than stacking under it: two lines of small print under a red-bordered field is where people stop reading."
			ruleSource="FieldGroup.svelte:134-137"
		>
			{#snippet specimen(state)}
				<div class="w-60">
					<FieldGroup
						label="Verwendungszweck"
						for="zu-{state}"
						hint="Steht später auf dem Kontoauszug."
						error={state === "ungueltig" || state === "fokus-ungueltig" ? "Ohne Verwendungszweck findet der Vorstand die Buchung nicht wieder." : undefined}
					>
						{#snippet children({ describedBy, invalid })}
							<Input id="zu-{state}" placeholder="Beitrag 2026" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>

		<!--
			The hero field (AmountField, DateField) has its own shell, so it gets its
			own row. Its focus keys on the text input's :focus-visible; the forced
			Focus cells reach it through one rule in apps/docs/.storybook/preview.css
			([data-hero-shell]), the same for every page that shows a hero.
		-->
		<h3 class="text-ink-700 mt-8 mb-3 text-sm font-semibold">Hero field</h3>
		<StatesRow
			states={["ruhe", "fokus", "ungueltig", "fokus-ungueltig"]}
			rule="The shell takes the critical edge (`HERO_WRAP_ERROR`), the alert icon inside it (`HERO_INVALID_ICON`) and the sentence under it, with no second icon; focus is the pink `focus-ring` outline outside it."
			ruleSource="ui/hero-field/hero-field-class.ts, HERO_WRAP_ERROR"
		>
			{#snippet specimen(state)}
				<div class="w-60">
					<FieldGroup
						label="Betrag"
						for="hero-{state}"
						error={state === "ungueltig" || state === "fokus-ungueltig" ? "Gib einen Betrag über 0,00\u00a0€ ein." : undefined}
					>
						{#snippet children({ describedBy, invalid })}
							<AmountField
								id="hero-{state}"
								name="betrag-{state}"
								direction="out"
								sign="minus"
								aria-describedby={describedBy}
								aria-invalid={invalid}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story
	name="Form rhythm"
	exportName="FormRhythm"
	args={{ formRhythm: "auto", says: "hints" }}
	argTypes={{
		formRhythm: { control: "inline-radio", options: [...FORM_RHYTHMS], description: "From a field's frame to the next label: `auto` follows the screen (`dense` on a phone, `snug` from 768 px), `dense` 12 px, `tight` 16 px and `snug` 20 px (a sentence moves the form), `regular` 32 px (a one-line sentence fits), `roomy` 40 px." },
		says: { control: "inline-radio", options: ["nothing", "hints", "errors"], description: "What the fields say. A hint keeps the whole gap below it, 16 px at most; from `regular` on an error where nothing stood moves nothing." },
	}}
>
	{#snippet template(args)}
		<FormRhythmDemo rhythm={args.formRhythm as FormRhythm} says={args.says as "hints"} />
	{/snippet}
</Story>

<Story name="Form rhythms" exportName="FormRhythms" args={{ says: "hints" }}>
	{#snippet template(args)}
		<FormRhythmDemo compare says={args.says as "hints"} />
	{/snippet}
</Story>

<!-- Every kind of field that keeps its place in its own way, in one Fieldset. -->
<Story name="Form rhythm kinds" exportName="FormRhythmKinds" args={{ disabled: false, formRhythm: "auto" } as never} argTypes={{ formRhythm: { control: "inline-radio", options: [...FORM_RHYTHMS] }, disabled: { control: "boolean", description: "Every smart field is disabled, as while a form is being saved: nothing moves." } } as never}>
	{#snippet template(args)}
		<FormRhythmKindsDemo
			disabled={Boolean((args as { disabled?: boolean }).disabled)}
			rhythm={(args as { formRhythm?: FormRhythm }).formRhythm}
		/>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="@container w-[30rem] max-w-full">
			<div class="form-rows flex flex-col">
				<FieldGroup label="Konto" for="{ctx.id}-off">
					{#snippet children({ describedBy, invalid })}
						<Input id="{ctx.id}-off" disabled value="Vereinskonto" aria-describedby={describedBy} aria-invalid={invalid} />
					{/snippet}
				</FieldGroup>
				<FieldGroup label="Belegnummer" for="{ctx.id}-locked">
					{#snippet children({ describedBy, invalid })}
						<Input id="{ctx.id}-locked" readonly value="2026-014" aria-describedby={describedBy} aria-invalid={invalid} />
					{/snippet}
				</FieldGroup>
				<div class="form-rows grid gap-x-4 @min-[24rem]:grid-cols-2">
					<FieldGroup label="Vorname" for="{ctx.id}-first">
						{#snippet children({ describedBy, invalid })}
							<Input id="{ctx.id}-first" value="Marlene" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Nachname" for="{ctx.id}-last" error="Gib deinen Nachnamen ein.">
						{#snippet children({ describedBy, invalid })}
							<Input id="{ctx.id}-last" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				</div>
				<FieldGroup
					label="Passwort"
					for="{ctx.id}-password"
					hint="Acht Zeichen oder mehr, eines davon eine Ziffer."
					keepHint
					error="Da fehlt noch eine Ziffer."
				>
					{#snippet children({ describedBy, invalid })}
						<Input id="{ctx.id}-password" type="password" value="wolkenbruch" autocomplete="new-password" aria-describedby={describedBy} aria-invalid={invalid} />
					{/snippet}
				</FieldGroup>
				<FieldGroup label="Kaution" for="{ctx.id}-deposit" hint="Mindestens 50 Euro, wie im Mietvertrag." keepHint>
					<MoneyField id="{ctx.id}-deposit" cents={2000} error="20 Euro sind zu wenig." />
				</FieldGroup>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The quiet word „optional“ sits beside the label, inside it, so a screen reader hears „Notiz optional“ with the name. A required field draws nothing: where most fields are required, the one you may skip is the news. The hint stays free for help, and an error that replaces it never takes „optional“ with it."
			badWhy="Brackets and a typed star in the label: the name is read „Notiz Klammer auf optional Klammer zu Stern“, the star means nothing to a screen reader, and a form full of stars hides the one field you may skip."
		>
			{#snippet good()}
				<div class="w-60">
					<FieldGroup label="Notiz" for="gut-notiz" optional hint="Nur für den Vorstand sichtbar.">
						{#snippet children({ describedBy, invalid })}
							<Textarea id="gut-notiz" rows={2} aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex w-60 flex-col gap-1.5">
					<label for="schlecht-notiz" class="text-sm font-medium text-ink-900">Notiz (optional) *</label>
					<Textarea id="schlecht-notiz" rows={2} />
					<p class="text-xs text-muted-foreground">Nur für den Vorstand sichtbar.</p>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
