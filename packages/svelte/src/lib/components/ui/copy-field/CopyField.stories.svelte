<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { CopyField, CopyAnnouncer } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// Fabricated bank details — never fixtures, never a real IBAN.
	// The fields of the Werkstatt card (the reference app's payout card,
	// there as `display="icon"` beside a table value), as chips: a field name where the
	// bank form has one, the human-readable value where the value IS the label
	// (grouped IBAN, amount), and always the machine form on the clipboard.
	const FIELDS = [
		{ field: "empfaenger", label: "Empfängername", value: "Julia Brenner" },
		{ field: "iban", label: "DE02 7001 0080 0001 2345 67", value: "DE02700100800001234567" },
		{ field: "betrag", label: "48,60", value: "48,60" },
		{ field: "verwendungszweck", label: "Verwendungszweck", value: "Erstattung AUS-2026-0031" },
	];

	const IMPORT_LINE = 'import { CopyField, CopyAnnouncer } from "@aurora/svelte/copy-field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "Carry one value into the bank form with one click — and say so out loud.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/copy-field/CopyField.svelte",
		anatomy: [],
		keymap: [
			{ keys: "Tab", effect: "Reaches each field in the bank form's order.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Copies. Native button semantics.", provenBy: "Keyboard" },
		],
		canon: [{ size: "single", classes: "h-11 rounded-control border border-field-edge px-3 text-body", guard: "—" }],
		tokens: ["--field-edge", "--field-edge-hover", "--card", "--ink-700", "--ink-900", "--ink-500", "--ink-300", "--sev-success", "--sev-success-text", "--ring"],
		related: ["Components/Status & identity/IdChip", "Components/Fields/Input", "Components/Feedback/Toast"],
		guards: ["packages/svelte/src/lib/components/ui/copy-field/CopyAnnouncer.test.ts"],
		knownIssues: [
			{
				kind: "note",
				date: "2026-09-15",
				what: "No data-slot on the button (only the copied label has one), so the anatomy is described in prose; the only hooks are the testids copy-{field} and copy-{field}-disabled. (Corrected 2026-09-29: this entry used to say there was no render test — a render test in the consuming app renders CopyField itself in five cases: value not label, onCopied, disabled copies nothing, the disabled name, onError.)",
				where: "packages/svelte/src/lib/components/ui/copy-field/CopyField.svelte:117-119",
			},
			{
				date: "2026-09-15",
				what: "navigator.clipboard needs a secure context. When the write fails, onError fires — whether anything visible follows is the page's decision, not the component's. The reference app's transfers page turns it into the toast „Kopieren fehlgeschlagen“; the dev gallery passes no onError and stays silent.",
				where: "packages/svelte/src/lib/components/ui/copy-field/CopyField.svelte:90-99",
			},
		],
		history: [
			{
				date: "2026-08-05",
				ruling:
					"EXTRACTED from the Überweisungs-Werkstatt rather than rebuilt: the ~1.2 s morph, the reserved icon slot and the „{Label} kopieren“ name had already been earned there. The announcement moved out into a sibling CopyAnnouncer.",
			},
			{
				date: "2026-08-14",
				ruling:
					"Both glyphs now live in the slot at once and cross-fade (0.6 / 2px / 180ms) instead of an {#if} swap that popped; the check turns severity-success instead of type-einnahme.",
			},
			{
				date: "2026-10-27",
				ruling:
					"CopyField joins the field family (flat 44px, control radius, field edge with a hover step), and the copied state is the spec's: the check and „Kopiert“ for 1.6 s, the label swapped in place.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Actions/CopyField",
		component: CopyField,
		tags: ["status:gap"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			value: { control: "text" },
			disabled: { control: "boolean", description: "Nothing to copy — renders the gap, not a hole." },
			copied: { control: "boolean", description: "Bindable: the copied state (check and „Kopiert“). A click holds it for 1.6 s; a caller that sets it holds it." },
		},
		args: { label: "DE02 7001 0080 0001 2345 67", value: "DE02700100800001234567", field: "iban", disabled: false },
	});
</script>

