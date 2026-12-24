<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn } from "storybook/test";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import { PageShell } from "@aurora/svelte/page-shell";
	import { PageHeader } from "@aurora/svelte/page-header";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { Input } from "@aurora/svelte/input";
	import { Textarea } from "@aurora/svelte/textarea";
	import { Select } from "@aurora/svelte/select";
	import AmountField from "../../../../../../packages/svelte/src/lib/components/ui/hero-field/AmountField.svelte";
	import { FormFooter } from "@aurora/svelte/form-footer";
	import { Button } from "@aurora/svelte/button";
	import { DateField } from "@aurora/svelte/date-field";
	import { EmailField } from "@aurora/svelte/email-field";
	import * as Field from "@aurora/svelte/field";
	import { IbanField } from "@aurora/svelte/iban-field";
	import * as Fieldset from "@aurora/svelte/fieldset";
	import { PostcodeCity } from "@aurora/svelte/postcode-city";
	import { SegmentedControl } from "@aurora/svelte/segmented-control";
	import {
		ErrorSummary,
		ErrorSummaryEcho,
		FieldMessagesProvider,
		type ErrorSummaryItem,
	} from "@aurora/svelte/field-messages";
	import { fieldMessagesDe } from "../../../../../../packages/svelte/src/lib/locales/de/field-messages.js";
	import { AUSGABEN_KATEGORIEN } from "../fixtures/verein.js";

	interface Parts {
		amount: boolean;
		kategorie: boolean;
		notiz: boolean;
		gate: boolean;
	}

	const ALL: Parts = { amount: true, kategorie: true, notiz: true, gate: true };

	const IMPORT_LINE = 'The parts: PageShell · PageHeader · FieldGroup · AmountField · DateField · ErrorSummary · FormFooter';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The form: a 640 px lane, fields in FieldGroups that fill it, the amount as a hero field, and one footer that names what is missing beside the submit.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/Form.stories.svelte",
		anatomy: [
			{ n: 1, label: "The lane — width=\"form\", 640 px reading width", selector: '[data-slot="page-shell-column"]' },
			{ n: 2, label: "The field group — label, control, and exactly ONE hint line", selector: '[data-slot="field-group"]' },
			{ n: 3, label: "The gate — what is still missing, in quiet ink", selector: '[data-testid="form-footer-missing"]' },
			{ n: 4, label: "The footer — Abbrechen, then the submit, in that order at every width", selector: '[data-testid="form-footer"]' },
			{ n: 5, label: "After a refused submit: every gap in one list of links (ErrorSummary)", selector: '[data-slot="error-summary"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Walks the fields top to bottom and ends on Speichern.", provenBy: "States" },
		],
		canon: [
			{ size: "Lane", classes: 'PageShell width="form" — a 40rem cap', guard: "page-frame.spec.ts" },
			{ size: "Field", classes: "FIELD_CLASS — flat h-11 min-h-11 at every width", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "Submit", classes: 'FormFooter\'s Button size="cta" — flat 44 px at every width, level with the fields (app#421)', guard: "tests/unit/control-height-canon.test.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500", "--ink-700", "--sev-critical-tint", "--sev-critical-on-tint"],
		related: ["FieldGroup", "AmountField", "DateField", "ErrorSummary", "FormFooter", "PageHeader", "PageShell"],
		guards: ["packages/svelte/src/lib/components/ui/guardrails.test.ts", "packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts", "tests/unit/control-height-canon.test.ts"],
		history: [
			{
				date: "2026-12-24",
				ruling:
					"The hand-made submit rows and the floating card gave way to FormFooter, `sticky` in the long form; the head is the shipped PageHeader. Every control in a stacked form takes the full width, and only a pair shares a row.",
				ref: "packages/svelte/src/lib/components/ui/FormFooter.svelte",
			},
			{
				date: "2026-09-15",
				ruling:
					"A gap never disables the CTA: a disabled button cannot explain itself, so the CTA waits in the tab order and a press with a gap open focuses the gap.",
				ref: "packages/svelte/src/lib/components/ui/gate-line/FormGateLine.svelte:185-187",
			},
			{
				date: "2026-09-15",
				pr: "app#291",
				ruling:
					"The gate was lifted out of EntryFormShell into one primitive, so the entry modal and the manual-import sheet cannot drift into two different-looking answers to the same question.",
				ref: "packages/svelte/src/lib/components/ui/gate-line/FormGateLine.svelte:223-225",
			},
			{
				date: "2026-09-15",
				ruling:
					"An amount is always positive; the sign is the accent glyph, not a typed character — and it is stored in whole cents.",
				ref: "packages/svelte/src/lib/components/ui/hero-field/AmountField.svelte:16-19, 219",
			},
		],
		knownIssues: [
			{
				date: "2026-12-24",
				what: "FormFooter leads a press to the control marked data-missing, and only Input, Select and Textarea take that mark: a gap in a money, date, email, IBAN or postcode field stays out of `missing`, and the field answers the press itself.",
				where: "packages/svelte/src/lib/components/ui/FormFooter.svelte",
				kind: "note",
			},
		],
	};


	/** The refused submit of the short form: what the summary lists. */
	const REFUSED: ErrorSummaryItem[] = [
		{ key: "f-bezeichnung-x", label: "Bezeichnung", message: "Sag kurz, wofür das Geld war, mindestens 3 Zeichen.", target: "f-bezeichnung-x" },
		{ key: "f-betrag-x", label: "Betrag", message: "Gib einen Betrag über 0,00 € ein.", target: "f-betrag-x" },
		{ key: "f-kategorie-x", label: "Kategorie", message: "Wähl eine Kategorie, sie entscheidet über die Sphäre.", target: "f-kategorie-x" },
	];

	const MITGLIEDSART = [
		{ value: "ordentlich", label: "Ordentlich" },
		{ value: "foerder", label: "Fördernd" },
		{ value: "jugend", label: "Jugend" },
	];

	const { Story } = defineMeta({
		title: "Patterns/Form",
		tags: ["status:unverified"],
		// German words throughout: the kit's own words follow them.
		globals: { locale: "de" },
		parameters: { kit },
		argTypes: {
			parts: { control: "object", description: "Which fields the form carries." },
		},
		args: { parts: ALL },
	});
</script>

<script lang="ts">
	let mitgliedsart = $state("ordentlich");
</script>

{#snippet kategorien()}
	{#each AUSGABEN_KATEGORIEN.slice(0, 5) as k (k.name)}
		<option value={k.name}>{k.name}</option>
	{/each}
{/snippet}

{#snippet notiz(id: string, describedBy?: string)}
	<Textarea {id} name="notiz" rows={3} placeholder="Barkauf am Pflanzenmarkt, kein Block vorhanden." aria-describedby={describedBy} />
{/snippet}

{#snippet cancel()}
	<Button type="button" variant="secondary" size="cta" onclick={fn()}>Abbrechen</Button>
{/snippet}

<!-- `fill` is for a story that IS the page (the Playground): the
     canvas runs full-bleed and the wash covers the whole viewport, as the app
     shell's ground does. Inside a Stage or a States column it stays off.
     `id` starts the ids of one form: the docs page shows several.
     Bezeichnung and Betrag carry real values in every state: the gate names
     exactly one gap (the Kategorie), and the complete form is complete in
     what it shows, not only in what it asserts. -->
{#snippet formular(parts: Parts, id: string, fill = false)}
	<div class={["bg-wash", fill && "min-h-dvh"]}>
		<PageShell width="form">
			<PageHeader title="Neue Ausgabe" back={{ href: "/app/ausgaben", label: "Ausgaben" }} meta={formMeta} />
			<form class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
				<FieldGroup label="Bezeichnung" for="{id}-bezeichnung" required>
					{#snippet children({ describedBy, invalid })}
						<Input id="{id}-bezeichnung" name="bezeichnung" required value="Saatgut Frühjahrsbeet" placeholder="Wofür war das Geld?" aria-describedby={describedBy} aria-invalid={invalid} />
					{/snippet}
				</FieldGroup>
				{#if parts.amount}
					<FieldGroup label="Betrag" for="{id}-betrag" required hint="In Euro, ohne Vorzeichen.">
						{#snippet children({ describedBy, invalid })}
							<AmountField id="{id}-betrag" name="betrag" required value="42,80" type="ausgabe" sign="minus" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
				{/if}
				{#if parts.kategorie}
					<!-- Without a gate the form is complete: the category is
					     chosen, so nothing on the page may read as missing. -->
					<FieldGroup label="Kategorie" for="{id}-kategorie" required error={parts.gate ? "Wähl eine Kategorie, sie entscheidet über die Sphäre." : undefined}>
						{#snippet children({ describedBy, invalid })}
							{#if parts.gate}
								<Select id="{id}-kategorie" name="kategorie" required data-missing="true" aria-describedby={describedBy} aria-invalid={invalid}>
									<option value="" disabled selected>Kategorie wählen</option>
									{@render kategorien()}
								</Select>
							{:else}
								<Select id="{id}-kategorie" name="kategorie" required value={AUSGABEN_KATEGORIEN[0]?.name} aria-describedby={describedBy} aria-invalid={invalid}>
									<option value="" disabled>Kategorie wählen</option>
									{@render kategorien()}
								</Select>
							{/if}
						{/snippet}
					</FieldGroup>
				{/if}
				{#if parts.notiz}
					<FieldGroup label="Notiz" for="{id}-notiz" optional>
						{#snippet children({ describedBy })}{@render notiz(`${id}-notiz`, describedBy)}{/snippet}
					</FieldGroup>
				{/if}
				<FormFooter missing={parts.gate && parts.kategorie ? ["Kategorie"] : []} secondary={cancel} layout="inline" submitLabel="Speichern" />
			</form>
		</PageShell>
	</div>
{/snippet}

<!-- After a refused submit: every field that is still
     empty turns red with its own sentence, and ONE list at the top of the
     form names them all as links, GOV.UK style. There it is read first. The
     footer names no gaps beside it: the line above the buttons echoes the
     list's count in the list's critical Tone. The fields stay quiet; the list
     announces the refusal once. -->
{#snippet refused()}
	<FieldMessagesProvider messages={fieldMessagesDe}>
		<div class="bg-wash">
			<PageShell width="form">
				<PageHeader title="Neue Ausgabe" back={{ href: "/app/ausgaben", label: "Ausgaben" }} meta={formMeta} />
				<form class="form-rows flex flex-col" novalidate onsubmit={(e) => e.preventDefault()}>
					<ErrorSummary items={REFUSED} />
					<FieldGroup label="Bezeichnung" for="f-bezeichnung-x" required error={REFUSED[0]?.message}>
						{#snippet children({ describedBy, invalid })}
							<Input id="f-bezeichnung-x" name="bezeichnung" required placeholder="Wofür war das Geld?" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Betrag" for="f-betrag-x" required error={REFUSED[1]?.message}>
						{#snippet children({ describedBy, invalid })}
							<AmountField id="f-betrag-x" name="betrag" required type="ausgabe" sign="minus" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Kategorie" for="f-kategorie-x" required error={REFUSED[2]?.message}>
						{#snippet children({ describedBy, invalid })}
							<Select id="f-kategorie-x" name="kategorie" required aria-describedby={describedBy} aria-invalid={invalid}>
								<option value="" disabled selected>Kategorie wählen</option>
								{@render kategorien()}
							</Select>
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Notiz" for="f-notiz-x" optional>
						{#snippet children({ describedBy })}{@render notiz("f-notiz-x", describedBy)}{/snippet}
					</FieldGroup>
					<div data-slot="refused-foot">
						<ErrorSummaryEcho count={REFUSED.length} />
						<FormFooter secondary={cancel} layout="inline" submitLabel="Speichern" />
					</div>
				</form>
			</PageShell>
		</div>
	</FieldMessagesProvider>
{/snippet}

<!-- The long form: sections with a heading each, tight spacing inside a
     section and generous spacing between them, every control as wide as the
     column, short fields that belong together in one row. The footer is
     pinned to the bottom edge at every width, so it stays in reach on a long
     page. It paints the page's plain ground, so this story stands on that
     and not on the wash. -->
{#snippet section(title: string, body: import("svelte").Snippet)}
	<Fieldset.Root variant="section">
		<Fieldset.Legend>{title}</Fieldset.Legend>
		{@render body()}
	</Fieldset.Root>
{/snippet}

{#snippet langformular()}
	<div class="bg-background">
		<PageShell width="form">
			<PageHeader title="Neues Mitglied" back={{ href: "/app/mitglieder", label: "Mitglieder" }} meta={langMeta} />
			<!-- Sections keep their own larger distance from each other inside a `stack` column. -->
			<form class="flex flex-col gap-stack" novalidate onsubmit={(e) => e.preventDefault()}>
				{@render section("Person", personFields)}
				{@render section("Kontakt", kontaktFields)}
				{@render section("Adresse", adresseFields)}
				{@render section("Beitrag", beitragFields)}
				<FormFooter sticky missing={["Straße und Hausnummer"]} secondary={cancel} layout="inline" submitLabel="Mitglied anlegen" />
			</form>
		</PageShell>
	</div>
{/snippet}

{#snippet langMeta()}
	<span>Wird ab dem Eintritt beitragspflichtig</span>
{/snippet}

{#snippet personFields()}
	<div class="form-rows grid gap-x-4 md:grid-cols-2">
		<FieldGroup label="Vorname" for="l-vorname" required>
			{#snippet children({ describedBy, invalid })}
				<Input id="l-vorname" name="vorname" required autocomplete="given-name" value="Marlene" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Nachname" for="l-nachname" required>
			{#snippet children({ describedBy, invalid })}
				<Input id="l-nachname" name="nachname" required autocomplete="family-name" value="Haberl" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
	</div>
	<FieldGroup label="Geburtsdatum" for="l-geburt" optional hint="Nur für die Jugendbeiträge.">
		{#snippet children({ describedBy })}
			<DateField id="l-geburt" name="geburtsdatum" aria-describedby={describedBy} />
		{/snippet}
	</FieldGroup>
{/snippet}

{#snippet kontaktFields()}
	<FieldGroup label="E-Mail" for="l-email" required hint="Dorthin geht die Beitragsrechnung.">
		{#snippet children({ describedBy, invalid })}
			<EmailField id="l-email" name="email" required value="marlene.haberl@beispiel.de" {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<FieldGroup label="Telefon" for="l-telefon" optional>
		{#snippet children({ describedBy })}
			<Input id="l-telefon" name="telefon" type="tel" inputmode="tel" autocomplete="tel" placeholder="z. B. 0171 2345678" aria-describedby={describedBy} />
		{/snippet}
	</FieldGroup>
{/snippet}

{#snippet adresseFields()}
	<FieldGroup label="Straße und Hausnummer" for="l-strasse" required>
		{#snippet children({ describedBy, invalid })}
			<Input id="l-strasse" name="strasse" required autocomplete="street-address" data-missing="true" aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
	<PostcodeCity idPrefix="l" postcode="80337" city="München" postcodeName="plz" cityName="ort" required />
{/snippet}

{#snippet beitragFields()}
	<!-- A radiogroup is not a labelable element: the label names it by its id. It posts nothing by itself either, so
	     a hidden input carries the choice. -->
	<Field.Root for="l-art" labelable={false} required>
		<Field.Label>Mitgliedsart</Field.Label>
		<Field.Control>
			{#snippet children({ props })}
				<SegmentedControl
					id="l-art"
					aria-labelledby={props["aria-labelledby"] ?? ""}
					aria-required={props["aria-required"]}
					size="field"
					stretch
					options={MITGLIEDSART}
					bind:value={mitgliedsart}
				/>
			{/snippet}
		</Field.Control>
		<input type="hidden" name="mitgliedsart" value={mitgliedsart} />
	</Field.Root>
	<FieldGroup label="Eintritt" for="l-eintritt" required>
		{#snippet children({ describedBy, invalid })}
			<DateField id="l-eintritt" name="eintritt" required value="2026-10-01" aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
	<FieldGroup label="IBAN" for="l-iban" required hint="Für den Beitragseinzug per SEPA-Lastschrift.">
		{#snippet children({ describedBy, invalid })}
			<IbanField id="l-iban" name="iban" required {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
{/snippet}

{#snippet formMeta()}
	<span>Buchungsjahr 2026 · wird als Ausgabe gebucht</span>
{/snippet}

<Story name="Playground" exportName="Playground" parameters={{ layout: "fullscreen" }}>
	{#snippet template(args)}
		{@render formular((args as { parts: Parts }).parts ?? ALL, "p", true)}
	{/snippet}
</Story>

<Story name="Composition" exportName="Compose" args={{ parts: { amount: true, kategorie: false, notiz: false, gate: false } }}>
	{#snippet template(args)}
		{@render formular((args as { parts: Parts }).parts ?? ALL, "c")}
	{/snippet}
</Story>

<!-- Two whole forms on one canvas: each sits in its own <section>, which stands
     in for the shell's <main> it has in the app. Bare, the two PageHeaders
     would be two banner landmarks. -->
<Story
	name="States"
	exportName="States"
	asChild
	play={async ({ canvasElement }) => {
		const [withGate, withoutGate] = canvasElement.querySelectorAll("section");
		// The open form names its gap; the complete one shows no gate and no
		// invalid field anywhere.
		const gate = withGate?.querySelector('[data-testid="form-footer-missing"]');
		if (!gate?.textContent?.includes("Kategorie")) throw new Error("the gate is missing on the open form");
		if (withoutGate?.querySelector('[data-testid="form-footer-missing"]')) throw new Error("the complete form still shows a gate");
		if (withoutGate?.querySelector('[aria-invalid="true"]')) throw new Error("the complete form still marks a field invalid");
		// Complete means filled: no required text field of the complete form is empty.
		const empty = [...(withoutGate?.querySelectorAll<HTMLInputElement>("input[type=text], input:not([type])") ?? [])].filter(
			(i) => i.closest('[data-slot="field-group"]') && i.value.trim() === ""
		);
		if (empty.length > 0) throw new Error(`the complete form shows ${empty.length} empty field(s)`);
		// With a gap open the CTA is pressable and goes to the gap instead of submitting.
		const cta = [...(withGate?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find((b) => b.textContent?.trim() === "Speichern");
		if (!cta || cta.disabled) throw new Error("the CTA beside an open gate must stay pressable");
		if (cta.getAttribute("aria-describedby") !== gate.id) throw new Error("the CTA must name the gate as its reason");
		cta.click();
		if (document.activeElement?.id !== "f-kategorie") throw new Error("a press with a gap open must focus the gap");
		(document.activeElement as HTMLElement).blur();
	}}
>
	<div class="flex flex-col gap-8">
		<section>
			<p class="text-meta text-ink-500 mb-2 px-4">
				With a gap open: the gate names it, and a press on the CTA goes to the gap
			</p>
			{@render formular(ALL, "f")}
		</section>
		<section>
			<p class="text-meta text-ink-500 mb-2 px-4">
				Without a gate: a form that is missing nothing
			</p>
			{@render formular({ ...ALL, gate: false }, "ok")}
		</section>
	</div>
</Story>

<Story
	name="Refused submit"
	exportName="Refused"
	play={async ({ canvasElement }) => {
		// Every gap is marked at its field AND listed once, each a link to it.
		const summary = canvasElement.querySelector('[data-slot="error-summary"]');
		if (!summary) throw new Error("the refused form shows no summary");
		const links = [...summary.querySelectorAll<HTMLAnchorElement>('[data-slot="error-summary-link"]')];
		const invalid = [...canvasElement.querySelectorAll('[aria-invalid="true"]')];
		if (links.length !== invalid.length) {
			throw new Error(`${links.length} summary links for ${invalid.length} invalid fields`);
		}
		for (const a of links) {
			const id = a.getAttribute("href")?.slice(1) ?? "";
			if (!document.getElementById(id)) throw new Error(`a summary link points at #${id}, which is not on the page`);
		}
		// The list leads the form, so it is read before the fields.
		const firstField = canvasElement.querySelector('[data-slot="field-group"]');
		if (!firstField || !(summary.compareDocumentPosition(firstField) & Node.DOCUMENT_POSITION_FOLLOWING)) {
			throw new Error("the summary must come before the first field");
		}
		// One voice: the line above the buttons echoes the list's count, and no gate disagrees with it.
		const foot = canvasElement.querySelector('[data-slot="refused-foot"]');
		if (!foot?.querySelector('[data-testid="form-footer"]')) throw new Error("the refused form has no footer");
		if (canvasElement.querySelector('[data-testid="form-footer-missing"]')) throw new Error("a refused form still shows the gate");
		const echo = foot.querySelector('[data-slot="error-summary-echo"]');
		if (!echo?.textContent?.includes(String(links.length))) throw new Error("the submit row must echo the summary's count");
		links[1]?.click();
		await new Promise((r) => setTimeout(r, 50));
		if (document.activeElement?.id !== "f-betrag-x") throw new Error("a summary link must put focus on its field");
	}}
>
	{#snippet template()}
		{@render refused()}
	{/snippet}
</Story>

<Story
	name="Long form"
	exportName="LongForm"
	parameters={{ layout: "fullscreen" }}
	play={async ({ canvasElement }) => {
		// The pinned footer waits for the street, and a press goes to it. The IBAN is empty too and stays unnamed.
		const gate = canvasElement.querySelector('[data-testid="form-footer-missing"]');
		if (!gate?.textContent?.includes("Straße")) throw new Error("the footer must name the missing street");
		const cta = canvasElement.querySelector<HTMLButtonElement>('[data-testid="form-footer"] button[type="submit"]');
		if (!cta || cta.disabled) throw new Error("the CTA beside an open gate must stay pressable");
		cta.click();
		if (document.activeElement?.id !== "l-strasse") throw new Error("a press with a gap open must focus the gap");
		(document.activeElement as HTMLElement).blur();
		window.scrollTo(0, 0);
	}}
>
	{#snippet template()}
		{@render langformular()}
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render formular(ALL, "o")}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The gate says what is missing, and the CTA beside it waits in reach (the gated Button): a press goes to the gap instead of doing nothing."
			badWhy="A disabled CTA cannot explain itself: the reader sees a grey button and searches the whole screen for the reason."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<form class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
		<FieldGroup label="Kategorie" for="dd-kategorie" required>
			{#snippet children({ describedBy, invalid })}
				<Select id="dd-kategorie" name="kategorie" required data-missing="true" aria-describedby={describedBy} aria-invalid={invalid}>
					<option value="" disabled selected>Kategorie wählen</option>
					{@render kategorien()}
				</Select>
			{/snippet}
		</FieldGroup>
		<FormFooter missing={["Kategorie"]} secondary={cancel} layout="inline" submitLabel="Speichern" />
	</form>
{/snippet}

{#snippet dodontBad()}
	<div class="flex flex-col gap-3">
		<div class="flex gap-2">
			{@render cancel()}
			<Button size="cta" disabled>Speichern</Button>
		</div>
	</div>
{/snippet}
