<script module lang="ts">
	import { SMART_NATIVE_ARG_TYPES } from "./story-args.js";
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor } from "storybook/test";
	import type { KitParameters } from "$kit/kit-parameters";
	import type { Component } from "svelte";
	import { SmartField, type SmartFieldProps } from "./index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { Button } from "../button/index.js";
	import { memberNoMask, validateMemberNo } from "./demo-masks.js";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// Every specimen renders twice (Light and Dark) on one document, so each
	// field takes its own id.
	let seq = 0;
	function nextId(): string {
		seq += 1;
		return `smartfield-specimen-${seq}`;
	}
	import Demo from "./SmartField.demo.svelte";
	import SmartStill from "./SmartStill.svelte";
	import GeneralDemo from "./SmartField.general.demo.svelte";

	const IMPORT_LINE = 'import { SmartField } from "@aurora/svelte/smart-field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		usagePlanned: "every smart input is built on it, and a consuming app's forms take them on once it adopts the smart engine.",
		status: "unverified",
		purpose:
			"The shell every smart input is built from: structure forms itself, the caret never jumps, impossible characters are refused with a small gesture, the value loads up and blooms when it is right.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/smart-field/SmartField.svelte",
		anatomy: [
			{ n: 1, label: "Shell (FIELD_SHELL_CLASS)", selector: '[data-slot="smart-shell"]' },
			{ n: 2, label: "Lead affix (refusal tint)", selector: '[data-slot="smart-lead"]' },
			{ n: 3, label: "Input (native caret) and its value", selector: ".smart-overlay > .smart-sizer" },
			{ n: 4, label: "Status: ring, check, ?, spinner", selector: '[data-slot="smart-status"]' },
			{ n: 5, label: "The one line (FieldGroup)", selector: "[data-smart-line] .smart-line-text > span" },
		],
		keymap: [
			{ keys: "0–9", effect: "Goes in; groups of four form by themselves; the caret stays after it.", provenBy: "Structure" },
			{ keys: "A–Z", effect: "Refused: the value stays, the affix tints, the glyph pops; again within 2 s it wiggles.", provenBy: "Refusal" },
			{ keys: "Backspace (after a group space)", effect: "Deletes the digit before the space, never gets stuck.", provenBy: "Structure" },
			{ keys: "⌘Z / Ctrl+Z · ⌘⇧Z / Ctrl+Shift+Z", effect: "Undo / redo in steps (typing coalesces; a suggestion is one step).", provenBy: "Structure" },
			{ keys: "→ / End (at the end)", effect: "Accepts the ghost completion. Tab never does: Tab always leaves the field.", provenBy: "HoldBeforeBloom" },
			{ keys: "Enter in the form", effect: "The guard blocks an incomplete value and focuses it; a confident suggestion stops once.", provenBy: "SoftStop" },
		],
		canon: [
			{ size: "default", classes: "FIELD_SHELL_CLASS: h-11 min-h-11 (flat 44, the field canon)", guard: "packages/svelte/src/lib/components/ui/field-class/field-class.test.ts" },
			{ size: "pair", classes: "smart-field.css [data-size=pair]: 56px, value at the field's type", guard: "packages/svelte/src/lib/components/ui/smart-field/smart-field-tokens.test.ts" },
			{ size: "hero", classes: "smart-field.css [data-size=hero]: 56px (the hero shell's height), value at text-title", guard: "packages/svelte/src/lib/components/ui/smart-field/smart-field-tokens.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--ring", "--primary-text", "--ink-500", "--placeholder", "--sev-success-text", "--sev-success-tint", "--sev-critical-accent", "--sev-critical-text", "--sev-warn-text", "--sev-warn-accent", "--dur-fast", "--ease-out"],
		related: ["Components/Fields/FieldGroup", "Components/Actions/Button", "Components/Fields/Input"],
		guards: [
			"packages/svelte/src/lib/components/ui/smart-field/edit-model.test.ts",
			"packages/svelte/src/lib/components/ui/smart-field/timing.test.ts",
			"packages/svelte/src/lib/components/ui/smart-field/SmartField.test.ts",
		],
		knownIssues: [],
		history: [
			{
				date: "2026-09-29",
				ruling:
					"Foundation built to the smart-field spec with the recommended option of every decision as default: refusal C (pop, wiggle on repeat), charge C (Button charge + ring per field), completion B (spring settle; since the second design pass the one completion moment, `in-place`), timing A (pause or leave). The alternatives are props.",
				ref: "The field rulings of 08.10",
			},
			{
				date: "2026-10-29",
				ruling:
					"Lands in Aurora on main's field grammar: FIELD_SHELL_CLASS (field edge, hover step, focus-ring outline, read-only edge, disabled well), FieldGroup's meta line, and the shown-problem look (`PROBLEM_LOOK`). The motion runs on the ladder (--dur-instant to --dur-overlay, --ease-out, --ease-spring); only the refusal pop (420ms) and the wiggle (560ms) keep their own authored gestures.",
			},
		],
	};

	// The Playground's bound Button takes `chargeMoment`; it rides along in the
	// args (Storybook's types only know SmartField's props).
	const PLAYGROUND_BUTTON_ARG_TYPES = {
		chargeMoment: { control: "inline-radio", options: ["in-place", "fly"], description: "The bound Button's completion moment (a Button prop; motion only).", table: { defaultValue: { summary: '"in-place"' } } },
	} as unknown as Record<string, never>;
	const PLAYGROUND_BUTTON_ARGS = { chargeMoment: "in-place" } as unknown as Record<string, never>;

	const { Story } = defineMeta({
		title: "Components/Fields/SmartField",
		// German forms, German plays: the file's specimens are the reference
		// app's configuration, so they pin the language toolbar to German
		// (preview.ts). The Playground and the English story speak the kit's
		// English.
		globals: { locale: "de" },
		// SmartField exports its instance API (focus, replace, say …), which
		// defineMeta's Component type does not model; the props are what the
		// controls need.
		component: SmartField as unknown as Component<SmartFieldProps>,
		tags: ["status:unverified"],
		parameters: { kit, controls: { include: ["size", "refusal", "fieldCharge", "ringAtRest", "chargeMoment", "disabled", "readonly"] } },
		argTypes: {
			size: { control: "inline-radio", options: ["default", "pair", "hero"], description: "`default` 44px; `pair` and `hero` 56px (pair: each half of the two-field row of a range, hero: one value at text-title).", table: { defaultValue: { summary: '"default"' } } },
			refusal: { control: "inline-radio", options: ["escalate", "pop", "tint"], description: "How the field says no: `tint`, `pop`, or `escalate` (pop, then a wiggle on a repeat).", table: { defaultValue: { summary: '"escalate"' } } },
			fieldCharge: { control: "inline-radio", options: ["ring", "edge", "ring+edge", "none"], description: "The field's own charge drawing.", table: { defaultValue: { summary: '"ring"' } } },
			problemLook: { control: "inline-radio", options: ["red", "amber"], description: "How a shown problem looks. Default red.", table: { defaultValue: { summary: "PROBLEM_LOOK" } } },
			disabled: { control: "boolean" },
			readonly: { control: "boolean" },
			ringAtRest: { control: "boolean", description: "Keep the ring at rest with the product `chargeOf` (the Playground passes the honest progress).", table: { defaultValue: { summary: "false" } } },
			mask: { control: false, table: { defaultValue: { summary: "plainMask" } } },
			value: { table: { defaultValue: { summary: '""' } } },
			validate: { control: false },
			...SMART_NATIVE_ARG_TYPES,
			// The Playground's Button prop, not a SmartField one.
			...PLAYGROUND_BUTTON_ARG_TYPES,
		},
		args: { id: "smartfield-playground", name: "mitgliedsnummer", size: "default", refusal: "escalate", fieldCharge: "ring", problemLook: "red", ringAtRest: false, ...PLAYGROUND_BUTTON_ARGS, disabled: false, readonly: false, numeric: true, mask: memberNoMask, validate: validateMemberNo },
	});

	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
	const shell = (root: HTMLElement, id: string) =>
		root.querySelector<HTMLElement>(`[data-slot="smart-shell"][data-smart-for="${id}"]`)!;
	const lineOf = (root: HTMLElement, id: string) =>
		root.querySelector<HTMLElement>(`[data-smart-line][data-smart-for="${id}"]`)!;
