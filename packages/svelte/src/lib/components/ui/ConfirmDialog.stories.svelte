<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, fn, waitFor } from "storybook/test";
	import ConfirmDialog from "./ConfirmDialog.svelte";
	import { Button } from "./button/index.js";
	import { FactsTable } from "./facts-table/index.js";
	import { formatMoney } from "./money/money.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import OverlayFrame from "./dialog/OverlayFrame.svelte";
	import { FRAMED } from "./overlay-motion/framed.js";

	const IMPORT_LINE = 'import { ConfirmDialog } from "@aurora/svelte/confirm-dialog";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"The one confirm: what happens, in one sentence, before anything happens, and the act as verb plus object.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/ConfirmDialog.svelte",
		anatomy: [
			{ n: 1, label: "The dialog: a Dialog of size md (lg with `wide`)", selector: '[data-testid="confirm-dialog"]' },
			{ n: 2, label: "The typed phrase, only with requireTyped", selector: '[data-testid="confirm-dialog-input"]' },
			{ n: 3, label: "The act: gated until the phrase matches", selector: '[data-testid="confirm-dialog-confirm"]' },
		],
		keymap: [
			{ keys: "Esc", effect: "Cancels; focus returns to the trigger.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "Reaches the gated act too, which then names what unlocks it.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "Buttons", classes: "md with 20px sides: Abbrechen ghost, the act critical or success", guard: "guardrails.test.ts" },
		],
		tokens: ["--sev-critical", "--sev-critical-tint", "--sev-critical-on-tint", "--sev-warn-tint", "--sev-warn-on-tint", "--sev-success-tint", "--sev-success-on-tint", "--c-off"],
		related: ["Patterns/Confirm", "Components/Overlays/Dialog", "Components/Actions/InlineConfirm"],
		guards: [
			"packages/svelte/src/lib/components/ui/guardrails.test.ts",
			"packages/svelte/src/lib/components/ui/confirm-dialog/confirm-dialog.test.ts",
		],
		knownIssues: [],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"confirmLabel is required (verb + object). requireTyped (typedConfirm aliases it) keeps the act gated, never disabled, until the phrase matches; „Zur Bestätigung eingeben“ / „Gib „X“ genau so ein.“ The variants are critical and success; on a phone the dialog docks.",
				ref: "ConfirmDialog.svelte",
			},
			{
				date: "2026-09-15",
				ruling: "The typed phrase fails closed: an empty phrase locks instead of removing the interlock.",
				ref: "ConfirmDialog.svelte",
			},
		],
	};

	const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
	const REFUSED = "The invoice was paid a minute ago. Reload the page to see it.";
	/** What the server answers when the act is confirmed. */
	const ANSWERS: Record<string, () => void | Promise<void | { error: string }>> = {
		"at once": () => {},
		"works after 1.5 s": () => later(1500),
		"refuses after 1.5 s": () => later(1500).then(() => ({ error: REFUSED })),
		"never answers": () => later(1500).then(() => Promise.reject(new Error("The request failed"))),
	};

	const { Story } = defineMeta({
		title: "Components/Overlays/ConfirmDialog",
		component: ConfirmDialog,
		tags: ["status:stable"],
		parameters: { kit },
	});
</script>

<script lang="ts">
	let playgroundOpen = $state(false);
	let keyboardOpen = $state(false);
	let failureOpen = $state(false);
	let attempts = 0;
	let typed = $state("");
</script>

