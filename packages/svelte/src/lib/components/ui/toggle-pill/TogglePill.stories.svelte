<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { TogglePill } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SPHERES = ["Ideeller Bereich", "Zweckbetrieb", "Vermögensverwaltung", "Wirtschaftlich"];
	const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug"];

	const IMPORT_LINE = 'import { TogglePill } from "@aurora/svelte/toggle-pill";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		deprecated: { use: 'FilterChips mode="multiple"' },
		purpose: "Switch one filter on and off independently, in the shared pill look.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/toggle-pill/TogglePill.svelte",
		anatomy: [],
		keymap: [
			{ keys: "Tab", effect: "Reaches each pill on its own — they are independent, so each is its own stop.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Toggles; aria-pressed follows.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "hull", classes: "min-h-11 pointer-fine:min-h-10 — the hit area (PILL_HULL)", guard: "control-height-canon.test.ts" },
			{ size: "capsule", classes: "h-[34px] pointer-fine:h-[30px] — the visible pill (PILL_CAP)", guard: "pill-class.test.ts" },
		],
		tokens: ["--pill-fill-on", "--pill-fill-hover", "--pill-fill-press", "--pill-edge-ring", "--card", "--ink-700", "--glow-brand", "--ring", "--primary-foreground", "--c-press"],
		related: ["Components/Choice/FilterChips", "Components/Choice/SegmentedControl", "Components/Choice/Checkbox"],
		guards: ["tests/unit/control-height-canon.test.ts", "packages/svelte/src/lib/components/ui/pill-class.test.ts"],
		knownIssues: [
			{
				date: "2026-09-15",
				what: "One caller, no test, no data-slot. The geometry is tested through PILL_HULL and PILL_CAP (control-height-canon, pill-class.test.ts), the component itself is not.",
				where: "packages/svelte/src/lib/components/ui/toggle-pill/TogglePill.svelte",
			},
		],
		history: [
			{
				date: "2026-09-08",
				ruling:
					"From here on TogglePill and FilterChips do not merely share 'a grammar' but the same constants from pill-class.ts — before, 32/28 here against 34/30 there, a solid fill here against a gradient there.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/TogglePill",
		component: TogglePill,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text" },
			pressed: { control: "boolean", description: "Rendered as aria-pressed." },
			disabled: { control: "boolean", description: "aria-disabled, NOT disabled — the pill stays in the tab order." },
		},
		args: { label: "Zweckbetrieb", pressed: false, disabled: false },
	});
</script>

<script lang="ts">
	let playground = $state(false);
	let chosen = $state<string[]>(["Zweckbetrieb"]);
	let keyboard = $state(false);

	function toggle(s: string) {
		chosen = chosen.includes(s) ? chosen.filter((x) => x !== s) : [...chosen, s];
	}
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<TogglePill {...args} pressed={playground} onToggle={() => (playground = !playground)} />
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex flex-wrap gap-x-2">
					{#each SPHERES as s (s)}
						<TogglePill label={s} pressed={chosen.includes(s)} onToggle={() => toggle(s)} />
					{/each}
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-3 text-body text-ink-700">
			<div class="flex flex-wrap gap-x-2">
				<TogglePill label="Zweckbetrieb" pressed onToggle={() => {}} />
				<TogglePill label="Ideeller Bereich" pressed={false} onToggle={() => {}} />
			</div>
			<p>
				Two layers, and that they differ in size is the point:
				<strong>PILL_HULL</strong> is the invisible 44/40 hit area,
				<strong>PILL_CAP</strong> the visible 34/30 capsule inside it. No data-slot — the
				anatomy belongs to the constants in <strong>ui/pill-class.ts</strong>.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- No variants. What changes is the CONTAINER: a flex-wrap parent gives
		     the filter row, a grid-cols-4 parent the month picker. One primitive,
		     two layouts, no second component. -->
		<!-- Short row names: „Grid (grid-cols-4)" ran 4px past the matrix at
		     390 and woke the edge fade over the 44px month pills. -->
		<VariantMatrix variants={["Row", "Grid"]} sizes={[]}>
			{#snippet cell(v)}
				{#if v === "Row"}
					<div class="flex flex-wrap gap-x-2">
						{#each SPHERES as s (s)}
							<TogglePill label={s} pressed={s === "Zweckbetrieb"} onToggle={() => {}} />
						{/each}
					</div>
				{:else}
					<div class="grid w-full max-w-xs grid-cols-4 gap-x-2">
						{#each MONTHS as m (m)}
							<TogglePill label={m} pressed={m === "Mär"} onToggle={() => {}} />
						{/each}
					</div>
				{/if}
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "hover", "fokus", "gesperrt"]}
			rule="`aria-disabled` instead of `disabled`: the control keeps its place in the tab order, and the click handler is what refuses."
			ruleSource="FilterChipToggle.svelte:9-14, FilterChipToggleProps"
		>
			{#snippet specimen(state)}
				<span class="flex items-center gap-2">
					<TogglePill label="Off" pressed={false} disabled={state === "gesperrt"} onToggle={() => {}} />
					<TogglePill label="On" pressed disabled={state === "gesperrt"} onToggle={() => {}} />
				</span>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const pill = canvas.getByRole("button", { name: "Zweckbetrieb" });
	await userEvent.tab();
	if (document.activeElement !== pill) {
		throw new Error("Tab must reach the pill");
	}
	if (pill.getAttribute("aria-pressed") !== "false") {
		throw new Error("An unpressed pill must report aria-pressed=false, not omit it");
	}
	await userEvent.keyboard("{Enter}");
	if (pill.getAttribute("aria-pressed") !== "true") {
		throw new Error("Enter must toggle aria-pressed");
	}
}}>
	{#snippet template()}
		<TogglePill label="Zweckbetrieb" pressed={keyboard} onToggle={() => (keyboard = !keyboard)} />
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Independent filters that do not exclude each other. Seeing three Sphären at once is a sensible question."
			badWhy="Mutually exclusive values as TogglePills. aria-pressed says 'on or off', not 'one of four' — that is what FilterChips is for: a radio group that writes to the URL."
		>
			{#snippet good()}
				<div class="flex flex-wrap gap-x-2">
					{#each SPHERES.slice(0, 3) as s (s)}
						<TogglePill label={s} pressed={s !== "Vermögensverwaltung"} onToggle={() => {}} />
					{/each}
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex flex-wrap gap-x-2">
					{#each ["Alle", "Offen", "Bezahlt"] as s (s)}
						<TogglePill label={s} pressed={s === "Offen"} onToggle={() => {}} />
					{/each}
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
