<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { OptionGrid } from "./index.js";
	import { CHOICE_CARD_VARIANT, type ChoiceCardVariant } from "../radio-group/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const GRUENDE = [
		{ value: "beleg", label: "Beleg fehlt" },
		{ value: "doppelt", label: "Doppelt eingereicht" },
		{ value: "privat", label: "Private Ausgabe" },
		{ value: "frist", label: "Frist überschritten" },
		{ value: "sonstiges", label: "Sonstiges", full: true },
	];

	const VARIANTS: ChoiceCardVariant[] = ["dot", "ring"];
	const PAYERS = [
		{ value: "account", label: "Club account" },
		{ value: "member", label: "A member paid and gets the money back by bank transfer" },
		{ value: "other", label: "Someone else", sub: "Name, IBAN and email are needed" },
	];

	const IMPORT_LINE = 'import { OptionGrid } from "@aurora/svelte/option-grid";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Pick one preset from a few mutually exclusive ones — with the keyboard the browser brings along.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/option-grid/OptionGrid.svelte",
		// No data-slot: the pins point at the elements themselves and at
		// `data-selected`, which only the chosen card carries.
		anatomy: [
			{ n: 1, label: "Group — fieldset", selector: "fieldset" },
			{ n: 2, label: "The question — legend", selector: "legend" },
			{ n: 3, label: "Chosen card — label with data-selected, its own tint and edge", selector: "[data-selected]" },
			{ n: 4, label: "Other card — the whole label is the hit area", selector: "label:not([data-selected])" },
			{ n: 5, label: "Mark — drawn beside the real input, which is sr-only", selector: "[data-selected] > [data-choice-mark]" },
		],
		keymap: [
			{ keys: "↑ ↓ ← →", effect: "Moves the selection. Comes from the native radio group.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "ONE stop for the whole group — the browser sets the roving tab stop.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "dot", classes: "card min-height 56 at every width, two columns from 22.5rem of its own width", guard: "apps/docs/tests/kit/choice-card.spec.ts" },
			{ size: "ring", classes: "card min-height 44 at every width, two columns from 22.5rem of its own width", guard: "apps/docs/tests/kit/choice-card.spec.ts" },
		],
		tokens: ["--au-selected", "--au-selected-edge", "--au-selected-tint", "--au-control-edge", "--au-field-edge", "--card", "--ink-700", "--au-focus-ring"],
		related: ["Components/Choice/RadioGroup", "Components/Fields/Select", "Components/Choice/Checkbox", "Components/Choice/FilterChips"],
		guards: ["packages/svelte/src/lib/components/ui/option-grid/option-grid.test.ts", "packages/svelte/src/lib/components/ui/radio-group/choice-card.test.ts", "apps/docs/tests/kit/choice-card.spec.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-10-22",
				ruling: "The radio dot wore --input (1.23:1 Tag, 1.51:1 Nacht); it now wears --control-border like the Checkbox, 3.3:1 and 4.4:1.",
			},
			{
				date: "2026-08-19",
				ruling: "ENDGAME — native radios under the hood, so arrow keys and group semantics need not be rebuilt.",
			},
			{
				date: "2026-09-28",
				ruling: "Option rows are at least 44 px high at every width, no md step-down, because they stand among form fields.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/OptionGrid",
		component: OptionGrid,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: { legend: { control: "text" }, name: { control: "text" }, variant: { control: "inline-radio", options: VARIANTS } },
		args: { variant: CHOICE_CARD_VARIANT, legend: "Grund der Ablehnung", name: "grund", options: GRUENDE },
	});
</script>