<script lang="ts">
	// The page owns ONE announcer and hands its `announce` to every field. That
	// split is the component's contract, so the story models it literally.
	let announcer = $state<CopyAnnouncer | undefined>();
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<CopyField {...args} />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex flex-wrap items-center gap-2">
					<CopyAnnouncer bind:this={announcer} />
					{#each FIELDS as f (f.field)}
						<CopyField {...f} onCopied={(l, button) => announcer?.announce(l, button)} />
					{/each}
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-3 text-[13px] text-ink-700">
			<div class="flex flex-wrap items-center gap-2">
				<CopyAnnouncer bind:this={announcer} />
				<CopyField field="iban" label="DE02 7001 0080 0001 2345 67" value="DE02700100800001234567" onCopied={(l, button) => announcer?.announce(l, button)} />
			</div>
			<p>
				A button with a reserved icon slot and a label cell that holds the label and „Kopiert“ at once. The
				<strong>announcement lives outside</strong>: one
				<strong>CopyAnnouncer</strong> live region per page, fed by every field through
				<strong>onCopied</strong>. The button has no data-slot: its hooks are the testids
				<strong>copy-{"{field}"}</strong> and <strong>copy-{"{field}"}-disabled</strong>, and only the
				copied label carries <strong>data-slot="copy-field-copied"</strong>.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- Below sm each row's name sits ABOVE its specimen, as on the
		     SegmentedControl and Tabs pages: beside it, the name column left the
		     IBAN 190px of a phone and broke it onto two lines. -->
		<div class="max-sm:[&_table]:block max-sm:[&_tbody]:block max-sm:[&_tr]:flex max-sm:[&_tr]:flex-col max-sm:[&_tbody_th]:pb-1 max-sm:[&_td]:px-0 max-sm:[&_td]:pt-0">
			<VariantMatrix variants={["available", "nothing to copy", "icon", "icon, nothing to copy"]} sizes={[]}>
				{#snippet cell(v)}
					{@const icon = v.startsWith("icon")}
					{@const available = v === "available" || v === "icon"}
					<!-- `icon`: the glyph alone, for a row that already shows the value
					     and its name (the Werkstatt's bank-form table). -->
					<CopyField
						field="iban"
						display={icon ? "icon" : "chip"}
						label={icon ? "IBAN" : available ? "DE02 7001 0080 0001 2345 67" : "IBAN fehlt"}
						value={available ? "DE02700100800001234567" : ""}
						disabled={!available}
					/>
				{/snippet}
			</VariantMatrix>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus", "gesperrt", "kopiert"]}
			rule={"Hover steps the field edge one token; after a copy the check and „Kopiert“ hold for 1.6 s. Glyphs and labels share one cell each and cross-fade (opacity, scale, 2px blur, 150ms): an `{#if}` swap would pop, and the button would change width."}
			ruleSource="CopyField.svelte"
		>
			{#snippet specimen(state)}
				<!-- Copied is a component state, not a pseudo-class, so it is held
				     through the bindable prop rather than a forced state. The same
				     label as Rest: the button keeps its width while „Kopiert“ shows. -->
				<CopyField field={state === "kopiert" ? "iban-kopiert" : "iban"} label={state === "gesperrt" ? "IBAN fehlt" : "DE02 7001 0080 0001 2345 67"} value={state === "gesperrt" ? "" : "DE02700100800001234567"} disabled={state === "gesperrt"} copied={state === "kopiert"} />
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const first = canvas.getByTestId("copy-empfaenger");
	await userEvent.tab();
	if (document.activeElement !== first) {
		throw new Error("Tab must reach the first field in bank-form order");
	}
	// The clipboard itself is not asserted: Storybook's iframe may not be a
	// secure context, and a failing write is a documented path (onError), not a
	// broken story. What IS the contract here is the tab order.
	await userEvent.tab();
	if (document.activeElement !== canvas.getByTestId("copy-iban")) {
		throw new Error("The second Tab must reach IBAN — the order is the bank form's");
	}
}}>
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-2">
			<CopyAnnouncer bind:this={announcer} />
			{#each FIELDS as f (f.field)}
				<CopyField {...f} onCopied={(l, button) => announcer?.announce(l, button)} />
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="One live region for the whole page. Every field reports through onCopied; the announcer says it once and then clears itself."
			badWhy="One region per field. Screen readers ignore N live regions or read them over each other — which is exactly why the announcer is a sibling and not built in."
		>
			{#snippet good()}
				<div class="flex flex-wrap items-center gap-2">
					<CopyAnnouncer bind:this={announcer} />
					<CopyField field="iban" label="DE02 7001 0080 0001 2345 67" value="DE02700100800001234567" onCopied={(l, button) => announcer?.announce(l, button)} />
					<CopyField field="betrag" label="48,60" value="48,60" onCopied={(l, button) => announcer?.announce(l, button)} />
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex flex-wrap items-center gap-2">
					<span class="inline-flex items-center gap-2">
						<CopyField field="iban" label="DE02 7001 0080 0001 2345 67" value="DE02700100800001234567" />
						<span aria-live="polite" class="sr-only">DE02 7001 0080 0001 2345 67 kopiert</span>
					</span>
					<span class="inline-flex items-center gap-2">
						<CopyField field="betrag" label="48,60" value="48,60" />
						<span aria-live="polite" class="sr-only">48,60 kopiert</span>
					</span>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-56 max-w-full flex-col items-start gap-2">
			<CopyAnnouncer bind:this={announcer} />
			<CopyField
				field="long-iban"
				label="DE02 7001 0080 0001 2345 67"
				value="DE02700100800001234567"
				onCopied={(l, button) => announcer?.announce(l, button)}
			/>
			<CopyField
				field="long-token"
				label="A7K2M9QX4T1BZ8RN5CJW3HYP6DLF0VSEG2U8N4KQ7WJ5RC1MZP9XHB3TY6FD"
				value="A7K2M9QX4T1BZ8RN5CJW3HYP6DLF0VSEG2U8N4KQ7WJ5RC1MZP9XHB3TY6FD"
				onCopied={(l, button) => announcer?.announce(l, button)}
			/>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-wrap items-center gap-2">
			<CopyAnnouncer bind:this={announcer} />
			<CopyField
				field="rtl-reference"
				label="مرجع الدفع"
				value="B-2026-014"
				onCopied={(l, button) => announcer?.announce(l, button)}
			/>
		</div>
	{/snippet}
</Story>