</script>

<Story
	name="Structure"
	exportName="Structure"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Mitgliedsnummer/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("202607");
		await expect(input.value).toBe("2026 07");
		await expect(input.selectionStart).toBe(7);
		// Backspace right after the group space deletes the 6, not the space.
		input.setSelectionRange(5, 5);
		await userEvent.keyboard("{Backspace}");
		await expect(input.value).toBe("2020 7");
		await expect(input.selectionStart).toBe(3);
		// Undo brings the 6 back in one step.
		await userEvent.keyboard("{Control>}z{/Control}");
		await expect(input.value).toBe("2026 07");
		await expect(lineOf(canvasElement, "demo-member").textContent).toContain("noch 2 Ziffern");
	}}
>
	{#snippet template()}<Demo show="closed" />{/snippet}
</Story>

<Story
	name="Refusal"
	exportName="Refusal"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Mitgliedsnummer/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("2026O");
		await expect(input.value).toBe("2026");
		// „passt nicht" is glued with a no-break space, so it never splits.
		await expect(lineOf(canvasElement, "demo-member").textContent).toMatch(/passt\snicht/);
		await expect(canvasElement.querySelector('[data-slot="smart-lead"]')?.hasAttribute("data-refusing")).toBe(true);
		await userEvent.keyboard("O");
		const pops = canvasElement.querySelectorAll('[data-slot="smart-pop"]');
		await expect(pops[pops.length - 1]?.hasAttribute("data-shake")).toBe(true);
	}}
