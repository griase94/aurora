<script module lang="ts">
	import { SMART_NATIVE_ARG_TYPES } from "../smart-field/story-args.js";
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor } from "storybook/test";
	import type { KitParameters } from "$kit/kit-parameters";
	import { IbanField, IbanText } from "./index.js";
	import { FieldGroup } from "../field-group/index.js";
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
		return `ibanfield-specimen-${seq}`;
	}
	import Demo from "./IbanField.demo.svelte";
	import SmartStill from "../smart-field/SmartStill.svelte";
	import SmartMoment from "../smart-field/SmartMoment.svelte";
	import type { IbanDoubtCharge, IbanRestFit } from "./index.js";
	import { Button } from "../button/index.js";
	import { demoResolveBank } from "./demo-banks.js";

	/**
	 * The iban-rest options for the Decided options strip: each on the
	 * IBAN that shows its difference: a French one,
	 * where B shows it whole and A fades it, and the Maltese one, where B
	 * reaches its 13px floor and only C shows it whole.
	 */
	const REST_OPTIONS: { fit: IbanRestFit; iban: "france" | "malta"; t: string; h: string }[] = [
		{ fit: "fit", iban: "france", t: "A long IBAN at rest: steps down (default)", h: "A French IBAN (27) in a 19.5rem field steps down until it shows whole." },
		{ fit: "fade", iban: "france", t: "A long IBAN at rest: fades", h: "The same IBAN keeps 16px; its tail fades under the edge." },
		{ fit: "fit", iban: "malta", t: "The longest at rest: steps down (default)", h: "Malta (31): at the 13px floor a 16rem field is still too narrow, so its tail fades." },
		{ fit: "wrap", iban: "malta", t: "The longest at rest: two rows", h: "Too wide at 13px, so two rows at its own size." },
	];
	/** The action beside a value with a question. */
	const DOUBT_OPTIONS: { look: IbanDoubtCharge; t: string; h: string }[] = [
		{ look: "hold", t: "A value with a question: the action holds (default)", h: "A wash held just short of full until the question is answered." },
		{ look: "full", t: "A value with a question: the action completes", h: "DoubtCharge=\"full\": the doubt lives in the field's „?“ only." },
		{ look: "drain", t: "A value with a question: the action drains", h: "DoubtCharge=\"drain\": the action takes the gated look." },
	];
	import { DEMO_IBANS } from "./demo-banks.js";
	import { loadIbanRegistry } from "./iban.js";

	const IMPORT_LINE = 'import { IbanField } from "@aurora/svelte/iban-field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The IBAN field: Germany is assumed but never imposed, groups of four form by themselves, a character that can never stand at its place is refused with the reason, the bank recognises itself, and a wrong IBAN is caught without ever guessing a different account.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/iban-field/IbanField.svelte",
		anatomy: [
			{ n: 1, label: "Shell (SmartField)", selector: '[data-slot="smart-shell"]' },
			{ n: 2, label: "Input: the IBAN in groups of four", selector: '[data-slot="smart-input"]' },
			{ n: 3, label: "Structural ghost (DE ·· ···· …)", selector: '[data-slot="smart-ghost"]' },
			{ n: 4, label: "Status: ring, check, ?, spinner", selector: '[data-slot="smart-status"]' },
			{ n: 5, label: "Keyboard switch (touch only)", selector: '[data-slot="iban-keyboard"]' },
			{ n: 6, label: "The one line: countdown, bank, problem", selector: "[data-smart-line] .smart-line-text > span" },
		],
		keymap: [
			{ keys: "0–9 (empty field)", effect: "Adopts DE from the ghost (the line says „DE ergänzt – IBAN mit 22 Stellen.“) and goes in after it.", provenBy: "Ghost" },
			{ keys: "A–Z (two letters)", effect: "Start another country; the countdown and the ghost follow its length.", provenBy: "CountryNotAllowed" },
			{ keys: "A–Z (where a digit must stand)", effect: "Refused: the glyph pops, the line names the rule; again within 2 s it wiggles.", provenBy: "Refusal" },
			{ keys: "0–9 (one past the end)", effect: "With a failing checksum, while typing: „Eine zu viel – vorne steckt wohl eine doppelt.“; once the field rests, the checksum sentence stands.", provenBy: "ExtraChar" },
			{ keys: "Paste", effect: "Finds the IBAN in any text (label, dashes, lower case) and replaces the value.", provenBy: "PasteMess" },
			{ keys: "Enter", effect: "In the form, the guard blocks an incomplete or wrong IBAN and focuses it.", provenBy: "Guard" },
		],
		canon: [
			{ size: "default", classes: "FIELD_SHELL_CLASS: h-11 min-h-11 (flat 44, the field canon)", guard: "packages/svelte/src/lib/components/ui/field-class/field-class.test.ts" },
			{ size: "hero", classes: "smart-field.css [data-size=hero]: 56px (the hero shell's height), value at text-title", guard: "packages/svelte/src/lib/components/ui/smart-field/smart-field-tokens.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--ring", "--primary-text", "--ink-500", "--placeholder", "--sev-success-text", "--sev-success-tint", "--sev-critical-accent", "--sev-critical-text", "--sev-warn-text", "--sev-warn-accent", "--ink-700", "--secondary"],
		related: ["Components/Fields/SmartField", "Components/Fields/FieldGroup", "Components/Actions/Button"],
		guards: [
			"packages/svelte/src/lib/components/ui/iban-field/iban.test.ts",
			"packages/svelte/src/lib/components/ui/iban-field/bank-lookup.test.ts",
			"packages/svelte/src/lib/components/ui/iban-field/IbanField.test.ts",
		],
		knownIssues: [
			{
				date: "2026-10-30",
				what: "Under `fit` (the default) a Maltese IBAN at the 13px floor needs a 283px input: below that (a 360px phone form, a 258px card at 390) its last 3 to 5 places are cut or fade at rest, and French and Italian ones fade at 360px and below; option `wrap` shows every IBAN whole and is not the default. At 320 even a German IBAN fades its last digit under `fit` (a Maltese one about 11 places, French and Italian about 4), and under `wrap` it takes two rows.",
				where: "packages/svelte/src/lib/components/ui/iban-field/IbanField.svelte (IBAN_REST_FIT)",
			},
		],
		history: [
			{
				date: "2026-10-08",
				ruling:
					"Built to the IBAN-field spec with the recommended option as default: (ghost DE, number pad on touch plus an ABC key) and (regular space at word-spacing -0.12em, `tightGroups` today). is numericKeypad={false}, is countryMode=\"prefill\".",
				ref: "The field rulings of 08.10",
			},
			{
				date: "2026-10-29",
				ruling:
					"Lands in Aurora on main's field grammar: FIELD_SHELL_CLASS (field edge, hover step, focus-ring outline, read-only edge and lock, disabled well), FieldGroup's meta line, and the shown-problem look (`PROBLEM_LOOK`). The IBAN is an identifier: the text-id figures (slashed zero, serifed I). The SWIFT registry is a lazy chunk; until it arrives the field runs a stand-in that refuses nothing a registry could allow.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/IbanField",
		// German forms, German plays: the file's specimens are the reference
		// app's configuration, so they pin the language toolbar to German
		// (preview.ts). The Playground and the English story speak the kit's
		// English.
		globals: { locale: "de" },
		component: IbanField,
		tags: ["status:unverified"],
		parameters: { kit, controls: { include: ["size", "numericKeypad", "tightGroups", "disabled", "readonly"] } },
		argTypes: {
			size: { control: "inline-radio", options: ["default", "hero"], description: "`default` the 44px field, `hero` the 56px one-value step.", table: { defaultValue: { summary: '"default"' } } },
			countryMode: { control: "inline-radio", options: ["ghost", "prefill"], description: "Germany as a ghost or prefilled. Init-only.", table: { defaultValue: { summary: '"ghost"' } } },
			numericKeypad: { control: "boolean", description: "The number pad while the account part is digits, with an ABC key on touch.", table: { defaultValue: { summary: "true" } } },
			restFit: { control: "inline-radio", options: ["fit", "fade", "wrap"], description: "A long IBAN at rest: step down to show whole, fade its tail, or step down then take two rows. Default fit.", table: { defaultValue: { summary: "IBAN_REST_FIT" } } },
			tightGroups: { control: "boolean", description: "The space between the groups drawn a little tighter (−0.12em). `false`, the default: the plain word space.", table: { defaultValue: { summary: "false" } } },
			problemLook: { control: "inline-radio", options: ["red", "amber"], description: "How a shown problem looks. Default red.", table: { defaultValue: { summary: "PROBLEM_LOOK" } } },
			heroRestFit: { control: "boolean", description: "The hero size joins the rest-fit step-down (option B2). Default true.", table: { defaultValue: { summary: "IBAN_HERO_REST_FIT" } } },
			doubtCharge: { control: "inline-radio", options: ["hold", "full", "drain"], description: "What the action shows beside a value with a question. Default hold.", table: { defaultValue: { summary: "IBAN_DOUBT_LOOK" } } },
			fieldCharge: { control: "inline-radio", options: ["ring", "edge", "ring+edge", "none"], description: "Where the field's charge is drawn.", table: { defaultValue: { summary: '"ring"' } } },
			refusal: { control: "inline-radio", options: ["escalate", "pop", "tint"], description: "How an impossible character is refused.", table: { defaultValue: { summary: '"escalate"' } } },
			timing: { control: false, description: "When problems show: after a pause or on leave (default), or on leave only (`problemAtRest: false`).", table: { defaultValue: { summary: "{ problemAtRest: true }" } } },
			disabled: { control: "boolean" },
			readonly: { control: "boolean" },
			enterkeyhint: SMART_NATIVE_ARG_TYPES.enterkeyhint,
			autocomplete: { ...SMART_NATIVE_ARG_TYPES.autocomplete, description: "Deliberately `off`: HTML has no IBAN token, so a browser could only offer its own field history (an account number on a shared Verein device).", table: { type: { summary: "FullAutoFill" }, defaultValue: { summary: '"off"' } } },
		},
		args: { id: "ibanfield-playground", name: "iban", size: "default", countryMode: "ghost", numericKeypad: true, restFit: "fit", tightGroups: false, problemLook: "red", heroRestFit: true, doubtCharge: "hold", fieldCharge: "ring", refusal: "escalate", disabled: false, readonly: false },
	});

	const shell = (root: HTMLElement) =>
		root.querySelector<HTMLElement>('[data-slot="smart-shell"][data-smart-for="demo-iban"]')!;
	const lineOf = (root: HTMLElement) =>
		root.querySelector<HTMLElement>('[data-smart-line][data-smart-for="demo-iban"]')!;
	const status = (root: HTMLElement) =>
		shell(root).querySelector('[data-slot="smart-status"]')?.getAttribute("data-s");
	/** The registry is a lazy chunk: a play starts once the field has it. */
	const ready = async () => {
		await loadIbanRegistry();
		await new Promise((done) => requestAnimationFrame(done));
	};
	const ibanInput = (root: HTMLElement) =>
		root.querySelector<HTMLInputElement>('input[name="iban"]')!;
</script>

<Story
	name="Ghost DE"
	exportName="Ghost"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		// The structure arrives with the registry (a lazy chunk): DE drawn by the
		// shell, the places as dots one digit wide (ghostStyle „dots“).
		await waitFor(() =>
			expect(canvasElement.querySelector('[data-slot="smart-ghost"]')?.textContent).toBe(
				"·· ···· ···· ···· ···· ··",
			),
		);
		await expect(input.getAttribute("inputmode")).toBe("numeric");
		await userEvent.click(input);
		await userEvent.keyboard("8");
		await expect(input.value).toBe("DE8");
		await expect(lineOf(canvasElement).textContent).toContain("DE ergänzt – IBAN mit 22 Stellen.");
		// Deleting the only typed digit goes back to rest: the ghost, nothing posted.
		await userEvent.keyboard("{Backspace}");
		await expect(input.value).toBe("");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story tags={["!dev"]}
	name="Typing: the bank recognises itself"
	exportName="BankRecognised"
	play={async ({ canvas, canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		const button = canvas.getByRole("button", { name: "Weiter" });
		await userEvent.click(input);
		await userEvent.keyboard("2070150000");
		await expect(input.value).toBe("DE20 7015 0000");
		await waitFor(() =>
			expect(lineOf(canvasElement).textContent).toContain("Stadtsparkasse München – noch 10 Stellen."),
		);
		await expect(button.getAttribute("data-charge")).toBe("charging");
		await userEvent.keyboard("0012345678");
		await waitFor(() => expect(button.getAttribute("data-charge")).toBe("full"));
		await expect(status(canvasElement)).toBe("check");
		await expect(lineOf(canvasElement).textContent).toContain("Stadtsparkasse München");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Refusal by position"
	exportName="Refusal"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.keyboard("8937a");
		await expect(input.value).toBe("DE89 37");
		await expect(lineOf(canvasElement).textContent).toContain("Bei DE-IBANs kommen hier nur Ziffern.");
		await userEvent.keyboard("a");
		const pops = canvasElement.querySelectorAll('[data-slot="smart-pop"]');
		await expect(pops[pops.length - 1]?.hasAttribute("data-shake")).toBe(true);
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Checksum, known bank"
	exportName="ChecksumKnownBank"
	play={async ({ canvas, canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		const button = canvas.getByRole("button", { name: "Weiter" });
		await userEvent.click(input);
		await userEvent.keyboard(DEMO_IBANS.wrongDigit.slice(2));
		await expect(status(canvasElement)).not.toBe("check");
		await expect(button.getAttribute("data-charge")).not.toBe("full");
		// At rest (900 ms) the sentence comes and the field is invalid: red with
		// the alert inside.
		await waitFor(() => expect(lineOf(canvasElement).textContent).toContain("Stimmt so nicht"), {
			timeout: 2500,
		});
		await expect(shell(canvasElement).getAttribute("data-tone")).toBe("critical");
		await expect(input.getAttribute("aria-invalid")).toBe("true");
		await expect(canvasElement.querySelector('[data-slot="smart-mark"]')).toBe(null);
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Checksum, unknown bank"
	exportName="ChecksumUnknownBank"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.keyboard(DEMO_IBANS.swappedBankCode.slice(2));
		await waitFor(() => expect(lineOf(canvasElement).textContent).toContain("BLZ unbekannt – prüf Gruppe 2 und 3."), {
			timeout: 2500,
		});
		// The field shows WHERE to look: the second and third group.
		await expect(canvasElement.querySelector('[data-slot="smart-mark"]')?.textContent).toBe("3740 0044");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="One too many"
	exportName="ExtraChar"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.keyboard(`${DEMO_IBANS.wrongDigit.slice(2)}0`);
		await expect(input.value).toBe("DE89 3704 0044 0532 0130 01");
		await expect(lineOf(canvasElement).textContent).toContain("Eine zu viel");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Country not allowed"
	exportName="CountryNotAllowed"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.keyboard("TR");
		await expect(input.value).toBe("TR");
		await expect(lineOf(canvasElement).textContent).toContain("Nur SEPA-IBANs – TR geht hier leider nicht.");
		// Said at once and definitive: the field is invalid, red.
		await expect(shell(canvasElement).getAttribute("data-tone")).toBe("critical");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Paste mess"
	exportName="PasteMess"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.paste("IBAN: de89-3704-0044-0532-0130-00");
		await expect(input.value).toBe("DE89 3704 0044 0532 0130 00");
		await waitFor(() => expect(status(canvasElement)).toBe("check"));
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Submit guard"
	exportName="Guard"
	play={async ({ canvas, canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: "Weiter" }));
		await expect(document.activeElement).toBe(input);
		await expect(input.getAttribute("aria-invalid")).toBe("true");
		await expect(lineOf(canvasElement).textContent).toContain("Das brauchen wir noch.");
		await userEvent.keyboard(DEMO_IBANS.gls.slice(2));
		// A real submit (not user-event's emulated Enter): the guard lets a
		// valid IBAN through and the form posts the raw value via formdata.
		input.form!.requestSubmit();
		await waitFor(() => expect(canvas.getByTestId("demo-sent").textContent).toBe(DEMO_IBANS.gls));
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story tags={["!dev"]}
	name="Number pad and the ABC key"
	exportName="Keyboard"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		// The number pad follows the registry (a lazy chunk).
		await waitFor(() => expect(input.getAttribute("inputmode")).toBe("numeric"));
		// The key only shows on touch screens, and only in the focused field
		// (the keyboard it switches exists only then); it is still there to press.
		await userEvent.click(input);
		const key = await waitFor(() => {
			const k = canvasElement.querySelector<HTMLButtonElement>('[data-slot="iban-keyboard"]');
			expect(k).not.toBeNull();
			return k!;
		});
		key.click();
		await waitFor(() => expect(input.getAttribute("inputmode")).toBe("text"));
		await userEvent.keyboard("AT");
		// A digits-only country: back to the number pad by itself.
		await waitFor(() => expect(input.getAttribute("inputmode")).toBe("numeric"));
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Paste old format"
	exportName="PasteOldFormat"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.paste("Kto 0532013000 BLZ 37040044");
		// Never computed into an IBAN, never a stray letter: the field stays as it was.
		await expect(input.value).toBe("");
		await expect(lineOf(canvasElement).textContent).toContain("Kontonummer + BLZ?");
		// Look-alikes in a pasted IBAN are read as digits and said, and the
		// value asks („?“) until the person edits it.
		await userEvent.paste("DE89 37O4 0044 O532 0l30 00");
		await expect(input.value).toBe("DE89 3704 0044 0532 0130 00");
		await waitFor(() => expect(lineOf(canvasElement).textContent).toContain("Stellen als Ziffern gelesen."));
		// Over a selected IBAN, a refused paste keeps it (and the selection).
		input.setSelectionRange(0, input.value.length);
		await userEvent.paste("Kto 0532013000 BLZ 37040044");
		await expect(input.value).toBe("DE89 3704 0044 0532 0130 00");
		// …and the value still asks once the bank has answered: never a check
		// beside the look-alike marks.
		await new Promise((r) => setTimeout(r, 2500));
		const status = input.closest("[data-slot=smart-shell]")?.querySelector("[data-slot=smart-status]");
		await expect(status?.getAttribute("data-s")).not.toBe("check");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Payee doubt"
	exportName="PayeeDoubt"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.paste(DEMO_IBANS.commerzbank);
		await userEvent.tab();
		await waitFor(() => expect(lineOf(canvasElement).textContent).toContain("Laut Bank: „Marlene Haberl“"));
		await expect(lineOf(canvasElement).getAttribute("data-tone")).toBe("nudge");
	}}
>
	{#snippet template()}<Demo payee="close" />{/snippet}
</Story>

<Story name="Text keyboard" exportName="TextKeyboard">
	{#snippet template()}<Demo numericKeypad={false} />{/snippet}
</Story>

<Story
	name="Prefilled DE"
	exportName="Prefilled"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await expect(input.value).toBe("DE");
		await userEvent.click(input);
		await userEvent.keyboard(DEMO_IBANS.commerzbank.slice(2));
		await waitFor(() => expect(status(canvasElement)).toBe("check"));
	}}
>
	{#snippet template()}<Demo countryMode="prefill" />{/snippet}
</Story>

<Story name="Tight groups" exportName="TightGroups">
	{#snippet template()}<Demo tightGroups initial={DEMO_IBANS.commerzbank} />{/snippet}
</Story>

<Story
	name="Long IBAN"
	exportName="LongOverflow"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.paste(DEMO_IBANS.malta);
		await expect(input.value).toBe("MT84 MALT 0110 0001 2345 MTLC AST0 01S");
		// It does not fit: the check moves to the trailing edge.
		await waitFor(() => expect(shell(canvasElement).hasAttribute("data-fits")).toBe(false));
	}}
>
	{#snippet template()}<Demo narrow />{/snippet}
</Story>

<Story
	name="English pack"
	exportName="English"
	play={async ({ canvasElement }) => {
		await ready();
		const input = ibanInput(canvasElement);
		await userEvent.click(input);
		await userEvent.keyboard("8");
		await expect(lineOf(canvasElement).textContent).toContain("DE added: an IBAN with 22 characters.");
	}}
>
	{#snippet template()}<Demo lang="en" />{/snippet}
</Story>

<!-- IbanText: the IBAN as a readout, set as the field sets it, in a narrow
     column where it breaks only between groups. -->
<Story name="Readout (IbanText)" exportName="Readout">
	{#snippet template()}
		<div lang="de" class="flex flex-col gap-3">
			<p class="text-meta text-ink-500">Typed and shown alike: the field and its readout share the groups and their gap.</p>
			<div class="w-[22rem] max-w-full">
				<FieldGroup label="IBAN" for="iban-readout-field">
					{#snippet children({ describedBy, invalid })}
						<IbanField id="iban-readout-field" name="iban-readout" value="DE89370400440532013000" {describedBy} {invalid} />
					{/snippet}
				</FieldGroup>
			</div>
			<p class="text-lead text-ink-900"><IbanText value="DE89370400440532013000" /></p>
			<p class="w-[9rem] text-lead text-ink-900" data-testid="iban-text-narrow"><IbanText value="DE89370400440532013000" /></p>
		</div>
	{/snippet}
</Story>

<Story name="Compact density" exportName="Compact">
	{#snippet template()}<Demo density="compact" initial="DE89370400440532013000" />{/snippet}
</Story>

<Story name="Hero size" exportName="Hero">
	{#snippet template()}<Demo size="hero" />{/snippet}
</Story>

<Story name="Check on leave" exportName="TimingLeave">
	{#snippet template()}<Demo problemAtRest={false} />{/snippet}
</Story>

<Story name="States sheet" exportName="StatesSheet">
	{#snippet template()}<Demo show="states" />{/snippet}
</Story>

<Story
	name="Smart states"
	exportName="Moments"
	parameters={{ docs: { description: { story: "Stills of what a person sees while typing and after leaving: each field acts focused (or was left) and holds its moment." } } }}
>
	{#snippet template()}<Demo show="moments" />{/snippet}
</Story>

<!-- ── The Handbuch page's specimen stories (13-chapter contract, ComponentPage.template.md) ── -->

<Story name="Playground" exportName="Playground" globals={{ locale: "en" }}>
	{#snippet template(args)}
		<div class="w-[22rem] max-w-full">
			<FieldGroup label="IBAN" for="ibanfield-playground" hint="The account your refund goes to.">
				{#snippet children({ describedBy, invalid })}
					<IbanField {...args} id="ibanfield-playground" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div lang="de" class="w-[22rem] max-w-full">
					<FieldGroup label="IBAN" for="ibanfield-stage" hint="Für die Erstattung auf dein Konto.">
						{#snippet children({ describedBy, invalid })}
							<IbanField id="ibanfield-stage" name="ibanfield" value="DE89370400440532013000" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<!-- Typing the country, on a touch keyboard: the ghost, the ring, the ABC
				     key and the countdown are all drawn. -->
				<SmartStill type="DE" ready={loadIbanRegistry} class="w-[26rem] max-w-full py-3 pl-10 pr-10">
					<div lang="de" data-iban-touch>
						<FieldGroup label="IBAN" for="ibanfield-anatomy" hint="Für die Erstattung auf dein Konto." class="[&_label]:mb-2.5">
							{#snippet children({ describedBy, invalid })}
								<IbanField id="ibanfield-anatomy" name="ibanfield" {describedBy} {invalid} />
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
		<VariantMatrix variants={["default", "hero"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				<div lang="de" style:width="min(22rem, 100vw - 5rem)">
					<FieldGroup label="IBAN" for={id}>
						{#snippet children({ describedBy, invalid })}
							<IbanField {id} name="ibanfield" size={v as "default" | "hero"} value="DE89370400440532013000" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story
	name="Decided options"
	exportName="DecidedOptions"
	tags={["!dev"]}
	parameters={{ docs: { description: { story: "Every decided option of the field as a still, the shipped default first in each pair. The keyboard options differ only on a touch screen: the number pad with an ABC key (default), or the text keyboard." } } }}
>
	{#snippet template()}
		<!-- One decision per row, its shipped default first: two columns of a
		     field's width at most, so a pair never splits and no field runs
		     736px wide at 768. Light above Dark, each a
		     scoped theme subtree as VariantMatrix draws them. -->
		{#each ["Light", "Dark"] as t (t)}
		<div data-theme="aurora" data-kit-theme={t} data-kit-bare class="bg-card border-hairline text-ink-900 mb-4 min-w-0 rounded-lg border p-3" class:dark={t === "Dark"}>
		<p class="text-ink-500 mb-2 text-xs">{t}</p>
		<div lang="de" class="grid max-w-3xl gap-x-8 gap-y-6 sm:grid-cols-2">
			<SmartMoment title="Country as a ghost (default)" how="DE stands as a ghost until the person types." ready={loadIbanRegistry}>
				<FieldGroup label="IBAN" for="opt-{t}-ghost">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-ghost" name="opt-{t}-ghost" {describedBy} {invalid} />{/snippet}</FieldGroup>
			</SmartMoment>
			<SmartMoment title="Country prefilled" how="countryMode=&quot;prefill&quot;: DE is a value in the field." ready={loadIbanRegistry}>
				<FieldGroup label="IBAN" for="opt-{t}-prefill">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-prefill" name="opt-{t}-prefill" countryMode="prefill" {describedBy} {invalid} />{/snippet}</FieldGroup>
			</SmartMoment>
			<SmartMoment title="Groups a little tighter" how="tightGroups: the space at −0.12em." focused={false} ready={loadIbanRegistry}>
				<FieldGroup label="IBAN" for="opt-{t}-tight">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-tight" name="opt-{t}-tight" value={DEMO_IBANS.commerzbank} tightGroups {describedBy} {invalid} />{/snippet}</FieldGroup>
			</SmartMoment>
			<SmartMoment title="A word space between the groups (default)" how="As the number is printed on a card." focused={false} ready={loadIbanRegistry}>
				<FieldGroup label="IBAN" for="opt-{t}-plain">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-plain" name="opt-{t}-plain" value={DEMO_IBANS.commerzbank} {describedBy} {invalid} />{/snippet}</FieldGroup>
			</SmartMoment>
			{#each REST_OPTIONS as o (o.fit + o.iban)}
				<SmartMoment title={o.t} how={o.h} focused={false} ready={loadIbanRegistry}>
					<div style:width="min({o.iban === 'france' ? '19.5rem' : '16rem'}, 100%)">
						<FieldGroup label="IBAN" for="opt-{t}-rest-{o.fit}-{o.iban}">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-rest-{o.fit}-{o.iban}" name="opt-{t}-rest-{o.fit}-{o.iban}" value={DEMO_IBANS[o.iban]} restFit={o.fit} {describedBy} {invalid} />{/snippet}</FieldGroup>
					</div>
				</SmartMoment>
			{/each}
			{#each [true, false] as heroFit (heroFit)}
				<SmartMoment title={heroFit ? "The hero at rest: steps down too (default)" : "The hero at rest: keeps its size"} how={heroFit ? "A French IBAN in a 19.5rem hero steps down too (heroRestFit)." : "With heroRestFit={false} it never goes under 16px and the tail fades."} focused={false} ready={loadIbanRegistry}>
					<div style:width="min(19.5rem, 100%)">
						<FieldGroup label="IBAN" for="opt-{t}-hero-{heroFit}">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-hero-{heroFit}" name="opt-{t}-hero-{heroFit}" size="hero" value={DEMO_IBANS.france} heroRestFit={heroFit} {describedBy} {invalid} />{/snippet}</FieldGroup>
					</div>
				</SmartMoment>
			{/each}
			{#each DOUBT_OPTIONS as o (o.look)}
				<SmartMoment title={o.t} how={o.h} focused={false} frozen={false} ready={loadIbanRegistry}>
					<form class="form-rows flex flex-col" onsubmit={(e) => e.preventDefault()}>
						<FieldGroup label="IBAN" for="opt-{t}-doubt-{o.look}">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-doubt-{o.look}" name="opt-{t}-doubt-{o.look}" value={DEMO_IBANS.unknownBank} resolveBank={demoResolveBank(0)} doubtCharge={o.look} {describedBy} {invalid} />{/snippet}</FieldGroup>
						<Button type="submit" size="cta" class="w-full" chargeFor="opt-{t}-doubt-{o.look}">Weiter</Button>
					</form>
				</SmartMoment>
			{/each}
			<!-- The doubt has three options: the third keeps its row to itself. -->
			<div class="row-span-2 max-sm:hidden" aria-hidden="true"></div>
			<SmartMoment title="A problem, red (default)" how="The red look: left with a wrong check digit." type={DEMO_IBANS.wrongDigit} leave frozen={false} ready={loadIbanRegistry}>
				<FieldGroup label="IBAN" for="opt-{t}-red">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-red" name="opt-{t}-red" {describedBy} {invalid} />{/snippet}</FieldGroup>
			</SmartMoment>
			<SmartMoment title="A problem, amber" how="The amber look, problemLook=&quot;amber&quot;." type={DEMO_IBANS.wrongDigit} leave frozen={false} ready={loadIbanRegistry}>
				<FieldGroup label="IBAN" for="opt-{t}-amber">{#snippet children({ describedBy, invalid })}<IbanField id="opt-{t}-amber" name="opt-{t}-amber" problemLook="amber" {describedBy} {invalid} />{/snippet}</FieldGroup>
			</SmartMoment>
		</div>
		</div>
		{/each}
	{/snippet}
</Story>

<Story name="State matrix" exportName="StateMatrix" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow captionFirst
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="FIELD_SHELL_CLASS speaks FIELD_SURFACE's grammar on the shell: the field edge with its hover step, the `focus-ring` outline while the input has focus, the critical edge and the alert in the status slot for the server's word, read-only in the same box with a lock, disabled in the well. A problem the field finds itself takes the `PROBLEM_LOOK`."
			ruleSource="ui/field-class/index.ts"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div lang="de" class="w-[22rem] max-w-full">
					<FieldGroup
						label="IBAN"
						for={id}
						hint={invalid ? undefined : "Für die Erstattung auf dein Konto."}
						error={invalid ? "Dieses Konto nimmt keine Überweisungen an." : undefined}
					>
						{#snippet children({ describedBy, invalid: inv })}
							<IbanField
								{id}
								name="ibanfield"
								value={state === "ruhe" || state === "hover" ? undefined : "DE89370400440532013000"}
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
		<div lang="de" class="flex flex-wrap items-start gap-8">
			{#each ["w-[17rem]", "w-[20rem]"] as column (column)}
				<div class="form-rows flex {column} max-w-full flex-col">
					<FieldGroup label="IBAN" for="{ctx.id}-{column}">
						{#snippet children({ describedBy, invalid })}
							<IbanField id="{ctx.id}-{column}" name="iban" value="DE89370400440532013000" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Groups of four form by themselves, a letter in a German account part is refused with its reason, and a wrong checksum is caught before the money goes anywhere."
			badWhy="A plain text field takes „de89 3704 0044 0532 0130 0O“ (lower case, a letter O at the end) and leaves the bank to bounce the transfer weeks later."
		>
			{#snippet good()}
				<div lang="de" class="w-[22rem] max-w-full">
					<FieldGroup label="IBAN" for="ibanfield-good">
						{#snippet children({ describedBy, invalid })}
							<IbanField id="ibanfield-good" name="iban" value="DE89370400440532013000" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div lang="de" class="w-[22rem] max-w-full">
					<FieldGroup label="IBAN" for="ibanfield-bad">
						{#snippet children({ describedBy })}
							<input
								id="ibanfield-bad"
								type="text"
								value="de89 3704 0044 0532 0130 0O"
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
