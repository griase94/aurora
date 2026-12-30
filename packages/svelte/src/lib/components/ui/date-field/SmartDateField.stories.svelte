<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, userEvent, waitFor } from "storybook/test";
	import type { KitParameters } from "$kit/kit-parameters";
	import { isoToDisplay } from "../../../engines/date/input.js";
	import { todayIn } from "../../../engines/date/zone.js";
	import { DEMO_TIME_ZONE } from "../_shared/demo-language.js";
	/** The zone the German demos count today in (`provideDemoLanguage`, demo-language.ts), not the runtime's: CI runs in UTC. */
	const kitToday = () => todayIn(DEMO_TIME_ZONE);
	import Demo from "./SmartDateField.demo.svelte";
	import DateField from "./DateField.svelte";
	import SmartDateField from "./SmartDateField.svelte";
	import { FieldGroup } from "../field-group/index.js";
	import SmartStill from "../smart-field/SmartStill.svelte";

	const kit: KitParameters = {
		status: "unverified",
		purpose:
			"The date field that understands words: `gestern`, `letzten Fr`, `vor 3 Tagen` and `15. März` become a day, the line says which day with its weekday, a left-out year arrives by itself in the field's direction, and the arrow keys step days.",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "Smart shell (SmartField)", selector: '[data-slot="smart-shell"]' },
			{ n: 2, label: "Input: TT.MM.JJJJ or words", selector: '[data-slot="smart-input"]' },
			{ n: 3, label: "Ghost: the rest of a word, or the year", selector: '[data-slot="smart-ghost"]' },
			{ n: 4, label: "Status: ring, check", selector: '[data-slot="smart-status"]' },
			{ n: 5, label: "Calendar trigger", selector: '[data-testid="date-field-trigger"]' },
			{ n: 6, label: "The one line: echo with weekday, problems", selector: "[data-smart-line]" },
			{ n: 7, label: "Quick chips (the phone path to words)", selector: '[data-slot="date-field-quick"]' },
		],
		keymap: [
			{ keys: "0–9 , .", effect: "The dots set themselves; a comma or dot pads its group.", provenBy: "YearGhost" },
			{ keys: "A–Z", effect: "Switches to words; the word finishes itself as a ghost.", provenBy: "PhraseTyping" },
			{ keys: "→ / End (at the end)", effect: "Takes the ghost: the rest of the word, or the inferred year. Tab leaves without taking a word's ghost; a year still arrives on its own.", provenBy: "YearGhost" },
			{ keys: "Esc", effect: "Dismisses the ghost; a second Esc is the dialog's.", provenBy: "PhraseTyping" },
			{ keys: "Up / Down", effect: "One day later / earlier (empty: today). Stops at min/max with the bound's sentence.", provenBy: "ArrowStepping" },
			{ keys: "Shift+↑ / Shift+↓", effect: "One week.", provenBy: "ArrowStepping" },
			{ keys: "PageUp / PageDown", effect: "One month, clamped to the month's last day.", provenBy: "ArrowStepping" },
			{ keys: "Alt+↓", effect: "Opens the calendar.", provenBy: "Beleg" },
		],
		canon: [
			{ size: "field", classes: "FIELD_SHELL_CLASS: h-11 min-h-11 (flat 44, the field canon)", guard: "packages/svelte/src/lib/components/ui/field-class/field-class.test.ts" },
			{ size: "row", classes: "FIELD_SHELL_CLASS at --au-control-h-row (the toolbar canon)", guard: "packages/svelte/src/lib/components/ui/date-field/SmartDateField.test.ts" },
			{ size: "pair", classes: "smart-field.css [data-size=pair]: 56px, the field anatomy beside a Betrag", guard: "packages/svelte/src/lib/components/ui/smart-field/smart-field-tokens.test.ts" },
			{ size: "hero (figure)", classes: "the Betrag's twin: calendar glyph leading in its 24px box, the date as a figure", guard: "packages/svelte/src/lib/components/ui/date-field/SmartDateField.test.ts" },
		],
		tokens: ["--field-edge", "--ink-500", "--secondary", "--sev-critical-accent", "--au-field-ground", "--au-field-hero-well"],
		related: ["Components/Fields/SmartField", "Components/Fields/DateField", "Components/Fields/FieldGroup"],
		guards: [
			"packages/svelte/src/lib/components/ui/date-field/SmartDateField.test.ts",
			"packages/svelte/src/lib/components/ui/date-field/smart-date.test.ts",
			"packages/svelte/src/lib/components/ui/date-field/date-mask.test.ts",
			"tests/unit/date-phrases.test.ts",
			"tests/unit/date-calendar.test.ts",
		],
		history: [
			{
				date: "2026-10-06",
				ruling:
					"Built to the date-field spec on the smart-field foundation: echo in the line with the weekday, numeric keypad with quick chips as the phone path to words. The alternatives are the `echo` and `keyboard` props.",
				ref: "date-field/smart-date.ts",
			},
			{
				date: "2026-10-29",
				ruling:
					"Lands as DateField's second engine (`engine=\"smart\"`), not as a parallel component: one date field, one public name. On main's field grammar (FIELD_SHELL_CLASS, FieldGroup's meta line, the `PROBLEM_LOOK`); the quick chips are QUICK_PICK_*; the hero follows DateField's two anatomies (field: the pair size, figure: the Betrag's twin).",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/DateField engine",
		// German forms, German plays: the file's specimens are the reference
		// app's configuration, so they pin the language toolbar to German
		// (preview.ts). The Playground and the English story speak the kit's
		// English.
		globals: { locale: "de" },
		component: Demo,
		tags: ["status:unverified", "!dev"],
		parameters: { kit },
	});

	const lineOf = (root: HTMLElement, id: string) =>
		root.querySelector<HTMLElement>(`[data-smart-line][data-smart-for="${id}"]`)!;
	const ghostOf = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-slot="smart-ghost"]');
	const today = () => kitToday();
	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
