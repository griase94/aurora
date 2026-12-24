<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import FormFooter from "./FormFooter.svelte";
	import GapsDemo from "./FormFooterGaps.demo.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { FieldGroup } from "./field-group/index.js";
	import { Input } from "./input/index.js";
	import { Select } from "./select/index.js";
	import { Button } from "./button/index.js";

	type Layout = "inline" | "stack" | "stack-reverse";

	// One id per rendered specimen: a docs page renders the form several times.
	let idSeq = 0;
	const nextId = () => `ff-betrag-${++idSeq}`;

	const IMPORT_LINE = 'import { FormFooter } from "@aurora/svelte/form-footer";';

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui",
		importLine: IMPORT_LINE,
		"status": "stable",
		"purpose": "A form's submit with its guardrail: says what is still missing, keeps the submit gated and jumps to the first gap.",
		"lineage": "kit-original",
		"source": "packages/svelte/src/lib/components/ui/FormFooter.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "The footer",
				"selector": "[data-testid=\"form-footer\"]"
			},
			{
				"n": 2,
				"label": "„Fehlt noch“: the live list of gaps",
				"selector": "[data-testid=\"form-footer-missing\"]"
			}
		],
		"keymap": [
			{
				"keys": "Enter on the gated submit",
				"effect": "Moves focus to the first missing field instead of submitting.",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "submit",
				"classes": "Button size=\"cta\"",
				"guard": "guardrails.test.ts"
			}
		],
		"tokens": [
			"--sev-critical-tint",
			"--sev-critical-on-tint",
			"--sev-critical-edge",
			"--sev-warn-tint",
			"--sev-warn-on-tint",
			"--sev-warn-edge",
			"--kb-inset"
		],
		"related": [
			"Components/Page frames/StickyActionBar",
			"Components/Feedback/FormGateLine",
			"Components/Actions/Button"
		],
		"guards": [
			"packages/svelte/src/lib/components/ui/guardrails.test.ts",
			"packages/svelte/src/lib/components/ui/FormFooter.gaps.test.ts"
		],
		"knownIssues": [],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "The submit is gated (never a 70 % fill) while fields are missing; the error box takes the tone's tint, on-tint and edge instead of alpha fills; the sticky footer rides on the keyboard and rises only while the form continues under it.",
				"ref": "FormFooter.svelte"
			}
		]
	};

	const { Story } = defineMeta({
		title: "Components/Page frames/FormFooter",
		component: FormFooter,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			layout: { control: "inline-radio", options: ["inline", "stack", "stack-reverse"] },
			submitWidth: { control: "inline-radio", options: ["fill", "label"] },
			missing: { control: "object" },
			submitting: { control: "boolean" },
			sticky: { control: "boolean" },
			withSecondary: { control: "boolean", description: "Playground only: a secondary action before the submit." },
			secondary: { control: false },
			nonFieldError: { control: false },
			messages: { control: false },
		},
		args: { withSecondary: true },
	});
</script>

