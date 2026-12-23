<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn } from "storybook/test";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import ConfirmDialog from "../../../../../../packages/svelte/src/lib/components/ui/ConfirmDialog.svelte";
	import InlineConfirm from "../../../../../../packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.svelte";
	import { Button } from "@aurora/svelte/button";
	import { FactsTable } from "@aurora/svelte/facts-table";
	import { formatMoney } from "../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
	import { Toaster, undoToast } from "@aurora/svelte/toast";
	import OverlayFrame from "../../../../../../packages/svelte/src/lib/components/ui/dialog/OverlayFrame.svelte";
	import { FRAMED } from "../../../../../../packages/svelte/src/lib/components/ui/overlay-motion/framed.js";

	/**
	 * `consequence` is deliberately NOT a toggle: the component requires it, and
	 * a dialog without one is the Don't below, not a variant.
	 */
	interface Parts {
		facts: boolean;
		typed: boolean;
	}

	const ALL: Parts = { facts: true, typed: true };

	const IMPORT_LINE = "The parts: ConfirmDialog · InlineConfirm · undoToast · FactsTable · Button (critical)";

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"Confirming: the consequence in plain words, the act as a verb on the button, and a typed phrase only where nothing can be undone.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/Confirm.stories.svelte",
		anatomy: [
			{ n: 1, label: "The dialog — title, subtitle, consequence, content, two buttons", selector: '[data-testid="confirm-dialog"]' },
			{ n: 2, label: "The subtitle — what the act applies to, as half a line under the title", selector: '[data-testid="confirm-dialog-subtitle"]' },
			{ n: 3, label: "The act — the verb, on the one button that carries it", selector: '[data-testid="confirm-dialog-confirm"]' },
		],
		keymap: [
			{ keys: "Escape", effect: "Cancels and returns focus to the trigger.", provenBy: "States" },
		],
		canon: [
			{ size: "Buttons", classes: "Button md with 20px sides: Abbrechen as ghost, the act as critical or success (ConfirmDialog footer)", guard: "tests/unit/control-height-canon.test.ts" },
		],
		tokens: ["--sev-critical", "--sev-critical-tint", "--sev-critical-on-tint", "--sev-warn-tint", "--sev-warn-on-tint", "--card"],
		related: ["ConfirmDialog", "InlineConfirm", "RowActionsMenu", "FactsTable"],
		guards: ["packages/svelte/src/lib/components/ui/guardrails.test.ts"],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"confirmLabel is required (verb + object); the typed phrase moved to requireTyped and gates the confirm (focusable, announced) instead of disabling it; on phones the dialog docks to the bottom edge. Undo-instead-of-confirm joins the pattern.",
				ref: "ConfirmDialog requireTyped, Button gated",
			},
			{
				date: "2026-09-15",
				ruling:
					"The typed phrase fails CLOSED: an empty phrase locks instead of making the interlock disappear. Only a missing typedConfirm means „no interlock“.",
				ref: "ConfirmDialog matched (fail closed)",
			},
			{
				date: "2026-09-15",
				ruling:
					"An action that does not exist for this row is not offered — no greyed-out item, no inline reason. The one exception is an action that exists but is locked for now (Festschreibung, the year-close lock): it stays visible and disabled.",
				ref: "packages/svelte/src/lib/components/ui/entity-row/RowActionsMenu.svelte:61-67",
			},
		],
		knownIssues: [],
	};


	const { Story } = defineMeta({
		// The title becomes the story id (`patterns-confirm--docs`); the page's own
		// heading comes from the Header block.
		title: "Patterns/Confirm",
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			parts: {
				control: "object",
				description: "Which parts the Festschreibung confirm carries: the year's facts, the typed year.",
			},
		},
		args: { parts: ALL },
	});
</script>

