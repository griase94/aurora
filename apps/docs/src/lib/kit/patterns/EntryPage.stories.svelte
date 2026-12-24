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
	import { FormGateLine } from "@aurora/svelte/gate-line";
	import { YEAR } from "../fixtures/verein.js";
	import Check from "@lucide/svelte/icons/check";

	// The act wears the booking type's fill on the core Button's `fill`
	// variant; the reference app wraps exactly this as BookingButton (app#656).
	const EXPENSE_FILL = "[--au-button-fill:var(--money-expense-fill)]";

	const IMPORT_LINE = "The parts: AmountField · DateField · FieldGroup · Input · FormGateLine · Button (the product frame is EntryFormShell)";

	const kit: KitParameters = {
		slug: "entry-page",
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The entry page: one task, one column. A head that names what is being created, the fields in the form rhythm, and a sticky footer whose last button is the one act, coloured by the booking type.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/EntryPage.stories.svelte",
		anatomy: [
			{ n: 1, label: "The head — the type mark and the title („Neue Ausgabe“), a close that leads back to the list", selector: '[data-slot="entry-head"]' },
			{ n: 2, label: "The fields — the signed AmountField and the DateField as one hero pair, then FieldGroup + Input in one column", selector: '[data-slot="entry-fields"]' },
			{ n: 3, label: "The gate line — what is still missing, advisory, never a disabled button", selector: '[data-slot="entry-gate-line"]' },
			{ n: 4, label: "The act — the last button, Button variant primary lent the booking type's fill through --au-button-fill (the app's BookingButton), size md; gated while the gate line names a gap", selector: '[data-slot="entry-act"]' },
		],
		keymap: [],
		canon: [
			{ size: "Field", classes: "FIELD_CLASS, h-11 at every width", guard: "packages/svelte/src/lib/components/ui/field-class/field-class.test.ts" },
			{ size: "Act", classes: "Button size=\"md\" variant=\"primary\" with --au-button-fill set to the booking type's fill (a consuming app's booking button), no other class overrides", guard: "Held by the consuming app's own booking button test." },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500", "--money-expense-fill", "--primary-foreground"],
		related: ["AmountField", "DateField", "FieldGroup", "Input", "FormGateLine", "Button", "FormFooter"],
		guards: ["packages/svelte/src/lib/components/ui/gate-line/FormGateLine.test.ts", "packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts"],
		history: [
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
		],
	};

	const Glyph = MONEY_TYPE_GLYPH.ausgabe;

	const { Story } = defineMeta({
		title: "Patterns/Entry page",
		tags: ["status:unverified"],
		parameters: { kit },
	});
</script>

{#snippet seite(complete: boolean)}
	<div class="bg-wash px-4 py-6">
		<form class="{CARD_SURFACE} mx-auto max-w-xl overflow-clip" onsubmit={(e) => e.preventDefault()}>
			<header class="flex items-center gap-3 border-b border-hairline px-(--card-pad) py-4" data-slot="entry-head">
				<span class="grid size-9 place-items-center rounded-control [&_svg]:size-icon-sm {MONEY_TYPE_TILE.ausgabe}" aria-hidden="true">
					<Glyph />
				</span>
				<h1 class="text-title-s font-semibold text-ink-900">Neue Ausgabe</h1>
			</header>
			<div class="{CARD_PAD} flex flex-col gap-4" data-slot="entry-fields">
				<HeroPair>
					<FieldGroup label="Betrag" for="ep-betrag" required>
						{#snippet children({ describedBy, invalid })}
							<AmountField
								id="ep-betrag"
								name="betrag"
								sign="minus"
								direction="out"
								value={complete ? "84,50" : ""}
								aria-describedby={describedBy}
								aria-invalid={invalid}
							/>
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Datum" for="ep-datum" required>
						{#snippet children({ describedBy, invalid })}
							<DateField
								id="ep-datum"
								name="datum"
								label="Datum"
								size="hero"
								value={`${YEAR}-06-12`}
								aria-describedby={describedBy}
								aria-invalid={invalid}
							/>
						{/snippet}
					</FieldGroup>
				</HeroPair>
				<FieldGroup label="Bezeichnung" for="ep-bez" required>
					{#snippet children({ describedBy, invalid })}
						<Input id="ep-bez" value="Bahnticket Workshop" aria-describedby={describedBy} aria-invalid={invalid} />
					{/snippet}
				</FieldGroup>
			</div>
			<footer class="flex flex-col gap-3 border-t border-hairline px-(--card-pad) py-4">
				<FormGateLine ok={complete} text={complete ? "Alles da." : "Fehlt noch: Betrag"} data-slot="entry-gate-line" />
				<div class="flex flex-col gap-3 max-sm:[&>*]:w-full sm:flex-row sm:justify-end">
					<Button variant="ghost" size="md" onclick={fn()}>Abbrechen</Button>
					<Button type="submit" size="md" variant="primary" class={EXPENSE_FILL} gated={!complete} data-slot="entry-act">
						<Check aria-hidden="true" />Ausgabe anlegen
					</Button>
				</div>
			</footer>
		</form>
	</div>
{/snippet}

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render seite(false)}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The act stays live and the gate line says what is missing; a click with a gap jumps to the first gap."
			badWhy="A greyed-out button explains nothing: the person has to find on their own which field the form is waiting for."
		/>
	{/snippet}
</Story>

<Story name="Missing a field" exportName="Missing">
	{#snippet template()}
		{@render seite(false)}
	{/snippet}
</Story>

<Story name="Complete" exportName="Complete">
	{#snippet template()}
		{@render seite(true)}
	{/snippet}
</Story>

{#snippet dodontGood()}
	<div class="flex flex-col gap-2">
		<FormGateLine ok={false} text="Fehlt noch: Betrag" />
		<Button size="md" variant="primary" class={EXPENSE_FILL} gated>Ausgabe anlegen</Button>
	</div>
{/snippet}

{#snippet dodontBad()}
	<Button size="md" disabled>Ausgabe anlegen</Button>
{/snippet}
