<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn } from "storybook/test";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import PageShell from "../stand-ins/PageShell.svelte";
	import PageHeader from "../stand-ins/PageHeader.svelte";
	import { FieldGroup } from "@aurora/svelte/field-group";
	import { Input } from "@aurora/svelte/input";
	import { Textarea } from "@aurora/svelte/textarea";
	import { Select } from "@aurora/svelte/select";
	import AmountField from "../../../../../../packages/svelte/src/lib/components/ui/hero-field/AmountField.svelte";
	import { FormGateLine } from "@aurora/svelte/gate-line";
	import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
	import { Button } from "@aurora/svelte/button";
	import { DateField } from "@aurora/svelte/date-field";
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

	/**
	 * What the CTA does while the gate names a gap: it does not submit, it
	 * puts focus on the first gap in DOM order (the entry masks' rule,
	 * EntryFormShell `onSubmitClick`), so the specimen shows the behaviour
	 * the page's text promises instead of a spy.
	 */
	function goToGap(e: MouseEvent) {
		const form = (e.currentTarget as HTMLElement).closest("form");
		form
			?.querySelector<HTMLElement>('[data-missing="true"], input:invalid, select:invalid, textarea:invalid, [aria-invalid="true"]')
			?.focus();
	}

	const IMPORT_LINE = 'The parts: PageShell · PageHeader · FieldGroup · AmountField · DateField · ErrorSummary · FormGateLine · StickyActionBar';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The form: a 640 px lane, fields in FieldGroups, the amount as a hero field, a gate at the bottom and a submit row that sticks on the phone.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/Form.stories.svelte",
		anatomy: [
			{ n: 1, label: "The lane — width=\"form\", 640 px reading width", selector: "[data-page-shell]" },
			{ n: 2, label: "The field group — label, control, and exactly ONE hint line", selector: '[data-slot="field-group"]' },
			{ n: 3, label: "The gate — what is still missing, in amber", selector: '[role="status"][data-ok]' },
			{ n: 4, label: "The submit row — a footer on the phone, a quiet row from md", selector: '[data-slot="sticky-action-bar"]' },
			{ n: 5, label: "After a refused submit: every gap in one list of links (ErrorSummary)", selector: '[data-slot="error-summary"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Walks the fields top to bottom and ends on Speichern.", provenBy: "States" },
		],
		canon: [
			{ size: "Lane", classes: 'PageShell width="form" — max-w-[640px]', guard: "Held by the consuming app's layout primitives test." },
			{ size: "Field", classes: "FIELD_CLASS — flat h-11 min-h-11 at every width", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "Submit", classes: 'Button size="cta" — flat 44 px at every width, level with the fields (app#421)', guard: "tests/unit/control-height-canon.test.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500", "--sev-warn-tint", "--sev-warn-text"],
		related: ["FieldGroup", "AmountField", "DateField", "ErrorSummary", "FormGateLine", "StickyActionBar", "PageShell"],
		guards: ["packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts", "tests/unit/control-height-canon.test.ts"],
		history: [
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
		knownIssues: [],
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
		parameters: { kit },
		argTypes: {
			parts: { control: "object", description: "Which fields the form carries." },
		},
		args: { parts: ALL },
	});
</script>

<!-- Bezeichnung and Betrag carry real values in every state: the gate names
     exactly one gap (the Kategorie), and the complete form is complete in
     what it shows, not only in what it asserts (round 1 left both empty
     beside „Fehlt noch: Kategorie“). -->
{#snippet bezeichnung({ describedBy, invalid }: { describedBy?: string; invalid?: true })}
	<Input id="f-bezeichnung" value="Saatgut Frühjahrsbeet" placeholder="Wofür war das Geld?" aria-describedby={describedBy} aria-invalid={invalid} />
{/snippet}

{#snippet betrag({ describedBy, invalid }: { describedBy?: string; invalid?: true })}
	<AmountField id="f-betrag" name="betrag" value="42,80" type="ausgabe" sign="minus" aria-describedby={describedBy} aria-invalid={invalid} />
{/snippet}

{#snippet kategorie({ describedBy, invalid }: { describedBy?: string; invalid?: true })}
	<Select id="f-kategorie" name="kategorie" required aria-describedby={describedBy} aria-invalid={invalid}>
		<option value="" disabled selected>Kategorie wählen</option>
		{#each AUSGABEN_KATEGORIEN.slice(0, 5) as k (k.name)}
			<option value={k.name}>{k.name}</option>
		{/each}
	</Select>
{/snippet}

{#snippet kategorieGewaehlt({ describedBy, invalid }: { describedBy?: string; invalid?: true })}
	<Select id="f-kategorie-ok" name="kategorie" required value={AUSGABEN_KATEGORIEN[0]?.name} aria-describedby={describedBy} aria-invalid={invalid}>
		<option value="" disabled>Kategorie wählen</option>
		{#each AUSGABEN_KATEGORIEN.slice(0, 5) as k (k.name)}
			<option value={k.name}>{k.name}</option>
		{/each}
	</Select>
{/snippet}

{#snippet notiz({ describedBy }: { describedBy?: string })}
	<Textarea id="f-notiz" rows={3} placeholder="Barkauf am Pflanzenmarkt, kein Block vorhanden." aria-describedby={describedBy} />
{/snippet}

<!-- The action pair wraps: at 200 % text two `flex-1` buttons ran the CTA
     off a 390 screen (WCAG 1.4.4/1.4.10). Each asks for 10rem,
     so at normal size they share one row and at large text each takes its
     own. -->
{#snippet actions(cta: string, gapOpen = false)}
	<!-- min-w-0 on the pair and its buttons: at 200 % text on a 320 phone the
	     CTA's label is wider than the row, and a button that may not shrink
	     ran 33px past the screen. -->
	<div class="flex min-w-0 flex-wrap gap-2 md:shrink-0 md:flex-nowrap">
		<Button variant="ghost" size="cta" class="min-w-0 flex-1 basis-40 md:flex-none md:basis-auto" onclick={fn()}>Abbrechen</Button>
		<Button size="cta" class="min-w-0 flex-1 basis-40 whitespace-normal md:flex-none md:basis-auto" gated={gapOpen} onclick={gapOpen ? goToGap : fn()}>{cta}</Button>
	</div>
{/snippet}

{#snippet foot(parts: Parts)}
	<StickyActionBar desktop="static" class="flex flex-col gap-2 md:flex-row md:items-center">
		{#if parts.gate}
			<div class="min-w-0 flex-1">
				<FormGateLine ok={false} text="Fehlt noch: Kategorie." />
			</div>
		{/if}
		{@render actions("Speichern", parts.gate && parts.kategorie)}
	</StickyActionBar>
{/snippet}

<!-- `fill` is for a story that IS the page (the Playground): the
     canvas runs full-bleed and the wash covers the whole viewport, as the app
     shell's ground does. Inside a Stage or a States column it stays off.
     The story has no mobile tab bar and no FAB, so `fill` zeroes the two shell
     offsets: the phone's submit row then rests on the viewport's bottom edge
     instead of floating a tab bar's height above it over a bare strip of wash,
     and the bottom padding keeps the last field clear of the fixed row. -->
{#snippet formular(parts: Parts, fill = false)}
	<div
		class={["bg-wash", fill && "min-h-dvh pb-36 md:pb-0"]}
		style={fill ? "--tabbar-h: 0px; --fab-overhang: 0px" : undefined}
	>
		<PageShell width="form">
			<PageHeader title="Neue Ausgabe" backHref="/app/ausgaben" backLabel="Ausgaben" meta={formMeta} />
			<form class="flex flex-col gap-4" onsubmit={(e) => e.preventDefault()}>
				<FieldGroup label="Bezeichnung" for="f-bezeichnung" required children={bezeichnung} />
				{#if parts.amount}
					<!-- Field width = content (the owner's rule 2): a Betrag is about 12
					     figures wide, not the column. -->
					<div style:max-width="14rem">
						<FieldGroup label="Betrag" for="f-betrag" required hint="In Euro, ohne Vorzeichen." children={betrag} />
					</div>
				{/if}
				{#if parts.kategorie && parts.gate}
					<FieldGroup
						label="Kategorie"
						for="f-kategorie"
						required
						error="Wähl eine Kategorie, sie entscheidet über die Sphäre."
						children={kategorie}
					/>
				{:else if parts.kategorie}
					<!-- Without a gate the form is complete: the category is
					     chosen, so nothing on the page may read as missing. -->
					<FieldGroup label="Kategorie" for="f-kategorie-ok" required children={kategorieGewaehlt} />
				{/if}
				{#if parts.notiz}
					<FieldGroup label="Notiz" for="f-notiz" optional children={notiz} />
				{/if}
				{@render foot(parts)}
			</form>
		</PageShell>
	</div>
{/snippet}

<!-- After a refused submit: every field that is still
     empty turns red with its own sentence, and ONE list at the top of the
     form names them all as links, GOV.UK style. At the top it can never slide
     under the phone's fixed submit row, and it is read first. The submit row
     no longer shows the amber gate (it named one group of gaps while the list
     named three): it echoes the list's count in the list's critical Tone.
     The fields stay quiet; the list announces the refusal once. The bottom
     padding keeps the last field clear of the fixed row on a phone. -->
{#snippet refused()}
	<FieldMessagesProvider messages={fieldMessagesDe}>
		<div class="bg-wash pb-40 md:pb-0" style="--tabbar-h: 0px; --fab-overhang: 0px">
			<PageShell width="form">
				<PageHeader title="Neue Ausgabe" backHref="/app/ausgaben" backLabel="Ausgaben" meta={formMeta} />
				<form class="flex flex-col gap-4" novalidate onsubmit={(e) => e.preventDefault()}>
					<ErrorSummary items={REFUSED} />
					<FieldGroup label="Bezeichnung" for="f-bezeichnung-x" required error={REFUSED[0]?.message}>
						{#snippet children({ describedBy, invalid })}
							<Input id="f-bezeichnung-x" placeholder="Wofür war das Geld?" aria-describedby={describedBy} aria-invalid={invalid} />
						{/snippet}
					</FieldGroup>
					<div style:max-width="14rem">
						<FieldGroup label="Betrag" for="f-betrag-x" required error={REFUSED[1]?.message}>
							{#snippet children({ describedBy, invalid })}
								<AmountField id="f-betrag-x" name="betrag" type="ausgabe" sign="minus" aria-describedby={describedBy} aria-invalid={invalid} />
							{/snippet}
						</FieldGroup>
					</div>
					<FieldGroup label="Kategorie" for="f-kategorie-x" required error={REFUSED[2]?.message}>
						{#snippet children({ describedBy, invalid })}
							<Select id="f-kategorie-x" name="kategorie" required aria-describedby={describedBy} aria-invalid={invalid}>
								<option value="" disabled selected>Kategorie wählen</option>
								{#each AUSGABEN_KATEGORIEN.slice(0, 5) as k (k.name)}
									<option value={k.name}>{k.name}</option>
								{/each}
							</Select>
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Notiz" for="f-notiz-x" optional children={notiz} />
					<StickyActionBar desktop="static" class="flex flex-col gap-2 md:flex-row md:items-center">
						<div class="min-w-0 flex-1">
							<ErrorSummaryEcho count={REFUSED.length} />
						</div>
						{@render actions("Speichern")}
					</StickyActionBar>
				</form>
			</PageShell>
		</div>
	</FieldMessagesProvider>
{/snippet}

<!-- The long form: sections with a heading each, tight spacing inside a
     section and generous spacing between them, field widths from their
     content (PLZ 6ch, IBAN 34ch, a date its mask), one column on a phone
     and paired short fields from md. The submit row sticks to the bottom
     edge at every width, so it stays in reach on a long page. -->
{#snippet section(title: string, body: import("svelte").Snippet)}
	<fieldset class="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
		<legend class="mb-4 p-0 text-title-s font-semibold text-ink-900 text-balance">{title}</legend>
		{@render body()}
	</fieldset>
{/snippet}

{#snippet langformular()}
	<div class="bg-wash" style="--tabbar-h: 0px; --fab-overhang: 0px">
		<PageShell width="form">
			<PageHeader title="Neues Mitglied" backHref="/app/mitglieder" backLabel="Mitglieder" meta={langMeta} />
			<!-- row-gap inline: the 40px between sections is a story-only utility,
			     and the built Handbuch's Tailwind entry did not always carry
			     story-only utilities. -->
			<form class="flex flex-col" style:row-gap="2.5rem" novalidate onsubmit={(e) => e.preventDefault()}>
				{@render section("Person", personFields)}
				{@render section("Kontakt", kontaktFields)}
				{@render section("Adresse", adresseFields)}
				{@render section("Beitrag", beitragFields)}
				<!-- A sticky row, not the fixed StickyActionBar: it stays in the form
				     column at every width and floats just above the bottom edge
				     while the sections scroll under it. A surface of its own (the
				     card radius and the overlay elevation, exactly the column's
				     width): an earlier version drew a square slab 32px wider than the column
				     on the wash. In the app shell a phone's foot
				     also clears the tab bar; StickyActionBar owns that offset. -->
				<div
					data-slot="form-sticky-footer"
					class="sticky bottom-3 z-10 flex flex-col gap-2 rounded-surface border border-hairline bg-card p-3 shadow-elev-3 md:flex-row md:items-center"
				>
					<div class="min-w-0 flex-1">
						<FormGateLine ok={false} text="Fehlt noch: IBAN." />
					</div>
					{@render actions("Mitglied anlegen")}
				</div>
			</form>
		</PageShell>
	</div>
{/snippet}

{#snippet langMeta()}
	<span>Wird ab dem Eintritt beitragspflichtig</span>
{/snippet}

{#snippet personFields()}
	<div class="grid gap-4 md:grid-cols-2">
		<FieldGroup label="Vorname" for="l-vorname" required>
			{#snippet children({ describedBy, invalid })}
				<Input id="l-vorname" autocomplete="given-name" value="Marlene" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Nachname" for="l-nachname" required>
			{#snippet children({ describedBy, invalid })}
				<Input id="l-nachname" autocomplete="family-name" value="Haberl" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
	</div>
	<div class="w-56 max-w-full">
		<FieldGroup label="Geburtsdatum" for="l-geburt" optional hint="Nur für die Jugendbeiträge.">
			{#snippet children({ describedBy })}
				<DateField id="l-geburt" name="geburtsdatum" aria-describedby={describedBy} />
			{/snippet}
		</FieldGroup>
	</div>
{/snippet}

{#snippet kontaktFields()}
	<FieldGroup label="E-Mail" for="l-email" required hint="Dorthin geht die Beitragsrechnung.">
		{#snippet children({ describedBy, invalid })}
			<Input id="l-email" type="email" inputmode="email" autocomplete="email" value="marlene.haberl@beispiel.de" aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
	<div class="w-56 max-w-full">
		<FieldGroup label="Telefon" for="l-telefon" optional>
			{#snippet children({ describedBy })}
				<Input id="l-telefon" type="tel" inputmode="tel" autocomplete="tel" placeholder="z. B. 0171 2345678" aria-describedby={describedBy} />
			{/snippet}
		</FieldGroup>
	</div>
{/snippet}

{#snippet adresseFields()}
	<FieldGroup label="Straße und Hausnummer" for="l-strasse" required>
		{#snippet children({ describedBy, invalid })}
			<Input id="l-strasse" autocomplete="street-address" value="Lindwurmstraße 12" aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
	<div class="flex flex-wrap gap-4">
		<div style:width="7.5rem">
			<FieldGroup label="PLZ" for="l-plz" required>
				{#snippet children({ describedBy, invalid })}
					<Input id="l-plz" inputmode="numeric" autocomplete="postal-code" maxlength={5} value="80337" class="tabular-nums" aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		</div>
		<!-- min(12rem, 100%): at 200 % text a bare 12rem was 384px in a 358px
		     column and scrolled the page sideways. -->
		<div class="min-w-0 flex-1" style:min-width="min(12rem, 100%)">
			<FieldGroup label="Ort" for="l-ort" required>
				{#snippet children({ describedBy, invalid })}
					<Input id="l-ort" autocomplete="address-level2" value="München" aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	</div>
{/snippet}

{#snippet beitragFields()}
	<!-- A radiogroup is not a labelable element, so no FieldGroup `for`: the
	     visible word is the group's own name. -->
	<div class="flex flex-col gap-1.5">
		<span class="text-body font-medium text-ink-700" aria-hidden="true">Mitgliedsart</span>
		<SegmentedControl aria-label="Mitgliedsart" size="field" options={MITGLIEDSART} value="ordentlich" />
	</div>
	<div class="w-56 max-w-full">
		<FieldGroup label="Eintritt" for="l-eintritt" required>
			{#snippet children({ describedBy, invalid })}
				<DateField id="l-eintritt" name="eintritt" value="2026-10-01" aria-describedby={describedBy} aria-invalid={invalid} />
			{/snippet}
		</FieldGroup>
	</div>
	<div style:max-width="24rem">
		<FieldGroup label="IBAN" for="l-iban" required hint="Für den Beitragseinzug per SEPA-Lastschrift.">
			{#snippet children({ describedBy, invalid })}
				<Input
					id="l-iban"
					autocomplete="off"
					autocapitalize="characters"
					spellcheck={false}
					maxlength={42}
					placeholder="DE00 0000 0000 0000 0000 00"
					class="tabular-nums tracking-[0.04em]"
					aria-describedby={describedBy}
					aria-invalid={invalid}
				/>
			{/snippet}
		</FieldGroup>
	</div>
{/snippet}

{#snippet formMeta()}
	<span>Buchungsjahr 2026 · wird als Ausgabe gebucht</span>
{/snippet}

<Story name="Playground" exportName="Playground" parameters={{ layout: "fullscreen" }}>
	{#snippet template(args)}
		{@render formular((args as { parts: Parts }).parts ?? ALL, true)}
	{/snippet}
</Story>

<Story name="Composition" exportName="Compose" args={{ parts: { amount: true, kategorie: false, notiz: false, gate: false } }}>
	{#snippet template(args)}
		{@render formular((args as { parts: Parts }).parts ?? ALL)}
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
		if (!withGate?.querySelector('[role="status"][data-ok]')) throw new Error("the gate is missing on the open form");
		if (withoutGate?.querySelector('[role="status"][data-ok]')) throw new Error("the complete form still shows a gate");
		if (withoutGate?.querySelector('[aria-invalid="true"]')) throw new Error("the complete form still marks a field invalid");
		// Complete means filled: no required text field of the complete form is empty.
		const empty = [...(withoutGate?.querySelectorAll<HTMLInputElement>("input[type=text], input:not([type])") ?? [])].filter(
			(i) => i.closest('[data-slot="field-group"]') && i.value.trim() === ""
		);
		if (empty.length > 0) throw new Error(`the complete form shows ${empty.length} empty field(s)`);
		// With a gap open the CTA is pressable and goes to the gap instead of submitting.
		const cta = [...(withGate?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find((b) => b.textContent?.trim() === "Speichern");
		if (!cta || cta.disabled) throw new Error("the CTA beside an open gate must stay pressable");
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
			{@render formular(ALL)}
		</section>
		<section>
			<p class="text-meta text-ink-500 mb-2 px-4">
				Without a gate: a form that is missing nothing
			</p>
			{@render formular({ ...ALL, gate: false })}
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
		// The list leads the form, so a phone's fixed submit row cannot cover it.
		const firstField = canvasElement.querySelector('[data-slot="field-group"]');
		if (!firstField || !(summary.compareDocumentPosition(firstField) & Node.DOCUMENT_POSITION_FOLLOWING)) {
			throw new Error("the summary must come before the first field");
		}
		// One voice: the submit row echoes the list's count, and no amber gate disagrees with it.
		if (canvasElement.querySelector('[data-slot="form-gate-line"]')) throw new Error("a refused form still shows the amber gate");
		const echo = canvasElement.querySelector('[data-slot="error-summary-echo"]');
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

<Story name="Long form" exportName="LongForm" parameters={{ layout: "fullscreen" }}>
	{#snippet template()}
		{@render langformular()}
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render formular(ALL)}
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
	<div class="flex flex-col gap-3">
		<FormGateLine ok={false} text="Fehlt noch: Kategorie." />
		<div class="flex gap-2">
			<Button variant="ghost" size="cta" onclick={fn()}>Abbrechen</Button>
			<Button size="cta" gated onclick={fn()}>Speichern</Button>
		</div>
	</div>
{/snippet}

{#snippet dodontBad()}
	<div class="flex flex-col gap-3">
		<div class="flex gap-2">
			<Button variant="ghost" size="cta" onclick={fn()}>Abbrechen</Button>
			<Button size="cta" disabled>Speichern</Button>
		</div>
	</div>
{/snippet}