{#snippet storno(to?: HTMLElement)}
	<ConfirmDialog
		open
		title="Beitrag stornieren?"
		subtitle="Anna Huber · Buchungsjahr 2026"
		consequence="Die Zahlung wird aus der EÜR genommen. Der Vorgang bleibt im Verlauf sichtbar."
		confirmLabel="Beitrag stornieren"
		onConfirm={fn()}
		portalProps={to ? { to } : undefined}
		contentProps={to ? FRAMED : undefined}
	/>
{/snippet}

<Story
	name="Playground"
	exportName="Playground"
	args={{ severity: "critical", answer: "works after 1.5 s" }}
	argTypes={{
		severity: { control: "inline-radio", options: ["critical", "warn"] },
		answer: { control: "select", options: Object.keys(ANSWERS), name: "The server" },
	}}
>
	{#snippet template(args)}
		<Button variant="critical-subtle" onclick={() => (playgroundOpen = true)}>Delete invoice…</Button>
		<ConfirmDialog
			bind:open={playgroundOpen}
			severity={args.severity as "critical" | "warn"}
			title="Delete invoice?"
			subtitle="INV-0042 · Alma Stone"
			consequence="The invoice and its file are gone for good. The number stays taken."
			confirmLabel="Delete invoice"
			onConfirm={ANSWERS[(args as unknown as { answer: string }).answer] ?? (() => {})}
		/>
	{/snippet}
</Story>

<!-- The first attempt is refused, the second works: the reason stays in the
     dialog, focus stays on the act, and the next press clears it. -->
<Story
	name="Failure"
	exportName="Failure"
	play={async ({ canvas, userEvent, step }) => {
		attempts = 0;
		await userEvent.click(canvas.getByRole("button", { name: "Delete invoice…" }));
		const act = await waitFor(() => {
			const a = document.querySelector<HTMLElement>('[data-testid="confirm-dialog-confirm"]');
			if (!a) throw new Error("ConfirmDialog did not open");
			return a;
		});
		await step("the server refuses: the dialog says why", async () => {
			await userEvent.click(act);
			const reason = await waitFor(() => {
				const r = document.querySelector<HTMLElement>('[data-testid="confirm-dialog-error"]');
				if (!r) throw new Error("No reason shown");
				return r;
			});
			await expect(reason).toHaveTextContent(REFUSED);
			await expect(act).toHaveFocus();
		});
	}}
>
	{#snippet template()}
		<Button variant="critical-subtle" onclick={() => (failureOpen = true)}>Delete invoice…</Button>
		<ConfirmDialog
			bind:open={failureOpen}
			title="Delete invoice?"
			consequence="The invoice and its file are gone for good. The number stays taken."
			confirmLabel="Delete invoice"
			onConfirm={() => later(300).then(() => (++attempts % 2 ? { error: REFUSED } : undefined))}
		/>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<!-- Framed and fitted: the frame is the surface's height plus the
				     scrim, so the whole confirm shows at every width. -->
				<OverlayFrame page fit height="12rem">
					{#snippet children(to)}{@render storno(to)}{/snippet}
				</OverlayFrame>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- Room for the pins, from the viewport, so 200 % text does not double it. -->
				<div class="px-[clamp(0.5rem,6vw,2.5rem)]"><OverlayFrame page fit height="27rem">
					{#snippet children(to)}
						<ConfirmDialog
							open
							title="Person pseudo&shy;nymi&shy;sieren?"
							subtitle="Unwiderruflich · Art. 17 DSGVO"
							consequence="Name, Anschrift, E-Mail und IBAN werden durch Platzhalter ersetzt."
							requireTyped="anna.huber@example.org"
							confirmLabel="Person pseudonymisieren"
							onConfirm={fn()}
							portalProps={{ to }}
							contentProps={FRAMED}
						/>
					{/snippet}
				</OverlayFrame></div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- Three answers to "how grave is it": a plain critical confirm, a warn whose
     act is still critical, and a good, final act (success). -->
<Story name="States" exportName="States">
	{#snippet template()}
		<div class="grid max-w-5xl gap-6 lg:grid-cols-2">
			<OverlayFrame page label="critical · cannot be undone" fit height="20rem">
				{#snippet children(to)}{@render storno(to)}{/snippet}
			</OverlayFrame>
			<OverlayFrame page label="warn · recoverable, still worth a beat" fit height="20rem">
				{#snippet children(to)}
					<ConfirmDialog
						open
						severity="warn"
						title="Überall abmelden?"
						consequence="Alle Geräte werden abgemeldet, auch dieses. Melde dich danach einfach neu an."
						confirmLabel="Alle Geräte abmelden"
						onConfirm={fn()}
						portalProps={{ to }}
						contentProps={FRAMED}
					/>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page label="success · good and final" fit height="20rem">
				{#snippet children(to)}
					<ConfirmDialog
						open
						severity="warn"
						confirmVariant="success"
						title="Rechnung als bezahlt markieren?"
						consequence="Die Rechnung RE-2026-031 gilt danach als beglichen und verschwindet aus den offenen Posten."
						confirmLabel="Als bezahlt markieren"
						onConfirm={fn()}
						portalProps={{ to }}
						contentProps={FRAMED}
					/>
				{/snippet}
			</OverlayFrame>
			<!-- `wide` because it carries the year's four figures, as the app's
			     Festschreibung does (jahresabschluss/+page.svelte). -->
			<OverlayFrame page label="requireTyped · gated until the phrase matches" fit height="28rem">
				{#snippet children(to)}
					<ConfirmDialog
						open
						wide
						title="Buchungsjahr 2025 festschreiben?"
						consequence="Danach lässt sich an den Buchungen des Jahres nichts mehr ändern (GoBD)."
						requireTyped="2025"
						bind:typedValue={typed}
						confirmLabel="2025 festschreiben"
						onConfirm={fn()}
						portalProps={{ to }}
						contentProps={FRAMED}
					>
						{#snippet content()}
							<FactsTable
								rows={[
									{ label: "Buchungen geschützt", value: "214", variant: "num" },
									{ label: "Einnahmen", value: formatMoney(1_842_350), variant: "amount", tone: "einnahme" },
									{ label: "Ausgaben", value: formatMoney(1_296_040), variant: "amount", tone: "ausgabe" },
									{ label: "Überschuss", value: formatMoney(546_310), variant: "amount" },
								]}
							/>
						{/snippet}
					</ConfirmDialog>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<!-- An act in flight, a safe way forward (`primary`), and the longest words of a
     title and an act. -->
<Story name="Pending and long words" exportName="PendingAndLongWords">
	{#snippet template()}
		<div lang="de" class="grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
			<OverlayFrame page label="pending · nothing dismisses it until the act ends" fit height="20rem">
				{#snippet children(to)}
					<ConfirmDialog
						open
						pending
						title="Beitrag stornieren?"
						subtitle="Anna Huber · Buchungsjahr 2026"
						consequence="Die Zahlung wird aus der EÜR genommen. Der Vorgang bleibt im Verlauf sichtbar."
						confirmLabel="Beitrag stornieren"
						onConfirm={fn()}
						portalProps={{ to }}
						contentProps={FRAMED}
					/>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page label="confirmVariant=&quot;primary&quot; · the safe way forward" fit height="20rem">
				{#snippet children(to)}
					<ConfirmDialog
						open
						severity="warn"
						confirmVariant="primary"
						title="Entwurf übernehmen?"
						consequence="Der Entwurf ersetzt die Angaben, die du gerade eingegeben hast."
						confirmLabel="Entwurf übernehmen"
						onConfirm={fn()}
						portalProps={{ to }}
						contentProps={FRAMED}
					/>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page label="A long title and a long act" fit height="20rem">
				{#snippet children(to)}
					<ConfirmDialog
						open
						title="Buchungsjahr 2025 unwiderruflich festschreiben?"
						consequence="Danach lässt sich an den Buchungen des Jahres nichts mehr ändern."
						confirmLabel="Buchungsjahr 2025 unwiderruflich festschreiben"
						onConfirm={fn()}
						portalProps={{ to }}
						contentProps={FRAMED}
					/>
				{/snippet}
			</OverlayFrame>
			<OverlayFrame page label="Two long words · the tinted act beside a button" fit height="20rem">
				{#snippet children(to)}
					<ConfirmDialog
						open
						severity="warn"
						title="Zahlungserinnerung an alle Mitglieder senden?"
						consequence="Drei Mitglieder haben den Beitrag für 2026 noch nicht überwiesen."
						confirmLabel="Zahlungserinnerung an alle Mitglieder senden"
						onConfirm={fn()}
						portalProps={{ to }}
						contentProps={FRAMED}
					/>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Festschreiben…" }));
		// Wait on the dialog itself, never on the clock: open, and its initial
		// focus landed inside (a loaded machine moves it a frame later).
		const dialog = await waitFor(
			() => {
				const d = document.querySelector<HTMLElement>('[data-testid="confirm-dialog"]');
				if (!d || d.getAttribute("data-state") !== "open") throw new Error("ConfirmDialog did not open");
				if (!d.contains(document.activeElement)) throw new Error("Initial focus is not inside the dialog");
				return d;
			},
			{ timeout: 2000 },
		);
		const act = await waitFor(() => {
			const a = dialog.querySelector<HTMLElement>('[data-testid="confirm-dialog-confirm"]');
			if (!a) throw new Error("The act is missing");
			return a;
		});
		if (act.getAttribute("aria-disabled") !== "true") throw new Error("The act is not gated");
		for (let i = 0; i < 4 && document.activeElement !== act; i++) {
			const from = document.activeElement;
			await userEvent.tab();
			await waitFor(() => {
				if (document.activeElement === from) throw new Error("Tab did not move focus");
			});
		}
		if (document.activeElement !== act) throw new Error("Tab did not reach the gated act");
		await userEvent.keyboard("{Escape}");
	}}
>
	{#snippet template()}
		<Button variant="critical-subtle" onclick={() => (keyboardOpen = true)}>Festschreiben…</Button>
		<ConfirmDialog
			bind:open={keyboardOpen}
			title="Buchungsjahr 2025 festschreiben?"
			consequence="Danach lässt sich an den Buchungen des Jahres nichts mehr ändern."
			requireTyped="2025"
			confirmLabel="2025 festschreiben"
			onConfirm={fn()}
		/>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The button names the act and its object; the sentence above says what is different afterwards."
			badWhy="„Bestätigen“ confirms nothing in particular, so the reader has to reconstruct what they agree to."
		>
			{#snippet good()}
				<div class="flex gap-2">
					<Button variant="ghost" size="cta">Abbrechen</Button>
					<Button variant="critical" size="cta">Mitglied löschen</Button>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex gap-2">
					<Button variant="ghost" size="cta">Nein</Button>
					<Button variant="critical" size="cta">Bestätigen</Button>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
