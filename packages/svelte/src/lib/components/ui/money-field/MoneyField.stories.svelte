<script module lang="ts">
	import { SMART_NATIVE_ARG_TYPES } from "../smart-field/story-args.js";
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor } from "storybook/test";
	import type { KitParameters } from "$kit/kit-parameters";
	import { MoneyField } from "./index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { DateField } from "../date-field/index.js";
	import { HeroPair } from "../hero-field/index.js";
	import { Input } from "../input/index.js";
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
		return `moneyfield-specimen-${seq}`;
	}
	import { HAIRLINE } from "../../../engines/money/format.js";
	import Demo from "./MoneyField.demo.svelte";
	import Reading from "./MoneyReading.demo.svelte";
	import type { MoneyGroupCut, MoneyPasteBeside } from "./money-expr.js";
	import SmartStill from "../smart-field/SmartStill.svelte";

	const IMPORT_LINE = 'import { MoneyField } from "@aurora/svelte/money-field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		usagePlanned: "every Betrag in the app reaches it through AmountField (Components/AmountField), a MoneyField skin.",
		status: "unverified",
		purpose:
			"The amount field that calculates: type 12,50 + 3,20 + 8,90 and the line keeps the sum; leave and it settles to the result with the working one tap away. Exact cents, refusals with a reason, paste from anywhere, the € at the hairline.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/money-field/MoneyField.svelte",
		anatomy: [
			{ n: 1, label: "Shell (SmartField, FIELD_SHELL_CLASS)", selector: '[data-slot="smart-shell"]' },
			{ n: 2, label: "Input (decimal pad, transaction-amount)", selector: '[data-slot="smart-input"]' },
			{ n: 3, label: "€ (at the hairline when settled, at the edge while a sum is typed)", selector: ':is([data-slot="money-currency"], [data-slot="money-currency-edge"])' },
			{ n: 4, label: "＋ key (coarse pointers)", selector: '[data-slot="money-plus"]' },
			{ n: 5, label: "The one line: live sum, working, question", selector: "[data-smart-line] :is(.smart-line-text > span, [data-slot='money-working'], [data-slot='money-ask'])" },
		],
		keymap: [
			{ keys: "0–9 , .", effect: "Go in as typed; a third decimal is refused with „Cent ist Cent“.", provenBy: "Refusals" },
			{ keys: "+ - * x / :", effect: "Calculate; an operator after an operator replaces it (calculator rule).", provenBy: "ExpressionLive" },
			{ keys: "Tab (or any way out of the field)", effect: "Settles to the result; the line offers „Rechenweg zeigen“; spoken once.", provenBy: "Settled" },
			{ keys: "⌘Z / Ctrl+Z (after leave)", effect: "Brings the expression back (the settle is one undo step).", provenBy: "Settled" },
			{ keys: "Paste (a column of amounts)", effect: "Becomes a sum and the line says how many amounts.", provenBy: "PasteColumn" },
			{ keys: "Enter in the form", effect: "Settles a half expression (12 + → 12,00) before the form judges it.", provenBy: "Plain" },
		],
		canon: [
			{ size: "default", classes: "FIELD_SHELL_CLASS: h-11 min-h-11 (flat 44, the field canon)", guard: "packages/svelte/src/lib/components/ui/field-class/field-class.test.ts" },
			{ size: "strong", classes: "the default's box, the figure at text-title-s 600 (the plain size under 12rem)", guard: "packages/svelte/src/lib/components/ui/hero-field/strong-size.test.ts" },
			{ size: "hero", classes: "AmountField's anatomy: 56px on the fields' ground, the well on a card, figure clamp(1.125rem, 8cqi, 1.5rem) 700, € text-title-s 700", guard: "packages/svelte/src/lib/components/ui/money-field/MoneyField.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--ring", "--primary-text", "--ink-500", "--placeholder", "--sev-success-text", "--sev-success-tint", "--sev-critical-accent", "--sev-critical-text", "--sev-warn-text", "--au-field-ground", "--au-field-hero-well", "--ink-700", "--secondary", "--type-ausgabe"],
		related: ["Components/Fields/SmartField", "Components/Fields/FieldGroup", "Components/Data display/Money"],
		guards: [
			"packages/svelte/src/lib/components/ui/money-field/money-expr.test.ts",
			"packages/svelte/src/lib/components/ui/money-field/money-paste.test.ts",
			"packages/svelte/src/lib/components/ui/money-field/money-mask.test.ts",
			"packages/svelte/src/lib/components/ui/money-field/money-reading.test.ts",
			"packages/svelte/src/lib/components/ui/money-field/MoneyField.test.ts",
		],
		history: [
			{
				date: "2026-10-06",
				ruling:
					"Built to the amount-field spec with its recommended options: sums on a phone by the decimal pad and a ＋ key, the result after leave with the working one tap away, the € at the hairline. The € at the edge is `currencyPlace=\"edge\"`, math glyphs are `glyphs=\"math\"`.",
				ref: "The field rulings of 08.10",
			},
			{
				date: "2026-10-29",
				ruling:
					"Lands in Aurora on main's field grammar: FIELD_SHELL_CLASS (field edge, hover step, focus-ring outline, read-only edge and lock, disabled well), FieldGroup's meta line, and the shown-problem look (`PROBLEM_LOOK`). One money anatomy: the hero is AmountField's (the inline-size container, the figure at weight 700 stepping down by container queries, the € in text-title-s, the sign in its 24px box). Amounts print a plain 0; the ＋ key is the Lucide plus on --secondary.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/MoneyField",
		// German forms, German plays: the file's specimens are the reference
		// app's configuration, so they pin the language toolbar to German
		// (preview.ts). The Playground and the English story speak the kit's
		// English.
		globals: { locale: "de" },
		component: MoneyField,
		tags: ["status:unverified"],
		parameters: { kit, controls: { include: ["size", "calculate", "pasteBeside", "groupCut", "afterLeave", "currencyPlace", "sign", "disabled", "readonly"] } },
		argTypes: {
			composingLook: { control: "inline-radio", options: ["stick", "edge", "edge-dim", "line"], description: "While a sum is typed: where the € and the hero sign go. Default edge.", table: { defaultValue: { summary: "MONEY_COMPOSING" } } },
			signPlace: { control: "inline-radio", options: ["box", "hug"], description: "Hero: the sign in its box at the leading edge, or hugging the figure. Default box.", table: { defaultValue: { summary: "MONEY_SIGN_PLACE" } } },
			sumInk: { control: "inline-radio", options: ["quiet", "strong"], description: "The live sum's ink in the line while a sum is typed. Default strong.", table: { defaultValue: { summary: "MONEY_SUM_INK" } } },
			sumPlace: { control: "inline-radio", options: ["start", "end", "end-body"], description: "Hero: where the live sum and the working stand in the line. Default end.", table: { defaultValue: { summary: "MONEY_SUM_PLACE" } } },
			heroTap: { control: "inline-radio", options: ["end", "select"], description: "Hero: a tap beside a filled figure puts the caret after it, or selects it. Default end.", table: { defaultValue: { summary: "MONEY_HERO_TAP" } } },
			size: { control: "inline-radio", options: ["default", "strong", "hero"], description: "`default` the 44px field, `strong` the same field with a firmer, slightly larger figure, `hero` the amount figure on AmountField's anatomy." },
			calculate: { control: "boolean", description: "Sums on or off (a unit price may want plain numbers)." },
			pasteBeside: { control: "inline-radio", options: ["ask", "take"], description: "A paste with other numbers beside its one amount: offer the amount, or take it and say what was left out.", table: { defaultValue: { summary: '"ask"' } } },
			groupCut: { control: "inline-radio", options: ["digits", "ask"], description: "A grouped amount cut by a deletion: keep the digits, or leave the text and offer both readings.", table: { defaultValue: { summary: '"digits"' } } },
			phoneSums: { control: "inline-radio", options: ["key", "text", "off"], description: "How sums are typed on a phone.", table: { defaultValue: { summary: '"key"' } } },
			afterLeave: { control: "inline-radio", options: ["result", "expression", "ghost"], description: "What a sum shows after leave.", table: { defaultValue: { summary: '"result"' } } },
			currencyPlace: { control: "inline-radio", options: ["hairline", "edge"], description: "The € at the hairline or at the edge.", table: { defaultValue: { summary: '"hairline"' } } },
			sign: { control: "inline-radio", options: ["none", "minus", "plus"], description: "Hero: a leading sign glyph." },
			problemLook: { control: "inline-radio", options: ["red", "amber"], description: "How a shown problem looks. Default red.", table: { defaultValue: { summary: "PROBLEM_LOOK" } } },
			disabled: { control: "boolean" },
			readonly: { control: "boolean" },
			enterkeyhint: SMART_NATIVE_ARG_TYPES.enterkeyhint,
		},
		args: { id: "moneyfield-playground", name: "betrag", size: "default", calculate: true, pasteBeside: "ask", groupCut: "digits", phoneSums: "key", afterLeave: "result", currencyPlace: "hairline", sign: "none", composingLook: "edge", signPlace: "box", sumInk: "strong", sumPlace: "end", heroTap: "end", problemLook: "red", disabled: false, readonly: false },
	});

	const lineOf = (root: HTMLElement, id: string) =>
		root.querySelector<HTMLElement>(`[data-smart-line][data-smart-for="${id}"]`)!;
	const H = HAIRLINE;
</script>

<Story
	name="Plain"
	exportName="Plain"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("1234,5");
		await userEvent.tab();
		// A leave is decided on the next task (an app switch is not one).
		await waitFor(() => expect(input.value).toBe("1.234,50"));
		await expect(canvas.getByTestId("demo-value").textContent).toBe("123450");
		// Enter settles a half expression before the form reads it.
		await userEvent.click(input);
		await userEvent.keyboard("+{Enter}");
		await expect(input.value).toBe("1.234,50");
		await expect(canvas.getByTestId("demo-submitted").textContent).toBe("123450");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Expression live"
	exportName="ExpressionLive"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("12,50+3,20+8,90");
		await expect(input.value).toBe("12,50 + 3,20 + 8,90");
		await expect(lineOf(canvasElement, "demo-betrag").textContent).toContain(`= 24,60${H}€`);
		// Calculator rule: a second operator replaces the first.
		await userEvent.keyboard("+-");
		await expect(input.value).toBe("12,50 + 3,20 + 8,90 - ");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story tags={["!dev"]}
	name="Settled with the working"
	exportName="Settled"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("12,50+3,20+8,90");
		await userEvent.tab();
		await waitFor(() => expect(input.value).toBe("24,60"));
		await expect(canvas.getByTestId("demo-value").textContent).toBe("2460");
		const line = lineOf(canvasElement, "demo-betrag");
		await waitFor(() => expect(line.textContent).toContain("Aus 12,50 + 3,20 + 8,90 gerechnet"));
		// The settle is one undo step.
		await userEvent.click(input);
		await userEvent.keyboard("{Control>}z{/Control}");
		await expect(input.value).toBe("12,50 + 3,20 + 8,90");
		// The line swaps the working for the live sum. user-event's tab() does not
		// skip the inert outgoing cell (a real Tab does), so let it fade first.
		await waitFor(() => expect(line.textContent).toContain(`= 24,60${H}€`));
		await waitFor(() => expect(line.textContent).not.toContain("Rechenweg zeigen"));
		await userEvent.tab();
		await waitFor(() => expect(input.value).toBe("24,60"));
		// „Rechenweg zeigen“ restores the working with the caret at the end.
		await userEvent.click(canvas.getByRole("button", { name: "Rechenweg zeigen" }));
		await expect(input.value).toBe("12,50 + 3,20 + 8,90");
		await expect(document.activeElement).toBe(input);
		await expect(input.selectionStart).toBe(input.value.length);
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Rounded"
	exportName="Rounded"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("10:3");
		await userEvent.tab();
		await waitFor(() => expect(input.value).toBe("3,33"));
		await waitFor(() => expect(lineOf(canvasElement, "demo-betrag").textContent).toContain("Gerundet – aus 10 : 3"));
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Plus key (touch)"
	exportName="PlusKey"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		// Nothing to add to yet: the ＋ key arrives with the first digit.
		await expect(canvas.queryByRole("button", { name: /Plus/ })).toBeNull();
		await userEvent.click(input);
		await userEvent.keyboard("12,50");
		const plus = canvas.getByRole("button", { name: /Plus/ });
		await userEvent.click(plus);
		await userEvent.keyboard("3");
		await userEvent.click(plus);
		await userEvent.keyboard("4");
		await userEvent.click(plus);
		// Focus never left: no settle ran, the trailing + is still there.
		await expect(document.activeElement).toBe(input);
		await expect(input.value).toBe("12,50 + 3 + 4 + ");
	}}