</script>

<Story
	name="Beleg"
	exportName="Beleg"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(canvas.getByRole("button", { name: "Gestern" }));
		await expect(input.value).not.toBe("");
		await userEvent.click(canvas.getByRole("button", { name: /Weiter/ }));
		await waitFor(() => expect(canvas.getByTestId("sd-sent").textContent).toMatch(/datum=\d{4}-\d{2}-\d{2}/));
		await expect(lineOf(canvasElement, "sd-beleg")).toBeTruthy();
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Phrase typing"
	exportName="PhraseTyping"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("ges");
		await waitFor(() => expect(ghostOf(canvasElement)?.textContent).toBe("tern"));
		await userEvent.keyboard("{Escape}");
		await expect(ghostOf(canvasElement)).toBe(null);
		await userEvent.keyboard("t");
		await waitFor(() => expect(ghostOf(canvasElement)?.textContent).toBe("ern"));
		await userEvent.keyboard("{ArrowRight}");
		await expect(input.value).toBe("gestern");
		await waitFor(() => expect(lineOf(canvasElement, "sd-beleg").textContent).toContain("gestern ·"));
		// The first Tab reaches the calendar button (still the field), the second leaves.
		await userEvent.tab();
		await userEvent.tab();
		await waitFor(() => expect(input.value).toMatch(/^\d{2}\.\d{2}\.\d{4}$/));
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Year ghost"
	exportName="YearGhost"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("0101");
		await expect(input.value).toBe("01.01.");
		const g = ghostOf(canvasElement);
		await expect(g?.getAttribute("data-kind")).toBe("struct");
		await expect(g?.textContent).toBe(today().slice(0, 4));
		await userEvent.keyboard("{End}");
		await expect(input.value).toBe(`01.01.${today().slice(0, 4)}`);
		await expect(input.selectionStart).toBe(10);
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Echo"
	exportName="Echo"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("letzten fr");
		await waitFor(() => expect(lineOf(canvasElement, "sd-beleg").textContent).toMatch(/letzten Freitag · Freitag, \d+\. \S+ \d{4}/));
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Arrow stepping"
	exportName="ArrowStepping"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("{ArrowUp}");
		await expect(input.value).toBe(isoToDisplay(today()));
		// max is today: a further step up stops and says so.
		await userEvent.keyboard("{ArrowUp}");
		await expect(input.value).toBe(isoToDisplay(today()));
		// The caret stays in its group: put it in the month and step a week back.
		input.setSelectionRange(4, 4);
		await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
		await expect(input.selectionStart).toBe(4);
		await userEvent.keyboard("{PageDown}");
		await expect(input.value).not.toBe(isoToDisplay(today()));
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Far past hint"
	exportName="FarPast"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("01012020");
		// The first Tab reaches the calendar button (still the field), the second leaves.
		await userEvent.tab();
		await userEvent.tab();
		await waitFor(() => expect(lineOf(canvasElement, "sd-beleg").textContent).toContain("stimmt das Jahr?"));
		await expect(input.getAttribute("aria-invalid")).not.toBe("true");
		await userEvent.click(canvas.getByRole("button", { name: /Weiter/ }));
		await waitFor(() => expect(canvas.getByTestId("sd-sent").textContent).toBe("POST datum=2020-01-01"));
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Not understood"
	exportName="NotUnderstood"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("blub");
		// The first Tab reaches the calendar button (still the field), the second leaves.
		await userEvent.tab();
		await userEvent.tab();
		await waitFor(() => expect(lineOf(canvasElement, "sd-beleg").textContent).toContain("verstehen wir nicht"));
		await expect(input.getAttribute("aria-invalid")).toBe("true");
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Future direction (Frist)"
	exportName="Frist"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/Zahlungsfrist/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("0101{End}");
		const [d, m, y] = input.value.split(".");
		await expect(`${y}-${m}-${d}` >= today()).toBe(true);
		await userEvent.clear(input);
		await userEvent.keyboard("nächsten mo");
		// The first Tab reaches the calendar button (still the field), the second leaves.
		await userEvent.tab();
		await userEvent.tab();
		await waitFor(() => expect(input.value).toMatch(/^\d{2}\.\d{2}\.\d{4}$/));
	}}
