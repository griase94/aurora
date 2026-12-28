<script module lang="ts">
	import { SMART_NATIVE_ARG_TYPES } from "../smart-field/story-args.js";
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor } from "storybook/test";
	import type { KitParameters } from "$kit/kit-parameters";
	import { PostcodeCity } from "./index.js";
	import { preparePlz, resolvePlz } from "$kit/fixtures/plz";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// Every specimen renders twice (Light and Dark) on one document, so each
	// row takes its own id prefix.
	let seq = 0;
	function nextId(): string {
		seq += 1;
		return `postcodecity-specimen-${seq}`;
	}
	import Demo, { providePlz } from "./PostcodeCity.demo.svelte";
	import SmartStill from "../smart-field/SmartStill.svelte";
	import { fixtureResolver } from "./postcode-fixture.js";
	// The specimens that use `data="plz"` read the docs app's made-up table.
	providePlz({ resolve: resolvePlz, prepare: preparePlz });

	const IMPORT_LINE = 'import { PostcodeCity } from "@aurora/svelte/postcode-city";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"Postcode and town on one row: type the postcode and the town arrives by itself, several towns become chips, a pasted “D-80331 München” splits into both, and a town the person typed is never overwritten.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/postcode-city/PostcodeCity.svelte",
		anatomy: [
			{ n: 1, label: "PLZ (SmartField, structural)", selector: '[data-slot="postcode-city"] [data-slot="smart-shell"]' },
			{ n: 2, label: "Ort (plain input; a combobox when several towns are known)", selector: '[data-slot="postcode-city-town-input"]' },
			{ n: 3, label: "The row's one line: source, chips, questions, problems", selector: '[data-slot="postcode-city"] [data-smart-line]' },
			{ n: 4, label: "Town chips + „weitere …“", selector: '[data-slot="postcode-city"] [data-smart-chip]' },
			{ n: 5, label: "The Ort's list", selector: '[data-slot="postcode-city-list"]' },
		],
		keymap: [
			{ keys: "0–9 (in the PLZ)", effect: "Go in up to the country's length (DE 5, AT/CH 4); a leading 0 stays.", provenBy: "SingleTown" },
			{ keys: "A–Z / 0–9 (a letter, or a sixth digit)", effect: "Refused with its reason in the line (glyph pop, wiggle on repeat).", provenBy: "SingleTown" },
			{ keys: "Space / , (after a complete PLZ)", effect: "Moves on to the Ort (an explicit key, never automatic).", provenBy: "SingleTown" },
			{ keys: "Paste („80331 München“ into the PLZ)", effect: "Splits: code into the PLZ, town into the Ort (the person's own value).", provenBy: "PasteLine" },
			{ keys: "Tab (from the Ort)", effect: "Reaches the town chips (they follow the Ort in tab order).", provenBy: "SeveralTowns" },
			{ keys: "Arrow down in the Ort", effect: "Opens the list of the PLZ's towns; Enter takes one, Esc closes.", provenBy: "ManyTowns" },
			{ keys: "Tab (into the Ort, before the town arrives)", effect: "Nothing is written under the caret: the town waits as a chip and fills only if the Ort is left empty.", provenBy: "RaceTab" },
			{ keys: "⌘Z / Ctrl+Z (in the Ort)", effect: "Takes back the town the field wrote.", provenBy: "SingleTown" },
			{ keys: "Tab · Enter (to the ×, then on it)", effect: "Keeps the Ort as typed („Nein, passt so“): the question goes, focus returns to the Ort.", provenBy: "Mismatch" },
		],
		canon: [
			{ size: "default", classes: "two 44px fields (FIELD_SHELL_CLASS, FIELD_CLASS), grid: PLZ digits-wide, Ort 1fr", guard: "packages/svelte/src/lib/components/ui/postcode-city/PostcodeCity.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--ring", "--primary-text", "--ink-500", "--placeholder", "--sev-success-text", "--sev-success-tint", "--sev-critical-accent", "--sev-critical-text", "--sev-warn-text", "--sev-warn-accent", "--popover", "--muted"],
		related: ["Components/Fields/SmartField", "Components/Fields/FieldGroup"],
		guards: [
			"packages/svelte/src/lib/components/ui/postcode-city/postcode.test.ts",
			"packages/svelte/src/lib/components/ui/postcode-city/city-derivation.test.ts",
			"packages/svelte/src/lib/components/ui/postcode-city/resolver.test.ts",
			"packages/svelte/src/lib/components/ui/postcode-city/PostcodeCity.test.ts",
		],
		knownIssues: [
			{
				date: "2026-10-30",
				kind: "note",
				what: "In a form at the pitch `regular`, and with `--au-field-line-room`, the line under the row keeps room for a chip row, so a PLZ with several towns never moves the action. A plain sentence („aus der PLZ“) sits at the top of that reserve and a chip row's words at its middle, so the words drop about 8 px when one town becomes several; the action stays put. Centring plain lines would move every smart field's hint, so it is kept as the reserve's cost.",
				where: "packages/svelte/src/lib/components/ui/field-group/FieldLine.svelte",
			},
			{
				date: "2026-10-29",
				kind: "note",
				what: "Postfach and Großkunden codes are in no open table: they answer „kennen wir (noch) nicht“, a soft hint that never blocks.",
				where: "packages/svelte/src/lib/components/ui/postcode-city/resolver.ts",
			},
			{
				date: "2026-10-29",
				kind: "note",
				what: "A product's town table is a dated export: a code newer than its table is unknown until the table is regenerated. The specimens run on a small made-up table (about twenty codes).",
				where: "packages/svelte/src/lib/components/ui/postcode-city/resolver.ts",
			},
			{
				date: "2026-10-29",
				what: "The Ort's list opens downward only: near the bottom of a short viewport its last towns need a scroll of the page (max-height: seven and a half rows, at most 50vh), it does not flip above the field.",
				where: "packages/svelte/src/lib/components/ui/postcode-city/PostcodeCityTown.svelte:916",
			},
		],
		history: [
			{
				date: "2026-10-06",
				ruling:
					"Built with the recommended options as defaults (fill an empty or derived Ort, quiet „aus der PLZ“; chips up to four, a list beyond); `derivation` switches both. The two halves share one line under the row. The product's dataset question is settled: the product supplies the table.",
				ref: "postcode-city/postcode.ts",
			},
			{
				date: "2026-10-29",
				ruling:
					"Lands in Aurora on main's field grammar: FIELD_SHELL_CLASS (field edge, hover step, focus-ring outline, read-only edge and lock, disabled well), FieldGroup's meta line, and the shown-problem look (`PROBLEM_LOOK`). The Ort's list follows the Combobox grammar (--popover, --elev-3, --radius-surface, the active row on --muted). A product's tables are lazy chunks per country, with the licence and attribution of their source.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/PostcodeCity",
		// German forms, German plays: the file's specimens are the reference
		// app's configuration, so they pin the language toolbar to German
		// (preview.ts). The Playground and the English story speak the kit's
		// English.
		globals: { locale: "de" },
		component: PostcodeCity,
		tags: ["status:unverified"],
		parameters: { kit, controls: { include: ["country", "derivation", "required", "disabled", "readonly"] } },
		argTypes: {
			country: { control: "inline-radio", options: ["DE", "AT", "CH"], description: "The PLZ's length and the table the towns come from." },
			derivation: { control: "object", description: "The two derivation switches: `{ single: 'fill' | 'offer', several: 'chips' | 'list' }`." },
			problemLook: { control: "inline-radio", options: ["red", "amber"], description: "How a shown problem looks." },
			required: { control: "boolean" },
			disabled: { control: "boolean" },
			readonly: { control: "boolean" },
			enterkeyhint: SMART_NATIVE_ARG_TYPES.enterkeyhint,
		},
		args: { idPrefix: "postcodecity-playground", country: "DE", problemLook: "red", required: false, disabled: false, readonly: false, resolvePostcode: resolvePlz },
	});

	const plz = (root: HTMLElement) => root.querySelector<HTMLInputElement>("#demo-postcode")!;
	const ort = (root: HTMLElement) => root.querySelector<HTMLInputElement>("#demo-city")!;
	/** The row's line (both cells), and one half's cell. */
	const line = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-slot="postcode-city"] .pc-line-row')!;
	const cell = (root: HTMLElement, half: "postcode" | "city") =>
		root.querySelector<HTMLElement>(`[data-smart-line][data-smart-for="demo-${half}"]`)!;
	const btnTop = (root: HTMLElement) => top(root.querySelector('button[type="submit"]')!);
	/** Type a code into the empty PLZ; the button must not move, now or after the data answered. */
	async function noShift(root: HTMLElement, code: string) {
		const before = btnTop(root);
		await userEvent.click(plz(root));
		await userEvent.keyboard(code);
		for (const ms of [50, 400, 1200]) {
			await sleep(ms);
			await expect(btnTop(root), `${code} +${ms} ms`).toBe(before);
		}
		await userEvent.clear(plz(root));
		await userEvent.clear(ort(root));
		await sleep(150);
	}
	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
	const top = (el: Element) => Math.round(el.getBoundingClientRect().top);
