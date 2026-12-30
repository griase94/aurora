<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import SegmentedControl from "./segmented-control.svelte";
	import { Tabs, tabId, tabPanelId } from "../tabs/index.js";
	import * as Field from "../field/index.js";
	import ListIcon from "@lucide/svelte/icons/list";
	import LayoutGridIcon from "@lucide/svelte/icons/layout-grid";
	import LockIcon from "@lucide/svelte/icons/lock";
	import { Button } from "../button/index.js";
	import { Input } from "../input/index.js";
	import { CONTROL_ROW_SCOPE } from "../_shared/control-size.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// One track in four sizes, plus glyph-only and stretched
	// layouts. The old `variant` union is a deprecated alias that maps onto
	// these (segmented-control.svelte), so the matrix shows the new knobs.
	const LAYOUTS = ["md", "row", "sm", "field", "md stretch", "md iconOnly"] as const;

	const REITER = [
		{ id: "offen", label: "Offene" },
		{ id: "alle", label: "Alle" },
	];
	/** The same two tabs under ids of their own: a page draws a strip more than once. */
	const reiter = (place: string) => REITER.map((t) => ({ ...t, id: `${t.id}-${place}` }));

	const ANSICHT = [
		{ value: "offen", label: "Offene" },
		{ value: "alle", label: "Alle" },
	];

	// 2024 is festgeschrieben, so it is a REAL disabled option rather than a
	// decorative one — the roving tab stop has to skip it, which is what the
	// Keyboard story proves.
	const JAHRE = [
		{ value: "2024", label: "2024", disabled: true },
		{ value: "2025", label: "2025" },
		{ value: "2026", label: "2026" },
	];

	const LIEFERUNG = [
		{ value: "post", label: "Post" },
		{ value: "abholung", label: "Abholung" },
		{ value: "bote", label: "Bote", disabled: "Boten fahren erst ab März" },
	];
	const GLYPHEN = { liste: ListIcon, karten: LayoutGridIcon };
	const ANSICHTEN = [
		{ value: "liste", label: "Liste" },
		{ value: "karten", label: "Karten" },
	] as const;

	const IMPORT_LINE = 'import { SegmentedControl } from "@aurora/svelte/segmented-control";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "One value out of a few mutually exclusive ones, with a real keyboard: one recessed track, a chip that slides to the choice.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/segmented-control/segmented-control.svelte",
		anatomy: [
			{ n: 1, label: "Track — the recessed well, a radiogroup", selector: '[data-slot="segmented-control"]' },
			{ n: 2, label: "Selected segment — data-state on, the one tab stop", selector: "[data-state]:last-child" },
			{ n: 3, label: "Disabled segment — skipped by the arrows and by the tab stop", selector: "[disabled]" },
		],
		keymap: [
			{ keys: "→ / ↓", effect: "Next selectable segment; skips disabled ones, wraps at the end. A segment that is off with a reason takes the focus, not the selection.", provenBy: "Keyboard" },
			{ keys: "← / ↑", effect: "Previous selectable segment, with the same wrap.", provenBy: "Keyboard" },
			{ keys: "→ / ←", effect: "Onto a segment that is off with a reason: it takes the focus, shows the reason and is not chosen.", provenBy: "InAForm" },
			{ keys: "Esc", effect: "Closes the shown reason, and nothing around the control.", provenBy: "InAForm" },
			{ keys: "Home", effect: "First selectable segment — focuses even when it was already selected.", provenBy: "Keyboard" },
			{ keys: "End", effect: "Last selectable segment.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "ONE stop for the whole group (roving tabindex), under the focus while it is inside.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "md (default)", classes: "segment min-h-control-row + hit-area; the track grows round it (p-1)", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "row", classes: "track min-h-control-row p-1; segments stretch + hit-area", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "sm", classes: "track min-h-9 p-0.5; chip min-h-8 + hit-area", guard: "segmented-control.test.ts" },
			{ size: "field", classes: "track min-h-11 p-1, a flat 44 like the input beside it; segments stretch + hit-area", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "iconOnly", classes: "square chips, label as aria-label and title", guard: "segmented-control.test.ts" },
		],
		tokens: [
			"--segment-track",
			"--segment-track-edge",
			"--segment-chip-edge",
			"--segment-chip-ground",
			"--card",
			"--elev-1",
			"--au-selected-text",
			"--ring",
			"--ink-500",
			"--ink-900",
			"--ink-300",
			"--dur-fast",
			"--ease-out",
		],
		related: ["Components/Choice/Tabs", "Components/Choice/FilterChips", "Components/Choice/OptionGrid", "Components/Fields/Select"],
		guards: [
			"tests/unit/radiogroup-canon.test.ts",
			"packages/svelte/src/lib/components/ui/segmented-control/segmented-control.test.ts",
		],
		knownIssues: [],
		history: [
			{ date: "2026-08-19", ruling: "ENDGAME — seven measured a11y defects, among them the missing focus ring." },
			{
				date: "2026-09-08",
				ruling:
					"The keyboard moves in: roving tabindex, focus BEFORE selection, the ring on the button instead of the track. The gate and field tracks arrive from hand-copied radio groups (GateLine among them). Since then this file is THE place where the arrow keys of every radio group in the app live.",
			},
			{ date: "2026-09-08", ruling: "The icons track arrives: the list head's view switch from md, a 40 px track of 36 × 34 glyph tiles, label as name AND tooltip." },
			{ date: "2026-09-14", ruling: "The gate segments stand 44 px on touch, 40 from md — GateLine's measured fix, which the move had left behind at min-h-10." },
			{ date: "2026-10-26", ruling: "Five tracks become one: `size` sm | md, `iconOnly`, `stretch`; the old variants are deprecated aliases (lens moves to Tabs segmented). The selected chip slides, rises out of the well in Dark too, and every segment answers a 44px touch. Value API: value + onValueChange." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/SegmentedControl",
		component: SegmentedControl,
		tags: ["status:gap"],
		parameters: { kit },
		argTypes: {
			size: { control: "inline-radio", options: ["md", "row", "sm", "field"], description: "md: stands alone. row: beside buttons. sm: dense inline. field: beside an input." },
			iconOnly: { control: "boolean" },
			stretch: { control: "boolean", description: "Segments share the full width (a form row)." },
			chip: { control: "inline-radio", options: ["edged", "plain"], description: "The edge of the chosen segment: firm, or the faint one of its lift. App-wide: segmentChip." },
			"aria-label": { control: "text" },
		},
		args: { "aria-label": "Beitragsjahr", size: "md", chip: "edged" },
	});
