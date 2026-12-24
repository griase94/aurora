<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import {
		ErrorSummary,
		ErrorSummaryEcho,
		FieldMessagesProvider,
		type ErrorSummaryItem,
	} from "./index.js";
	import { fieldMessagesDe } from "../../../locales/de/field-messages.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Input } from "../input/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	/** One refused Auslage, in the form's own words. */
	const ONE: ErrorSummaryItem[] = [
		{ key: "es-betrag", label: "Betrag", message: "Gib einen Betrag über 0,00 € ein.", target: "es-betrag" },
	];
	const EIGHT: ErrorSummaryItem[] = [
		{ key: "es-name", label: "Name", message: "Sag uns, wie du heißt.", target: "es-name" },
		{ key: "es-email", label: "E-Mail", message: "Gib deine E-Mail-Adresse ein, z. B. name@beispiel.de.", target: "es-email" },
		{ key: "es-iban", label: "IBAN", message: "Die IBAN stimmt so nicht, prüf die Ziffern noch mal.", target: "es-iban" },
		{ key: "es-was", label: "Was war’s", message: "Sag kurz, wofür das war, mindestens 3 Zeichen.", target: "es-was" },
		{ key: "es-betrag8", label: "Betrag", message: "Gib einen Betrag über 0,00 € ein.", target: "es-betrag8" },
		{ key: "es-datum", label: "Rechnungsdatum", message: "Gib das Datum vom Beleg ein, TT.MM.JJJJ.", target: "es-datum" },
		{ key: "es-beleg", label: "Beleg", message: "Häng einen Beleg an: PDF, Foto oder Screenshot.", target: "es-beleg" },
		{ key: "es-ds", label: "Datenschutzhinweis", message: "Bestätig bitte, dass du den Datenschutzhinweis gelesen hast.", target: "es-ds" },
	];
	const LONG: ErrorSummaryItem[] = [
		{
			key: "es-lang",
			label: "Auslage 2 · Begründung",
			message: "Schreib kurz, warum es keinen Beleg gibt, mindestens 5 Zeichen. Er wandert mit ins Prüf-Protokoll und der Vorstand liest ihn, bevor er freigibt.",
			target: "es-lang",
		},
		{ key: "es-lang-b", label: "Auslage 3 · Betrag", message: "Gib einen Betrag über 0,00 € ein.", target: "es-lang-b" },
	];

	const IMPORT_LINE = 'import { ErrorSummary, ErrorSummaryEcho } from "@aurora/svelte/field-messages";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"Every gap of a refused submit in one list of links at the top of the form, and its echo in the submit row.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/field-messages/ErrorSummary.svelte",
		anatomy: [
			{ n: 1, label: "Box: the critical tint and its edge, the octagon at the heading; a focus target (tabindex -1)", selector: '[data-slot="error-summary"]' },
			{ n: 2, label: "Row: one block link per gap, the field name in the critical ink and underlined, then its sentence in ink-700", selector: '[data-slot="error-summary-link"]' },
			{ n: 3, label: "Status line: always mounted, written once per refusal", selector: '[data-slot="error-summary-status"]' },
			{ n: 4, label: "Echo: the submit row's line, the same count in the same Tone", selector: '[data-slot="error-summary-echo"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves through the rows; each is a link.", provenBy: "Keyboard" },
			{ keys: "Enter on a row", effect: "Focuses the field and scrolls it to the centre (instantly under reduced motion).", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "Row (fine pointer)", classes: "block min-h-6 py-0.5, rows 4px apart", guard: "packages/svelte/src/lib/components/ui/field-messages/error-summary.test.ts" },
			{ size: "Row (coarse pointer)", classes: "pointer-coarse:min-h-11 pointer-coarse:py-3, a hairline of the box's edge between two rows", guard: "apps/docs/tests/kit/target-size.spec.ts" },
		],
		tokens: ["--sev-critical-tint", "--sev-critical-edge", "--sev-critical-on-tint", "--ink-700", "--ring"],
		related: ["Components/Fields/FieldGroup", "Components/Feedback/FormGateLine", "Patterns/Form"],
		guards: [
			"packages/svelte/src/lib/components/ui/field-messages/error-summary.test.ts",
		],
		knownIssues: [
			{
				date: "2026-10-27",
				kind: "note",
				what: "Only AuslagenForm and the Form pattern carry a summary today; the admin sheets still list their gaps in the gate line, planned with the admin forms.",
				where: "the reference app's expense claim form",
			},
		],
		history: [
			{
				date: "2026-10-27",
				ruling:
					"Rows are block links (one shape at every length), 44px under a coarse pointer, and the summary announces once per refusal through a status line instead of a live region around a live-derived list.",
			},
			{
				date: "2026-10-26",
				ruling:
					"The summary moves to the top of the form and the submit row echoes its count (ErrorSummaryEcho); fields inside a form with a summary stay quiet.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/ErrorSummary",
		component: ErrorSummary,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			items: { control: "object", description: "The gaps: key, label (the field's name on screen), message, target (an id or a selector)." },
			title: { control: "text", description: "Overrides the pack's summaryTitle(count)." },
			focusOnMount: { control: "boolean", description: "Take focus when rendered with items (a full-page post)." },
		},
		args: { items: EIGHT.slice(0, 3), focusOnMount: false },
	});
