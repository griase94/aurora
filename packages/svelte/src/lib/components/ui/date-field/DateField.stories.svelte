<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { DateField } from "./index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { AmountField, HeroPair } from "../hero-field/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { YEAR } from "$kit/fixtures/verein";
	import { todayIn } from "../../../engines/date/zone.js";
	import { runtimeTimeZone } from "../../../engines/date/zone.js";
	/** Today as an app without its own provider counts it (AuroraContext's default zone: the runtime's). */
	const kitToday = () => todayIn(runtimeTimeZone());
	import SmartStill from "../smart-field/SmartStill.svelte";
	import SmartDemo from "./SmartDateField.demo.svelte";
	import DateCalendar from "./DateCalendar.svelte";
	import { dateChromeMessagesDe } from "../../../locales/de/index.js";
	import { BottomSheet } from "../bottom-sheet/index.js";
	import OverlayFrame from "../dialog/OverlayFrame.svelte";

	import BoundDemo from "./DateFieldBound.demo.svelte";
	import QuickPicksDemo from "./DateQuickPicks.demo.svelte";
	import HeroDateSides from "./HeroDateSides.demo.svelte";
	import { DATE_QUICK_AT, type DateQuickAt } from "./index.js";
	const QUICK_AT: DateQuickAt[] = ["auto", "line", "inside", "label", "calendar"];

	// Invented dates inside the fixture year. The Handbuch renders every
	// VariantMatrix cell twice (Light and Dark), so each rendered field takes
	// its own id: a fixed one would appear twice in one document.
	const BELEG = `${YEAR}-10-12`;
	// The invalid specimens say „Das liegt in der Zukunft“, so they show a date
	// that stays in the future whenever the page is read.
	const FUTURE = "2099-10-12";
	let seq = 0;
	function nextId(): string {
		seq += 1;
		return `datefield-specimen-${seq}`;
	}

	const IMPORT_LINE = 'import { DateField } from "@aurora/svelte/date-field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"Accept a calendar date by typing or picking, in one mask with one parser and one set of sentences. It comes at form size or beside an amount in an entry form.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/date-field/DateField.svelte",
		anatomy: [
			{ n: 1, label: "Field: a text <input> with the TT.MM.JJJJ mask", selector: 'input[data-component="date-field"]' },
			{ n: 2, label: "Calendar trigger: opens the picker (popover, or a sheet on a phone)", selector: "button[aria-haspopup]" },
			{ n: 3, label: "Beside a Betrag (size=hero): the same field at the Betrag's 56px", selector: "#datefield-anatomy-hero" },
		],
		keymap: [
			{ keys: "0–9", effect: "Types the date; the dots appear by themselves (12102026 → 12.10.2026).", provenBy: "Keyboard" },
			{ keys: "Tab (leaving the field)", effect: "Checks the date: an impossible or out-of-range one stays as typed and is refused with a sentence.", provenBy: "Keyboard" },
			{ keys: "Tab (leaving, smart engine)", effect: "Commits what was read: a word or a left-out year becomes TT.MM.JJJJ; a day alone („15.“) stays and is offered as a chip.", provenBy: "SmartLeaveKeyboard" },
			{ keys: "Enter (smart engine)", effect: "A whole date submits the form; a value that is not a day yet holds once and says why (a chip or a sentence), focus stays.", provenBy: "SmartKeyboard" },
			{ keys: "A–Z (smart engine)", effect: "Switches to words (gestern, letzten Fr, 15. März); the word finishes itself as a ghost.", provenBy: "SmartKeyboard" },
			{ keys: "→ / End (at the end, smart engine)", effect: "Takes the ghost: the rest of the word, or the year that arrived. Tab leaves without taking a word's ghost; a year still arrives on its own.", provenBy: "SmartKeyboard" },
			{ keys: "Up / Down (smart engine)", effect: "One day later / earlier (empty: today); Shift a week. Stops at min/max and says the wall.", provenBy: "SmartKeyboard" },
			{ keys: "PageUp / PageDown (smart engine)", effect: "One month, clamped to the month's last day.", provenBy: "SmartKeyboard" },
			{ keys: "Esc (smart engine)", effect: "Dismisses the ghost; a second Esc is the dialog's.", provenBy: "SmartKeyboard" },
			{ keys: "Alt+↓ (smart engine)", effect: "Opens the calendar.", provenBy: "SmartKeyboard" },
			{ keys: "↑ ↓ ← → (calendar)", effect: "Move the focused day: a day left/right, a week up/down.", provenBy: "CalendarKeyboard" },
			{ keys: "PageUp / PageDown (calendar)", effect: "A month back / on, clamped to the month's last day; Shift a year.", provenBy: "CalendarKeyboard" },
			{ keys: "Enter / Space (calendar)", effect: "Picks the focused day.", provenBy: "CalendarKeyboard" },
		],
		canon: [
			{ size: "field", classes: "FIELD_CLASS: h-11 min-h-11 (flat 44, no md: step)", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "strong", classes: "the field's box, the date at text-title-s 600 (the plain size under 12rem)", guard: "packages/svelte/src/lib/components/ui/hero-field/strong-size.test.ts" },
			{ size: "row", classes: "FIELD_CLASS at --au-control-h-row (the toolbar canon)", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "hero", classes: "HERO_WRAP at the Betrag's 56px, the figure at the Betrag's size (HeroPair publishes --hero-figure-size; alone clamp(18px, 8cqi, 24px)); heroAnatomy=\"field\": FIELD_CLASS + h-14 min-h-14", guard: "packages/svelte/src/lib/components/ui/hero-field/hero-field.test.ts" },
			{ size: "hero field (smart engine)", classes: "FIELD_SHELL_CLASS at 56px ([data-size=pair]); in half a column the insets, the calendar zone and the value step like PAIR_INPUT, and the status rides on the calendar when the date would not fit beside it (measured)", guard: "PairFit (play)" },
			{ size: "hero figure (smart engine)", classes: "HERO_INPUT's clamp(18px, 8cqi, 24px) and placeholder rule on the smart shell; the calendar glyph leading, a lock in its place when read-only", guard: "packages/svelte/src/lib/components/ui/date-field/SmartDateField.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--card", "--ring", "--sev-critical-accent", "--sev-critical-text", "--placeholder", "--ink-500"],
		related: ["Components/Fields/AmountField", "Components/Fields/FieldGroup", "Components/Fields/Input", "Components/JahrField"],
		guards: [
			"tests/unit/DateCalendar.test.ts",
			"packages/svelte/src/lib/components/ui/date-field/SmartDateField.test.ts",
			"packages/svelte/src/lib/components/ui/date-field/smart-date.test.ts",
			"tests/unit/date-phrases.test.ts",
			"apps/docs/tests/kit/smart-line-fit.spec.ts",
		],
		knownIssues: [
			{
				date: "2026-10-26",
				what: "AmountField has no read-only state; a hero field is an entry control and no caller shows a fixed Betrag in one. The DateField beside a Betrag does take `readonly`.",
				where: "packages/svelte/src/lib/components/ui/hero-field/AmountField.svelte",
				kind: "note",
			},
			{
				date: "2026-10-27",
				what: "The compact field's hover is the field family's one edge step (--field-edge to --field-edge-hover: Light alpha .48 to .64, Dark .34 to .46), the same as Input and Select. It reads quiet beside the calendar glyph's ink step. A stronger step would change every field, so it belongs to the token layer (lead), not to this component.",
				where: "packages/svelte/src/lib/components/ui/field-class/index.ts",
				kind: "note",
			},
		],
		history: [
			{
				date: "2026-08-04",
				ruling: "One mask, one parser and one set of sentences behind both date chromes (DateFieldCore), after three date inputs parsed and refused dates three different ways.",
				ref: "datumsfeld-248",
			},
			{
				date: "2026-10-26",
				ruling: "The hero date merges into this component as size=\"hero\" (ui/hero-field/DateField stays as a deprecated shim until the next major version); focus is focus-ring everywhere; the bound sentences say what to do („Geht erst ab dem 01.01.2026.“).",
			},
			{
				date: "2026-10-29",
				ruling: "Two engines, one field: `engine=\"smart\"` runs the smart-field date inside the same anatomy, so there is no second date component. DATE_ENGINE stays `mask` until the app-adoption PR moves the routes' server reads to `parseDateText`.",
			},
			{
				date: "2026-10-31",
				ruling: "DATE_ENGINE is `smart`: every form action reads its dates through a form-date parser (the reference app's isoDates), which also reads a typed phrase posted without JS. The calendar takes PageUp/PageDown (Shift a year).",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/DateField",
		component: DateField,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			size: { control: "select", options: ["field", "strong", "row", "hero"], description: "`field` 44px form control, `strong` the same with a firmer, slightly larger date, `row` takes the row height of its scope, `hero` the date beside a Betrag (56px)." },
			engine: { control: "inline-radio", options: ["mask", "smart"], description: "What runs inside the field: `mask` (the plain mask) or `smart` (words, the year that arrives, arrow steps, the one live line). Default `smart`." },
			statusAt: { control: "inline-radio", options: ["edge", "inside", "badge"], description: "`engine=\"smart\"` only: where the status sits beside the calendar (default DATE_STATUS_AT, `inside`)." },
			heroAnatomy: { control: "inline-radio", options: ["field", "figure"], description: "`size=\"hero\"` only: `field` (default) or `figure`, the Betrag's twin figure." },
			calendarAt: { control: "inline-radio", options: ["start", "end"], description: "`size=\"hero\"` as a figure, smart engine: the calendar at the `start` (default), like an amount's sign, or at the `end`, as in every other date field." },
			min: { control: "text", description: "Earliest date, ISO, inclusive." },
			max: { control: "text", description: "Latest date, ISO, inclusive." },
			disabled: { control: "boolean" },
			readonly: { control: "boolean" },
		},
		// max: a Belegdatum ends today, so a left-out year never lands next year.
		args: { name: "datum", value: BELEG, size: "field", engine: "mask", max: kitToday(), disabled: false, readonly: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-64 max-w-full">
			<FieldGroup label="Belegdatum" for="datefield-playground" hint="Das Datum auf dem Kassenzettel.">
				{#snippet children({ describedBy })}
					<DateField {...args} id="datefield-playground" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<!-- The same playground on the smart engine, with a Beleg's bound: a link
     can open it directly (URL args drop select and radio options). -->
<Story name="Smart playground" exportName="SmartPlayground" args={{ engine: "smart", value: "" }}>
	{#snippet template(args)}
		<div class="w-64 max-w-full">
			<FieldGroup label="Belegdatum" for="datefield-smart-playground" hint="Das Datum auf dem Kassenzettel.">
				{#snippet children({ describedBy })}
					<DateField {...args} id="datefield-smart-playground" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<!-- `bind:value` on both engines: the shared state shows beside each field. -->
<Story name="Bound value" exportName="BoundValue">
	{#snippet template()}
		<BoundDemo />
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-64 max-w-full">
					<FieldGroup label="Belegdatum" for="datefield-stage" hint="Das Datum auf dem Kassenzettel.">
						{#snippet children({ describedBy })}
							<DateField id="datefield-stage" name="datum" value={BELEG} quick={["heute", "gestern"]} aria-describedby={describedBy} />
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
				<div class="grid w-full max-w-md gap-4 sm:grid-cols-2">
					<FieldGroup label="Belegdatum" for="datefield-anatomy">
						{#snippet children({ describedBy })}
							<DateField id="datefield-anatomy" name="datum" value={BELEG} aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
					<FieldGroup label="Datum" for="datefield-anatomy-hero">
						{#snippet children({ describedBy })}
							<DateField id="datefield-anatomy-hero" size="hero" name="datum_hero" value={BELEG} aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The three parts the smart engine adds, pinned on a field caught mid-word:
     the year arrives as a ghost after „15.3.", the status rings, the line echoes the day
     (none of them was pinned). -->
<Story name="Smart engine anatomy" exportName="SmartAnatomy" tags={["!dev"]}>
	{#snippet template()}
		<Anatomy
			parts={[
				{ n: 1, label: "Status: ring while typing, check when understood", selector: '[data-slot="smart-status"]' },
				{ n: 2, label: "Ghost: the rest of a word, or the year that arrived", selector: '[data-slot="smart-ghost"]' },
				{ n: 3, label: "The one line: the echo with its weekday, problems, chips", selector: "[data-smart-line] .smart-line-cell:not([inert])" },
			]}
		>
			{#snippet specimen()}
				<div class="w-full max-w-xs">
					<SmartStill type="15.3." ready={() => import("./SmartDateField.svelte")}>
						<FieldGroup label="Belegdatum" for="datefield-smart-anatomy" hint="Das Datum auf dem Kassenzettel.">
							{#snippet children({ describedBy })}
								<DateField id="datefield-smart-anatomy" engine="smart" name="datum" today={`${YEAR}-10-14`} aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
					</SmartStill>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!--
			Four sizes of ONE control. The hero is shown the way it ships: the
			figure beside its sibling, the Betrag, in a HeroPair (one figure size);
			„hero field" is the other anatomy of owner decision.
		-->
		<VariantMatrix variants={["field", "strong", "row", "hero", "hero field"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				{#if v === "hero" || v === "hero field"}
					<!-- A matrix cell is a table cell: from sm the pair takes an explicit
					     width (capped by the viewport less the matrix furniture), on a
					     phone the stacked cell is a block and the pair fills it, as in an
					     app. HeroPair stacks it in any row too narrow for a whole date in
					     each half. -->
					<div class="sm:w-[min(28rem,calc(100vw-12rem))]">
					<HeroPair>
						<FieldGroup label="Betrag" for="{id}-betrag">
							{#snippet children({ describedBy })}
								<AmountField id="{id}-betrag" name="betrag" value="42,80" direction="out" sign="minus" aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
						<FieldGroup label="Datum" for={id}>
							{#snippet children({ describedBy })}
								<DateField {id} size="hero" heroAnatomy={v === "hero field" ? "field" : "figure"} name="datum" value={BELEG} aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
					</HeroPair>
					</div>
				{:else}
					<div class="sm:w-64">
						<FieldGroup label="Belegdatum" for={id}>
							{#snippet children({ describedBy })}
								<DateField {id} size={v as "field" | "strong" | "row"} name="datum" value={BELEG} aria-describedby={describedBy} />
							{/snippet}
						</FieldGroup>
					</div>
				{/if}
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<!-- The large date over a plain one: its calendar at either side, in every state. -->
<Story name="Calendar sides" exportName="HeroDateSides">
	{#snippet template()}
		<HeroDateSides />
	{/snippet}
</Story>

{#snippet statesMatrix(engine: "mask" | "smart")}
	<div>
	{#each ["field", "hero", "hero field"] as size (size)}
				<div class="mb-6">
					{#if size !== "field"}
						<h3 class="text-ink-700 mb-3 text-sm font-semibold">{size === "hero" ? "Beside a Betrag (size=\"hero\"), the figure" : "Beside a Betrag, the field grammar (heroAnatomy=\"field\")"}</h3>
					{/if}
					<!-- Captions first: a disabled or read-only field reserves no line, so
					     captions under the fields would not share a row. -->
					<StatesRow captionFirst
						states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
						rule={size === "hero"
							? "The shell takes the critical edge (`HERO_WRAP_ERROR`) and the alert icon at the ruler (`HERO_INVALID_ICON`). A read-only figure has a lock in the calendar trigger's place."
							: size === "hero field"
								? "The field grammar at the Betrag's 56px: the same edge, icon, read-only and disabled states as every date field, so the row keeps one height and the Betrag stays the only figure."
								: "`aria-invalid` draws the critical edge and the icon inside the field; read-only keeps the box with a quieter edge and a lock, disabled is quiet, and flat in Dark."}
						ruleSource={size === "hero" ? "ui/hero-field/hero-field-class.ts" : "ui/field-class/index.ts"}
					>
						{#snippet specimen(state)}
							{@const id = nextId()}
							{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
							<!-- The width of a phone's column; the field and its sentence both fill it. -->
							<div class="w-72 max-w-full">
								<FieldGroup
									label="Belegdatum"
									for={id}
									hint={invalid ? undefined : "Das Datum auf dem Kassenzettel."}
									error={invalid ? "Das liegt in der Zukunft. Spätestens heute." : undefined}
								>
									{#snippet children({ describedBy, invalid: inv })}
										<DateField
											{id}
											{engine}
											size={size === "field" ? "field" : "hero"}
											heroAnatomy={size === "hero" ? "figure" : "field"}
											name="datum"
											value={state === "ruhe" || state === "hover" ? "" : invalid ? FUTURE : BELEG}
											disabled={state === "gesperrt"}
											readonly={state === "lesen"}
											aria-invalid={inv}
											aria-describedby={describedBy}
										/>
									{/snippet}
								</FieldGroup>
							</div>
						{/snippet}
					</StatesRow>
				</div>
			{/each}
	</div>
{/snippet}

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			Both sizes, every state. Invalid shows what the person meets after a
			refused date: the red edge, the alert icon inside the field (at the
			hero's ruler), and the sentence under it, which replaces the hint.
		-->
		{@render statesMatrix("mask")}
	{/snippet}
</Story>

<Story name="Engines" exportName="Engines" tags={["!dev"]}>
	{#snippet template()}
		<!--
			One field, two engines, the same anatomy. Above: the Belegdatum at
			rest, which must read the same in both (the flip changes behaviour,
			not the form). Below: the word „gestern" typed into each; the mask
			takes digits only, the smart engine reads the day.
		-->
		<VariantMatrix variants={["mask", "smart"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				<div class="flex flex-col gap-4" style:width="min(18rem, 100%)">
					<FieldGroup label="Belegdatum" for={id} hint="Das Datum auf dem Kassenzettel.">
						{#snippet children({ describedBy })}
							<DateField
								{id}
								engine={v as "mask" | "smart"}
								name="datum"
								value={BELEG}
								quick={["heute", "gestern"]}
								aria-describedby={describedBy}
							/>
						{/snippet}
					</FieldGroup>
					<SmartStill type="gestern" target="input" frozen={false} ready={() => import("./SmartDateField.svelte")}>
						<FieldGroup label="Belegdatum" for="{id}-typed" hint="Das Datum auf dem Kassenzettel.">
							{#snippet children({ describedBy })}
								<DateField
									id="{id}-typed"
									engine={v as "mask" | "smart"}
									name="datum_typed"
									today={`${YEAR}-10-14`}
									aria-describedby={describedBy}
								/>
							{/snippet}
						</FieldGroup>
					</SmartStill>
					{#if v === "mask"}
						<p class="text-meta text-ink-500">„gestern“ typed: the mask takes digits only, so the field stays empty.</p>
					{/if}
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<!-- Where the quick picks stand: one entry form, `quickAt` switches it. -->
<Story
	name="Quick picks"
	exportName="QuickPicks"
	args={{ quickAt: DATE_QUICK_AT, picks: "today-yesterday", size: "hero", beside: true, hint: false, value: "" }}
	argTypes={{
		quickAt: { control: "inline-radio", options: QUICK_AT, description: "`auto` (default): in the frame on a wide screen, in the row under it on a phone. `line`: the row under the frame. `inside`: in the frame, gone while the person types. `label`: the end of the label's row. `calendar`: only in the calendar." },
		picks: { control: "inline-radio", options: ["today-yesterday", "today-tomorrow", "due", "long"], description: "The list: named days, or picks of the app's own." },
		size: { control: "inline-radio", options: ["field", "strong", "hero"] },
		beside: { control: "boolean", description: "Whether the amount stands beside the date. Beside it the frame has no room for the picks." },
		// Its type, or a link's `args=hint:!true` is read as the field's own text prop and dropped.
		hint: { control: "boolean", type: "boolean", description: "A hint keeps the picks in a row of their own under it." },
	}}
>
	{#snippet template(args)}
		<QuickPicksDemo
			beside={Boolean(args.beside)}
			quickAt={args.quickAt as DateQuickAt}
			picks={args.picks as "today-yesterday"}
			size={args.size as "hero"}
			hint={Boolean(args.hint)}
			value={String(args.value ?? "")}
			disabled={Boolean(args.disabled)}
		/>
	{/snippet}
</Story>

<Story name="Quick pick placements" exportName="QuickPickPlacements" args={{ picks: "today-yesterday", size: "field" }}>
	{#snippet template(args)}
		<QuickPicksDemo show="placements" picks={args.picks as "today-yesterday"} size={args.size as "hero"} />
	{/snippet}
</Story>

<Story name="Quick pick states" exportName="QuickPickStates" args={{ quickAt: DATE_QUICK_AT, picks: "today-yesterday", size: "field" }}>
	{#snippet template(args)}
		<QuickPicksDemo show="states" quickAt={args.quickAt as DateQuickAt} picks={args.picks as "today-yesterday"} size={args.size as "hero"} />
	{/snippet}
</Story>

<Story name="Phone sheet" exportName="PhoneSheet" tags={["!dev"]}>
	{#snippet template()}
		<!--
			What a tap on the calendar opens under a finger: the BottomSheet with
			the bound as its subtitle and 44px days. In the app the sheet is a
			history entry (page.state), which Storybook has no router for; this
			frame holds the same sheet and calendar open, in a phone-sized frame.
		-->
		<div class="max-w-[390px]">
			<OverlayFrame fit height="41rem">
				{#snippet children(to)}
					<BottomSheet
						open
						title={dateChromeMessagesDe.chooseDay("Belegdatum")}
						description={dateChromeMessagesDe.selectable(undefined, `${YEAR}-10-14`, `${YEAR}-10-14`)}
						portal={to}
					>
						<div class="px-5">
							<DateCalendar value={BELEG} max={`${YEAR}-10-14`} label="Belegdatum" quick={["heute", "gestern"]} cellPx={44} onselect={() => {}} />
						</div>
					</BottomSheet>
				{/snippet}
			</OverlayFrame>
		</div>
	{/snippet}
</Story>

<Story name="Smart engine moments" exportName="SmartMoments" tags={["!dev"]}>
	{#snippet template()}<SmartDemo show="moments" />{/snippet}
</Story>

<Story name="Smart engine keyboard" exportName="SmartKeyboard" play={async ({ canvas, canvasElement, userEvent }) => {
	// The smart chunk may still be loading: until then the stand-in is the mask.
	for (let i = 0; i < 50 && !canvasElement.querySelector("[data-slot=smart-input]"); i++) {
		await new Promise((r) => setTimeout(r, 100));
	}
	const smart = canvas.getByRole("textbox", { name: "Belegdatum" }) as HTMLInputElement;
	await userEvent.click(smart);
	const v = (): string => smart.value;
	await userEvent.keyboard("yest");
	await userEvent.keyboard("{ArrowRight}");
	if (v() !== "yesterday") throw new Error(`→ must take the ghost, got “${v()}”`);
	await userEvent.clear(smart);
	await userEvent.keyboard("{ArrowUp}");
	if (v() !== "14.10.2026") throw new Error(`↑ on empty is today, got „${v()}“`);
	await userEvent.keyboard("{ArrowUp}");
	if (v() !== "14.10.2026") throw new Error("↑ at max must stop at the wall");
	await userEvent.keyboard("{ArrowDown}{Shift>}{ArrowDown}{/Shift}");
	if (v() !== "06.10.2026") throw new Error(`↓ then Shift+↓ is a day and a week back, got „${v()}“`);
	await userEvent.keyboard("{PageDown}");
	if (v() !== "06.09.2026") throw new Error(`PageDown is a month back, got „${v()}“`);
	// Enter on a value that is not a day yet holds once: the line offers the
	// day as a chip, focus stays, nothing is sent.
	await userEvent.clear(smart);
	await userEvent.keyboard("15{Enter}");
	const line = () =>
		canvasElement.querySelector(`[data-smart-line][data-smart-for="${smart.id}"] [data-smart-chip]`)?.textContent?.trim() ?? "";
	for (let i = 0; i < 30 && !/^15\.\d{2}\.\d{4}$/.test(line()); i++) await new Promise((r) => setTimeout(r, 50));
	if (!/^15\.\d{2}\.\d{4}$/.test(line())) throw new Error(`Enter on „15“ must offer the day, got „${line()}“`);
	if (document.activeElement !== smart) throw new Error("Enter on an open value keeps focus in the field");
	if (smart.form?.dataset.sent) throw new Error("Enter on an open value must not send the form");
}}>
	{#snippet template()}
		<!-- A form, so Enter has something to submit (or to hold). -->
		<form class="w-64 max-w-full" onsubmit={(e) => { e.preventDefault(); e.currentTarget.dataset.sent = "1"; }}>
			<FieldGroup label="Belegdatum" for="datefield-smart-keyboard" hint="Das Datum auf dem Kassenzettel.">
				{#snippet children({ describedBy })}
					<DateField
						id="datefield-smart-keyboard"
						engine="smart"
						name="datum"
						today="2026-10-14"
						max="2026-10-14"
						aria-describedby={describedBy}
					/>
				{/snippet}
			</FieldGroup>
		</form>
	{/snippet}
</Story>

<Story name="Smart engine, leave by keyboard" exportName="SmartLeaveKeyboard" tags={["!dev"]} play={async ({ canvas, canvasElement, userEvent }) => {
	// A leave by Tab runs the same check as a click outside, also when it
	// passes through the field's own calendar trigger. The Tab out
	// of the document is pinned in bind-input.test.ts.
	for (let i = 0; i < 50 && canvasElement.querySelectorAll("[data-slot=smart-input]").length < 4; i++) {
		await new Promise((r) => setTimeout(r, 100));
	}
	const settle = () => new Promise((r) => setTimeout(r, 150));
	const field = (name: string) => canvas.getByRole("textbox", { name }) as HTMLInputElement;
	const lineOf = (el: HTMLInputElement) =>
		canvasElement.querySelector(`[data-smart-line][data-smart-for="${el.id}"]`) as HTMLElement;
	const run = async (name: string, keys: string, tabs: string) => {
		const el = field(name);
		await userEvent.click(el);
		await userEvent.keyboard(keys);
		await userEvent.keyboard(tabs);
		await settle();
		return el;
	};
	const day = await run("Nur ein Tag", "15", "{Tab}{Tab}");
	if (day.getAttribute("aria-invalid") !== "true") throw new Error("15, Tab, Tab must ask which month (aria-invalid)");
	if (!lineOf(day).querySelector("button")) throw new Error("15, Tab, Tab must offer the date as a chip");
	const dm = await run("Tag und Monat", "15.10", "{Tab}{Tab}");
	if (!/^15\.10\.\d{4}$/.test(dm.value)) throw new Error(`15.10, Tab, Tab must commit the year, got „${dm.value}“`);
	const word = await run("Unklar", "morgen früh", "{Tab}{Tab}");
	if (word.getAttribute("aria-invalid") !== "true") throw new Error("an unreadable phrase left by Tab must be invalid");
	const back = await run("Zurück", "15", "{Shift>}{Tab}{/Shift}");
	if (back.getAttribute("aria-invalid") !== "true") throw new Error("15, Shift+Tab must ask which month");
}}>
	{#snippet template()}
		<div class="flex w-72 max-w-full flex-col gap-3">
			{#each [{ label: "Nur ein Tag", key: "day" }, { label: "Tag und Monat", key: "dm" }, { label: "Unklar", key: "word" }, { label: "Zurück", key: "back" }] as { label, key } (key)}
				<FieldGroup {label} for="datefield-leave-{key}">
					{#snippet children({ describedBy })}
						<DateField id="datefield-leave-{key}" engine="smart" name="datum_{key}" today="2026-10-14" max="2026-10-14" aria-describedby={describedBy} />
					{/snippet}
				</FieldGroup>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Engines at rest, one anatomy" exportName="EnginesAnatomy" tags={["!dev"]} play={async ({ canvasElement }) => {
	// The flip of DATE_ENGINE changes behaviour, never the form: at rest the
	// smart engine's glyph, calendar box and text box match the mask's within
	// half a pixel, at every size.
	for (let i = 0; i < 50 && canvasElement.querySelectorAll("[data-slot=smart-input]").length < 8; i++) {
		await new Promise((r) => setTimeout(r, 100));
	}
	await new Promise((r) => setTimeout(r, 300));
	const measure = (row: HTMLElement) => {
		const input = row.querySelector<HTMLInputElement>("input[type=text]")!;
		const outer = (input.closest("[data-slot=smart-shell]") ?? input.closest("[data-slot=date-field], .relative") ?? input).getBoundingClientRect();
		const glyph = row.querySelector("svg.lucide-calendar")!.getBoundingClientRect();
		const trigger = row.querySelector<HTMLElement>("[data-slot=popover-trigger]")!.getBoundingClientRect();
		const r = input.getBoundingClientRect();
		const cs = getComputedStyle(input);
		const textRight = outer.right - (r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth));
		const textLeft = r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) - outer.left;
		return {
			glyphRight: outer.right - glyph.right,
			glyphSize: glyph.width,
			triggerW: trigger.width,
			triggerH: trigger.height,
			textRight,
			textLeft,
			font: parseFloat(cs.fontSize),
		};
	};
	const off: string[] = [];
	for (const pair of canvasElement.querySelectorAll<HTMLElement>("[data-anatomy-pair]")) {
		const [mask, smart] = [...pair.querySelectorAll<HTMLElement>("[data-engine]")];
		const a = measure(mask!);
		const b = measure(smart!);
		for (const k of Object.keys(a) as (keyof typeof a)[])
			if (Math.abs(a[k] - b[k]) > 0.5) off.push(`${pair.dataset.anatomyPair} ${k}: mask ${a[k].toFixed(2)} smart ${b[k].toFixed(2)}`);
	}
	if (off.length) throw new Error(`The engines differ at rest: ${off.join("; ")}`);
}}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each [
				{ key: "field, empty", size: "field", width: "18rem", value: "" },
				{ key: "field, a date", size: "field", width: "18rem", value: BELEG },
				{ key: "pair, a date", size: "hero", width: "18rem", value: BELEG },
				{ key: "pair, half a column", size: "hero", width: "10rem", value: BELEG },
				{ key: "pair, 8.5rem", size: "hero", width: "8.5rem", value: BELEG },
				{ key: "figure, empty", size: "figure", width: "18rem", value: "" },
				{ key: "figure, a date", size: "figure", width: "18rem", value: BELEG }
			] as row (row.key)}
				<div class="flex flex-wrap gap-4" data-anatomy-pair={row.key}>
					{#each ["mask", "smart"] as engine (engine)}
						{@const id = `anat-${engine}-${row.key.replace(/[^a-z0-9]+/g, "-")}`}
						<div data-engine={engine} style:width={row.width}>
							<FieldGroup label={engine} for={id}>
								{#snippet children({ describedBy })}
									<DateField
										{id}
										engine={engine as "mask" | "smart"}
										size={row.size === "figure" ? "hero" : (row.size as "field" | "hero")}
										heroAnatomy={row.size === "figure" ? "figure" : "field"}
										name="datum"
										value={row.value}
										aria-describedby={describedBy}
									/>
								{/snippet}
							</FieldGroup>
						</div>
					{/each}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Paired date in half a column" exportName="PairFit" tags={["!dev"]} play={async ({ canvasElement }) => {
	// Every paired date, both engines, valid and refused, at the halves of a
	// 360, 390 and 400 % phone: the value never clips.
	await new Promise((r) => setTimeout(r, 1500));
	const clipped = [...canvasElement.querySelectorAll<HTMLInputElement>("input[data-component=date-field], [data-slot=smart-input]")]
		.filter((el) => el.scrollWidth > el.clientWidth + 1)
		.map((el) => `${el.id} (${el.clientWidth}px for ${el.scrollWidth})`);
	if (clipped.length) throw new Error(`Clipped: ${clipped.join(", ")}`);
	// A status in the calendar's place stands where the glyph did, on the
	// text's line, and the glyph is not under it.
	const outside = [...canvasElement.querySelectorAll<HTMLElement>("[data-slot=smart-shell]")]
		.map((shell) => {
			const badge = shell.querySelector<HTMLElement>(":is(.smart-trail, .smart-lead) > .smart-status:not([data-s=none])");
			if (!badge) return null;
			const s = shell.getBoundingClientRect();
			const b = badge.getBoundingClientRect();
			const line = Math.abs((b.top + b.bottom) / 2 - (s.top + s.bottom) / 2) <= 1;
			const glyph = badge.parentElement?.querySelector("button svg");
			const alone = !glyph || badge.dataset.s === "check" || getComputedStyle(glyph).opacity === "0";
			return b.right > s.right - 4 || b.left < s.left || !line || !alone ? shell.querySelector("input")?.id : null;
		})
		.filter(Boolean);
	if (outside.length) throw new Error(`Status off the calendar's place: ${outside.join(", ")}`);
}}>
	{#snippet template()}
		<div class="flex flex-col gap-4">
			{#each [173, 152, 137] as w (w)}
				<div class="flex flex-wrap items-start gap-4">
					<span class="text-meta text-ink-500 basis-full">A {w} px column</span>
					{#each ["mask", "smart"] as engine (engine)}
						{#each [false, true] as refused (refused)}
							{@const id = nextId()}
							{@const figId = engine === "smart" ? nextId() : ""}
							<div style:width="{w}px">
								<FieldGroup
									label={`${engine}${refused ? ", refused" : ""}`}
									for={id}
									error={refused ? "Das liegt in der Zukunft." : undefined}
								>
									{#snippet children({ describedBy, invalid })}
										<DateField
											{id}
											engine={engine as "mask" | "smart"}
											size="hero"
											heroAnatomy="field"
											name="datum"
											value={refused ? FUTURE : "2026-10-27"}
											aria-invalid={invalid}
											aria-describedby={describedBy}
										/>
									{/snippet}
								</FieldGroup>
							</div>
							<!-- The smart figure too: it must step down, never clip (the
							     mask's figure is main's, tracked on its own issue). -->
							{#if engine === "smart"}
							<div style:width="{w}px">
								<FieldGroup
									label={`${engine}, figure${refused ? ", refused" : ""}`}
									for={figId}
									error={refused ? "Das liegt in der Zukunft." : undefined}
								>
									{#snippet children({ describedBy, invalid })}
										<DateField
											id={figId}
											engine={engine as "mask" | "smart"}
											size="hero"
											heroAnatomy="figure"
											name="datum-fig"
											value={refused ? FUTURE : "2026-10-12"}
											aria-invalid={invalid}
											aria-describedby={describedBy}
										/>
									{/snippet}
								</FieldGroup>
							</div>
							{/if}
						{/each}
					{/each}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States · smart engine" exportName="SmartStates" tags={["!dev"]}>
	{#snippet template()}
		<!-- The same matrix on the smart engine: the flip must change nothing
		     here. Its own states (ghost, echo, chips, questions) are the
		     moments above. -->
		{@render statesMatrix("smart")}
	{/snippet}
</Story>

<!-- `yearRequired` (a birth date): the year is never guessed. „15.3." left
     without one asks for it with an example, and the field holds the value. -->
<Story name="Year required" exportName="YearRequired" play={async ({ canvas, canvasElement, userEvent }) => {
	const input = canvas.getByRole("textbox", { name: /^Geburtsdatum/ }) as HTMLInputElement;
	await userEvent.click(input);
	await userEvent.type(input, "15.3.");
	// Tab lands on the calendar button inside the field; the field judges
	// once focus leaves it entirely.
	await userEvent.tab();
	(document.activeElement as HTMLElement | null)?.blur();
	// The question's example is the same in either Handbuch language.
	const said = () => canvasElement.textContent ?? "";
	for (let i = 0; i < 40 && !said().includes("15.03.1989"); i++) {
		await new Promise((r) => setTimeout(r, 50));
	}
	if (!said().includes("15.03.1989")) {
		throw new Error("A date without its year must ask for the year (dateYearNeeded)");
	}
	if (input.getAttribute("aria-invalid") !== "true") {
		throw new Error("A birth date without its year is not a date yet");
	}
}}>
	{#snippet template()}
		<div class="w-64 max-w-full">
			<FieldGroup label="Geburtsdatum" for="datefield-year" optional>
				{#snippet children({ describedBy })}
					<DateField
						id="datefield-year"
						name="geburtsdatum"
						engine="smart"
						direction="past"
						yearRequired
						aria-describedby={describedBy}
					/>
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const input = canvas.getByRole("textbox", { name: "Belegdatum" }) as HTMLInputElement;
	await userEvent.tab();
	if (document.activeElement !== input) {
		throw new Error("One Tab must reach the date field");
	}
	await userEvent.type(input, "31022026");
	if (input.value !== "31.02.2026") {
		throw new Error(`The mask must set the dots, got „${input.value}“`);
	}
	await userEvent.tab();
	if (input.getAttribute("aria-invalid") !== "true") {
		throw new Error("31.02.2026 does not exist and must be refused on blur");
	}
	if (input.value !== "31.02.2026") {
		throw new Error("A refused date stays as typed");
	}
}}>
	{#snippet template()}
		<div class="w-64 max-w-full">
			<FieldGroup label="Belegdatum" for="datefield-keyboard" hint="Das Datum auf dem Kassenzettel.">
				{#snippet children({ describedBy })}
					<!-- The mask's keys; the smart engine's are SmartKeyboard's. -->
					<DateField id="datefield-keyboard" name="datum" engine="mask" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Calendar keyboard" exportName="CalendarKeyboard" tags={["!dev"]} play={async ({ canvasElement, userEvent }) => {
	// The APG date-grid keys. PageDown on 14.09 lands on 14.10.
	const at = (iso: string) =>
		canvasElement.querySelector<HTMLElement>(`[data-testid="date-calendar-day-${iso}"]`);
	const focused = () => (document.activeElement as HTMLElement | null)?.dataset["testid"] ?? "";
	at(`${YEAR}-09-14`)?.focus();
	await userEvent.keyboard("{PageDown}");
	if (focused() !== `date-calendar-day-${YEAR}-10-14`) throw new Error(`PageDown is a month on, got „${focused()}“`);
	await userEvent.keyboard("{PageUp}");
	if (focused() !== `date-calendar-day-${YEAR}-09-14`) throw new Error(`PageUp is a month back, got „${focused()}“`);
	await userEvent.keyboard("{Shift>}{PageUp}{/Shift}");
	if (focused() !== `date-calendar-day-${YEAR - 1}-09-14`) throw new Error(`Shift+PageUp is a year back, got „${focused()}“`);
}}>
	{#snippet template()}
		<div class="w-80 max-w-full">
			<DateCalendar value={`${YEAR}-09-14`} today={`${YEAR}-10-12`} years={[YEAR - 2, YEAR + 1]} onselect={() => {}} />
		</div>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="flex flex-col gap-8">
			{#each ["mask", "smart"] as const as engine (engine)}
				<div class="flex flex-col gap-3">
					<span class="text-meta text-ink-500">engine="{engine}"</span>
					<div class="flex flex-wrap items-start gap-8">
						<div class="form-rows flex w-44 max-w-full flex-col">
							<FieldGroup label="Belegdatum" for="{ctx.id}-{engine}-invalid" error="Spätestens heute.">
								{#snippet children({ describedBy, invalid })}
									<DateField id="{ctx.id}-{engine}-invalid" {engine} name="invalid" value={FUTURE} aria-describedby={describedBy} aria-invalid={invalid} />
								{/snippet}
							</FieldGroup>
							<FieldGroup label="Buchungsdatum" for="{ctx.id}-{engine}-readonly">
								{#snippet children({ describedBy })}
									<DateField id="{ctx.id}-{engine}-readonly" {engine} name="readonly" value={BELEG} readonly aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
							<FieldGroup label="Zahlungsdatum" for="{ctx.id}-{engine}-disabled">
								{#snippet children({ describedBy })}
									<DateField id="{ctx.id}-{engine}-disabled" {engine} name="disabled" value={BELEG} disabled aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
							<FieldGroup label="Kaufdatum" for="{ctx.id}-{engine}-required" required>
								{#snippet children({ describedBy })}
									<DateField id="{ctx.id}-{engine}-required" {engine} name="required" required aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
						</div>
						<div class="form-rows flex w-full sm:w-80 flex-col">
							<FieldGroup label="Kaufdatum" for="{ctx.id}-{engine}-required-full" required>
								{#snippet children({ describedBy })}
									<DateField id="{ctx.id}-{engine}-required-full" {engine} name="required-full" required aria-describedby={describedBy} />
								{/snippet}
							</FieldGroup>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Typing is the first way in: the mask sets the dots, a wrong date is refused with a sentence that says what to do, and the calendar is there for whoever wants it."
			badWhy="A plain text field with no mask and no parser takes “12/10/26” and leaves the server to guess which day that is; a native date input is no way out either, it speaks the browser's language and is no choice for an Aurora app."
		>
			{#snippet good()}
				<div class="w-56 max-w-full">
					<FieldGroup label="Belegdatum" for="datefield-good">
						{#snippet children({ describedBy })}
							<DateField id="datefield-good" name="datum" value={BELEG} aria-describedby={describedBy} />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-56 max-w-full">
					<FieldGroup label="Belegdatum" for="datefield-bad">
						{#snippet children({ describedBy })}
							<input
								id="datefield-bad"
								type="text"
								placeholder="mm/dd/yyyy"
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
