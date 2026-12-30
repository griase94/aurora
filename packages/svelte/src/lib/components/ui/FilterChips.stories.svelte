<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { within } from "storybook/test";
	import { LOOK_AXES } from "@aurora/tokens/tokens";
	import FilterChips from "./FilterChips.svelte";
	import { Button } from "./button/index.js";
	import FacetTrigger from "./list-query/FacetTrigger.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import Stage from "$kit/handbuch/Stage.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";

	/** Held in a constant: written inline it is a string literal in a mustache,
	 *  which `svelte/no-useless-mustaches` rejects — and the quotes inside it
	 *  rule out the plain-attribute form. */
	const IMPORT_LINE =
		'import { FilterChips } from "@aurora/svelte/filter-chips";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose:
			"Filter a list with chips: one value in the URL (single), independent on/off chips (multiple) or the active filters as removable chips (removable). “Reset all” appears once something is set.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/FilterChips.svelte",
		anatomy: [
			{ n: 1, label: "The group — ONE tab stop, not five", selector: '[role="radiogroup"]' },
			{ n: 2, label: "A chip", selector: '[role="radio"]' },
			{
				n: 3,
				label: "The capsule — hull and capsule are separate so the focus ring sits outside",
				selector: '[role="radio"] span',
			},
		],
		keymap: [
			{ keys: "Tab", effect: "Enters the group, on the active chip", provenBy: "Keyboard" },
			{ keys: "Arrow Right / Down", effect: "Next chip — and selects it; wraps from the last to the first", provenBy: "Keyboard" },
			{ keys: "Arrow Left / Up", effect: "Previous chip — and selects it; wraps from the first to the last", provenBy: "Keyboard" },
			{ keys: "Home / End", effect: "First or last chip — and selects it", provenBy: "Keyboard" },
			{ keys: "Enter / Space (multiple)", effect: "Turns the focused chip on or off; „Alle zurücksetzen“ appears once one is on", provenBy: "Multiple" },
			{ keys: "Delete / Backspace (removable)", effect: "Removes the focused chip; focus moves to the chip that takes its place", provenBy: "Removable" },
		],
		canon: [
			{
				size: "Hull",
				classes: "min-h-11 pointer-fine:min-h-10",
				guard: "control-height-canon.test.ts — 44 px under a finger, 40 under a mouse",
			},
		],
		tokens: [
			"--pill-edge",
			"--pill-edge-ring",
			"--pill-fill-on",
			"--pill-fill-hover",
			"--pill-fill-press",
			"--pill-count",
			"--pill-count-on",
			"--pill-count-on-ink",
			"--au-chosen-fill",
			"--au-chosen-ring",
		],
		related: ["Components/Choice/SegmentedControl", "Components/Choice/Tabs", "Components/Choice/OptionGrid", "Components/Choice/TogglePill", "Components/Choice/MultiselectChip"],
		guards: [
			"packages/svelte/src/lib/components/ui/FilterChips.test.ts",
			"packages/svelte/src/lib/components/ui/pill-class.test.ts",
			"packages/svelte/src/lib/components/ui/chip-row-class.test.ts",
		],
		knownIssues: [
			{
				kind: "note",
				date: "2026-09-15",
				what: "The counter carries `data-slot=\"chip-count\"`: a scrolling row's fade reads where a chip's words end and never leaves a number standing without them.",
				where: "packages/svelte/src/lib/components/ui/FilterChips.svelte:663-666",
			},
			{
				date: "2026-09-15",
				kind: "note",
				what: "`allowFive` is not named for what it does. It means „this row may be longer than its box“, and two of the three callers have nothing to do with five. Renaming it is polish, not a condition — the source says so itself.",
				where: "packages/svelte/src/lib/components/ui/FilterChips.svelte:79-81",
			},
		],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"FilterChips absorbs TogglePill (mode=\"multiple\", with layout=\"grid\" for the month picker) and MultiselectChip (mode=\"removable\"); both stay as deprecated wrappers over the same parts until the next major version. „Alle zurücksetzen“ appears once a chip is on.",
			},
			{
				date: "2026-08-26",
				ruling:
					"A group of buttons with aria-current becomes a real radiogroup. aria-current means „the page you are on“ — here you choose, you do not navigate.",
			},
			{
				date: "2026-09-02",
				ruling:
					"testIdPrefix arrives, because two rows on one page both render a filter-chip-alle and getByTestId is strict — the second row silently broke the first row's locators.",
			},
			{
				date: "2026-09-08",
				ruling:
					"The look moves to pill-class.ts. This file owns the URL contract and the keyboard, not the appearance.",
			},
			{
				date: "2026-09-08",
				ruling:
					"scrollIntoView is replaced by writing scrollLeft: block:'nearest' does scroll every ancestor, and the Mitgliedsart row opened the page at scrollTop 150 on every visit (review finding M2).",
			},
		],
	};

	const OPTIONS = [
		{ value: "", label: "Alle", count: 118 },
		{ value: "ordentlich", label: "Ordentliche Mitglieder", count: 74 },
		{ value: "foerdermitglied", label: "Fördermitglieder", count: 31 },
		{ value: "ehren", label: "Ehrenmitglieder", count: 5 },
		{ value: "jugend", label: "Jugendmitglieder", count: 8 },
	];

	const CHOSEN = LOOK_AXES.chosen;

	const { Story } = defineMeta({
		title: "Components/Choice/FilterChips",
		component: FilterChips,
		tags: ["status:gap"],
		parameters: { kit },
		args: {
			paramName: "status",
			active: "offen",
			ariaLabel: "Status",
			options: [
				{ value: "", label: "Alle", count: 42 },
				{ value: "offen", label: "Offen", count: 12 },
				{ value: "bezahlt", label: "Bezahlt", count: 28 },
				{ value: "storniert", label: "Storniert", count: 2 },
			],
		},
	});
