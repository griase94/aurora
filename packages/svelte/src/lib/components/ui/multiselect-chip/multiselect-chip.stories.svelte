<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { MultiselectChip } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const AKTIV = [
		{ label: "Sphäre", value: "Zweckbetrieb" },
		{ label: "Jahr", value: "2026" },
		{ label: "Suche", value: "Hallenmiete" },
	];

	const IMPORT_LINE = 'import { MultiselectChip } from "@aurora/svelte/multiselect-chip";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		deprecated: { use: 'FilterChips mode="removable"' },
		purpose: "Show a filter that is set, and get rid of it again in one gesture.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/multiselect-chip/multiselect-chip.svelte",
		anatomy: [
			{ n: 1, label: "Capsule — label, value, remove button", selector: '[data-slot="filter-chip"]' },
			{ n: 2, label: "Label — the category, in --ink-500", selector: '[data-slot="filter-chip"] > span:first-child' },
			{ n: 3, label: "Value — as chosen, in --ink-900", selector: '[data-slot="filter-chip"] > span:nth-child(2)' },
			{ n: 4, label: "The × — its 44 px hit area is an ::after overlay, not the box", selector: "button[aria-label]" },
		],
		keymap: [
			{ keys: "Backspace / Delete", effect: "Removes the chip while the × has focus.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "The same, through native button semantics.", provenBy: "Keyboard" },
		],
		canon: [{ size: "only", classes: "h-[30px] py-0.5 pl-3 pr-0.5 text-body; × size-6 (24px) with hit-area (44px under a coarse pointer); the value truncates", guard: "multiselect-chip.test.ts: removal; target-size kit spec: the 24px floor" }],
		tokens: ["--hairline", "--secondary", "--ink-500", "--ink-900", "--ring"],
		related: ["Components/Choice/TogglePill", "Components/Choice/FilterChips", "Components/Status & identity/IdChip"],
		guards: ["packages/svelte/src/lib/components/ui/multiselect-chip/multiselect-chip.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-08-14",
				ruling:
					"The 44px hit area comes from an ::after overlay instead of the button box — a min-h-11 button in a py-0.5 pill inflated every chip to 44px tall with a 44px blank tail.",
			},
			{
				date: "2026-09-15",
				ruling: "The chip takes a data-testid, for the one chip a page needs to name — the search term's.",
				ref: "packages/svelte/src/lib/components/ui/multiselect-chip/FilterChipRemovable.svelte:32",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/MultiselectChip",
		component: MultiselectChip,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: { label: { control: "text" }, value: { control: "text" } },
		args: { label: "Sphäre", value: "Zweckbetrieb" },
	});
</script>

<script lang="ts">
	let chips = $state(AKTIV);
	let tastaturChips = $state(AKTIV);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<MultiselectChip {...args} onRemove={() => {}} />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex flex-wrap items-center gap-2">
					{#each chips as c (c.label)}
						<MultiselectChip
							label={c.label}
							value={c.value}
							onRemove={() => (chips = chips.filter((x) => x.label !== c.label))}
						/>
					{/each}
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<MultiselectChip label="Sphäre" value="Zweckbetrieb" onRemove={() => {}} />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- No variants. What changes is the length of the value: the chip
		     never wraps, it grows up to its row's width and then truncates the
		     value (the full text stays in its title). The cell is capped so the
		     long case shows that at 390 instead of running past the matrix. -->
		<VariantMatrix variants={["short", "long"]} sizes={[]}>
			{#snippet cell(v)}
				<div class="min-w-0" style:max-width="min(20rem, 100vw - 12rem)">
					<MultiselectChip
						label={v === "short" ? "Jahr" : "Suche"}
						value={v === "short" ? "2026" : "Hallenmiete Turnhalle Wolkenstein"}
						onRemove={() => {}}
					/>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus"]}
			rule="The × is a 24px button (the WCAG 2.5.8 floor on a fine pointer); `hit-area` grows its touch to 44px under a coarse pointer without growing the 30px chip."
			ruleSource="FilterChipRemovable.svelte:86"
		>
			{#snippet specimen()}
				<MultiselectChip label="Sphäre" value="Zweckbetrieb" onRemove={() => {}} />
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const removeButton = canvas.getByRole("button", { name: "Remove Sphäre: Zweckbetrieb" });
	await userEvent.tab();
	if (document.activeElement !== removeButton) {
		throw new Error("Tab must reach the remove button");
	}
	await userEvent.keyboard("{Backspace}");
	const stillThere = canvas.queryByRole("button", { name: "Remove Sphäre: Zweckbetrieb" });
	if (stillThere) throw new Error("Backspace on a focused × must remove the chip (A3-01)");

	const jahr = canvas.getByRole("button", { name: "Remove Jahr: 2026" });
	jahr.focus();
	await userEvent.keyboard("{Enter}");
	if (canvas.queryByRole("button", { name: "Remove Jahr: 2026" })) {
		throw new Error("Enter on a focused × must remove the chip (native button)");
	}

	const suche = canvas.getByRole("button", { name: "Remove Suche: Hallenmiete" });
	suche.focus();
	await userEvent.keyboard("{Delete}");
	if (canvas.queryByRole("button", { name: "Remove Suche: Hallenmiete" })) {
		throw new Error("Delete on a focused × must remove the chip (A3-01)");
	}
}}>
	{#snippet template()}
		<div class="flex flex-wrap items-center gap-2">
			{#each tastaturChips as c (c.label)}
				<MultiselectChip
					label={c.label}
					value={c.value}
					onRemove={() => (tastaturChips = tastaturChips.filter((x) => x.label !== c.label))}
				/>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Label and value together: „Sphäre · Zweckbetrieb“ says WHICH filter is set. In a row of three chips it is the only way to tell them apart."
			badWhy="Only the value. „2026“ alone can mean Beitragsjahr, Buchungsjahr or Gründungsjahr, and the screen reader reads „2026 entfernen“ — removed from what?"
		>
			{#snippet good()}
				<div class="flex flex-wrap items-center gap-2">
					<MultiselectChip label="Sphäre" value="Zweckbetrieb" onRemove={() => {}} />
					<MultiselectChip label="Jahr" value="2026" onRemove={() => {}} />
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex flex-wrap items-center gap-2">
					<MultiselectChip label="" value="Zweckbetrieb" onRemove={() => {}} />
					<MultiselectChip label="" value="2026" onRemove={() => {}} />
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