>
	{#snippet template()}<Demo show="closed" />{/snippet}
</Story>

<Story
	name="Refusal · A tint only"
	exportName="RefusalTint"
	tags={["!dev"]}
>
	{#snippet template()}<Demo show="closed" refusal="tint" />{/snippet}
</Story>

<Story
	name="Refusal · B pop"
	exportName="RefusalPop"
	tags={["!dev"]}
>
	{#snippet template()}<Demo show="closed" refusal="pop" />{/snippet}
</Story>

<Story
	name="Charge and bloom"
	exportName="ChargeBloom"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Mitgliedsnummer/) as HTMLInputElement;
		const button = canvas.getByRole("button", { name: /Ausweis prüfen/ });
		await expect(button.getAttribute("data-charge")).toBe("charging");
		await userEvent.click(input);
		await userEvent.keyboard("20260718");
		await waitFor(() => expect(button.getAttribute("data-charge")).toBe("full"));
		await expect(shell(canvasElement, "demo-member").querySelector('[data-slot="smart-status"]')?.getAttribute("data-s")).toBe("check");
		await expect(lineOf(canvasElement, "demo-member").textContent).toContain("Marlene Haberl");
	}}
>
	{#snippet template()}<Demo show="closed" />{/snippet}
</Story>

<Story
	name="Check digit drains"
	exportName="Drain"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Mitgliedsnummer/) as HTMLInputElement;
		const button = canvas.getByRole("button", { name: /Ausweis prüfen/ });
		await userEvent.click(input);
		await userEvent.keyboard("20260717");
		const statusOf = () => shell(canvasElement, "demo-member").querySelector('[data-slot="smart-status"]')?.getAttribute("data-s");
		// A complete but wrong number drains: no check, never a countdown, and
		// the button's charge does not fill.
		await expect(statusOf()).not.toBe("check");
		await expect(button.getAttribute("data-charge")).not.toBe("full");
		// At rest (900 ms) a failed check digit is definitive: the problem shows
		// and the field is invalid, red with the alert inside.
		await waitFor(() => expect(lineOf(canvasElement, "demo-member").textContent).toMatch(/Prüfziffer passt\snicht/), { timeout: 2000 });
		await expect(shell(canvasElement, "demo-member").getAttribute("data-tone")).toBe("critical");
		await expect(input.getAttribute("aria-invalid")).toBe("true");
		await expect(statusOf()).toBe("alert");
	}}