{#snippet cancel()}<Button type="button" variant="outline" size="cta">Abbrechen</Button>{/snippet}
{#snippet discard()}<Button type="button" variant="outline" size="cta">Entwurf verwerfen</Button>{/snippet}
{#snippet form(missing: string[] = [], err?: { severity: "warn" | "critical"; message: string }, layout?: Layout, fill = false, flags: { submitting?: boolean; sticky?: boolean } = {})}
	{@const id = nextId()}
	<form class={["flex flex-col gap-3", !fill && "max-w-md"]} onsubmit={(e) => e.preventDefault()}>
		<!-- A filled Betrag unless it is one of the gaps, so „Complete“ and the
		     server errors show a form that really is complete. -->
		<FieldGroup label="Betrag" for={id}>
			{#snippet children({ describedBy })}
				<!-- Both fields fill a narrow form, by the form's own width, so a 390px
				     frame on a wide page shows what a phone shows. -->
				<div class="@container">
					<Input
						{id}
						class="w-full tabular-nums @min-[40.0625rem]:w-40"
						inputmode="decimal"
						value={missing.includes("Betrag") ? "" : "12,50 €"}
						aria-describedby={describedBy}
						data-missing={missing.includes("Betrag") ? "true" : undefined}
					/>
				</div>
			{/snippet}
		</FieldGroup>
		<!-- The second named gap is a real field too, so every name in
		     „Fehlt noch“ points at something on screen. -->
		<FieldGroup label="Kategorie" for="{id}-kategorie">
			{#snippet children({ describedBy })}
				<!-- The width goes on a wrapper: Select's class reaches the inner
				     <select>, while its chevron sits in Select's own full-width box. -->
				<div class="@container">
					<div class="w-full @min-[40.0625rem]:w-64">
						<Select
							id="{id}-kategorie"
							value={missing.includes("Kategorie") ? "" : "buero"}
							aria-describedby={describedBy}
							data-missing={missing.includes("Kategorie") ? "true" : undefined}
						>
							<option value="" disabled>Kategorie wählen</option>
							<option value="buero">Bürobedarf</option>
							<option value="reise">Reisekosten</option>
						</Select>
					</div>
				</div>
			{/snippet}
		</FieldGroup>
		{#if layout}
			<FormFooter {missing} nonFieldError={err} submitLabel="Ausgabe speichern" {layout} secondary={cancel} {...flags} />
		{:else}
			<FormFooter {missing} nonFieldError={err} submitLabel="Ausgabe speichern" {...flags} />
		{/if}
	</form>
{/snippet}
<!-- A sticky footer in a padded scroller, without and with a fixed bar at
     the scroller's bottom edge. `transform` makes each frame the containing
     block of its bar (position: fixed), so the bar docks to that frame and
     not to the page. The bar frame pads its scroller by the bar (56px) plus
     24px of room, as an app shell pads its main on phones. -->
{#snippet stickyFrame(bar: boolean, second?: "short" | "long")}
	{@const id = nextId()}
	<div
		class="relative h-80 overflow-hidden rounded-md border border-hairline"
		style="transform: translateZ(0)"
		data-testid={second === "long" ? "sticky-frame-long" : second ? "sticky-frame-secondary" : bar ? "sticky-frame-bar" : "sticky-frame"}
	>
		<div class={["h-full overflow-y-auto px-4 pt-4", bar ? "pb-20" : "pb-6"]} data-testid="sticky-scroller">
			<form class="flex flex-col gap-3" onsubmit={(e) => e.preventDefault()}>
				{#each ["Betrag", "Kategorie", "Datum", "Konto", "Beleg", "Notiz"] as label, i (label)}
					<FieldGroup {label} for="{id}-{i}">
						{#snippet children({ describedBy })}
							<Input id="{id}-{i}" aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
				{/each}
				{#if second === "long"}
					<FormFooter sticky submitLabel="Ausgabe speichern und schließen" secondary={discard} />
				{:else if second}
					<FormFooter sticky submitLabel="Speichern" secondary={cancel} />
				{:else}
					<FormFooter sticky submitLabel="Speichern" />
				{/if}
			</form>
		</div>
		{#if bar}
			<div class="fixed inset-x-0 bottom-0 h-14 border-t border-hairline bg-card" aria-hidden="true" data-testid="sticky-tab-bar"></div>
		{/if}
	</div>
{/snippet}
{#snippet overview()}{@render form(["Betrag", "Kategorie"])}{/snippet}
{#snippet anatomy()}{@render form(["Betrag", "Kategorie"])}{/snippet}
{#snippet dodont()}
	<DoDont
		goodWhy="The submit stays reachable and says nothing is broken; the line above names what is missing."
		badWhy="A disabled submit with no word: the person cannot tab to it and never learns why nothing happens."
	>
		{#snippet good()}<span class="text-body text-ink-700">Fehlt noch: Betrag, Kategorie · [Ausgabe speichern] (gated)</span>{/snippet}
		{#snippet bad()}<span class="text-body text-ink-700">[Speichern] (disabled, no reason)</span>{/snippet}
	</DoDont>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}{@render form(args.missing ?? ["Betrag"], undefined, args.withSecondary === false ? undefined : (args.layout ?? (args.sticky ? "inline" : "stack")), false, { submitting: args.submitting, sticky: args.sticky })}{/snippet}
</Story>

<!-- A secondary action before the submit, at the four widths the footer is
     checked at. The frames keep their real widths (scrolling inside this
     block on a phone), so the footer answers to its own width, not the
     window's. Switch `layout` in the controls to compare the three. -->
<Story name="Widths" exportName="Widths">
	{#snippet template(args)}
		<div class="flex max-w-full flex-col gap-6 overflow-x-auto p-1">
			{#each [320, 390, 768, 1280] as w (w)}
				<figure class="m-0 flex flex-col gap-2" style="width: {w}px">
					<figcaption class="text-meta text-ink-500">{w}px · layout {args.layout ?? "stack"}</figcaption>
					<div class="rounded-surface border border-hairline bg-card p-4" data-testid="widths-frame">
						{@render form(["Betrag"], undefined, args.layout ?? "stack", true)}
					</div>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-5xl gap-8 md:grid-cols-2">
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">Gaps open: gated, names them</figcaption>{@render form(["Betrag", "Kategorie"])}</figure>
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">Complete</figcaption>{@render form()}</figure>
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">A conflict the server reported (warn)</figcaption>{@render form([], { severity: "warn", message: "Jemand hat diese Ausgabe gerade geändert. Lade die Seite neu und versuch es noch mal." })}</figure>
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">A failure (critical)</figcaption>{@render form([], { severity: "critical", message: "Speichern hat nicht geklappt. Prüf deine Verbindung." })}</figure>
		</div>
	{/snippet}
</Story>

<!-- One button and no way out beside it: in a column of fields it ends on their
     line, as on a phone. In a wider footer it stands at the end. -->
<Story name="One button" exportName="OneButton" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-full flex-col gap-8 overflow-x-auto p-1">
			{#each [{ w: 320 }, { w: 640 }, { w: 640, submitWidth: "label" as const }, { w: 860 }] as { w, submitWidth } (`${w} ${submitWidth}`)}
				<figure class="m-0 flex flex-col gap-2" style="width: {w}px" data-testid="one-button-{w}{submitWidth ? `-${submitWidth}` : ''}">
					<figcaption class="text-meta text-ink-500">{w}px{submitWidth ? ` · submitWidth ${submitWidth}` : ""}</figcaption>
					<form class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
						<FieldGroup label="Bezeichnung" for="one-{w}{submitWidth}">
							{#snippet children({ describedBy })}<Input id="one-{w}{submitWidth}" value="Saatgut" aria-describedby={describedBy} />{/snippet}
						</FieldGroup>
						<FormFooter missing={["Betrag"]} submitLabel="Ausgabe speichern" {submitWidth} />
					</form>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const submit = canvas.getByRole("button", { name: "Ausgabe speichern" });
		submit.focus();
		await userEvent.keyboard("{Enter}");
		if (document.activeElement?.tagName !== "INPUT") throw new Error("Focus did not jump to the gap");
	}}
>
	{#snippet template()}{@render form(["Betrag"])}{/snippet}
</Story>

<!-- An amount, a plain input, a date, an IBAN and a checkbox: a press leads to the first one. -->
<Story name="Gaps of every kind" exportName="GapsOfEveryKind" tags={["!dev"]}>
	{#snippet template()}<GapsDemo />{/snippet}
</Story>

<Story name="Sticky" exportName="Sticky" tags={["!dev"]}>
	{#snippet template()}
		<div class="grid max-w-3xl gap-8 md:grid-cols-2">
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">No bar: flush on the scroller's edge</figcaption>{@render stickyFrame(false)}</figure>
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">A fixed bar: down onto the bar</figcaption>{@render stickyFrame(true)}</figure>
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">With a secondary: side by side</figcaption>{@render stickyFrame(false, "short")}</figure>
			<figure class="m-0 flex flex-col gap-2"><figcaption class="text-meta text-ink-500">Labels too long for one line: each fills its own</figcaption>{@render stickyFrame(false, "long")}</figure>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render overview()}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}{@render anatomy()}{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}{@render dodont()}{/snippet}
</Story>
