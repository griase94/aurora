<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { AmountField, HeroPair, SignCaption, signCaptionText } from "./index.js";
	import { DateField } from "../date-field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import { CARD_PAD, CARD_SURFACE, WELL_SURFACE } from "../card-class.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { YEAR } from "$kit/fixtures/verein";

	const BELEG = `${YEAR}-10-12`;
	let seq = 0;
	function nextId(): string {
		seq += 1;
		return `amount-specimen-${seq}`;
	}

	const IMPORT_LINE = 'import { AmountField } from "@aurora/svelte/hero-field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Take the amount of a booking as the figure of its form: MoneyField's hero (or its 44px size), German input, two decimals at most, integer cents out.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/hero-field/AmountField.svelte",
		anatomy: [
			{ n: 1, label: "Shell: MoneyField's hero, 56px like the hero DateField beside it", selector: '[data-slot="amount-field"] [data-slot="money-field"]' },
			{ n: 2, label: "Value: right-aligned tabular figure in the direction's accent", selector: '[data-testid="amount-field-input"]' },
		],
		keymap: [
			{ keys: "0–9 , .", effect: "Types the amount; both separators work, a third decimal is refused at the caret with its reason („Cent ist Cent“).", provenBy: "Keyboard" },
			{ keys: "Tab (leaving the field)", effect: "Settles the value into German form (1234.5 → 1.234,50).", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "only", classes: "HERO_WRAP min-h-14 @container; value clamp(18px, 8cqi, 24px), tabular 700", guard: "packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--au-field-ground", "--au-field-hero-well", "--type-ausgabe", "--einnahme-ink-aa", "--type-spende", "--sev-critical-accent", "--ring"],
		related: ["Components/Fields/DateField", "Components/Fields/FieldGroup", "Components/Fields/Input"],
		guards: [
			"packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts",
		],
		knownIssues: [
			{
				date: "2026-10-26",
				what: "No read-only state: the hero is the entry control of a booking, and a fixed Betrag is shown as a Money figure instead.",
				where: "packages/svelte/src/lib/components/ui/hero-field/AmountField.svelte",
				kind: "note",
			},
		],
		history: [
			{
				date: "2026-09-10",
				ruling: "At most two decimals: extra digits are dropped while typing and on paste, truncated and never rounded, and a hint line says so.",
				ref: "fix-249",
			},
			{
				date: "2026-10-26",
				ruling: "The edge is the field edge, not a pink mix of the accent; the figure is sized from its field (cqi); invalid gets the alert icon inside the shell.",
			},
			{
				date: "2026-10-31",
				ruling: "AmountField is a skin of MoneyField (one money anatomy): same props for the app's forms, integer cents through a hidden input, MAX_BETRAG_CENTS as the default cap. The third decimal is refused at the caret, a pasted one asks.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/AmountField",
		component: AmountField,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			direction: { control: "select", options: ["out", "in", "gift", "neutral"], description: "Which way the money goes: colours the figure, the sign and the €; `neutral` is ink." },
			size: { control: "inline-radio", options: ["hero", "strong", "field"], description: "`hero` the large figure with its direction, `strong` the plain field with a firmer, slightly larger figure, `field` the plain field." },
			sign: { control: "select", options: ["none", "minus", "plus"] },
			disabled: { control: "boolean" },
		},
		args: { name: "betrag", value: "42,80", direction: "out", sign: "minus", disabled: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-56 max-w-full">
			<FieldGroup label="Betrag" for="amount-playground">
				{#snippet children({ describedBy })}
					<AmountField {...args} id="amount-playground" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<HeroPair class="w-full max-w-md">
					<FieldGroup label="Betrag" for="amount-stage">
						{#snippet children({ describedBy })}
							<AmountField id="amount-stage" name="betrag" direction="out" value="42,80" sign="minus" aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Datum" for="amount-stage-datum">
						{#snippet children({ describedBy })}
							<DateField id="amount-stage-datum" size="hero" name="datum" value={BELEG} aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
				</HeroPair>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-56 max-w-full">
					<FieldGroup label="Betrag" for="amount-anatomy">
						{#snippet children({ describedBy })}
							<AmountField id="amount-anatomy" name="betrag" direction="out" value="1.234,50" sign="minus" aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<!-- The direction is the one axis: it colours the figure, the sign and
		     the €, never the edge. -->
		<VariantMatrix variants={["out", "in", "gift", "neutral"]} sizes={[]}>
			{#snippet cell(v)}
				{@const id = nextId()}
				<!-- An explicit width on the cell: a matrix cell is shrink-to-fit,
				     and the shell's inline-size containment gives it no content
				     width of its own (without the cap it drew a 41px sign here). Capped by the
				     viewport less the matrix furniture (a percentage caps nothing in
				     a table cell). -->
				<div style:width="min(14rem, 100vw - 12rem)">
					<FieldGroup label="Betrag" for={id}>
						{#snippet children({ describedBy })}
							<AmountField
								{id}
								name="betrag"
								value={v === "gift" ? "250,00" : "42,80"}
								direction={v as "out" | "in" | "gift" | "neutral"}
								sign={v === "neutral" ? "none" : v === "out" ? "minus" : "plus"}
								aria-describedby={describedBy}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<!-- The sign caption's two looks, and the sentence for a screen that shows the
     sign another way. -->
{#snippet signField(id: string, indicator?: "none" | "dot")}
	<FieldGroup label="Amount" for={id}>
		{#snippet hint()}
			{#if indicator}
				<SignCaption direction="out" {indicator} />
			{:else}
				<span class="sr-only">{signCaptionText("out")}</span>
			{/if}
		{/snippet}
		{#snippet children({ describedBy })}
			<AmountField {id} name="betrag" direction="out" sign="minus" aria-describedby={describedBy} />
		{/snippet}
	</FieldGroup>
{/snippet}

<Story name="Sign caption" exportName="SignCaptions" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-full flex-col gap-6 sm:w-64">
			{@render signField("sign-plain", "none")}
			{@render signField("sign-dot", "dot")}
			{@render signField("sign-hidden")}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template()}
		<!--
			Invalid shows the red edge, the alert icon after the €, and the
			sentence under the field (no second icon on the sentence). No
			read-only (Known gaps).
		-->
		<StatesRow
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt"]}
			rule="The shell takes the critical edge (`HERO_WRAP_ERROR`) and the alert icon after the € (`HERO_INVALID_ICON`)."
			ruleSource="ui/hero-field/hero-field-class.ts"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div class="w-72 max-w-full">
					<FieldGroup label="Betrag" for={id} error={invalid ? "Gib einen Betrag über 0,00 € ein." : undefined}>
						{#snippet children({ describedBy, invalid: inv })}
							<AmountField
								direction="out"
								{id}
								name="betrag"
								value={state === "ruhe" || state === "hover" || invalid ? "" : "42,80"}
								sign="minus"
								disabled={state === "gesperrt"}
								aria-invalid={inv}
								aria-describedby={describedBy}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

{#snippet entry()}
	{@const id = nextId()}
	<HeroPair class="w-full">
		<FieldGroup label="Betrag" for={id}>
			{#snippet children({ describedBy })}
				<AmountField {id} name="betrag" direction="out" sign="minus" aria-describedby={describedBy} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Datum" for={`${id}-datum`}>
			{#snippet children({ describedBy })}
				<DateField id={`${id}-datum`} size="hero" name="datum" value={BELEG} aria-describedby={describedBy} />
			{/snippet}
		</FieldGroup>
	</HeroPair>
	<FieldGroup label="Bezeichnung" for={`${id}-text`}>
		{#snippet children({ describedBy })}
			<Input id={`${id}-text`} name="bezeichnung" aria-describedby={describedBy} />
		{/snippet}
	</FieldGroup>
{/snippet}

<Story name="Grounds" exportName="Grounds" tags={["!dev"]}>
	{#snippet template()}
		<!-- A tinted page, a card on it, a tinted part of that card and a Dark scope in it. -->
		<div class="flex max-w-xl flex-col gap-6 bg-wash p-4">
			<div data-ground="page" class="flex flex-col gap-4">{@render entry()}</div>
			<div class="{CARD_SURFACE} {CARD_PAD} flex flex-col gap-6">
				<div data-ground="card" class="flex flex-col gap-4">{@render entry()}</div>
				<div data-ground="tinted" class="{WELL_SURFACE} flex flex-col gap-4 p-4">{@render entry()}</div>
				<div data-ground="dark" data-theme="aurora" class="dark flex flex-col gap-4 rounded-nested bg-card p-4 text-ink-900">
					{@render entry()}
				</div>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const input = canvas.getByRole("textbox", { name: "Betrag" }) as HTMLInputElement;
	await userEvent.tab();
	if (document.activeElement !== input) {
		throw new Error("One Tab must reach the Betrag");
	}
	// English, the kit's default: the point is the decimal separator.
	await userEvent.type(input, "12.345");
	if (input.value !== "12.34") {
		throw new Error(`A third decimal must be dropped, got “${input.value}”`);
	}
}}>
	{#snippet template()}
		<div class="w-56 max-w-full">
			<FieldGroup label="Betrag" for="amount-keyboard">
				{#snippet children({ describedBy })}
					<AmountField id="amount-keyboard" name="betrag" direction="out" sign="minus" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]} globals={{ locale: "de" }}>
	{#snippet template(_args, ctx)}
		<div class="form-rows flex w-full sm:w-80 flex-col">
			<FieldGroup label="Betrag" for="{ctx.id}-big">
				{#snippet children({ describedBy })}
					<AmountField id="{ctx.id}-big" name="betrag" value="1.234.567,89" direction="out" sign="minus" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Gebucht" for="{ctx.id}-locked">
				{#snippet children({ describedBy })}
					<AmountField id="{ctx.id}-locked" name="gebucht" value="42,80" direction="out" sign="minus" readonly aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Gebucht am" for="{ctx.id}-locked-date">
				{#snippet children({ describedBy })}
					<DateField id="{ctx.id}-locked-date" size="hero" name="datum" value="2026-07-26" readonly aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Gebühr" for="{ctx.id}-locked-field">
				{#snippet children({ describedBy })}
					<AmountField id="{ctx.id}-locked-field" name="gebuehr" size="field" value="1,20" readonly aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Symbol first" exportName="SymbolFirst" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="form-rows flex w-full sm:w-80 flex-col" lang="en">
			{#each [["Amount", "12.50", "en-GB", "GBP"], ["A long amount", "1,234,567.89", "en-GB", "GBP"], ["Written in Switzerland", "1250.00", "de-CH", "CHF"], ["Not filled in", "", "en-GB", "GBP"]] as [label, value, locale, currency], i (label)}
				<FieldGroup {label} for="{ctx.id}-{i}">
					{#snippet children({ describedBy })}
						<AmountField id="{ctx.id}-{i}" name="amount-{i}" {value} {locale} {currency} direction="out" sign="minus" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
			{/each}
			<FieldGroup label="No direction, no sign" for="{ctx.id}-plain">
				{#snippet children({ describedBy })}
					<AmountField id="{ctx.id}-plain" name="amount-plain" value="1234.50" locale="en-GB" currency="GBP" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The Betrag is the figure of an entry form: big, right-aligned, tabular, coloured by its direction, and it hands the action integer cents."
			badWhy="A plain number input takes 12.345, rounds or rejects it in the browser's own words, and leaves the action to parse a float."
		>
			{#snippet good()}
				<div class="w-56 max-w-full">
					<FieldGroup label="Betrag" for="amount-good">
						{#snippet children({ describedBy })}
							<AmountField id="amount-good" name="betrag" direction="out" value="42,80" sign="minus" aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-56 max-w-full">
					<FieldGroup label="Betrag" for="amount-bad">
						{#snippet children({ describedBy })}
							<input
								id="amount-bad"
								type="number"
								step="0.01"
								value="42.8"
								aria-describedby={describedBy}
								class="h-11 w-full rounded-control border border-field-edge bg-(--au-field-ground) px-3 text-base md:pointer-fine:text-lead"
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