>
	{#snippet template()}<Demo show="closed" />{/snippet}
</Story>

<Story name="Charge · field edge (D)" exportName="ChargeEdge" tags={["!dev"]}>
	{#snippet template()}<Demo show="closed" fieldCharge="edge" />{/snippet}
</Story>

<Story name="Completion · fly" exportName="CompletionFly" tags={["!dev"]}>
	{#snippet template()}<Demo show="closed" chargeMoment="fly" />{/snippet}
</Story>

<Story
	name="Hold before bloom"
	exportName="HoldBeforeBloom"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Lieblingsfarbe/) as HTMLInputElement;
		const status = () => shell(canvasElement, "demo-colour").querySelector('[data-slot="smart-status"]')?.getAttribute("data-s");
		await userEvent.click(input);
		// Typed by hand, an open value never blooms mid-typing: the check waits for the pause.
		await userEvent.keyboard("Blau");
		await expect(status()).not.toBe("check");
		await waitFor(() => expect(status()).toBe("check"), { timeout: 2000 });
		// Taking the ghost is a decision, not typing: it counts as rest and blooms at once.
		await userEvent.clear(input);
		await userEvent.keyboard("Tü");
		await expect(canvasElement.querySelector('[data-slot="smart-ghost"]')?.textContent).toBe("rkis");
		await userEvent.keyboard("{ArrowRight}");
		await expect(input.value).toBe("Türkis");
		await waitFor(() => expect(status()).toBe("check"), { timeout: 300 });
	}}
>
	{#snippet template()}<Demo show="open" />{/snippet}
</Story>

<Story tags={["!dev"]}
	name="Suggestion and soft stop"
	exportName="SoftStop"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Lieblingsfarbe/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("Gürn");
		const chip = await waitFor(() => canvas.getByRole("button", { name: "Ändern in Grün" }), { timeout: 2000 });
		await expect(chip).toBeTruthy();
		// The first submit stops once and keeps the person in the field; Tab
		// reaches the suggestion.
		await userEvent.click(canvas.getByRole("button", { name: "Speichern" }));
		await expect(canvas.getByTestId("demo-saved").textContent).toBe("");
		await waitFor(() => expect(document.activeElement).toBe(input));
		await userEvent.tab();
		await expect(document.activeElement?.getAttribute("aria-label")).toBe("Ändern in Grün");
		await userEvent.keyboard("{Enter}");
		await expect(input.value).toBe("Grün");
		await expect(document.activeElement).toBe(input);
		await waitFor(() => expect(lineOf(canvasElement, "demo-colour").textContent).toContain("Rückgängig"));
		// The stop was about „Gürn": with the value taken, the action is plain „Speichern" again.
		await waitFor(() => expect(canvas.getByRole("button", { name: "Speichern" })).toBeTruthy());
		// The payload goes through the form's formdata event (no hidden input).
		const fd = new FormData(input.form!);
		await expect(fd.get("colour")).toBe("Grün");
		await sleep(10);
	}}
>
	{#snippet template()}<Demo show="open" />{/snippet}
</Story>

<Story
	name="Submit guard"
	exportName="Guard"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Mitgliedsnummer/) as HTMLInputElement;
		await userEvent.click(canvas.getByRole("button", { name: /Ausweis prüfen/ }));
		await expect(document.activeElement).toBe(input);
		await expect(input.getAttribute("aria-invalid")).toBe("true");
		await expect(lineOf(canvasElement, "demo-member").textContent).toContain("Das brauchen wir noch.");
		await expect(canvasElement.querySelector("[role=alert]")).toBe(null);
		await userEvent.keyboard("20260718");
		// requestSubmit, not user-event's {Enter}: user-event fakes implicit
		// submission in JS, which proves nothing about the browser's own Enter
		// (Chromium once cancelled it). The real Enter was proven in a real
		// browser before the landing (Enter blocked, Enter submits).
		input.form!.requestSubmit();
		await waitFor(() => expect(canvas.getByTestId("demo-submitted").textContent).toBe("Gesendet: 20260718"));
	}}