{#snippet facts()}
	<FactsTable
		rows={[
			{ label: "Mitglied", value: "Anna Huber" },
			{ label: "Betrag", value: formatMoney(6_900), variant: "amount", tone: "einnahme" },
			{ label: "Gebucht am", value: "15.03.2026", variant: "date" },
		]}
	/>
{/snippet}

{#snippet yearFacts()}
	<FactsTable
		rows={[
			{ label: "Buchungen", value: "214", variant: "num" },
			{ label: "Einnahmen", value: formatMoney(1_842_350), variant: "amount", tone: "einnahme" },
			{ label: "Ausgaben", value: formatMoney(1_296_040), variant: "amount" },
		]}
	/>
{/snippet}

<!-- Every dialog on this page opens inside an OverlayFrame (portalled into it,
     FRAMED content props), so it never covers the docs page, traps its focus
     or locks its scroll; `fit` grows the frame to the dialog at every width. -->
{#snippet storno(withFacts: boolean, to: HTMLElement)}
	<ConfirmDialog
		open
		title="Beitrag stornieren?"
		subtitle={withFacts ? "Buchungsjahr 2026" : "Anna Huber · Buchungsjahr 2026"}
		consequence="Die Zahlung wird aus der EÜR genommen. Der Vorgang bleibt im Verlauf sichtbar."
		severity="critical"
		confirmLabel="Beitrag stornieren"
		content={withFacts ? facts : undefined}
		onConfirm={fn()}
		portalProps={{ to }}
		contentProps={FRAMED}
	/>
{/snippet}

<!-- The typed phrase belongs to irreversible bulk acts: the Festschreibung
     seals a whole Buchungsjahr. -->
{#snippet festschreibung(parts: Parts, to: HTMLElement)}
	<ConfirmDialog
		open
		wide
		title="Buchungsjahr 2025 festschreiben?"
		consequence="Danach lässt sich an den Buchungen des Jahres nichts mehr ändern (GoBD)."
		severity="critical"
		requireTyped={parts.typed ? "2025" : undefined}
		confirmLabel="2025 festschreiben"
		content={parts.facts ? yearFacts : undefined}
		onConfirm={fn()}
		portalProps={{ to }}
		contentProps={FRAMED}
	/>
{/snippet}

{#snippet pseudonymise(to: HTMLElement)}
	<ConfirmDialog
		open
		wide
		title="Person pseudo&shy;nymi&shy;sieren?"
		subtitle="Unwiderruflich · Art. 17 DSGVO"
		consequence="Name, Anschrift, E-Mail und IBAN werden durch Platzhalter ersetzt. Buchungen bleiben für die Aufbewahrungsfrist erhalten, sind aber keiner Person mehr zuzuordnen."
		severity="critical"
		requireTyped="anna.huber@example.org"
		confirmLabel="Person pseudonymisieren"
		onConfirm={fn()}
		portalProps={{ to }}
		contentProps={FRAMED}
	/>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<OverlayFrame fit height="16rem">
			{#snippet children(to)}{@render festschreibung((args as { parts: Parts }).parts ?? ALL, to)}{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<Story name="Composition" exportName="Compose" args={{ parts: { facts: true, typed: true } }}>
	{#snippet template(args)}
		<OverlayFrame fit height="16rem">
			{#snippet children(to)}{@render festschreibung((args as { parts: Parts }).parts ?? ALL, to)}{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<!-- Irreversible and about a person's data (DSGVO): the typed confirm. The act
     stays gated until the address is typed exactly. -->
<Story name="Typed (DSGVO)" exportName="Typed">
	{#snippet template()}
		<OverlayFrame fit height="16rem">
			{#snippet children(to)}{@render pseudonymise(to)}{/snippet}
		</OverlayFrame>
	{/snippet}
</Story>

<!-- Reversible: no dialog at all. The act happens at once and a toast offers
     „Rückgängig“ for eight seconds. -->
<Story tags={["!dev"]} name="Undo instead of confirm" exportName="UndoInstead">
	{#snippet template()}
		<div class="flex max-w-md flex-col gap-3">
			<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-surface bg-card p-4 shadow-elev-1">
				<div class="flex min-w-0 flex-col">
					<span class="text-lead font-medium text-ink-900 [overflow-wrap:break-word]">Beleg_Getränke_März.pdf</span>
					<span class="text-meta text-ink-500">Auslage AUS-2026-014 · 2,1 MB</span>
				</div>
				<Button
					variant="secondary"
					size="sm"
					onclick={() =>
						undoToast("Beleg in den Papierkorb gelegt", {
							description: "Er bleibt 30 Tage im Papierkorb.",
							onUndo: () => {},
							undoneMessage: "Beleg ist wieder da",
						})}
				>
					Entfernen
				</Button>
			</div>
			<Toaster />
		</div>
	{/snippet}
</Story>

<!-- The three weights side by side: confirm in place (it can be undone), the
     dialog (it cannot), and the typed interlock (a whole year at once). -->
<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 lg:grid-cols-2">
			<figure class="m-0 flex min-w-0 flex-col gap-2 lg:col-span-2">
				<figcaption class="text-meta text-ink-500">In the row: it can be undone, so no dialog</figcaption>
				<div class="flex max-w-md flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-surface bg-card p-4 shadow-elev-1">
					<div class="flex min-w-0 flex-col">
						<span class="text-body font-semibold text-ink-900">Anna Huber · Beitrag 2026</span>
						<span class="text-meta text-ink-500 tabular-nums">Befreit seit 01.03.</span>
					</div>
					<!-- A trailing row action stays at the row end when the row wraps. -->
					<div class="ms-auto"><InlineConfirm data-testid="inline-confirm" label="Befreiung aufheben" confirmLabel="Wirklich aufheben?" onConfirm={fn()} /></div>
				</div>
			</figure>
			<OverlayFrame fit height="16rem" label="In a dialog: it cannot be undone, with consequence and facts">
				{#snippet children(to)}{@render storno(true, to)}{/snippet}
			</OverlayFrame>
			<OverlayFrame fit height="16rem" label="With a typed phrase: a whole Buchungsjahr at once">
				{#snippet children(to)}{@render festschreibung({ facts: false, typed: true }, to)}{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<OverlayFrame fit height="12rem">
					{#snippet children(to)}{@render storno(true, to)}{/snippet}
				</OverlayFrame>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The button carries the act as a verb, and the sentence above it says what is different afterwards."
			badWhy="„OK“ confirms nothing in particular, and without a consequence sentence the reader confirms something they had to piece together themselves."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<div class="max-w-sm rounded-surface bg-card p-4 shadow-elev-1">
		<p class="text-sm font-semibold text-ink-900">Beitrag stornieren?</p>
		<p class="mt-1 text-xs text-ink-500">
			Die Zahlung wird aus der EÜR genommen. Der Vorgang bleibt im Verlauf sichtbar.
		</p>
		<div class="mt-4 flex gap-2">
			<Button variant="ghost" size="md" onclick={fn()}>Abbrechen</Button>
			<Button variant="primary" tone="critical" size="md" onclick={fn()}>Beitrag stornieren</Button>
		</div>
	</div>
{/snippet}

{#snippet dodontBad()}
	<div class="max-w-sm rounded-surface bg-card p-4 shadow-elev-1">
		<p class="text-sm font-semibold text-ink-900">Sind Sie sicher?</p>
		<div class="mt-4 flex gap-2">
			<Button variant="ghost" size="md" onclick={fn()}>Abbrechen</Button>
			<Button variant="primary" tone="critical" size="md" onclick={fn()}>OK</Button>
		</div>
	</div>
{/snippet}
