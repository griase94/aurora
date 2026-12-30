<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { waitFor, within } from "storybook/test";
	import { Combobox } from "./index.js";
	import { FieldGroup } from "../field-group/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { AUSGABEN_KATEGORIEN, MEMBERS } from "$kit/fixtures/verein";

	const KATEGORIEN = AUSGABEN_KATEGORIEN.map((k, i) => ({ value: `k-${i}`, label: k.name }));
	const MITGLIEDER = MEMBERS.map((m) => ({ value: m.id, label: `${m.vorname} ${m.nachname}` }));
	// One label long enough to clamp: the trigger wraps it to two lines below sm.
	const LANG = [
		...KATEGORIEN,
		{ value: "k-lang", label: "Fortbildung Obstbaumschnitt und Veredelung für die Jugendgruppe" },
	];

	let seq = 0;
	function nextId(): string {
		seq += 1;
		return `combobox-specimen-${seq}`;
	}

	const SIZES = ["sm", "md", "lg", "xl"] as const;
	const WIDTHS = ["xs", "sm", "md", "lg", "full"] as const;

	const IMPORT_LINE = 'import { Combobox } from "@aurora/svelte/combobox";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Choose one or several values from a list too long to scan: a field-shaped trigger, a search, a listbox.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/combobox/combobox.svelte",
		anatomy: [
			{ n: 1, label: "Trigger: field-shaped, wears FIELD_CLASS, names the selection", selector: '[data-slot="combobox-trigger"]' },
			{ n: 2, label: "List: popover at elev-3 with a search input and a listbox", selector: '[data-slot="combobox-content"]' },
			{ n: 3, label: "Option: clamps to two lines, full text in its name and title", selector: '[data-slot="combobox-item"]' },
		],
		keymap: [
			{ keys: "Enter / Space on the trigger", effect: "Opens the list at the first chosen option, with focus in the search.", provenBy: "Keyboard" },
			{ keys: "Type", effect: "Filters the list as you type.", provenBy: "Keyboard" },
			{ keys: "↑ / ↓ · Home / End", effect: "Moves the active option (aria-activedescendant); the list scrolls with it.", provenBy: "Keyboard" },
			{ keys: "Enter", effect: "Picks the active option; single choice closes the list, multiple keeps it open. On the chosen option, before the cursor has moved, it closes the list and changes nothing.", provenBy: "Keyboard" },
			{ keys: "Escape", effect: "Closes the list without closing the sheet or dialog beneath it.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm | md | lg | xl", classes: "FIELD_CLASS + h-auto, at least the size's control height (md, 44px, by default), grows to two lines below sm; search h-control-md, option min-h-option, list at most 16rem and the room beside the field", guard: "packages/svelte/src/lib/components/ui/combobox/combobox.test.ts" },
		],
		tokens: ["--field-edge", "--card", "--ring", "--elev-3", "--sev-critical-accent", "--primary-text", "--placeholder"],
		related: ["Components/Fields/Select", "Components/Fields/FieldGroup", "Components/Choice/FilterChips"],
		guards: [
			"packages/svelte/src/lib/components/ui/combobox/combobox.test.ts",
			"packages/svelte/src/lib/components/ui/combobox/combobox-field.test.ts",
		],
		knownIssues: [
			{
				date: "2026-10-26",
				what: "Read-only is drawn, not announced: the trigger is a button, and aria-readonly is not valid on that role.",
				where: "packages/svelte/src/lib/components/ui/combobox/combobox.svelte",
				kind: "note",
			},
		],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"The one value API (value + onValueChange, open + onOpenChange, native aria-label), Lucide icons, options clamped to two lines with the full name, the list at elev-3, and the field props (id, aria-invalid, aria-describedby, disabled) on the trigger so it joins a FieldGroup.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/Combobox",
		component: Combobox,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			multiple: { control: "boolean", description: "Several values; the list stays open while you pick." },
			size: { control: "inline-radio", options: [...SIZES], description: "The control height on the size map. Default `md`." },
			width: { control: "inline-radio", options: [...WIDTHS], description: "The width by content type. Default `full`, the column's." },
			placeholder: { control: "text" },
			disabled: { control: "boolean" },
		},
		args: { options: KATEGORIEN, value: [], multiple: false, size: "md", width: "full", placeholder: "Kategorie wählen", disabled: false },
	});