</script>

<!-- The fields the rows link to: a summary is only half the pattern. -->
{#snippet targets(items: ErrorSummaryItem[])}
	<div class="mt-4 grid gap-3 sm:grid-cols-2">
		{#each items as item (item.key)}
			<FieldGroup label={item.label} for={item.target} error={item.message}>
				{#snippet children({ describedBy, invalid })}
					<Input id={item.target} aria-describedby={describedBy} aria-invalid={invalid} />
				{/snippet}
			</FieldGroup>
		{/each}
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<FieldMessagesProvider messages={fieldMessagesDe}>
			<form class="w-full max-w-xl" novalidate onsubmit={(e) => e.preventDefault()}>
				<ErrorSummary {...args} />
				{@render targets(args.items ?? [])}
			</form>
		</FieldMessagesProvider>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<FieldMessagesProvider messages={fieldMessagesDe}>
					<div class="flex w-full max-w-xl flex-col gap-4">
						<ErrorSummary items={EIGHT.slice(0, 3)} />
						<ErrorSummaryEcho count={3} />
					</div>
				</FieldMessagesProvider>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<FieldMessagesProvider messages={fieldMessagesDe}>
					<div class="flex w-full max-w-xl flex-col gap-4">
						<ErrorSummary items={EIGHT.slice(0, 2)} />
						<ErrorSummaryEcho count={2} />
					</div>
				</FieldMessagesProvider>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- One gap, the public form's eight, a long sentence that wraps after
		     the name, and the echo in its two forms: a count, or a sentence of
		     the caller's own for a refusal the list cannot hold. -->
		<!-- Below sm each variant's name sits ABOVE its specimen: beside it, the name column squeezed the box to about 150px,
		     while in the form it always has the phone's full column. -->
		<FieldMessagesProvider messages={fieldMessagesDe}>
			<div class="max-sm:[&_table]:block max-sm:[&_tbody]:block max-sm:[&_tr]:flex max-sm:[&_tr]:flex-col max-sm:[&_tbody_th]:pb-1 max-sm:[&_td]:px-0 max-sm:[&_td]:pt-0">
			<VariantMatrix variants={["one gap", "eight gaps", "long sentence", "echo"]} sizes={[]}>
				{#snippet cell(v)}
					<div class="w-full min-w-0 sm:w-[min(30rem,calc(100vw-12rem))]">
						{#if v === "one gap"}
							<ErrorSummary items={ONE} />
						{:else if v === "eight gaps"}
							<ErrorSummary items={EIGHT} />
						{:else if v === "long sentence"}
							<ErrorSummary items={LONG} />
						{:else}
							<div class="flex flex-col gap-2">
								<ErrorSummaryEcho count={8} />
								<ErrorSummaryEcho text="Ein paar Angaben passen noch nicht – steht oben dran." />
							</div>
						{/if}
					</div>
				{/snippet}
			</VariantMatrix>
			</div>
		</FieldMessagesProvider>
	{/snippet}
</Story>

<Story
	name="States"
	exportName="States"
	tags={["!dev"]}
	play={async ({ canvasElement }) => {
		// The Focus cell must show the ring it names (the box is tabindex=-1, so the preview's forced focus skipped its rows).
		const cell = [...canvasElement.querySelectorAll("figure")].find((f) => f.querySelector("figcaption")?.textContent?.trim() === "Focus");
		const link = cell?.querySelector<HTMLElement>('[data-slot="error-summary-link"]');
		if (!link || getComputedStyle(link).outlineStyle === "none") throw new Error("the Focus specimen must ring its first row");
	}}
>
	{#snippet template()}
		<FieldMessagesProvider messages={fieldMessagesDe}>
			<StatesRow
				states={["ruhe", "hover", "fokus"]}
				rule="A row is a block link: the field name is underlined (2px under a pointer) and the whole row is the focus target."
				ruleSource="ui/field-messages/ErrorSummary.svelte"
			>
				{#snippet specimen(state)}
					<!-- The box is a focus target itself (tabindex=-1, for the jump),
					     and the preview's forced focus skips everything inside such
					     an element, so the Focus cell rings the first row the way Tab
					     reaches it: the row's own focus-ring, applied here. -->
					<div class={["w-72 max-w-full", state === "fokus" && "[&_li:first-child_a]:focus-ring"]}>
						<ErrorSummary items={ONE} />
					</div>
				{/snippet}
			</StatesRow>
		</FieldMessagesProvider>
	{/snippet}
</Story>

<!-- Before a refusal the summary is mounted and empty. In a form with a row
     gap (flex or grid) and in a plain block flow, the first field starts where
     it starts without one (field-states.spec.ts measures the pairs). -->
<Story name="Before a refusal" exportName="BeforeRefusal" tags={["!dev"]}>
	{#snippet template()}
		<figure class="m-0 max-w-3xl">
			<div class="grid grid-cols-2 items-start gap-6">
				{#each [["flex", "flex flex-col gap-4", "Name", "E-Mail"], ["grid", "grid gap-4", "IBAN", "Betrag"], ["block", "block", "Rechnungsdatum", "Kostenstelle"]] as [kind, layout, ...labels] (kind)}
					{#each [true, false] as summary, i (summary)}
						{@const id = `es-empty-${kind}-${summary}`}
						<div>
							<p class="mb-2 text-meta text-ink-500"><code>{kind}</code>, {summary ? "with" : "without"}</p>
							<form class={layout} data-testid="{kind}-{summary ? 'with' : 'without'}-summary" novalidate onsubmit={(e) => e.preventDefault()}>
								{#if summary}<ErrorSummary items={[]} />{/if}
								<FieldGroup label={labels[i] ?? ""} for={id}>
									{#snippet children({ describedBy })}
										<Input {id} aria-describedby={describedBy} />
									{/snippet}
								</FieldGroup>
							</form>
						</div>
					{/each}
				{/each}
			</div>
			<figcaption class="mt-4 text-meta text-pretty text-ink-500">
				Each pair is one form layout with an empty summary and without one: the first field starts at the same height.
			</figcaption>
		</figure>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const link = canvas.getByRole("link", { name: /Betrag/ });
		link.focus();
		await userEvent.keyboard("{Enter}");
		const field = canvas.getByRole("textbox", { name: "Betrag" });
		if (document.activeElement !== field) throw new Error("a row must put focus on its field");
	}}
>
	{#snippet template()}
		<FieldMessagesProvider messages={fieldMessagesDe}>
			<form class="w-full max-w-xl" novalidate onsubmit={(e) => e.preventDefault()}>
				<ErrorSummary items={ONE} />
				{@render targets(ONE)}
			</form>
		</FieldMessagesProvider>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<FieldMessagesProvider messages={fieldMessagesDe}>
			<DoDont
				goodWhy="Every gap at once, each under the name the form shows and with the way out: one submit round fixes the form."
				badWhy="A generic sentence names nothing and links nowhere; with gaps in three places it took three submit rounds to find them."
			>
				{#snippet good()}
					<div class="w-72 max-w-full"><ErrorSummary items={EIGHT.slice(2, 5)} /></div>
				{/snippet}
				{#snippet bad()}
					<p class="w-72 max-w-full rounded-control border border-severity-critical-edge bg-severity-critical-tint px-4 py-3 text-body text-severity-critical-on-tint">
						Bitte prüfe deine Eingaben.
					</p>
				{/snippet}
			</DoDont>
		</FieldMessagesProvider>
	{/snippet}
</Story>

<!-- One word of thirty letters as the heading, as a field's name and in its
     sentence. -->
<Story name="Long words" exportName="LongWords">
	{#snippet template()}
		<div class="w-full max-w-lg">
			<ErrorSummary
				title="Zuwendungsbestätigungsformular"
				items={[{ key: "a", label: "Zuwendungsbestätigungsformular", message: "Häng das Zuwendungsbestätigungsformular an.", target: "long-words-a" }]}
			/>
		</div>
	{/snippet}
</Story>
