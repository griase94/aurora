<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn } from "storybook/test";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import { CARD_PAD, CARD_SURFACE } from "../../../../../../packages/svelte/src/lib/components/ui/card-class.js";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { Input } from "@aurora/svelte/input";
	import { AmountField, HeroPair } from "@aurora/svelte/hero-field";
	import DateField from "../../../../../../packages/svelte/src/lib/components/ui/date-field/DateField.svelte";
	import { MONEY_TYPE_GLYPH, MONEY_TYPE_TILE } from "../../../../../../packages/svelte/src/lib/components/ui/money-type.js";
	import { Button } from "@aurora/svelte/button";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { YEAR } from "../fixtures/verein.js";

	// The act wears the booking type's fill. FormFooter draws the submit and takes no fill of its own yet, so the box
	// around it sets on the button what Button sets itself where the fill is its own: the colour, the quieter ground
	// while something is missing, and no brand glow around a colour that is not the brand's.
	const EXPENSE_FILL = [
		"[&_[type=submit]]:[--au-button-fill:var(--money-expense-fill)]",
		"[&_[type=submit]]:[--gate-ground:color-mix(in_oklab,var(--money-expense-fill)_70%,transparent)]",
		"[&_[type=submit]]:[--c-elev:0_0_#0000] [&_[type=submit]]:[--c-elev-hi:0_0_#0000] [&_[type=submit]]:[--c-press:0_0_#0000]",
	].join(" ");

	const IMPORT_LINE = "The parts: AmountField · DateField · FieldGroup · Input · FormFooter · Button (the product frame is EntryFormShell)";

	const kit: KitParameters = {
		slug: "entry-page",
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The entry page: one task, one column. A head that names what is being created, the fields in the form rhythm, and a footer that names what is missing and ends on the one act, coloured by the booking type.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/EntryPage.stories.svelte",
		anatomy: [
			{ n: 1, label: "The head — the type mark and the title („Neue Ausgabe“)", selector: '[data-slot="entry-head"]' },
			{ n: 2, label: "The fields — the signed AmountField and the DateField as one hero pair, then FieldGroup + Input in one column", selector: '[data-slot="entry-fields"]' },
			{ n: 3, label: "The footer — FormFooter: Abbrechen, then the act in the booking type's fill, in that order at every width; the act is gated while something is missing", selector: '[data-testid="form-footer"]' },
			{ n: 4, label: "The missing line — what is still missing, never a disabled button", selector: '[data-testid="form-footer-missing"]' },
		],
		keymap: [],
		canon: [
			{ size: "Field", classes: "FIELD_CLASS, h-11 at every width", guard: "packages/svelte/src/lib/components/ui/field-class/field-class.test.ts" },
			{ size: "Act", classes: "FormFooter's submit, Button size=\"cta\", with --au-button-fill set to the booking type's fill", guard: "packages/svelte/src/lib/components/ui/guardrails.test.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500", "--money-expense-tint", "--money-expense", "--money-expense-fill"],
		related: ["AmountField", "DateField", "FieldGroup", "Input", "FormFooter", "Button"],
		guards: ["packages/svelte/src/lib/components/ui/guardrails.test.ts", "packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts"],
		history: [
			{
				date: "2026-12-24",
				ruling:
					"The hand-made footer gave way to FormFooter: one order of buttons at every width, the act always last, the missing line inside the footer. The act keeps the booking type's fill.",
				ref: "packages/svelte/src/lib/components/ui/FormFooter.svelte",
			},
			{
				date: "2026-11-08",
				pr: "app#656",
				ruling:
					"The booking-* variants left the core Button: the act is Button variant=\"primary\" with the type's fill in --au-button-fill, which the app wraps as BookingButton. Same pixels.",
				ref: "the reference app's BookingButton",
			},
			{
				date: "2026-10-28",
				ruling:
					"The pattern is the shipped recipe: the signed AmountField, the hero DateField, a cta-size act on Button's booking variant, gated (not coloured) while a field is missing. The class overrides that painted the fill over `success` went, in the pattern and in EntryFormShell.",
				ref: "packages/svelte/src/lib/components/ui/button/button.svelte",
			},
			{
				date: "2026-10-28",
				ruling:
					"The act's fill is the booking type's token (money-expense-fill, positive, cta-spende) with the primary foreground on it in both themes; no hand-tuned dark flip.",
				ref: "the reference app's entry form shell",
			},
		],
		knownIssues: [
			{
				date: "2026-10-28",
				what: "The app's entry pages are EntryFormShell, a portalled full-screen task with a focus trap; this page draws its anatomy from kit parts instead of mounting the product shell.",
				where: "the reference app's entry form shell",
				kind: "note",
			},
			{
				date: "2026-12-24",
				what: "FormFooter takes no fill for its submit, so the box around it sets the button's own variables: the fill, the ground while something is missing, and no brand glow.",
				where: "packages/svelte/src/lib/components/ui/FormFooter.svelte",
				kind: "note",
			},
			{
				date: "2026-12-24",
				what: "FormFooter leads a press to the control marked data-missing, and only Input, Select and Textarea take that mark: a gap in the amount or the date stays out of `missing`, and the field answers the press itself.",
				where: "packages/svelte/src/lib/components/ui/FormFooter.svelte",
				kind: "note",
			},
		],
	};

	const Glyph = MONEY_TYPE_GLYPH.ausgabe;

	const { Story } = defineMeta({
		title: "Patterns/Entry page",
		// German words throughout: the kit's own words follow them.
		globals: { locale: "de" },
		tags: ["status:unverified"],
		parameters: { kit },
	});
</script>

{#snippet cancel()}
	<Button type="button" variant="secondary" size="cta" onclick={fn()}>Abbrechen</Button>
{/snippet}

<!-- `id` starts the ids of one page: the docs page shows several. -->
{#snippet seite(complete: boolean, id: string)}
	<div class="bg-wash px-4 py-6">
		<form class="{CARD_SURFACE} mx-auto max-w-xl overflow-clip" onsubmit={(e) => e.preventDefault()}>
			<header class="flex items-center gap-3 border-b border-hairline px-(--card-pad) py-4" data-slot="entry-head">
				<span class="grid size-9 place-items-center rounded-control [&_svg]:size-icon-sm {MONEY_TYPE_TILE.ausgabe}" aria-hidden="true">
					<Glyph />
				</span>
				<h1 class="text-title-s font-semibold text-ink-900">Neue Ausgabe</h1>
			</header>
			<div class="{CARD_PAD} form-rows flex flex-col" data-slot="entry-fields">
				<HeroPair>
					<FieldGroup label="Betrag" for="{id}-betrag" required>
						{#snippet children({ describedBy, invalid })}
							<AmountField
								id="{id}-betrag"
								name="betrag"
								required
								sign="minus"
								direction="out"
								value="84,50"
								aria-describedby={describedBy}
								aria-invalid={invalid}
							/>
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Datum" for="{id}-datum" required>
						{#snippet children({ describedBy, invalid })}
							<DateField
								id="{id}-datum"
								name="datum"
								required
								label="Datum"
								size="hero"
								value={`${YEAR}-06-12`}
								aria-describedby={describedBy}
								aria-invalid={invalid}
							/>
						{/snippet}
					</FieldGroup>
				</HeroPair>
				<FieldGroup label="Bezeichnung" for="{id}-bezeichnung" required>
					{#snippet children({ describedBy, invalid })}
						<Input
							id="{id}-bezeichnung"
							name="bezeichnung"
							required
							value={complete ? "Bahnticket Workshop" : ""}
							placeholder="Wofür war das Geld?"
							data-missing={complete ? undefined : "true"}
							aria-describedby={describedBy}
							aria-invalid={invalid}
						/>
					{/snippet}
				</FieldGroup>
			</div>
			<div class="border-t border-hairline px-(--card-pad) pb-(--card-pad) {EXPENSE_FILL}">
				<FormFooter missing={complete ? [] : ["Bezeichnung"]} secondary={cancel} layout="inline" submitLabel="Ausgabe anlegen" />
			</div>
		</form>
	</div>
{/snippet}

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render seite(false, "o")}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The act stays live and the footer says what is missing; a press with a gap jumps to the first gap."
			badWhy="A greyed-out button explains nothing: the person has to find on their own which field the form is waiting for."
		/>
	{/snippet}
</Story>

<Story name="Missing a field" exportName="Missing">
	{#snippet template()}
		{@render seite(false, "m")}
	{/snippet}
</Story>

<Story name="Complete" exportName="Complete">
	{#snippet template()}
		{@render seite(true, "c")}
	{/snippet}
</Story>

{#snippet dodontGood()}
	<form class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
		<FieldGroup label="Bezeichnung" for="dd-bezeichnung" required>
			{#snippet children({ describedBy, invalid })}
				<Input id="dd-bezeichnung" name="bezeichnung" required data-missing="true" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FormFooter missing={["Bezeichnung"]} submitLabel="Ausgabe anlegen" />
	</form>
{/snippet}

{#snippet dodontBad()}
	<Button size="cta" disabled>Ausgabe anlegen</Button>
{/snippet}