</script>

<script lang="ts">
	let playground = $state<string[]>([]);
	let keyboard = $state<string[]>([]);
	let openStage = $state(false);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-72 max-w-full">
			<FieldGroup label="Kategorie" for="combobox-playground">
				{#snippet children({ describedBy, invalid })}
					<Combobox
						{...args}
						id="combobox-playground"
						bind:value={playground}
						aria-describedby={describedBy}
						aria-invalid={invalid}
						aria-label="Kategorie"
					/>
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-72 max-w-full">
					<FieldGroup label="Kategorie" for="combobox-stage">
						{#snippet children({ describedBy })}
							<Combobox
								id="combobox-stage"
								options={KATEGORIEN}
								value={["k-0"]}
								aria-describedby={describedBy}
								aria-label="Kategorie"
								bind:open={openStage}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<!-- The list is a popover, so the overlay numbers the trigger; open it
		     to see parts 2 and 3. -->
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-72 max-w-full">
					<FieldGroup label="Kategorie" for="combobox-anatomy">
						{#snippet children({ describedBy })}
							<Combobox id="combobox-anatomy" options={KATEGORIEN} value={["k-1"]} aria-describedby={describedBy} aria-label="Kategorie" />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!--
			Two modes and the long label: single, multiple (the trigger lists the
			picks), and a selection too long for one line, which wraps to two
			below sm and ellipsizes from sm with the full text as its title.
		-->
		<VariantMatrix variants={["single", "multiple", "long label"]} sizes={[]} stackOnPhone>
			{#snippet cell(v)}
				{@const id = nextId()}
				<div style:width="min(18rem, 100vw - 12rem)">
					<FieldGroup label={v === "multiple" ? "Mitglieder" : "Kategorie"} for={id}>
						{#snippet children({ describedBy })}
							{#if v === "multiple"}
								<Combobox {id} multiple options={MITGLIEDER} value={["m-01", "m-04"]} aria-describedby={describedBy} aria-label="Mitglieder" />
							{:else}
								<Combobox {id} options={LANG} value={[v === "single" ? "k-2" : "k-lang"]} aria-describedby={describedBy} aria-label="Kategorie" />
							{/if}
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="Sizes" exportName="Sizes" tags={["!dev"]}>
	{#snippet template()}
		<!-- The four heights of the size map at one width, then the named widths. -->
		<div class="flex flex-col gap-4">
			{#each SIZES as size (size)}
				<div class="flex flex-col gap-1">
					<span class="text-meta text-ink-500">size="{size}"</span>
					<Combobox {size} width="md" options={KATEGORIEN} value={["k-0"]} aria-label="Kategorie, {size}" />
				</div>
			{/each}
			{#each WIDTHS as width (width)}
				<div class="flex flex-col gap-1">
					<span class="text-meta text-ink-500">width="{width}"</span>
					<Combobox {width} options={KATEGORIEN} value={["k-0"]} aria-label="Kategorie, width {width}" />
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			The trigger's states, with a picked value except at rest. Invalid puts
			the alert icon just inside the chevron and the sentence under the
			field. Read-only keeps the box with a quieter edge, a lock at the end.
		-->
		<StatesRow
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="The trigger wears `FIELD_CLASS`; invalid moves the alert icon to `right 2.25rem`, beside the chevron."
			ruleSource="combobox.svelte"
		>
			{#snippet specimen(state)}
				{@const id = nextId()}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<!-- A phone column's width (18rem, capped by the card), the width the
				     trigger has in a form: the picked value then sits on one line in
				     every state. A 14rem cell wrapped it, so Focus and Disabled stood
				     66px tall beside a 44px Rest. The two-line wrap
				     for a really long name is the "long label" cell of All variants. -->
				<div class="w-72 max-w-full">
					<FieldGroup label="Kategorie" for={id} error={invalid ? "Wähl eine Kategorie, sie entscheidet über die Sphäre." : undefined}>
						{#snippet children({ describedBy, invalid: inv })}
							<Combobox
								{id}
								options={KATEGORIEN}
								value={state === "ruhe" || state === "hover" || invalid ? [] : ["k-0"]}
								placeholder="Kategorie wählen"
								disabled={state === "gesperrt"}
								readonly={state === "lesen"}
								aria-invalid={inv}
								aria-describedby={describedBy}
								aria-label="Kategorie"
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const trigger = canvas.getByRole("button", { name: /Kategorie/ });
	await userEvent.tab();
	if (document.activeElement !== trigger) {
		throw new Error("One Tab must reach the trigger");
	}
	await userEvent.keyboard("{Enter}");
	// bits-ui portals the list to document.body, outside the canvas.
	const body = within(document.body);
	const search = await body.findByRole("combobox");
	if (document.activeElement !== search) {
		throw new Error("Opening the list must put focus in the search");
	}
	const first = search.getAttribute("aria-activedescendant");
	await userEvent.keyboard("{ArrowDown}");
	if (search.getAttribute("aria-activedescendant") === first) {
		throw new Error("ArrowDown must move the active option");
	}
	await userEvent.keyboard("{Escape}");
	// The list fades out (overlay motion), so it leaves the DOM after a beat.
	await waitFor(() => {
		if (body.queryByRole("combobox")) throw new Error("Escape must close the list");
	});
	await userEvent.keyboard("{Enter}");
	const again = await body.findByRole("combobox");
	await userEvent.type(again, "Pacht");
	await userEvent.keyboard("{Enter}");
	if (!trigger.textContent?.includes("Pacht Gartengrundstück")) {
		throw new Error("Enter must pick the filtered option and show it in the trigger");
	}
}}>
	{#snippet template()}
		<div class="w-72 max-w-full">
			<FieldGroup label="Kategorie" for="combobox-keyboard">
				{#snippet children({ describedBy })}
					<Combobox id="combobox-keyboard" options={KATEGORIEN} bind:value={keyboard} aria-describedby={describedBy} aria-label="Kategorie" />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<!-- Not on the page: a list that opens with it would take the focus and the scroll. -->
<Story name="Open list" exportName="OpenList">
	{#snippet template(_args, ctx)}
		<!-- The frame keeps room for the list, which opens in a layer of its own. -->
		<div class="form-rows flex min-h-[28rem] w-full sm:w-80 flex-col">
			<FieldGroup label="Kategorie" for="{ctx.id}-open">
				{#snippet children({ describedBy })}
					<Combobox id="{ctx.id}-open" open options={KATEGORIEN} value={["k-2"]} aria-describedby={describedBy} aria-label="Kategorie" />
				{/snippet}
			</FieldGroup>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Eleven categories are too many to scan in a select on a phone: the search narrows them as you type, and the trigger still looks and labels like every other field."
			badWhy="A combobox for three options hides what a SegmentedControl or OptionGrid would show at once, and costs a tap to open."
		>
			{#snippet good()}
				<div class="w-64 max-w-full">
					<FieldGroup label="Kategorie" for="combobox-good">
						{#snippet children({ describedBy })}
							<Combobox id="combobox-good" options={KATEGORIEN} value={["k-4"]} aria-describedby={describedBy} aria-label="Kategorie" />
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-64 max-w-full">
					<FieldGroup label="Zahlweg" for="combobox-bad">
						{#snippet children({ describedBy })}
							<Combobox
								id="combobox-bad"
								options={[
									{ value: "bar", label: "Bar" },
									{ value: "karte", label: "Karte" },
									{ value: "ueberweisung", label: "Überweisung" },
								]}
								value={["bar"]}
								aria-describedby={describedBy}
								aria-label="Zahlweg"
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