<script lang="ts">
	let spielwiese = $state("beleg");
	let tastatur = $state("beleg");
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-md"><OptionGrid {...args} bind:value={spielwiese} /></div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-md">
					<OptionGrid legend="Grund der Ablehnung" name="grund-buehne" options={GRUENDE} value="beleg" />
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div style:width="28rem" class="max-w-full">
					<OptionGrid legend="Grund der Ablehnung" name="grund-anat" options={GRUENDE} value="beleg" />
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- One look here (the Looks story has both). `full` is PER OPTION: a trailing catch-all is
		     not a peer of the paired options, and half a row would claim it is. -->
		<VariantMatrix variants={["paired", "with catch-all", "with sub, one column"]} sizes={[]} stackOnPhone>
			{#snippet cell(v, _size, theme)}
				<!-- The theme is part of the name: the matrix renders Light and Dark,
				     and two grids with one name are ONE radio group (the Light panel lost its selection to the Dark one). -->
				<!-- The legend is the real question; the matrix's row label already
				     names the variant (round 2 printed „paired" twice). Narrower than
				     22.5rem the grid is one column by design, as in the app. -->
				<div style:width="min(24rem, 100vw - 12.5rem)">
					{#if v === "with sub, one column"}
						<!-- The payer choice of the manual import, a sub line
						     per option, one per row, and the chosen one's follow-up
						     question (`branch`) indented under it. -->
						<OptionGrid
							legend="Wer hat bezahlt?"
							name="var-sub-{theme}"
							columns={1}
							options={[
								{ value: "verein", label: "Nachbarschaftsgarten Wolkenstein e.\u00a0V.", sub: "Direkt aus der Vereinskasse gezahlt" },
								{ value: "member", label: "Vereinsmitglied", sub: "Wer hat für den Verein ausgelegt?" },
								{ value: "extern", label: "Externe Person", sub: "Name, IBAN und E-Mail nötig" },
							]}
							value="member"
						>
							{#snippet branch()}
								<p class="text-meta text-ink-500">Hier fragt das Formular nach dem Mitglied.</p>
							{/snippet}
						</OptionGrid>
					{:else}
					<OptionGrid
						legend="Grund der Ablehnung"
						name="var-{v}-{theme}"
						options={v === "paired" ? GRUENDE.slice(0, 4) : GRUENDE}
						value="beleg"
					/>
					{/if}
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="Looks" exportName="Looks" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="flex max-w-full flex-wrap gap-8">
			{#each VARIANTS as variant (variant)}
				<form class="w-80 max-w-full" onsubmit={(e) => e.preventDefault()}>
					<p class="m-0 mb-3 text-meta text-ink-500">variant="{variant}"</p>
					<OptionGrid {variant} columns={1} legend="Who paid?" options={PAYERS} value="other" name="{ctx.id}-{variant}" testid="{ctx.id}-{variant}" />
				</form>
			{/each}
		</div>
	{/snippet}
</Story>

<Story
	name="States"
	exportName="States"
	tags={["!dev"]}
	play={async ({ canvasElement }) => {
		// The Focus cell must show the ring it names (the ring is `:has(> :focus-visible)`, which the preview's forced focus cannot reach).
		const cell = [...canvasElement.querySelectorAll("figure")].find((f) => f.querySelector("figcaption")?.textContent?.trim() === "Focus");
		const card = cell?.querySelector<HTMLElement>("label:has(:checked)");
		if (!card || getComputedStyle(card).outlineStyle === "none") throw new Error("the Focus specimen must ring the chosen card");
	}}
>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "fokus"]}
			rule="`[data-choice-card]:has(> :checked)`: the card reacts to its own radio, not to a state in JavaScript."
		>
			{#snippet specimen(state)}
				<!-- The radio inside the card is visually hidden and the card
				     rings through :has(> :focus-visible), which the preview's
				     forced focus cannot reach. So the Focus cell rings the card
				     Tab lands on, the chosen one (a native radio group's one tab
				     stop), with the card's own focus-ring. -->
				<div class={["w-full max-w-sm", state === "fokus" && "[&_label:has(:checked)]:focus-ring"]}>
					<OptionGrid legend="Grund" name="zustand" options={GRUENDE.slice(0, 2)} value="beleg" />
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Long words" exportName="LongWords" tags={["!dev"]}>
	{#snippet template()}
		<!-- One grid in three widths of its own, in one window: the pair needs
		     22.5rem, and a word longer than its option breaks inside it. -->
		<div class="grid gap-6" lang="de">
			{#each ["28rem", "20rem", "13rem"] as width (width)}
				<div style:width="min(100%, {width})">
					<OptionGrid
						legend="Grund der Ablehnung"
						name="lange-woerter-{width}"
						value="b"
						options={[
							{ value: "a", label: "Mitgliedschaftsbestätigung fehlt" },
							{ value: "b", label: "Aufwandsentschädigungsantrag" },
							{ value: "c", label: "Rechnungsempfängeranschrift", sub: "Straßenverkehrsordnungswidrigkeiten zählen nicht dazu" },
							{ value: "z", label: "Sonstiges", full: true },
						]}
					/>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const erstes = canvas.getByRole("radio", { name: "Beleg fehlt" });
	const zweites = canvas.getByRole("radio", { name: "Doppelt eingereicht" });
	await userEvent.tab();
	if (document.activeElement !== erstes) {
		throw new Error("Tab must land on the CHECKED radio — one stop for the whole group");
	}
	await userEvent.keyboard("{ArrowDown}");
	if (!(zweites as HTMLInputElement).checked) {
		throw new Error("ArrowDown must move the selection — this is the browser's own roving stop");
	}
}}>
	{#snippet template()}
		<div class="w-full max-w-md">
			<OptionGrid legend="Grund der Ablehnung" name="grund-tastatur" options={GRUENDE} bind:value={tastatur} />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="„Sonstiges“ gets full: true and spans the whole row. It is the catch-all, not a peer of the four concrete reasons."
			badWhy="As half a row, „Sonstiges“ claims to be an option like „Beleg fehlt“ — and the grid ends with a visual hole beside it."
		>
			{#snippet good()}
				<div class="w-full max-w-sm">
					<OptionGrid legend="Grund" name="gut" options={GRUENDE} value="beleg" />
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-full max-w-sm">
					<OptionGrid
						legend="Grund"
						name="schlecht"
						options={GRUENDE.map((o) => ({ ...o, full: false }))}
						value="beleg"
					/>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div dir="rtl" lang="ar" class="w-full max-w-md">
			<OptionGrid
				legend="سبب الرفض"
				options={[
					{ value: "receipt", label: "الإيصال مفقود" },
					{ value: "private", label: "مصروف خاص", sub: "لا يُسترد من الصندوق" },
				]}
				value="private"
				name="{ctx.id}-rtl"
				testid="option-grid-rtl"
			/>
		</div>
	{/snippet}
</Story>