>
	{#snippet template()}<Demo touch />{/snippet}
</Story>

<Story
	name="Refusals"
	exportName="Refusals"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		const line = lineOf(canvasElement, "demo-betrag");
		await userEvent.click(input);
		await userEvent.keyboard("12,345");
		await expect(input.value).toBe("12,34");
		await expect(line.textContent).toContain("Cent ist Cent");
		await userEvent.keyboard("€");
		await expect(line.textContent).toContain("Das €-Zeichen steht schon da.");
		await userEvent.keyboard("k");
		await expect(line.textContent).toContain("Hier gehen nur Ziffern");
		await expect(input.value).toBe("12,34");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Paste a column"
	exportName="PasteColumn"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.paste("12,50 €\n3,20 €\n8,90 €");
		await expect(input.value).toBe("12,50 + 3,20 + 8,90");
		await expect(lineOf(canvasElement, "demo-betrag").textContent).toContain("3 Beträge eingefügt");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Ambiguous paste"
	exportName="PasteAmbiguous"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.paste("1,234");
		const chip = await waitFor(() => canvas.getByRole("button", { name: `Ändern in 1.234,00${H}€` }));
		await userEvent.click(chip);
		await expect(input.value).toBe("1.234,00");
		await expect(canvas.getByTestId("demo-value").textContent).toBe("123400");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Paste two amounts"
	exportName="PasteTwoAmounts"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.paste("Summe: 48,90 EUR (davon MwSt 7,81 EUR)");
		// Nothing went in: money never follows a heuristic. The total is offered first.
		await expect(input.value).toBe("");
		const chip = await waitFor(() => canvas.getByRole("button", { name: `Ändern in 48,90${H}€` }));
		await userEvent.click(chip);
		await expect(input.value).toBe("48,90");
		await expect(canvas.getByTestId("demo-value").textContent).toBe("4890");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Number beside amount"
	exportName="PasteBeside"
	globals={{ locale: "en" }}
	args={{ pasteBeside: "ask" }}
	parameters={{ controls: { include: ["pasteBeside"] } }}
>
	{#snippet template(args)}<Reading topic="beside" pasteBeside={args.pasteBeside as MoneyPasteBeside} />{/snippet}
</Story>

<Story
	name="A cut group"
	exportName="GroupCut"
	globals={{ locale: "en" }}
	args={{ groupCut: "ask" }}
	parameters={{ controls: { include: ["groupCut"] } }}
>
	{#snippet template(args)}<Reading topic="cut" groupCut={args.groupCut as MoneyGroupCut} />{/snippet}
</Story>

<Story
	name="Paste rounds"
	exportName="PasteRounded"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		const line = lineOf(canvasElement, "demo-betrag");
		await userEvent.click(input);
		await userEvent.paste("1.234,567");
		await expect(input.value).toBe("1.234,567");
		await waitFor(() => expect(line.textContent).toContain("auf den Cent gerundet"));
		await userEvent.tab();
		await waitFor(() => expect(input.value).toBe("1.234,57"));
		await waitFor(() => expect(line.textContent).toContain("Gerundet – aus 1.234,567"));
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story name="Hero skin" exportName="Hero" play={async ({ canvasElement }) => {
	// A tap in the empty room left of a prefilled figure puts the caret at the
	// end: what is typed next extends the figure, never goes in front of it.
	const input = canvasElement.querySelector<HTMLInputElement>(".money-field[data-size=hero] input.smart-input")!;
	const r = input.getBoundingClientRect();
	await userEvent.pointer({ keys: "[MouseLeft]", target: input, coords: { clientX: r.left + r.width * 0.15, clientY: r.top + r.height / 2 } });
	await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
	await userEvent.keyboard("+1");
	await waitFor(() => expect(input.value.replace(/\s/g, "")).toBe("24,60+1"));
}}>
	{#snippet template()}<Demo show="hero" initial={2460} />{/snippet}
</Story>

<Story
	name="English locale"
	exportName="English"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/^Amount/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("1234.5");
		await userEvent.tab();
		await waitFor(() => expect(input.value).toBe("1,234.50"));
	}}
>
	{#snippet template()}<Demo show="english" />{/snippet}
</Story>

<!-- The same short form in the three sizes: what the amount and the date weigh
     beside the plain fields around them. -->
<Story name="Sizes in form" exportName="SizesInForm">
	{#snippet template()}
		<div class="grid w-full max-w-6xl gap-10 lg:grid-cols-3">
			{#each ["strong", "default", "hero"] as const as size (size)}
				{@const id = nextId()}
				<div class="form-rows flex min-w-0 flex-col" data-size-sample={size}>
					<p class="m-0 text-meta text-ink-700">size="{size}"</p>
					<FieldGroup label="Description" for="{id}-what">
						{#snippet children({ describedBy })}
							<Input id="{id}-what" name="what" value="Tea and biscuits" aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
					<HeroPair>
						<FieldGroup label="Amount" for="{id}-amount">
							{#snippet children({ describedBy, invalid })}
								<MoneyField id="{id}-amount" name="amount" {size} cents={2460} {describedBy} {invalid} />
							{/snippet}
						</FieldGroup>
						<FieldGroup label="Date" for="{id}-date">
							{#snippet children({ describedBy })}
								<DateField id="{id}-date" name="date" size={size === "default" ? "field" : size} value="2026-05-14" aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
					</HeroPair>
					<FieldGroup label="Note" for="{id}-note">
						{#snippet children({ describedBy })}
							<Input id="{id}-note" name="note" value="Paid in cash" aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Plain amount" exportName="NoCalculate">
	{#snippet template()}<Demo show="plain" />{/snippet}
</Story>

<Story name="States sheet" exportName="StatesSheet">
	{#snippet template()}<Demo show="states" />{/snippet}
</Story>

<Story
	name="Smart states"
	exportName="Moments"
	parameters={{ docs: { description: { story: "Stills of what a person sees while typing, pasting and after leaving: each field acts focused (or was left) and holds its moment." } } }}
>
	{#snippet template()}<Demo show="moments" />{/snippet}
</Story>

<Story name="€ at the edge" exportName="EuroEdge" tags={["!dev"]}>
	{#snippet template()}<Demo currencyPlace="edge" initial={2460} />{/snippet}
</Story>

<Story name="Math glyphs" exportName="MathGlyphs" tags={["!dev"]}>
	{#snippet template()}<Demo glyphs="math" />{/snippet}
</Story>

<Story
	name="Refusal pop"
	exportName="RefusalPop"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/^Betrag/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("12,34kk");
		// B pops the refused glyph but never adds the repeat wiggle (C's escalation).
		const pops = [...canvasElement.querySelectorAll('[data-slot="smart-pop"]')];
		await expect(pops.length).toBeGreaterThan(0);
		await expect(pops.some((p) => p.hasAttribute("data-shake"))).toBe(false);
	}}
>
	{#snippet template()}<Demo refusal="pop" />{/snippet}
</Story>

<Story
	name="Edge charge"
	exportName="FieldChargeEdge"
	play={async ({ canvasElement }) => {
		// Forwarded to the shell; an amount has no honest progress, so the edge
		// waits empty while typing and the action charge lives on the button.
		await expect(canvasElement.querySelector(".smart-edge")).not.toBeNull();
	}}
>
	{#snippet template()}<Demo fieldCharge="edge" />{/snippet}
</Story>

<!-- ── The Handbuch page's specimen stories (13-chapter contract, ComponentPage.template.md) ── -->

<Story name="Playground" exportName="Playground" globals={{ locale: "en" }}>
	{#snippet template(args)}
		<div class="w-64 max-w-full">
			<FieldGroup label="Amount" for="moneyfield-playground" hint="Several receipts? Add them with +.">
				{#snippet children({ describedBy, invalid })}
					<MoneyField {...args} id="moneyfield-playground" {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div lang="de" class="w-64 max-w-full">
					<FieldGroup label="Betrag" for="moneyfield-stage" hint="Mehrere Belege? Einfach mit + rechnen.">
						{#snippet children({ describedBy, invalid })}
							<MoneyField id="moneyfield-stage" name="moneyfield" cents={2460} {describedBy} {invalid} />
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
				<!-- Mid-sum on a phone layout: the €, the ＋ key and the live sum are all drawn. -->
				<SmartStill type="12,50+3,20" class="w-[22rem] max-w-full py-3 pl-10 pr-10">
					<div lang="de">
						<FieldGroup label="Betrag" for="moneyfield-anatomy" hint="Mehrere Belege? Einfach mit + rechnen." class="[&_label]:mb-2.5">
							{#snippet children({ describedBy, invalid })}
								<MoneyField id="moneyfield-anatomy" name="moneyfield" touch {describedBy} {invalid} />
							{/snippet}
						</FieldGroup>
					</div>
				</SmartStill>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Hero anatomy" exportName="HeroAnatomy" tags={["!dev"]}>
	{#snippet template()}
		<Anatomy
			parts={[
				{ n: 1, label: "Sign box (24 px, the role's glyph)", selector: '[data-slot="money-sign"]' },
				{ n: 2, label: "Figure (weight 700, steps down with the field)", selector: ".smart-overlay > .smart-sizer" },
				{ n: 3, label: "€ on the figure's baseline", selector: '[data-slot="money-currency-edge"]' },
				{ n: 4, label: "Hero ground (--au-field-ground; on a card --au-field-hero-well)", selector: '[data-slot="smart-shell"]' },
			]}
		>
			{#snippet specimen()}
				<div lang="de" class="w-[22rem] max-w-full py-3 pl-10 pr-10">
					<FieldGroup label="Betrag" for="moneyfield-hero-anatomy" class="[&_label]:mb-2.5">
						{#snippet children({ describedBy, invalid })}
							<MoneyField id="moneyfield-hero-anatomy" name="betrag" size="hero" sign="minus" accent="var(--type-ausgabe)" cents={2460} {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["default", "strong", "hero"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				<div lang="de" style:width="min(22rem, 100vw - 5rem)">
					<FieldGroup label="Betrag" for={id}>
						{#snippet children({ describedBy, invalid })}
							<MoneyField {id} name="moneyfield" size={v as "default" | "strong" | "hero"} cents={2460} {describedBy} {invalid} />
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
			rule="FIELD_SHELL_CLASS speaks FIELD_SURFACE's grammar on the shell: the field edge with its hover step, the `focus-ring` outline while the input has focus, the critical edge and the alert in the status slot for the server's word, read-only in the same box with a lock, disabled in the well. A problem the field finds itself takes the `PROBLEM_LOOK`."
			ruleSource="ui/field-class/index.ts"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div lang="de" class="w-72 max-w-full">
					<FieldGroup
						label="Betrag"
						for={id}
						hint={invalid ? undefined : "Mehrere Belege? Einfach mit + rechnen."}
						error={invalid ? "Der Betrag passt nicht zum Beleg." : undefined}
					>
						{#snippet children({ describedBy, invalid: inv })}
							<MoneyField
								{id}
								name="moneyfield"
								cents={state === "ruhe" || state === "hover" ? undefined : 2460}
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

<Story name="Hero state matrix" exportName="HeroStateMatrix" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow captionFirst
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="The hero speaks AmountField's surface grammar: the fields' ground at rest, the focus-ring outline over it while focused, the critical edge for the server's word (sign, figure and € in ink while it stands), the well and grey ink when disabled, the same surface with a quieter edge and a lock at its start when read-only. Empty, it shows the 0,00 € placeholder."
			ruleSource="ui/hero-field/hero-field-class.ts"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div lang="de" class="w-72 max-w-full">
					<FieldGroup label="Betrag" for={id} hint={invalid ? undefined : "Der Betrag vom Beleg."} error={invalid ? "Der Betrag passt nicht zum Beleg." : undefined}>
						{#snippet children({ describedBy, invalid: inv })}
							<MoneyField
								{id}
								name="moneyfield"
								size="hero"
								sign="minus"
								accent="var(--type-ausgabe)"
								cents={state === "ruhe" || state === "hover" ? undefined : 2460}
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

<Story name="Roles" exportName="Roles" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["ausgabe", "einnahme", "spende"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				<div lang="de" style:width="min(22rem, 100vw - 5rem)">
					<FieldGroup label={v === "ausgabe" ? "Ausgabe" : v === "einnahme" ? "Einnahme" : "Spende"} for={id} hint="Der Betrag vom Beleg.">
						{#snippet children({ describedBy, invalid })}
							<MoneyField {id} name="moneyfield" size="hero" sign={v === "ausgabe" ? "minus" : "plus"} accent={`var(--type-${v})`} cents={2460} {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div lang="de" class="form-rows flex w-full sm:w-80 flex-col">
			<FieldGroup label="Betrag" for="{ctx.id}-big">
				{#snippet children({ describedBy, invalid })}
					<MoneyField id="{ctx.id}-big" name="betrag" size="hero" sign="minus" accent="var(--type-ausgabe)" cents={123456789} {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Korrekturbuchung" for="{ctx.id}-negative">
				{#snippet children({ describedBy, invalid })}
					<MoneyField id="{ctx.id}-negative" name="korrektur" allowNegative cents={-4250} {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Three receipts typed as 12,50 + 3,20 + 8,90 settle to 24,60 € with the working one tap away; the form receives integer cents."
			badWhy="A number input takes 24.6 as twenty-four point six in one locale and 246 in another, and drops the cents a person meant."
		>
			{#snippet good()}
				<div lang="de" class="w-64 max-w-full">
					<FieldGroup label="Betrag" for="moneyfield-good">
						{#snippet children({ describedBy, invalid })}
							<SmartStill type="12,50+3,20+8,90" leave>
								<MoneyField id="moneyfield-good" name="betrag" {describedBy} {invalid} />
							</SmartStill>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div lang="de" class="w-64 max-w-full">
					<FieldGroup label="Betrag" for="moneyfield-bad">
						{#snippet children({ describedBy })}
							<input
								id="moneyfield-bad"
								type="number"
								step="0.01"
								value="24.6"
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