</script>

<script lang="ts">
	const STATUS = [
		{ value: "offen", label: "Offen", count: 12 },
		{ value: "bezahlt", label: "Bezahlt", count: 28 },
		{ value: "storniert", label: "Storniert", count: 0 },
		{ value: "festgeschrieben", label: "Festgeschrieben", count: 4, disabled: true },
	];
	const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"].map((m, i) => ({
		value: String(i + 1),
		label: m,
	}));
	const AKTIV = [
		{ key: "status", label: "Status", value: "Offen" },
		{ key: "sphaere", label: "Sphäre", value: "Ideeller Bereich" },
		{ key: "monat", label: "Monat", value: "März, April" },
	];
	let statusOn = $state(["offen", "festgeschrieben"]);
	let monateOn = $state(["3", "4"]);
	let aktiv = $state(AKTIV);
</script>

<!-- ── Specimens ─────────────────────────────────────────────────────────── -->

<!-- The composite that proves the seam: it reads the URL and navigates through
     the AuroraContext router, which the preview backs with the SvelteKit adapter
     over @storybook/sveltekit's mocks. A router-coupled kit component rendering
     outside the app is the point. -->
<Story name="Playground" exportName="Playground" />

<Story
	name="Without counts"
	exportName="WithoutCounts"
	args={{
		active: "",
		options: [
			{ value: "", label: "Alle" },
			{ value: "einnahme", label: "Einnahme" },
			{ value: "ausgabe", label: "Ausgabe" },
		],
	}}
/>

<Story
	name="Overflow"
	exportName="Overflow"
	args={{ allowFive: true, active: "foerdermitglied", options: OPTIONS }}
/>