>
	{#snippet template()}<Demo show="frist" />{/snippet}
</Story>

<Story
	name="English pack"
	exportName="English"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Receipt date/) as HTMLInputElement;
		// An offer to an empty field: on a wide screen the picks go with the first key.
		await canvas.findByRole("button", { name: "Yesterday" });
		await userEvent.click(input);
		await userEvent.keyboard("yesterday");
		await waitFor(() => expect(lineOf(canvasElement, "sd-beleg").textContent).toContain("yesterday ·"));
	}}
>
	{#snippet template()}<Demo show="english" />{/snippet}
</Story>

<Story
	name="Enter submits from a phrase"
	exportName="EnterSubmit"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("gestern{Enter}");
		// Posted without a leave: the guard settles the word, the form gets the ISO.
		await waitFor(() => expect(canvas.getByTestId("sd-sent").textContent).toMatch(/^POST datum=\d{4}-\d{2}-\d{2}$/));
		await expect(input.value).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Only a day is a question"
	exportName="DayOnly"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("15");
		await expect(input.value).toBe("15.");
		// A pause to read the receipt decides nothing: no check, no month named.
		await sleep(1200);
		await expect(canvasElement.querySelector('[data-slot="smart-status"]')?.getAttribute("data-s")).not.toBe("check");
		await expect(lineOf(canvasElement, "sd-beleg").textContent).not.toMatch(/\d{4}/);
		// The first Tab reaches the calendar button (still the field), the second leaves.
		await userEvent.tab();
		await userEvent.tab();
		await expect(input.value).toBe("15.");
		const chip = await waitFor(() => {
			const c = lineOf(canvasElement, "sd-beleg").querySelector<HTMLButtonElement>("[data-smart-chip]");
			if (!c) throw new Error("no offer chip");
			return c;
		});
		await expect(chip.textContent).toMatch(/^15\.\d{2}\.\d{4}$/);
		await userEvent.click(chip);
		await expect(input.value).toMatch(/^15\.\d{2}\.\d{4}$/);
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="ISO typed year first"
	exportName="TypedIso"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("2026-");
		await expect(input.value).toBe("2026-");
		await expect(lineOf(canvasElement, "sd-beleg").textContent).not.toContain("gibt’s nicht");
		await userEvent.keyboard("01-03");
		await expect(input.value).toBe("03.01.2026");
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Paste with a weekday"
	exportName="WeekdayPaste"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.paste("Do, 01.01.2026");
		await userEvent.tab();
		await userEvent.tab();
		await waitFor(() => expect(input.value).toBe("01.01.2026"));
		await userEvent.clear(input);
		await userEvent.paste("Fr, 01.01.2026");
		// At rest the question comes with both answers, one tap each.
		await waitFor(() => {
			const chips = [...lineOf(canvasElement, "sd-beleg").querySelectorAll("[data-smart-chip]")].map((c) => c.textContent?.trim());
			expect(chips).toEqual(["Do 01.01.", "Fr 02.01."]);
		});
		await expect(input.getAttribute("aria-invalid")).not.toBe("true");
		await userEvent.click(lineOf(canvasElement, "sd-beleg").querySelectorAll<HTMLElement>("[data-smart-chip]")[1]!);
		await expect(input.value).toBe("02.01.2026");
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Touch targets"
	exportName="TouchTargets"
	play={async ({ canvasElement }) => {
		// The calendar trigger is the mask's own box: the shell's full height,
		// 44 px wide, so it is the 44 px target by itself (anatomy parity).
		const trigger = canvasElement.querySelector<HTMLElement>('[data-testid="date-field-trigger"]')!;
		const tr = trigger.getBoundingClientRect();
		await expect(tr.width).toBeGreaterThanOrEqual(43.5);
		await expect(tr.height).toBeGreaterThanOrEqual(43.5);
		const keys = [canvasElement.querySelector<HTMLElement>('[data-slot="date-field-letters"]')!];
		for (const k of keys) {
			// The visible key stays small; under a finger its invisible hit area
			// (the kit's hit-area) is the 44 px canon (C13).
			await expect(k.getBoundingClientRect().height).toBeLessThan(44);
			await expect(k.classList.contains("hit-area")).toBe(true);
			if (!matchMedia("(any-pointer: coarse)").matches) continue;
			const hit = getComputedStyle(k, "::after");
			await expect(parseFloat(hit.width)).toBeGreaterThanOrEqual(44);
			await expect(parseFloat(hit.height)).toBeGreaterThanOrEqual(44);
			// A tap 3 px outside the glyph, inside the hit area, still lands on the key.
			const r = k.getBoundingClientRect();
			const at = document.elementFromPoint(r.left + r.width / 2, r.top - 3);
			await expect(at === k || k.contains(at)).toBe(true);
		}
		// A row field is 44 px under a finger in both engines, so the
		// DATE_ENGINE flip never shrinks a touch row at md and wider.
		if (matchMedia("(any-pointer: coarse)").matches) {
			// DateField loads the smart engine lazily, so wait for its shell.
			const smart = await waitFor(() => {
				const el = canvasElement.querySelector<HTMLElement>('[data-testid="sd-row-smart"] [data-slot="smart-shell"]');
				if (!el) throw new Error("the smart row field has not loaded");
				return el;
			});
			const mask = canvasElement.querySelector<HTMLElement>('[data-testid="sd-row-mask"] input')!;
			for (const el of [smart, mask]) await expect(el.getBoundingClientRect().height).toBeGreaterThanOrEqual(43.5);
		}
	}}
>
	{#snippet template()}
		<Demo show="beleg" keyboard="switch" />
		<div class="mt-6 form-rows flex max-w-[22.5rem] flex-col">
			<!-- Each row field carries its visible label (axe label-title-only). -->
			<div data-testid="sd-row-smart">
				<FieldGroup label="Datum (Zeile)" for="sd-row-smart-in">
					{#snippet children({ describedBy })}
						<DateField engine="smart" name="row-smart" id="sd-row-smart-in" label="Datum (Zeile)" size="row" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
			</div>
			<div data-testid="sd-row-mask">
				<FieldGroup label="Datum (Zeile, Maske)" for="sd-row-mask-in">
					{#snippet children({ describedBy })}
						<DateField engine="mask" name="row-mask" id="sd-row-mask-in" label="Datum (Zeile, Maske)" size="row" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
			</div>
		</div>
	{/snippet}
</Story>

<Story
	name="Enter on an open value says why"
	exportName="EnterOpen"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		const chipText = () =>
			lineOf(canvasElement, "sd-beleg").querySelector("[data-smart-chip]")?.textContent?.trim() ?? "";
		await userEvent.click(input);
		await userEvent.keyboard("15{Enter}");
		await waitFor(() => expect(chipText()).toMatch(/^15\.\d{2}\.\d{4}$/));
		await expect(canvas.getByTestId("sd-sent").textContent).toBe("");
		await expect(document.activeElement).toBe(input);
		await userEvent.clear(input);
		await userEvent.keyboard("ges{Enter}");
		await waitFor(() => expect(chipText()).toBe("gestern"));
		// Once the earlier chip has faded out, the line names no year.
		await waitFor(() => expect(lineOf(canvasElement, "sd-beleg").textContent).not.toMatch(/\d{4}/));
		await expect(canvas.getByTestId("sd-sent").textContent).toBe("");
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Echo B never clips the day"
	exportName="EchoFieldFit"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("letzten donnerstag");
		await sleep(200);
		const ghost = canvasElement.querySelector<HTMLElement>('[data-smart-for="sd-beleg"] [data-slot="smart-ghost"]');
		if (ghost && ghost.textContent) {
			// Drawn whole inside the input, or not at all.
			await expect(ghost.getBoundingClientRect().right).toBeLessThanOrEqual(input.getBoundingClientRect().right);
		} else {
			// Too long for the field: the line says the day instead, in its
			// short form („Do, 19.11.2026") when the long one would wrap, which
			// depends on today's month name, so both forms count.
			await expect(lineOf(canvasElement, "sd-beleg").textContent).toMatch(/Donnerstag,|Do, \d/);
		}
	}}
>
	{#snippet template()}<div style="max-width: 300px"><Demo show="beleg" echo="field" /></div>{/snippet}
</Story>

<Story
	name="Alt+Down lands on the day"
	exportName="CalendarFocus"
	play={async ({ canvas }) => {
		// Under a finger the calendar is a BottomSheet held in history
		// (page.state), which Storybook has no router for: the sheet and its
		// days are shown by DateField's „Phone sheet" story instead.
		if (matchMedia("(pointer: coarse)").matches) return;
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("01.10.2026");
		await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
		await waitFor(() =>
			expect(document.activeElement?.getAttribute("data-testid")).toBe("date-calendar-day-2026-10-01"),
			{ timeout: 2500 },
		);
		await userEvent.keyboard("{Escape}");
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="Overtype a group"
	exportName="OvertypeGroup"
	play={async ({ canvas }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("15.03.2026");
		// Select the day and type over it: the month and the year stay.
		input.setSelectionRange(0, 2);
		await userEvent.keyboard("07");
		await expect(input.value).toBe("07.03.2026");
		await expect(input.selectionStart).toBe(3);
		// The caret is now in the month: select it and type over it.
		input.setSelectionRange(3, 5);
		await userEvent.keyboard("04");
		await expect(input.value).toBe("07.04.2026");
		// Backspace twice after the day, then a new day.
		input.setSelectionRange(2, 2);
		await userEvent.keyboard("{Backspace}{Backspace}12");
		await expect(input.value).toBe("12.04.2026");
		await expect(input.selectionStart).toBe(3);
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story
	name="One completion per date"
	exportName="OneCompletion"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		const button = canvas.getByRole("button", { name: /Weiter/ });
		// Each completion moment is the button's charge turning full (the
		// moment's look is the shared pick; whether it plays is the button's).
		let pops = 0;
		const popWatch = new MutationObserver((records) => {
			for (const r of records)
				if (r.oldValue !== "full" && button.getAttribute("data-charge") === "full") pops++;
		});
		popWatch.observe(button, { attributes: true, attributeOldValue: true, attributeFilter: ["data-charge"] });
		const seen: string[] = [];
		const lineWatch = new MutationObserver(() => seen.push(lineOf(canvasElement, "sd-beleg").textContent ?? ""));
		lineWatch.observe(lineOf(canvasElement, "sd-beleg"), { subtree: true, childList: true, characterData: true });
		await userEvent.click(input);
		for (const key of "15.03.2026") {
			await userEvent.keyboard(key);
			await sleep(140);
		}
		await sleep(600);
		popWatch.disconnect();
		lineWatch.disconnect();
		await expect(pops).toBe(1);
		// The line never named a month or a year that differs from the final one.
		await expect(seen.some((t) => /Januar|Oktober|2020|2025/.test(t))).toBe(false);
		await expect(button.getAttribute("data-charge")).toBe("full");
	}}
>
	{#snippet template()}<Demo show="beleg" initial="" />{/snippet}
</Story>

<Story
	name="Choices stay one row"
	exportName="ChoicesOneRow"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("letzten m");
		await userEvent.click(canvas.getByLabelText(/Wofür/));
		const row = await waitFor(() => {
			const r = canvasElement.querySelector<HTMLElement>('[data-slot="date-field-choices"]');
			if (!r) throw new Error("no choices row");
			return r;
		});
		// One row: every chip on the same top, at a mouse and under a finger
		// (where the row is as tall as a 44 px target).
		const tops = [...row.querySelectorAll<HTMLElement>("[data-smart-chip]")].map((c) => Math.round(c.getBoundingClientRect().top));
		await expect(tops.length).toBeGreaterThan(1);
		await expect(new Set(tops).size).toBe(1);
		await expect(row.getBoundingClientRect().height).toBeLessThanOrEqual(matchMedia("(pointer: coarse)").matches ? 46 : 30);
	}}
>
	{#snippet template()}<div style="max-width: 320px"><Demo show="beleg" /></div>{/snippet}
</Story>

<Story
	name="Weekday question: Enter, then Enter"
	exportName="WeekdayEnter"
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.paste("Fr, 01.01.2026");
		// The first Enter is held once: the choices show, focus stays, nothing posts.
		await userEvent.keyboard("{Enter}");
		await waitFor(() =>
			expect(lineOf(canvasElement, "sd-beleg").querySelectorAll("[data-smart-chip]").length).toBe(2),
		);
		await expect(document.activeElement).toBe(input);
		await expect(canvas.getByTestId("sd-sent").textContent).toBe("");
		// The second Enter sends the date as written; nothing is chosen for the person.
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(canvas.getByTestId("sd-sent").textContent).toBe("POST datum=2026-01-01"));
	}}
>
	{#snippet template()}<Demo show="beleg" />{/snippet}
</Story>

<Story name="Field charge · edge" exportName="FieldChargeEdge">
	{#snippet template()}<Demo show="beleg" fieldCharge="edge" />{/snippet}
</Story>

<Story name="Field charge · ring + edge" exportName="FieldChargeRingEdge">
	{#snippet template()}<Demo show="beleg" fieldCharge="ring+edge" />{/snippet}
</Story>

<Story name="Refusal · B pop only" exportName="RefusalPop">
	{#snippet template()}<Demo show="beleg" refusal="pop" />{/snippet}
</Story>

<!-- Half a phone column (a date beside a Betrag): every sentence takes its
     short form before it grows. apps/docs/tests/kit/smart-line-fit.spec.ts types into
     these fields at 137, 152 and 173 px. -->
<!-- What each sentence becomes in half a phone column, typed and left by a
     still: every one on one row, its short form where the long one would
     wrap (the story above showed only empty fields). -->
<Story name="Half a column: the short forms" exportName="HalfColumnShortForms" tags={["!dev"]}>
	{#snippet template()}
		<div lang="de" class="grid gap-6">
			{#each [137, 152, 173] as w (w)}
				<section class="flex flex-col gap-2">
					<h3 class="text-meta font-semibold text-ink-700" lang="en">{w} px, today 29.10.2026</h3>
					<div class="flex flex-wrap items-start gap-x-6 gap-y-4">
						{#each [
							{ k: "future", type: "morgen", max: "2026-10-29", what: "max = today: morgen" },
							{ k: "past", type: "12.03.2024", max: undefined, what: "a far past year" },
							{ k: "far", type: "12.03.2028", max: undefined, what: "a far future year" },
							{ k: "day", type: "15", max: undefined, what: "only a day" },
							{ k: "words", type: "morgen früh", max: undefined, what: "words it cannot read" },
							{ k: "echo", type: "letzten sonntag", max: undefined, what: "a word, understood" }
						] as c (c.k)}
							<figure class="flex flex-col gap-1" style:width="{w}px">
								<figcaption class="text-micro text-ink-500" lang="en">{c.what}</figcaption>
								<SmartStill type={c.type} leave={c.k !== "echo"} frozen={false} focused={c.k === "echo"}>
									<FieldGroup label="Datum" for="hs-{w}-{c.k}">
										{#snippet children({ describedBy, invalid })}
											<SmartDateField id="hs-{w}-{c.k}" name="hs-{w}-{c.k}" size="pair" today="2026-10-29" max={c.max} {describedBy} {invalid} />
										{/snippet}
									</FieldGroup>
								</SmartStill>
							</figure>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Half a column: type into it" exportName="HalfColumnLines">
	{#snippet template()}
		<div lang="de" class="grid gap-6">
			{#each [137, 152, 173] as w (w)}
				<div class="flex flex-wrap items-start gap-6">
					{#each [{ k: "max", max: "2026-10-29" }, { k: "free", max: undefined }] as f (f.k)}
						<div style:width="{w}px">
							<FieldGroup label="Datum" for="hc-{w}-{f.k}">
								{#snippet children({ describedBy, invalid })}
									<SmartDateField id="hc-{w}-{f.k}" name="hc-{w}-{f.k}" size="pair" today="2026-10-29" max={f.max} {describedBy} {invalid} />
								{/snippet}
							</FieldGroup>
						</div>
					{/each}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Hero skin" exportName="Hero">
	{#snippet template()}<Demo show="hero" />{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}<Demo show="states" />{/snippet}
</Story>

<Story name="Echo · B in the field" exportName="EchoField" tags={["!dev"]}>
	{#snippet template()}<Demo show="beleg" echo="field" />{/snippet}
</Story>

<Story name="Echo · C only after leave" exportName="EchoLeave" tags={["!dev"]}>
	{#snippet template()}<Demo show="beleg" echo="leave" />{/snippet}
</Story>

<Story
	name="Keyboard · C Abc key"
	exportName="KeyboardSwitch"
	tags={["!dev"]}
	play={async ({ canvas, canvasElement }) => {
		const input = canvas.getByLabelText(/Belegdatum/) as HTMLInputElement;
		await userEvent.click(input);
		await userEvent.keyboard("15. märz ");
		// Back to digits for the year: the swap is not a leave.
		await userEvent.click(canvas.getByRole("button", { name: /Abc/ }));
		await sleep(100);
		await expect(document.activeElement).toBe(input);
		await expect(input.value).toBe("15. märz ");
		await expect(input.getAttribute("aria-invalid")).not.toBe("true");
		await expect(lineOf(canvasElement, "sd-beleg").querySelector("[data-smart-chip]")).toBe(null);
		await userEvent.keyboard("2025");
		// Leave for the next field (Abc and the calendar are both still the field).
		await userEvent.click(canvas.getByLabelText(/Wofür/));
		await waitFor(() => expect(input.value).toBe("15.03.2025"));
	}}
>
	{#snippet template()}<Demo show="beleg" keyboard="switch" />{/snippet}
</Story>