</script>

<Story
	name="Single town"
	exportName="SingleTown"
	play={async ({ canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("80a");
		await waitFor(() => expect(line(canvasElement).textContent).toContain("nur Ziffern"));
		await userEvent.keyboard("331");
		await waitFor(() => expect(ort(canvasElement).value).toBe("München"), { timeout: 5000 });
		await expect(line(canvasElement).textContent).toContain("aus der PLZ");
		await userEvent.keyboard(" ");
		await expect(document.activeElement).toBe(ort(canvasElement));
		// Cmd/Ctrl+Z takes back the town the field wrote.
		await userEvent.keyboard("{Control>}z{/Control}");
		await expect(ort(canvasElement).value).toBe("");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Several towns (chips)"
	exportName="SeveralTowns"
	play={async ({ canvas, canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("23730");
		// As many towns as fit the line: two from 768, one beside „weitere …"
		// on a phone. The play takes whichever is offered last.
		const chips = await waitFor(() => {
			const all = canvas.getAllByRole("button", { name: /^Vorschlag übernehmen: / });
			if (!all.length) throw new Error("no town chip yet");
			return all;
		}, { timeout: 5000 });
		const chip = chips[chips.length - 1]!;
		const town = chip.getAttribute("aria-label")!.replace(/^Vorschlag übernehmen: /, "");
		await userEvent.click(chip);
		await expect(ort(canvasElement).value).toBe(town);
		await expect(canvas.getByTestId("demo-derived").textContent).toBe("yes");
	}}
>
	{#snippet template()}<Demo debug />{/snippet}
</Story>

<Story
	name="Many towns (list)"
	exportName="ManyTowns"
	play={async ({ canvas, canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("24594");
		await waitFor(() => canvas.getByRole("button", { name: /Orte zeigen$/ }), { timeout: 5000 });
		await userEvent.click(ort(canvasElement));
		await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
		// The table orders 24594's towns by size: Hohenwestedt, Meezen, …
		await expect(ort(canvasElement).value).toBe("Meezen");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Unknown PLZ"
	exportName="UnknownPostcode"
	play={async ({ canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("99999");
		await userEvent.click(ort(canvasElement));
		await waitFor(() => expect(line(canvasElement).textContent).toContain("kennen wir (noch) nicht"));
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Hand-typed mismatch"
	exportName="Mismatch"
	play={async ({ canvasElement }) => {
		await userEvent.click(ort(canvasElement));
		await userEvent.keyboard("Hamburg");
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("80331");
		await waitFor(() => expect(line(canvasElement).textContent).toContain("Meintest du München?"));
		await expect(ort(canvasElement).value).toBe("Hamburg");
		// The × by keyboard: Enter keeps the Ort and hands focus back to it.
		const no = [...canvasElement.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
			(b.getAttribute("aria-label") ?? b.textContent ?? "").includes("passt so"),
		);
		await expect(no).toBeTruthy();
		no!.focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(document.activeElement).toBe(ort(canvasElement)));
		await expect(ort(canvasElement).value).toBe("Hamburg");
		await waitFor(() => expect(line(canvasElement).textContent).not.toContain("Meintest du"));
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Paste a line"
	exportName="PasteLine"
	play={async ({ canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.paste("D-80331 München");
		await expect(plz(canvasElement).value).toBe("80331");
		await waitFor(() => expect(ort(canvasElement).value).toBe("München"), { timeout: 5000 });
		await expect(line(canvasElement).textContent).not.toContain("Ort ergänzt");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Tab before town"
	exportName="RaceTab"
	play={async ({ canvasElement }) => {
		// The fast typist: PLZ, Tab, town, before the lookup (120 ms) answers.
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("80331{Tab}");
		await expect(document.activeElement).toBe(ort(canvasElement));
		await sleep(250);
		await userEvent.keyboard("München");
		await expect(ort(canvasElement).value).toBe("München");
		await userEvent.tab();
		await sleep(50);
		await expect(ort(canvasElement).value).toBe("München");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Space before town"
	exportName="RaceSpace"
	play={async ({ canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("10115");
		await waitFor(() => expect(ort(canvasElement).value).toBe("Berlin"));
		// The code is cached now: typing it again fills at once.
		await userEvent.keyboard("{Backspace}5 Berlin");
		await expect(ort(canvasElement).value).toBe("Berlin");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Four towns, phone"
	exportName="PhoneFourTowns"
	play={async ({ canvas, canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("23730");
		await waitFor(() => canvas.getByRole("button", { name: "Vorschlag übernehmen: Neustadt in Holstein" }), { timeout: 5000 });
		const row = canvasElement.querySelector<HTMLElement>('[data-slot="postcode-city-pick"]')!;
		await expect(row.dataset.rows).toBe("1");
		const prompt = row.querySelector<HTMLElement>(".pc-prompt")!;
		await expect(prompt.getBoundingClientRect().width).toBeGreaterThan(0);
		// Every chip whole, on one row; the list behind „weitere …“ holds all four.
		const tops = [...row.querySelectorAll(".smart-chip")].map((c) => top(c));
		await expect(new Set(tops).size).toBe(1);
		await userEvent.click(canvas.getByRole("button", { name: /Orte zeigen$/ }));
		await expect(canvasElement.querySelectorAll('[data-slot="postcode-city-list"] [role="option"]').length).toBe(4);
	}}
>
	{#snippet template()}<Demo width={358} />{/snippet}
</Story>

<Story
	name="Zero shift, 320"
	exportName="ZeroShift320"
	play={async ({ canvasElement }) => {
		await noShift(canvasElement, "23730");
		await noShift(canvasElement, "99999");
		await noShift(canvasElement, "24594");
		// The offer: a typed Ort, then another code.
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("80331");
		await sleep(400);
		await userEvent.clear(ort(canvasElement));
		await userEvent.type(ort(canvasElement), "Hamburg");
		await userEvent.click(plz(canvasElement));
		plz(canvasElement).select();
		const before = btnTop(canvasElement);
		await userEvent.keyboard("60311");
		await sleep(600);
		await expect(line(canvasElement).textContent).toContain("Frankfurt am Main");
		await expect(btnTop(canvasElement)).toBe(before);
	}}
>
	{#snippet template()}<Demo width={288} rhythm="regular" />{/snippet}
</Story>

<Story
	name="Zero shift, 390"
	exportName="ZeroShift390"
	play={async ({ canvasElement }) => {
		await noShift(canvasElement, "23730");
		await noShift(canvasElement, "99999");
		await noShift(canvasElement, "24594");
	}}
>
	{#snippet template()}<Demo width={358} rhythm="regular" />{/snippet}
</Story>

<Story
	name="Zero shift, desktop"
	exportName="ZeroShiftDesktop"
	play={async ({ canvasElement }) => {
		await noShift(canvasElement, "23730");
		await noShift(canvasElement, "99999");
		await noShift(canvasElement, "24594");
	}}
>
	{#snippet template()}<Demo rhythm="regular" />{/snippet}
</Story>

<Story
	name="Long town names"
	exportName="LongNames320"
	play={async ({ canvasElement }) => {
		// Codes whose only town is among the longest names in the tables.
		const cases: [string, string][] = [
			["93453", "Neukirchen beim Heiligen Blut"],
			["92660", "Neustadt an der Waldnaab"],
			["54636", ""],
		];
		for (const [code, town] of cases) {
			for (const before of ["", "Xyz"]) {
				await userEvent.clear(ort(canvasElement));
				if (before) await userEvent.type(ort(canvasElement), before);
				await userEvent.clear(plz(canvasElement));
				const b0 = btnTop(canvasElement);
				await userEvent.type(plz(canvasElement), code);
				await sleep(700);
				await expect(btnTop(canvasElement), `${code} after „${before}"`).toBe(b0);
				// A single town is never hidden behind a dead „weitere …".
				if (town && before)
					await expect(
						canvasElement.querySelector<HTMLButtonElement>('[data-slot="postcode-city-sentence"] [data-smart-chip]')
							?.textContent?.trim()
					).toBe(town);
			}
		}
	}}
>
	{#snippet template()}<Demo width={288} rhythm="regular" />{/snippet}
</Story>

<Story
	name="Postal name forms"
	exportName="PostalForms"
	play={async ({ canvasElement }) => {
		await userEvent.click(ort(canvasElement));
		await userEvent.keyboard("Frankfurt a. M.");
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("60311");
		await sleep(1200);
		await expect(line(canvasElement).textContent).not.toContain("Meintest du");
		await expect(line(canvasElement).textContent).toContain("Frankfurt am Main übernehmen?");
		await expect(ort(canvasElement).value).toBe("Frankfurt a. M.");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Refused paste"
	exportName="RefusedPasteKeeps"
	play={async ({ canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("80331");
		await waitFor(() => expect(ort(canvasElement).value).toBe("München"), { timeout: 5000 });
		for (const text of ["A-1010 Wien", "PLZ", "8X331", "803319"]) {
			plz(canvasElement).select();
			await userEvent.paste(text);
			await expect(plz(canvasElement).value, text).toBe("80331");
			await expect(ort(canvasElement).value, text).toBe("München");
		}
		plz(canvasElement).select();
		await userEvent.paste("A-1010 Wien");
		await waitFor(() => expect(line(canvasElement).textContent).toContain("Das ist eine PLZ aus Österreich."));
		// The paste note stands until the next edit or the leave; the row then
		// says where its town came from again, and the PLZ is untouched.
		await userEvent.tab();
		await waitFor(() => expect(line(canvasElement).textContent).not.toContain("Österreich"));
		await expect(line(canvasElement).textContent).toContain("aus der PLZ");
		await expect(plz(canvasElement).value).toBe("80331");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Hints keep chips"
	exportName="Hints"
	play={async ({ canvas, canvasElement }) => {
		await expect(line(canvasElement).textContent).toContain("Wie auf dem Briefkasten.");
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("23730");
		const chip = await waitFor(() => canvas.getByRole("button", { name: "Vorschlag übernehmen: Neustadt in Holstein" }), { timeout: 5000 });
		await expect(getComputedStyle(chip).visibility).toBe("visible");
		await sleep(400);
		// What is on screen (innerText skips hidden and faded-out text).
		await expect(line(canvasElement).innerText).not.toContain("Wie auf dem Briefkasten.");
	}}
>
	{#snippet template()}<Demo hints={{ postcode: "Wie auf dem Briefkasten.", city: "Ohne Ortsteil." }} />{/snippet}
</Story>

<Story
	name="Mismatch, no shift"
	exportName="PhoneMismatchNoShift"
	play={async ({ canvasElement }) => {
		await userEvent.click(ort(canvasElement));
		await userEvent.keyboard("Lübeck");
		const button = canvasElement.querySelector('button[type="submit"]')!;
		const before = top(button);
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("23730");
		await waitFor(() => expect(line(canvasElement).textContent).toMatch(/Meintest du/));
		await sleep(1200);
		await expect(canvasElement.querySelector('[data-slot="postcode-city-mismatch"]')?.getAttribute("data-rows")).toBe("1");
		await expect(top(button)).toBe(before);
	}}
>
	{#snippet template()}<Demo width={358} rhythm="regular" />{/snippet}
</Story>

<Story
	name="Submit, both missing"
	exportName="BothVoices"
	play={async ({ canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.keyboard("803{Tab}");
		await userEvent.click(canvasElement.querySelector('button[type="submit"]')!);
		await waitFor(() => expect(cell(canvasElement, "postcode").textContent).toContain("Ziffern"));
		await expect(cell(canvasElement, "city").textContent).toContain("Das brauchen wir noch.");
		await expect(plz(canvasElement).getAttribute("aria-describedby")).toBe("demo-line-postcode");
		await expect(ort(canvasElement).getAttribute("aria-describedby")).toBe("demo-line-city");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story
	name="Paste repair"
	exportName="PasteRepair"
	play={async ({ canvasElement }) => {
		await userEvent.click(plz(canvasElement));
		await userEvent.paste("8O331");
		await expect(plz(canvasElement).value).toBe("80331");
		await expect(line(canvasElement).textContent).toContain("Aus „O“ haben wir eine 0 gemacht.");
		await userEvent.clear(plz(canvasElement));
		await userEvent.paste("A-1010 Wien");
		await expect(plz(canvasElement).value).toBe("");
		await expect(ort(canvasElement).value).not.toBe("Wien");
	}}
>
	{#snippet template()}<Demo />{/snippet}
</Story>

<Story tags={["!dev"]} name="Prefilled (from the server or autofill)" exportName="Prefilled">
	{#snippet template()}<Demo initialPostcode="01067" initialCity="Dresden" />{/snippet}
</Story>

<Story name="Offline fallback" exportName="Offline">
	{#snippet template()}<Demo data="offline" />{/snippet}
</Story>

<Story name="Austria (4 digits)" exportName="Austria">
	{#snippet template()}<Demo country="AT" />{/snippet}
</Story>

<Story name="Narrow 320 px" exportName="Narrow">
	{#snippet template()}<Demo width={288} />{/snippet}
</Story>

<Story name="English pack" exportName="English">
	{#snippet template()}<Demo lang="en" />{/snippet}
</Story>

<Story name="Voice in English" exportName="EnglishStills" tags={["!dev"]}>
	{#snippet template()}<Demo show="voice" lang="en" />{/snippet}
</Story>

<Story name="Narrow column (288 px)" exportName="NarrowStills" tags={["!dev"]}>
	{#snippet template()}<Demo show="voice" width={288} />{/snippet}
</Story>

<Story
	name="Smart states"
	exportName="Moments"
	parameters={{ docs: { description: { story: "Stills of the row's own states: each PLZ acts focused (or was left) and holds its moment; the towns come from the small fixture table." } } }}
>
	{#snippet template()}<Demo show="moments" />{/snippet}
</Story>

<Story
	name="Derivation options"
	exportName="Variants"
	tags={["!dev"]}
	parameters={{ docs: { description: { story: "The derivation options as stills: one town filled or offered, several towns as chips or as the list. The towns come from the small fixture table." } } }}
>
	{#snippet template()}<Demo show="variants" />{/snippet}
</Story>

<Story
	name="Several towns, held"
	exportName="SeveralTownsStill"
	tags={["!dev"]}
>
	{#snippet template()}
		<SmartStill type="23730" frozen={false} target="#postcodecity-chips-postcode" class="w-[34rem] max-w-full">
			<div lang="de"><PostcodeCity idPrefix="postcodecity-chips" resolvePostcode={fixtureResolver} /></div>
		</SmartStill>
	{/snippet}
</Story>

<Story name="Offer, not fill" exportName="OfferInsteadOfFill">
	{#snippet template()}<Demo derivation={{ single: "offer" }} />{/snippet}
</Story>

<Story name="Always the list" exportName="AlwaysList">
	{#snippet template()}<Demo derivation={{ several: "list" }} />{/snippet}
</Story>

<!-- ── The Handbuch page's specimen stories (13-chapter contract, ComponentPage.template.md) ── -->

<Story name="Playground" exportName="Playground" globals={{ locale: "en" }}>
	{#snippet template(args)}
		<div class="w-[34rem] max-w-full">
			<PostcodeCity {...args} prepare={() => preparePlz(args.country ?? "DE")} />
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<!-- Typed, not prefilled: the Ort arrives with „aus der PLZ", the
				     field's own moment. No width floor: the Stage at 390 gives
				     250px, and a floor there clipped the Ort. -->
				<SmartStill type="80331" frozen={false} focused={false} target="#postcodecity-stage-postcode" class="w-[34rem] max-w-full">
					<div lang="de">
						<PostcodeCity idPrefix="postcodecity-stage" resolvePostcode={resolvePlz} prepare={() => preparePlz("DE")} />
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
				<!-- 23730 holds four towns: the PLZ, the Ort, the line and the chips are all drawn. -->
				<SmartStill type="23730" frozen={false} focused={false} target="#postcodecity-anatomy-postcode" class="w-[34rem] max-w-full">
					<div lang="de">
						<PostcodeCity idPrefix="postcodecity-anatomy" resolvePostcode={fixtureResolver} />
					</div>
				</SmartStill>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["DE", "AT", "CH"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				{@const sample = v === "AT" ? ["1010", "Wien"] : v === "CH" ? ["8001", "Zürich"] : ["80331", "München"]}
				<div lang="de" style:width="min(28rem, 100vw - 5rem)">
					<PostcodeCity
						idPrefix={id}
						country={v as "DE" | "AT" | "CH"}
						postcode={sample[0]}
						city={sample[1]}
					/>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="State matrix" exportName="StateMatrix" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow captionFirst
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="Both halves speak FIELD_SURFACE's grammar: the PLZ on FIELD_SHELL_CLASS, the Ort on FIELD_CLASS. The server's word is the critical edge with the alert inside the field it belongs to and its sentence in that half's line; a problem the row finds itself takes the `PROBLEM_LOOK`."
			ruleSource="ui/field-class/index.ts"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div lang="de" class="w-[26rem] max-w-full">
					<PostcodeCity
						idPrefix={id}
						postcode={state === "ruhe" || state === "hover" ? undefined : invalid ? "99999" : "80331"}
						city={state === "ruhe" || state === "hover" || invalid ? undefined : "München"}
						errors={invalid ? { postcode: "Diese PLZ gibt es nicht." } : undefined}
						disabled={state === "gesperrt"}
						readonly={state === "lesen"}
					/>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div lang="de" class="w-[26rem] max-w-full">
			<!-- A resolver that never answers holds the loading state. -->
			<PostcodeCity idPrefix="{ctx.id}-loading" postcode="80331" resolvePostcode={() => new Promise<never>(() => {})} />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The PLZ brings its town, a pasted „D-80331 München“ splits into both halves, and an Ort the person typed is never overwritten."
			badWhy="Two unrelated text fields: the person types the town the PLZ already knows, and a typo in either goes unnoticed until the post comes back."
		>
			{#snippet good()}
				<div lang="de" class="w-[34rem] max-w-full">
					<PostcodeCity idPrefix="postcodecity-good" resolvePostcode={resolvePlz} prepare={() => preparePlz("DE")} postcode="80331" city="München" />
				</div>
			{/snippet}
			{#snippet bad()}
				<div lang="de" class="grid w-[34rem] max-w-full grid-cols-[6rem_1fr] gap-3">
					<label class="flex flex-col gap-1.5 text-body font-medium text-ink-700">
						PLZ
						<input value="8033" class="h-11 rounded-control border border-field-edge bg-(--au-field-ground) px-3 text-base font-normal text-foreground md:pointer-fine:text-lead" />
					</label>
					<label class="flex flex-col gap-1.5 text-body font-medium text-ink-700">
						Ort
						<input value="Muenchen" class="h-11 rounded-control border border-field-edge bg-(--au-field-ground) px-3 text-base font-normal text-foreground md:pointer-fine:text-lead" />
					</label>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