>
	{#snippet template()}<Demo show="closed" />{/snippet}
</Story>

<Story name="Timing · leave only" exportName="TimingLeave" tags={["!dev"]}>
	{#snippet template()}<Demo show="closed" problemAtRest={false} />{/snippet}
</Story>

<Story name="States sheet" exportName="StatesSheet">
	{#snippet template()}<Demo show="states" />{/snippet}
</Story>

<Story
	name="Smart states"
	exportName="Moments"
	parameters={{ docs: { description: { story: "Stills of what a person sees while typing: each field acts focused (or was left) and holds its moment, so the page needs no play function." } } }}
>
	{#snippet template()}<Demo show="moments" />{/snippet}
</Story>

<Story tags={["!dev"]}
	name="General field (validate only)"
	exportName="GeneralField"
	parameters={{ docs: { description: { story: "No Mask: `validate` and `refuse` on a SmartField give the ring, the check, the refusal and the line; `<Button chargeFor=\"gen-code\">` charges from it by id. Below, a plain kit Input with `{@attach refusal(rule)}`." } } }}
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Gutscheincode/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("12x");
		await expect(input.value).toBe("12");
		await waitFor(() => expect(lineOf(canvasElement, "gen-code").textContent).toContain("Gutscheincodes haben nur Ziffern."));
		await userEvent.keyboard("3456");
		const btn = canvas.getByRole("button", { name: "Einlösen" });
		await waitFor(() => expect(btn.getAttribute("data-charge")).toBe("full"));
		const member = canvas.getByLabelText(/Mitgliedsnummer/) as HTMLInputElement;
		await userEvent.click(member);
		await userEvent.keyboard("7a");
		await expect(member.value).toBe("7");
		await waitFor(() => expect(canvasElement.querySelector("#gen-member-hint")?.textContent).toContain("Hier gehen nur Ziffern."));
	}}
>
	{#snippet template()}<GeneralDemo />{/snippet}
</Story>

<Story name="Charge · ring and edge" exportName="ChargeRingEdge" tags={["!dev"]}>
	{#snippet template()}<Demo show="closed" fieldCharge="ring+edge" />{/snippet}
</Story>

<!-- ── The Handbuch page's specimen stories (13-chapter contract, ComponentPage.template.md) ── -->

<Story name="Playground" exportName="Playground" globals={{ locale: "en" }}>
	{#snippet template(args)}
		{@const { chargeMoment, ...fieldArgs } = args as typeof args & { chargeMoment?: "in-place" | "fly" }}
		<form class="grid w-[22.5rem] max-w-full gap-4" onsubmit={(e) => e.preventDefault()}>
			<FieldGroup label="Member number" for="smartfield-playground" hint="Eight digits, as on the card.">
				{#snippet children({ describedBy, invalid })}
					<SmartField {...fieldArgs} id="smartfield-playground" chargeOf={fieldArgs.ringAtRest ? (st) => st.progress : undefined} {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<Button type="submit" size="cta" class="w-full" chargeFor="smartfield-playground" {chargeMoment}>Check card</Button>
		</form>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<!-- The first view holds the payoff: the last digit typed, the ring
				     bloomed into the check, the line naming who was found. -->
				<SmartStill type="20260718" frozen={false} class="w-[22.5rem] max-w-full">
					<div lang="de">
						<FieldGroup label="Mitgliedsnummer" for="smartfield-stage" hint="Acht Ziffern, wie auf dem Ausweis.">
							{#snippet children({ describedBy, invalid })}
								<SmartField id="smartfield-stage" name="smartfield" lead="M-" mask={memberNoMask} validate={validateMemberNo} numeric {describedBy} {invalid} />
							{/snippet}
						</FieldGroup>
					</div>
				</SmartStill>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- Mid-typing, so every part is drawn: the lead, the ring, the countdown line. -->
				<SmartStill type="2026" class="w-[22.5rem] max-w-full pt-7 pb-3 pl-10 pr-10">
					<div lang="de">
						<!-- The label row keeps 10px more room in this still only, so the pins
						     stand between it and the focus ring, never on the label. -->
						<FieldGroup label="Mitgliedsnummer" for="smartfield-anatomy" hint="Acht Ziffern, wie auf dem Ausweis." class="[&_label]:mb-2.5">
							{#snippet children({ describedBy, invalid })}
								<SmartField id="smartfield-anatomy" name="smartfield" lead="M-" mask={memberNoMask} validate={validateMemberNo} numeric {describedBy} {invalid} />
							{/snippet}
						</FieldGroup>
					</div>
				</SmartStill>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["default", "pair", "hero"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				<div lang="de" style:width="min(22rem, 100vw - 5rem)">
					<FieldGroup label="Mitgliedsnummer" for={id}>
						{#snippet children({ describedBy, invalid })}
							<SmartField {id} name="smartfield" size={v as "default" | "pair" | "hero"} value="20260718" mask={memberNoMask} validate={validateMemberNo} numeric {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="State matrix" exportName="StateMatrix" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow captionFirst
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="FIELD_SHELL_CLASS speaks FIELD_SURFACE's grammar on the shell: the field edge with its hover step, the `focus-ring` outline while the input has focus, the critical edge and the alert in the status slot for the server's word, read-only in the same box with a quiet edge and a lock, disabled in the well. A problem the field finds itself takes the `PROBLEM_LOOK`."
			ruleSource="ui/field-class/index.ts"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div lang="de" class="w-[22.5rem] max-w-full">
					<FieldGroup
						label="Mitgliedsnummer"
						for={id}
						hint={invalid ? undefined : "Acht Ziffern, wie auf dem Ausweis."}
						error={invalid ? "Diese Nummer ist schon vergeben." : undefined}
					>
						{#snippet children({ describedBy, invalid: inv })}
							<SmartField
								{id}
								name="smartfield"
								value={state === "ruhe" || state === "hover" ? undefined : "20260718"} mask={memberNoMask} validate={validateMemberNo} numeric
								disabled={state === "gesperrt"}
								readonly={state === "lesen"}
								{describedBy}
								invalid={inv}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div lang="de" class="form-rows flex w-[17rem] max-w-full flex-col">
			<FieldGroup label="Mitgliedsnummer" for="{ctx.id}-ok">
				{#snippet children({ describedBy, invalid })}
					<SmartField
						id="{ctx.id}-ok"
						name="bestaetigt"
						value="20260718"
						mask={memberNoMask}
						validate={(raw) => ({
							verdict: "valid",
							progress: 1,
							canonical: raw,
							parsed: raw,
							confirmation: "Gefunden: Marlene Haberl, Mitglied seit März 2019, Beitrag bezahlt",
						})}
						numeric
						{describedBy}
						{invalid}
					/>
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Mitgliedsnummer der Vertretung" for="{ctx.id}-error" error="Diese Nummer ist schon für ein anderes Mitglied im Verein vergeben.">
				{#snippet children({ describedBy, invalid })}
					<SmartField id="{ctx.id}-error" name="vergeben" value="20260718" mask={memberNoMask} validate={validateMemberNo} numeric {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A product writes its rule once (a Mask, or only validate and refuse); the shell gives every field the same structure, refusal, timing, ring and line."
			badWhy="A field that builds its own ring and its own error line drifts from every other field: another timing, another tone, another place for the sentence."
		>
			{#snippet good()}
				<div lang="de" class="w-[22.5rem] max-w-full">
					<FieldGroup label="Mitgliedsnummer" for="smartfield-good">
						{#snippet children({ describedBy, invalid })}
							<SmartField id="smartfield-good" name="mitgliedsnummer" mask={memberNoMask} validate={validateMemberNo} value="20260718" numeric {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div lang="de" class="w-[22.5rem] max-w-full">
					<FieldGroup label="Mitgliedsnummer" for="smartfield-bad">
						{#snippet children({ describedBy })}
							<div class="relative">
								<input
									id="smartfield-bad"
									value="2026071"
									aria-describedby={describedBy}
									class="h-11 w-full rounded-control border-2 border-severity-critical-accent bg-card px-3 text-base md:pointer-fine:text-lead"
								/>
							</div>
						{/snippet}
					</FieldGroup>
					<p class="mt-1 text-xs font-semibold text-severity-critical-text">FEHLER: Ungültige Eingabe!</p>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