<!-- `selectedLook: 'quiet'` on "Alle": it is chosen and narrows nothing, so it is ink, its counter included. -->
<Story name="Quiet all" exportName="QuietAll">
	{#snippet template()}
		<div class="flex flex-col gap-4">
			{#each [118, 0] as total (total)}
				<FilterChips
					ariaLabel={total ? 'Status' : 'Status, an empty list'}
					testIdPrefix="quiet-{total}"
					options={[
						{ value: '', label: 'Alle', count: total, selectedLook: 'quiet' },
						{ value: 'offen', label: 'Offen', count: total ? 12 : 0 },
						{ value: 'bezahlt', label: 'Bezahlt', count: total ? 106 : 0 }
					]}
					active=""
					onSelect={() => {}}
				/>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- The absorbed modes keep their own state here, the way a page holds it. -->
<Story
	name="Multiple"
	exportName="Multiple"
	play={async ({ canvasElement, userEvent }) => {
		// The absorbed TogglePill: independent on/off chips, and the reset that
		// appears once one is on and hands focus back to the row. Scoped to the
		// Status row: the month grid below has its own reset.
		const status = within(canvasElement.querySelector<HTMLElement>('[role="group"][aria-label="Status"]')!);
		const offen = status.getByRole("button", { name: /Offen/ });
		if (offen.getAttribute("aria-pressed") !== "true") throw new Error("„Offen“ starts pressed");
		await userEvent.click(status.getByRole("button", { name: "Reset all" }));
		if (status.queryByRole("button", { name: "Reset all" })) {
			throw new Error("the reset must leave once nothing it may clear is on");
		}
		// The locked chip keeps its state: nobody set it here, nobody can unset it.
		const stillOn = status.getAllByRole("button", { pressed: true }).map((b) => b.textContent ?? "");
		if (stillOn.length !== 1 || !/Festgeschrieben/.test(stillOn[0] ?? "")) {
			throw new Error(`reset must clear every chip but the locked one, left: ${stillOn.join(", ")}`);
		}
		if (!(document.activeElement as HTMLElement | null)?.closest('[data-mode="multiple"]')) {
			throw new Error("focus must stay in the row after the reset");
		}
		status.getByRole("button", { name: /Bezahlt/ }).focus();
		await userEvent.keyboard(" ");
		if (status.getByRole("button", { name: /Bezahlt/ }).getAttribute("aria-pressed") !== "true") {
			throw new Error("Space must turn the focused chip on");
		}
		if (!status.queryByRole("button", { name: "Reset all" })) throw new Error("one chip on brings the reset back");
	}}
>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			<FilterChips mode="multiple" ariaLabel="Status" options={STATUS} bind:value={statusOn} />
			<div style:width="min(18rem, 100%)">
				<p class="text-meta text-ink-500 mb-2">layout="grid" (the month picker)</p>
				<FilterChips mode="multiple" layout="grid" columns={4} ariaLabel="Monate" options={MONATE} bind:value={monateOn} />
			</div>
		</div>
	{/snippet}
</Story>

<Story
	name="Removable"
	exportName="Removable"
	play={async ({ canvas, userEvent }) => {
		// The absorbed MultiselectChip: removing a chip hands focus to its
		// neighbour, never to <body>; the reset clears the row.
		const first = canvas.getByRole("button", { name: "Remove Status: Offen" });
		first.focus();
		await userEvent.keyboard("{Delete}");
		const next = canvas.getByRole("button", { name: "Remove Sphäre: Ideeller Bereich" });
		if (document.activeElement !== next) throw new Error("focus must move to the chip that took the removed one's place");
		await userEvent.click(canvas.getByRole("button", { name: "Reset all" }));
		if (canvas.queryAllByRole("button", { name: /^Remove / }).length !== 0) throw new Error("reset must clear every chip");
		// An empty row hands focus to the trigger that adds a filter (emptyFocus),
		// never to an empty group; the story then puts its chips back.
		const trigger = canvas.getByRole("button", { name: "Filter" });
		if (document.activeElement !== trigger) throw new Error("an emptied row must hand focus to emptyFocus");
		await userEvent.click(trigger);
		if (canvas.queryAllByRole("button", { name: /^Remove / }).length !== 3) throw new Error("the story must end with its chips back");
	}}
>
	{#snippet template()}
		<!-- The trigger stands in for the list head's filter button: it is where
		     focus goes once the last chip is gone, and here it restores the row. -->
		<div class="flex flex-wrap items-center gap-3">
			<button
				type="button"
				id="removable-filter-trigger"
				onclick={() => (aktiv = AKTIV)}
				class="hit-area relative inline-flex h-control-row items-center gap-1.5 rounded-control border border-field-edge bg-card px-3 text-body font-medium text-ink-700 hover:border-field-edge-hover focus-visible:focus-ring"
				>Filter</button
			>
			<FilterChips
				mode="removable"
				ariaLabel="Aktive Filter"
				items={aktiv}
				emptyFocus="#removable-filter-trigger"
				onRemove={(key) => (aktiv = aktiv.filter((c) => c.key !== key))}
				onReset={() => (aktiv = [])}
			/>
		</div>
	{/snippet}
</Story>

<Story name="Long labels" exportName="LongLabels" tags={["!dev"]}>
	{#snippet template()}
		<!-- A chip never grows past its row: the label ends in "…", the counter and
		     the × stay whole, and a tooltip holds the words of a cut label. A chip that
		     fits is never cut, whatever the share of its label (the last row). -->
		<div class="grid w-[min(100%,14rem)] gap-6" lang="de">
			<FilterChips
				paramName="art"
				active="aufwand"
				ariaLabel="Art"
				options={[
					{ value: "", label: "Alle", count: 1701 },
					{ value: "aufwand", label: "Aufwandsentschädigungsanträge", count: 1234 },
				]}
			/>
			<FilterChips
				mode="multiple"
				layout="grid"
				columns={3}
				ariaLabel="Monate"
				options={["Januar", "September", "November"].map((label) => ({ value: label, label }))}
				value={["September"]}
			/>
			<FilterChips
				mode="removable"
				ariaLabel="Aktive Filter"
				items={[
					{ key: "a", label: "Mitgliedschaftsart", value: "Fördermitgliedschaft auf Lebenszeit" },
					{ key: "b", label: "Rechnungsempfängeranschrift" },
					{ key: "c", label: "Zahlungsart", value: "Bar" },
					{ key: "d", label: "Suche", value: "Protokoll der Mitgliederversammlung" },
				]}
				onRemove={() => {}}
			/>
		</div>
	{/snippet}
</Story>

<!-- The row asks its own width: one line that scrolls under 34rem, lines that
     wrap from there; in a toolbar it is as wide as its chips. -->
<Story name="Own width" exportName="OwnWidth" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-8">
			{#each [["25rem", "w-[25rem]"], ["34rem", "w-[34rem]"]] as const as [name, width] (name)}
				<div class={["flex max-w-full flex-col gap-2", width]} data-box={name}>
					<p class="text-meta text-ink-500">{name}</p>
					<FilterChips allowFive paramName="own-{name}" testIdPrefix="own-{name}" ariaLabel="Mitgliedsart, {name}" options={OPTIONS} active="" />
				</div>
			{/each}
			<div class="flex flex-col gap-2" data-box="toolbar">
				<p class="text-meta text-ink-500">In a toolbar</p>
				<div class="flex items-start gap-3">
					<div class="flex min-w-0">
						<FilterChips
							allowFive
							paramName="own-toolbar"
							testIdPrefix="own-toolbar"
							ariaLabel="Status, in a toolbar"
							options={[
								{ value: "", label: "Alle", count: 42 },
								{ value: "offen", label: "Offen", count: 12 },
								{ value: "bezahlt", label: "Bezahlt", count: 28 }
							]}
							active=""
						/>
					</div>
					<Button emphasis="secondary" class="shrink-0">Export</Button>
				</div>
			</div>
		</div>
	{/snippet}
</Story>

<!-- Wrapped lines, as they ship and with the hook that puts the wider gap back. -->
<Story name="Wrapped lines" exportName="WrappedLines" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-8" lang="de">
			{#each [["Default", undefined], ["--au-filter-chips-row-gap: 0.5rem", "0.5rem"]] as const as [name, gap] (name)}
				<div class="flex max-w-[20rem] flex-col gap-2" style:--au-filter-chips-row-gap={gap} data-row-gap={gap ?? "default"}>
					<p class="text-meta text-ink-500">{name}</p>
					<FilterChips
						mode="multiple"
						ariaLabel={`Status, ${name}`}
						value={["offen"]}
						options={[
							{ value: "offen", label: "Offen", count: 12 },
							{ value: "bezahlt", label: "Bezahlt", count: 48 },
							{ value: "gemahnt", label: "Gemahnt", count: 3 },
							{ value: "storniert", label: "Storniert", count: 1 },
							{ value: "entwurf", label: "Entwurf", count: 2 }
						]}
					/>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States">
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus"]}
			rule="The 44px hull (40px under a mouse) takes the focus and the capsule draws it (`group-focus-visible/chip:focus-ring`): a 2px outline, 2px off."
			ruleSource="pill-class.ts, PILL_HULL and PILL_CAP"
		>
			{#snippet specimen()}
				<FilterChips
					paramName="status"
					active="offen"
					ariaLabel="Status"
					options={[
						{ value: "", label: "Alle", count: 42 },
						{ value: "offen", label: "Offen", count: 12 },
					]}
				/>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story
 name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		// Proves every row of the keymap table, which is what its third column
		// promises. The group is ONE tab stop: after a single Tab the focus sits
		// on the ACTIVE chip, not on the first one. Default args: four options,
		// "Offen" (index 1) checked. The mocked goto() does not change `active`,
		// so each step asserts where the FOCUS went — moveTo() focuses first.
		canvas.getByRole("radiogroup");
		const radios = canvas.getAllByRole("radio");
		const expectFocus = (i: number, step: string) => {
			if (document.activeElement !== radios[i]) {
				throw new Error(`${step} did not move the focus to option ${i}`);
			}
		};
		await userEvent.tab();
		const active = canvas.getByRole("radio", { checked: true });
		if (document.activeElement !== active) {
			throw new Error("Tab did not land on the checked radio — the roving tabindex is broken");
		}
		await userEvent.keyboard("{ArrowRight}");
		expectFocus(2, "ArrowRight");
		await userEvent.keyboard("{ArrowLeft}");
		expectFocus(1, "ArrowLeft");
		await userEvent.keyboard("{Home}");
		expectFocus(0, "Home");
		await userEvent.keyboard("{ArrowLeft}");
		expectFocus(radios.length - 1, "ArrowLeft from the first (wrap)");
		await userEvent.keyboard("{Home}");
		await userEvent.keyboard("{End}");
		expectFocus(radios.length - 1, "End");
		await userEvent.keyboard("{ArrowDown}");
		expectFocus(0, "ArrowDown from the last (wrap)");
	}}
/>

<!-- What the look axis `chosen` moves (a chosen chip, several at once) beside what
     it leaves alone: the "Alle" that narrows nothing, a locked chip, and the
     one primary button the chips must not outshout. -->
{#snippet chosenBoard(id: string)}
	<div class="rounded-surface bg-card shadow-elev-1 grid gap-4 p-4 sm:p-6">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h3 class="text-ink-900 m-0 text-lg font-semibold">Beiträge</h3>
			<Button>Beitrag erfassen</Button>
		</div>
		<FilterChips
			testIdPrefix="{id}-art"
			paramName="art"
			ariaLabel="Mitgliedsart"
			options={OPTIONS.slice(0, 4)}
			active="foerdermitglied"
		/>
		<FilterChips
			mode="multiple"
			layout="grid"
			ariaLabel="Monate"
			options={MONATE}
			value={["1", "2", "3"]}
		/>
		<FilterChips
			testIdPrefix="{id}-status"
			paramName="status"
			ariaLabel="Status"
			options={[{ value: "", label: "Alle", count: 118, selectedLook: "quiet" }, ...STATUS.slice(0, 3)]}
			active=""
		/>
		<div class="flex flex-wrap gap-2">
			<FacetTrigger facetKey="{id}-zahlart" label="Zahlart" value="Überweisung" onClear={() => {}} />
			<FacetTrigger facetKey="{id}-jahr" label="Jahr" />
		</div>
	</div>
{/snippet}

<Story
	name="Chosen looks"
	exportName="ChosenLooks"
	argTypes={{
		chosen: {
			control: "inline-radio",
			options: [...CHOSEN.presets],
			description: "The value of data-aurora-chosen on the board.",
		},
	}}
	args={{ chosen: CHOSEN.default }}
>
	{#snippet template(args, context)}
		<div class="max-w-xl" data-aurora-chosen={args.chosen}>
			{@render chosenBoard(context.id)}
		</div>
	{/snippet}
</Story>

<Story name="Chosen looks side by side" exportName="ChosenLooksSideBySide" tags={["!dev"]}>
	{#snippet template(_args, context)}
		<div class="mx-auto grid w-full gap-4" style="max-width: var(--au-page-width-list, 75rem)">
			{#each ["light", "dark"] as const as mode (mode)}
				<div data-theme="aurora" data-aurora-mode={mode} class="rounded-surface bg-wash text-ink-900 @container grid gap-3 p-4">
					<p class="text-meta text-ink-700 m-0">{mode === "light" ? "Light" : "Dark"}</p>
					<div class="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
						{#each CHOSEN.presets as preset (preset)}
							<figure class="m-0 grid content-start gap-2" data-aurora-chosen={preset}>
								<figcaption class="text-meta text-ink-700">
									<code>{preset}</code>{preset === (CHOSEN.default as string) ? " (default)" : ""}
								</figcaption>
								{@render chosenBoard(`${context.id}-${mode}-${preset}`)}
							</figure>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- ── Blocks ────────────────────────────────────────────────────────────── -->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<FilterChips allowFive paramName="art" ariaLabel="Mitgliedsart" options={OPTIONS} active="foerdermitglied" />
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []} owningConstant="PILL_HULL / CHIP_ROW">
			{#snippet specimen()}
				<FilterChips {...args} />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The empty option is called „Alle“ and deletes the parameter. A URL without ?art= is the unfiltered state — an empty ?art= would be a third state nobody meant."
			badWhy="A row without an empty option forces the treasurer to escape the filter with the back button."
		>
			{#snippet good()}
				<FilterChips
					paramName="art"
					active=""
					ariaLabel="Art"
					options={[
						{ value: "", label: "Alle", count: 118 },
						{ value: "einnahme", label: "Einnahme", count: 74 },
						{ value: "ausgabe", label: "Ausgabe", count: 44 },
					]}
				/>
			{/snippet}
			{#snippet bad()}
				<FilterChips
					paramName="art"
					active="einnahme"
					ariaLabel="Art"
					options={[
						{ value: "einnahme", label: "Einnahme", count: 74 },
						{ value: "ausgabe", label: "Ausgabe", count: 44 },
					]}
				/>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex w-80 max-w-full flex-col gap-4">
			<FilterChips
				ariaLabel="الحالة"
				testIdPrefix="rtl-chip"
				active="open"
				onSelect={() => {}}
				options={[
					{ value: "", label: "الكل", count: 42 },
					{ value: "open", label: "مفتوحة", count: 12 },
					{ value: "paid", label: "مدفوعة", count: 30 },
				]}
			/>
			<FilterChips
				mode="removable"
				ariaLabel="عوامل التصفية"
				testIdPrefix="rtl-removable-chip"
				resetLabel="إعادة ضبط الكل"
				items={[
					{ key: "status", label: "الحالة", value: "مفتوحة" },
					{ key: "month", label: "الشهر", value: "آذار" },
				]}
				onRemove={() => {}}
				onReset={() => {}}
			/>
		</div>
	{/snippet}
</Story>