</script>

<script lang="ts">
	// WHY STORY-LOCAL STATE: SegmentedControl is CONTROLLED, and it computes the
	// next option from `value`, not from what has focus. A story passing a
	// constant looks interactive and is not — the first arrow moves, the second
	// starts over from the same segment, and a play() written against that
	// passes or fails for the wrong reason. One flag per story, so two specimens
	// on one docs page cannot drag each other around.
	let spielwieseWert = $state("2026");
	let tastaturWert = $state("2026");
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<SegmentedControl
			size={args.size}
			iconOnly={args.iconOnly}
			stretch={args.stretch}
			aria-label={args["aria-label"]}
			items={JAHRE}
			value={spielwieseWert}
			onValueChange={(v) => (spielwieseWert = v)}
		/>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<SegmentedControl aria-label="Beitragsjahr" items={JAHRE} value="2026" />
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<SegmentedControl aria-label="Beitragsjahr" items={JAHRE} value="2026" />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- Below sm each layout's name sits ABOVE its track, as on the Tabs
		     page: beside it, the name column left „md stretch" 210px of a phone,
		     2px more than the hugging md track, so the row showed no stretch.
Stacked, the stretch track takes the card. -->
		<div class="max-sm:[&_table]:block max-sm:[&_tbody]:block max-sm:[&_tr]:flex max-sm:[&_tr]:flex-col max-sm:[&_tbody_th]:pb-1 max-sm:[&_td]:px-0 max-sm:[&_td]:pt-0">
		<VariantMatrix variants={[...LAYOUTS]} sizes={[]}>
			{#snippet cell(layout)}
				{#if layout === "md iconOnly"}
					<SegmentedControl
						iconOnly
						aria-label="Ansicht"
						items={ANSICHTEN}
						getIcon={(a) => GLYPHEN[a.value]}
						value="liste"
					/>
				{:else}
					<!-- The stretch cell has a width of its own, so the row shows what
					     stretch does: the segments share it. From sm it is capped by the
					     viewport less the matrix's furniture (gutters, card, row header:
					     11.25rem), since a percentage width in a table cell caps nothing
					     (384px in a 358px card at 390); below sm the rows stack
					     and it takes the card's width. -->
					<div class={["min-w-0", layout === "md stretch" && "w-full sm:w-[min(24rem,calc(100vw-11.25rem))]"]}>
						<SegmentedControl
							size={layout === "row" || layout === "sm" || layout === "field" ? layout : "md"}
							stretch={layout === "md stretch"}
							aria-label="Beitragsjahr ({layout})"
							items={JAHRE.map((o) => (o.disabled ? { ...o, icon: lockGlyph } : o))}
							value="2026"
						/>
					</div>
				{/if}
			{/snippet}
		</VariantMatrix>
		</div>
	{/snippet}
</Story>

<!-- These stories draw the strip only. Its panels exist, hidden, so the active
     tab's aria-controls names a real element whichever tab is chosen. -->
{#snippet panels(place: string)}
	{#each reiter(place) as tab (tab.id)}
		<div role="tabpanel" id={tabPanelId(tab.id)} aria-labelledby={tabId(tab.id)} hidden></div>
	{/each}
{/snippet}

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-full max-w-(--au-page-width-list) flex-col items-start gap-6">
			<SegmentedControl aria-label="Ansicht, md" items={ANSICHT} value="offen" />
			<div class="flex w-full flex-wrap items-center gap-2" {...CONTROL_ROW_SCOPE.attrs}>
				<SegmentedControl size="row" aria-label="Ansicht, row" items={ANSICHT} value="offen" />
				<Button variant="outline">Exportieren</Button>
				<Input class="w-48" type="search" aria-label="Suchen" placeholder="Suchen" />
			</div>
			<!-- With nothing said, the row scope does it. -->
			<div class="flex w-full flex-wrap items-center gap-2" {...CONTROL_ROW_SCOPE.attrs}>
				<SegmentedControl aria-label="Ansicht, in einer Zeile" items={ANSICHT} value="offen" />
				<Tabs variant="segmented" layout="hug" aria-label="Reiter, in einer Zeile" tabs={reiter("zeile")} value="offen-zeile" />
				{@render panels("zeile")}
				<Button variant="outline">Exportieren</Button>
			</div>
			<SegmentedControl size="sm" aria-label="Ansicht, sm" items={ANSICHT} value="offen" />
			<div class="flex w-full flex-wrap items-center gap-2">
				<SegmentedControl size="field" aria-label="Ansicht, field" items={ANSICHT} value="offen" />
				<Input class="w-48" aria-label="Betrag" placeholder="Betrag" />
			</div>
		</div>
	{/snippet}
</Story>

<Story name="The chosen segment" exportName="TheChosenSegment" tags={["!dev"]} args={{ look: "edged" } as never} argTypes={{ look: { control: "inline-radio", options: ["edged", "plain", "ink"] } } as never}>
	{#snippet template(args)}
		{@const look = (args as { look?: "edged" | "plain" | "ink" }).look}
		{@const chip = look === "plain" ? "plain" : "edged"}
		<!-- `ink` sets two of the hooks: strong ink and 500. -->
		<div
			class={[
				"flex w-full max-w-(--au-page-width-list) flex-col items-start gap-4",
				look === "ink" && "[--segment-on-ink:var(--foreground)] [--segment-on-weight:500]",
			]}
		>
			<SegmentedControl {chip} aria-label="Ansicht, so breit wie ihre Wörter" items={ANSICHT} value="offen" />
			<div class="w-full max-w-md">
				<SegmentedControl {chip} stretch aria-label="Ansicht, über die Breite" items={ANSICHT} value="offen" />
			</div>
		</div>
	{/snippet}
</Story>

<!-- Stretched over a phone's form: equal shares, until a word needs more than its own.
     The last one has no room left for two such words, so they are divided. -->
<Story name="Long words" exportName="LongWords" tags={["!dev"]}>
	{#snippet template()}
		<div lang="de" class="flex w-full max-w-[22.375rem] flex-col gap-4" data-long-words>
			<SegmentedControl stretch aria-label="Ansicht" items={ANSICHT} value="offen" />
			<SegmentedControl
				stretch
				aria-label="Turnus"
				items={[
					{ value: "monat", label: "Monatlich" },
					{ value: "quartal", label: "Vierteljährlich" },
					{ value: "jahr", label: "Jährlich" },
				]}
				value="monat"
			/>
			<!-- In a row of controls the words are smaller and stand further from the edge. -->
			<div data-control-scope="row" class="max-w-80">
				<SegmentedControl
					stretch
					aria-label="Turnus in einer Leiste"
					items={[
						{ value: "monat", label: "Monatlich" },
						{ value: "quartal", label: "Vierteljährlich" },
						{ value: "jahr", label: "Jährlich" },
					]}
					value="monat"
				/>
			</div>
			<SegmentedControl
				stretch
				aria-label="Beleg"
				items={[
					{ value: "zuwendung", label: "Zuwendungsbestätigung" },
					{ value: "aufwand", label: "Aufwandsentschädigung" },
					{ value: "keiner", label: "Keiner" },
				]}
				value="zuwendung"
			/>
			<!-- Two lines beside an icon: both stand together in the middle. -->
			<div class="max-w-64">
				<SegmentedControl
					stretch
					aria-label="Ansicht mit Zeichen"
					items={[
						{ value: "liste", label: "Liste mit Beträgen", icon: listSmall },
						{ value: "karte", label: "Karte mit Orten", icon: tilesSmall },
					]}
					value="liste"
				/>
			</div>
		</div>
	{/snippet}
</Story>

<!-- The deprecated spelling an app writes for a view switch above a list:
     full width on a phone, hugging from sm. Three words stay on one line. -->
<Story name="View switch" exportName="ViewSwitch" tags={["!dev"]}>
	{#snippet template()}
		<div data-view-switch class="grid w-full max-w-(--au-page-width-list) justify-items-start gap-4">
			<SegmentedControl variant="lens" class="w-full sm:w-auto" aria-label="Ansicht über der Liste" items={ANSICHT} value="offen" />
			<SegmentedControl
				variant="lens"
				class="w-full sm:w-auto"
				aria-label="Drei Ansichten"
				items={[
					{ value: "offen", label: "Noch zu prüfen" },
					{ value: "fertig", label: "Überwiesen" },
					{ value: "nein", label: "Abgelehnt" },
				]}
				value="offen"
			/>
		</div>
	{/snippet}
</Story>

<!-- The six size hooks set back to the look of a segmented control that does
     not stand alone: a comparison picture, not a specimen. -->
<Story name="The look before" exportName="TheLookBefore" tags={["!dev"]}>
	{#snippet template()}
		<div class="look-before flex w-full max-w-(--au-page-width-list) flex-col items-start gap-4">
			<SegmentedControl aria-label="Ansicht" items={ANSICHT} value="offen" />
			<div class="w-full max-w-md">
				<SegmentedControl stretch aria-label="Ansicht, gestreckt" items={ANSICHT} value="offen" />
			</div>
			<div class="w-full max-w-md">
				<SegmentedControl variant="field" aria-label="Ansicht, Feld" items={ANSICHT} value="offen" />
			</div>
			<div class="w-full max-w-md">
				<SegmentedControl variant="gate" aria-label="Ansicht, Weiche" items={ANSICHT} value="offen" />
			</div>
			<div class="w-full max-w-md">
				<Tabs variant="segmented" aria-label="Ansicht, Reiter" tabs={reiter("voll")} value="offen-voll" />
				{@render panels("voll")}
			</div>
			<Tabs variant="segmented" layout="hug" aria-label="Ansicht, schmale Reiter" tabs={reiter("hug")} value="offen-hug" />
			{@render panels("hug")}
			<div class="w-full">
				<SegmentedControl variant="lens" class="w-full sm:w-auto" aria-label="Ansicht, über der Liste" items={ANSICHT} value="offen" />
			</div>
			<div class="flex w-full flex-wrap items-center gap-2" {...CONTROL_ROW_SCOPE.attrs}>
				<SegmentedControl aria-label="Ansicht, in einer Zeile" items={ANSICHT} value="offen" />
				<Button variant="outline">Exportieren</Button>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "fokus", "gesperrt"]}
			rule="`focusIndex` skips a disabled selected segment and a value that matches no option; otherwise the group would have no tab stop at all."
			ruleSource="segmented-control.svelte, focusIndex"
		>
			{#snippet specimen(state)}
				<div lang="de" class="flex flex-col gap-3">
					<SegmentedControl disabled={state === "gesperrt"}
						aria-label="Beitragsjahr – 2024 ist festgeschrieben"
						items={JAHRE.map((o) => (o.disabled ? { ...o, icon: lockGlyph } : o))}
						value="2026"
					/>
					<SegmentedControl disabled={state === "gesperrt"}
						stretch
						aria-label="Bezahlt von – Vereinskonto gesperrt"
						items={[
							{ value: "verein", label: "Vereinskonto", disabled: true },
							{ value: "privat", label: "Privat verauslagt" },
						]}
						value="privat"
					/>
					<SegmentedControl disabled={state === "gesperrt"}
						stretch
						aria-label="Art der Bestätigung – Sammelbestätigung mit Grund gesperrt"
						items={[
							{ value: "einzel", label: "Einzelbestätigung" },
							{ value: "sammel", label: "Sammelbestätigung", disabled: "Erst ab der zweiten Zuwendung im Jahr" },
						]}
						value="einzel"
					/>
					<SegmentedControl disabled={state === "gesperrt"} aria-label="Lieferung" items={LIEFERUNG} value="post" />
					<SegmentedControl disabled={state === "gesperrt"} readonly aria-label="Lieferung, nur lesen" items={LIEFERUNG} value="post" />
					<SegmentedControl disabled={state === "gesperrt"} invalid aria-label="Lieferung, ohne Antwort" items={LIEFERUNG} value={null} />
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<!-- Off in three amounts: one segment, all of it, and for the second in which the form round it is sent. -->
<Story name="Off" exportName="Off" tags={["!dev"]}>
	{#snippet template()}
		<div lang="de" class="flex w-[21rem] max-w-full flex-col gap-4">
			{#each [
				{ name: "Ein Segment", off: false, fieldset: false },
				{ name: "Alles", off: true, fieldset: false },
				{ name: "Alles, durch das Formular", off: false, fieldset: true },
			] as specimen (specimen.name)}
				<fieldset disabled={specimen.fieldset} class="flex min-w-0 flex-col gap-2 rounded-card bg-card p-4" data-testid="off-{specimen.fieldset ? "fieldset" : specimen.off ? "all" : "one"}">
					<p class="text-meta text-ink-500">{specimen.name}</p>
					<SegmentedControl
						stretch
						disabled={specimen.off}
						aria-label="Bezahlt von, {specimen.name}"
						items={[
							{ value: "privat", label: "Privat" },
							{ value: "verein", label: "Vereinskonto", disabled: !specimen.off && !specimen.fieldset },
						]}
						value="privat"
					/>
					<SegmentedControl
						stretch
						disabled={specimen.off}
						aria-label="Turnus, {specimen.name}"
						items={[
							{ value: "monat", label: "Monatlich" },
							{ value: "quartal", label: "Vierteljährlich", disabled: !specimen.off && !specimen.fieldset },
							{ value: "jahr", label: "Jährlich" },
						]}
						value="monat"
					/>
				</fieldset>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	// Every row of the keymap table is proved here, in order. Failures name the
	// contract they broke rather than a selector.
	const y2025 = canvas.getByRole("radio", { name: "2025" });
	const y2026 = canvas.getByRole("radio", { name: "2026" });

	await userEvent.tab();
	if (document.activeElement !== y2026) {
		throw new Error("Tab must land on the SELECTED segment, not the first");
	}

	await userEvent.keyboard("{ArrowLeft}");
	if (document.activeElement !== y2025) {
		throw new Error("ArrowLeft must move focus and selection to 2025");
	}

	// Wrapping goes OVER the disabled 2024, never onto it.
	await userEvent.keyboard("{ArrowLeft}");
	if (document.activeElement !== y2026) {
		throw new Error("ArrowLeft must wrap PAST the disabled 2024 to 2026");
	}

	// Home is the first SELECTABLE option, so 2025 — not the disabled 2024.
	await userEvent.keyboard("{Home}");
	if (document.activeElement !== y2025) {
		throw new Error("Home must skip the disabled first option");
	}

	await userEvent.keyboard("{End}");
	if (document.activeElement !== y2026) {
		throw new Error("End must land on the last selectable option");
	}

	// Off with a reason: within reach of the arrows, never chosen by them.
	const monat = canvas.getByRole("radio", { name: "Monat" });
	const quartal = canvas.getByRole("radio", { name: "Quartal" });
	await userEvent.tab();
	if (document.activeElement !== monat) {
		throw new Error("Tab must leave the group and land on the next one's selected segment");
	}
	await userEvent.keyboard("{ArrowRight}");
	if (document.activeElement !== quartal || monat.getAttribute("aria-checked") !== "true") {
		throw new Error("ArrowRight must focus the segment that is off with a reason and leave the choice alone");
	}
	await userEvent.tab({ shift: true });
	if (document.activeElement !== y2026) {
		throw new Error("Shift+Tab must leave the group from a segment that is off with a reason");
	}
}}>
	{#snippet template()}
		<div class="flex flex-col items-start gap-3">
			<SegmentedControl aria-label="Beitragsjahr" items={JAHRE} value={tastaturWert} onValueChange={(v) => (tastaturWert = v)} />
			<SegmentedControl
				aria-label="Zeitraum"
				items={[
					{ value: "monat", label: "Monat" },
					{ value: "quartal", label: "Quartal", disabled: "Erst ab April" },
					{ value: "jahr", label: "Jahr" },
				]}
				value="monat"
			/>
		</div>
	{/snippet}
</Story>

<Story name="In a form" exportName="InAForm" play={async ({ canvas, userEvent }) => {
	const form = canvas.getByRole<HTMLFormElement>("form", { name: "Lieferung" });
	const sent = () => new FormData(form).get("lieferung");
	const bote = canvas.getByRole("radio", { name: "Bote" });
	if (form.checkValidity() || sent() !== null) throw new Error("An unanswered required choice must stop the form");

	// Focus goes onto the segment that is off, its reason shows, nothing is chosen.
	await userEvent.click(canvas.getByRole("radio", { name: "Abholung" }));
	await userEvent.keyboard("{ArrowRight}");
	if (document.activeElement !== bote || sent() !== "abholung") {
		throw new Error("The arrow must focus the segment with a reason and choose nothing");
	}
	const reason = canvas.getByRole("radiogroup").querySelector('[data-slot="segment-reason-bubble"]')!;
	if (!reason.matches(":popover-open") || reason.textContent !== "Boten fahren erst ab März") {
		throw new Error("The focused segment must show its reason");
	}
	await userEvent.keyboard("{Escape}");
	if (reason.matches(":popover-open") || document.activeElement !== bote) {
		throw new Error("Escape must close the reason and leave the focus");
	}
}}>
	{#snippet template()}
		<form aria-label="Lieferung" class="flex w-full max-w-md flex-col items-start gap-form-row" onsubmit={(e) => e.preventDefault()}>
			<Field.Root name="lieferung" required description="Du kannst sie später noch ändern." class="w-full">
				<Field.Label>Lieferung</Field.Label>
				<SegmentedControl size="field" stretch items={LIEFERUNG} />
			</Field.Root>
			<div class="flex gap-2">
				<Button type="submit">Speichern</Button>
				<Button type="reset" variant="outline">Zurücksetzen</Button>
			</div>
		</form>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A property of the content you are editing. It belongs in the form and is submitted with it."
			badWhy="Two views of the same data are not a value choice but tabs. As a radiogroup the screen reader says „pick a value“ where someone is only looking around  — that is Tabs in its segmented variant: the same track as a tablist."
		>
			{#snippet good()}
				<SegmentedControl
					stretch
					aria-label="Spendenart"
					items={[
						{ value: "geld", label: "Geldspende" },
						{ value: "sach", label: "Sachspende" },
					]}
					value="geld"
				/>
			{/snippet}
			{#snippet bad()}
				<SegmentedControl
					aria-label="Ansicht"
					items={[
						{ value: "offen", label: "Offene" },
						{ value: "alle", label: "Alle Buchungen" },
					]}
					value="offen"
				/>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- `icon` is typed Snippet<[string]> — it receives the option's value, so one
     shared snippet can serve several options. -->
<!-- A festgeschrieben year carries the lock, as YearSwitcher draws it: the
     disabled ink alone (ink-300 against ink-500) was not a cue. -->
{#snippet lockGlyph(value: string)}<LockIcon class="size-3.5" aria-hidden="true" data-for={value} />{/snippet}
{#snippet listSmall(value: string)}<ListIcon class="size-4" aria-hidden="true" data-for={value} />{/snippet}
{#snippet tilesSmall(value: string)}<LayoutGridIcon class="size-4" aria-hidden="true" data-for={value} />{/snippet}

<style>
	:global(.look-before) {
		--segment-h: 0px;
		--segment-track-h: 2.75rem;
		--segment-track-radius: var(--au-radius-control);
		--segment-radius: var(--au-radius-inner);
		--segment-px: 0.75rem;
		--segment-text: 0.8125rem;
	}
	@media (min-width: 48rem) and (not (pointer: coarse)) {
		:global(.look-before) {
			--segment-track-h: 2.5rem;
		}
	}
	:global(.look-before :is([data-slot="tabs"], [data-slot="segmented-control"][data-variant="field"])) {
		--segment-track-h: 2.75rem;
	}
	:global(.look-before [data-slot="tabs"]) {
		--segment-px: 1rem;
	}
	:global(.look-before [data-control-scope="row"] [data-slot="segmented-control"]) {
		--au-control-h-row: 2.75rem;
	}
	@media (min-width: 48rem) and (not (pointer: coarse)) {
		:global(.look-before [data-control-scope="row"] [data-slot="segmented-control"]) {
			--au-control-h-row: 2.5rem;
		}
	}
</style>
