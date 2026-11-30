<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn, waitFor } from "storybook/test";
	import SelectionBar from "./SelectionBar.svelte";
	import { Checkbox } from "../checkbox/index.js";
	import SelectionBarMessagesProvider from "./SelectionBarMessagesProvider.svelte";
	import { selectionBarMessagesDe } from "../../../locales/de/selection-bar.js";
	// Until src/app.css imports the family partial (integration step).
	import "../../../styles/rows-selection.css";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { SelectionBar } from "@aurora/svelte/selection-bar";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Act on the selected rows of a list in one commit the page words and colours.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/selection-bar/SelectionBar.svelte",
		anatomy: [
			{ n: 1, label: "The bar: a labelled group, not a toolbar", selector: '[data-slot="selection-bar"]' },
			{ n: 2, label: "Exit: the ✕", selector: '[data-slot="selection-exit"]' },
			{ n: 3, label: "The live count, or the gate's reason in its place", selector: '[data-slot="selection-status"]' },
			{ n: 4, label: "Select all, when the page offers it", selector: '[data-slot="selection-all"]' },
			{ n: 5, label: "The one commit", selector: '[data-slot="selection-commit"]' },
		],
		keymap: [
			{ keys: "Escape", effect: "Leaves selection mode. Left alone inside a dialog, menu, listbox, combobox, an editable field or another SelectionBar, and while submitting.", provenBy: "Keyboard" },
		],
		tokens: ["--hairline", "--card"],
		related: ["Components/Data display/ListHead", "Components/Actions/Button", "Components/Choice/Checkbox"],
		guards: ["packages/svelte/src/lib/components/ui/selection-bar/SelectionBar.test.ts"],
		knownIssues: [],
	};

	const VIEWPORTS = {
		phone390: { name: "Phone 390", styles: { width: "390px", height: "844px" } },
		desktop1440: { name: "Desktop 1440", styles: { width: "1440px", height: "900px" } },
	};

	const { Story } = defineMeta({
		title: "Components/Actions/SelectionBar",
		component: SelectionBar,
		tags: ["status:unverified"],
		parameters: {
			kit,
			viewport: { options: VIEWPORTS },
		},
		argTypes: {
			count: { control: { type: "number", min: 0, max: 12 } },
			commitLabel: { control: "text" },
			submitting: { control: "boolean" },
			placement: { control: "inline-radio", options: ["inline", "dock"] },
			commitVariant: { control: "select", options: ["primary", "success", "critical"] },
			label: { control: "text" },
		},
		args: {
			count: 2,
			commitLabel: "2 als erstattet markieren",
			commitVariant: "safe",
			placement: "inline",
			submitting: false,
			oncommit: fn(),
			onexit: fn(),
		},
	});

	const ITEMS = [
		{ id: "a1", t: "Drinks for the summer party", c: "€48.60" },
		{ id: "a2", t: "Printer ink", c: "€32.90" },
		{ id: "a3", t: "Train ticket, annual meeting", c: "€58.40" },
		{ id: "a4", t: "Flowers for the award", c: "€25.00" },
	];
</script>

<script lang="ts">
	import { SvelteSet } from "svelte/reactivity";
	const sel = new SvelteSet<string>(["a1"]);
	let busy = $state(false);
	const all = $derived({
		checked: sel.size === ITEMS.length,
		indeterminate: sel.size > 0 && sel.size < ITEMS.length,
		label: "Alle",
		onchange: (v: boolean) => {
			sel.clear();
			if (v) for (const i of ITEMS) sel.add(i.id);
		},
	});
</script>

{#snippet gate()}Tippe zuerst die Auslagen an{/snippet}

<Story name="Playground" />

<Story name="Gated at zero" args={{ count: 0, commitLabel: "Als erstattet markieren", gate }} />

<Story
	name="Mixed select-all"
	args={{ selectAll: { checked: false, indeterminate: true, label: "Alle", onchange: fn() } }}
/>

<Story name="Submitting" args={{ submitting: true }} />

<Story tags={["!dev"]} name="Gate 0 → 1 at one width (stable height)" exportName="Gate0To1AtOneWidthStableHeight" asChild>
	<div class="flex w-[570px] max-w-full flex-col gap-3 rounded-xl bg-muted/60 p-3">
		<SelectionBar count={0} commitLabel="Als erstattet markieren" commitVariant="success" {gate} escape={false} oncommit={fn()} onexit={fn()}
			selectAll={{ checked: false, indeterminate: false, label: "Alle", onchange: fn() }} />
		<SelectionBar count={1} commitLabel="1 als erstattet markieren" commitVariant="success" {gate} escape={false} oncommit={fn()} onexit={fn()}
			selectAll={{ checked: false, indeterminate: true, label: "Alle", onchange: fn() }} />
	</div>
</Story>

<Story tags={["!dev"]}
	exportName="GermanPackProductLayer" name="German pack (product layer)"
	asChild
	parameters={{ docs: { description: { story: "The reference app's pack from `$lib/locales/de/selection-bar`, provided once above the bar. The core itself ships English; the page still words its own commit." } } }}
>
	<SelectionBarMessagesProvider messages={selectionBarMessagesDe}>
		<SelectionBar count={2} commitLabel="2 als erstattet markieren" commitVariant="success" escape={false} oncommit={fn()} onexit={fn()}
			selectAll={{ checked: false, indeterminate: true, label: "Alle", onchange: fn() }} />
	</SelectionBarMessagesProvider>
</Story>

<Story tags={["!dev"]}
	exportName="OneStringByProp" name="One string by prop"
	args={{ label: "Belege", countLabel: (n: number) => `${n} Belege`, exitLabel: "Fertig" }}
/>

<Story name="Dock" args={{ placement: "dock" }} />

<Story tags={["!dev"]} exportName="LiveSelectThenCommit" name="Live: select then commit" asChild>
	<div class="flex max-w-lg flex-col rounded-xl bg-card p-1 shadow-(--shadow-card-edge)">
		<SelectionBar
			count={sel.size}
			commitLabel={sel.size ? `${sel.size} als erstattet markieren` : "Als erstattet markieren"}
			commitVariant="success"
			submitting={busy}
			selectAll={all}
			{gate}
			oncommit={() => {
				busy = true;
				setTimeout(() => {
					busy = false;
					sel.clear();
				}, 1200);
			}}
			onexit={() => sel.clear()}
		/>
		{#each ITEMS as i (i.id)}
			<Checkbox
				checked={sel.has(i.id)}
				onchange={(e) => ((e.currentTarget as HTMLInputElement).checked ? sel.add(i.id) : sel.delete(i.id))}
				labelClass="row-interactive min-h-12 w-full gap-3 px-3"
				contentClass="flex flex-1 items-center justify-between"
			>
				<span class="text-sm text-ink-900">{i.t}</span>
				<span class="text-sm font-semibold tabular-nums text-ink-900">{i.c}</span>
			</Checkbox>
		{/each}
	</div>
</Story>

<Story exportName="Nacht" name="Dark" globals={{ theme: "Dark" }} args={{ selectAll: { checked: false, indeterminate: true, label: "Alle", onchange: fn() } }} />

<Story tags={["!dev"]} name="Phone 390 (dock)" globals={{ viewport: { value: "phone390" } }} args={{ placement: "dock", count: 0, commitLabel: "Als erstattet markieren", gate }} />

<Story tags={["!dev"]} name="Desktop 1440 (dock)" globals={{ viewport: { value: "desktop1440" } }} args={{ placement: "dock" }} />

<Story
	name="Reduced motion"
	parameters={{ docs: { description: { story: "Emulate `prefers-reduced-motion: reduce`: the bar appears without its 8px rise and fade." } } }}
	args={{ placement: "dock" }}
/>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<SelectionBar
					count={2}
					commitLabel="2 als erstattet markieren"
					commitVariant="success"
					escape={false}
					oncommit={fn()}
					onexit={fn()}
					selectAll={{ checked: false, indeterminate: true, label: "Alle", onchange: fn() }}
				/>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<SelectionBar
					count={2}
					commitLabel="2 als erstattet markieren"
					commitVariant="success"
					escape={false}
					oncommit={fn()}
					onexit={fn()}
					selectAll={{ checked: false, indeterminate: true, label: "Alle", onchange: fn() }}
				/>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="At zero the commit is disabled and the gate says what is missing, in the place of the count. The person knows what to do next."
			badWhy="A bar at zero that hides itself or shows a dead commit with no reason leaves the person guessing why nothing happens."
		>
			{#snippet good()}
				<SelectionBar count={0} commitLabel="Als erstattet markieren" commitVariant="success" {gate} escape={false} oncommit={fn()} onexit={fn()} />
			{/snippet}
			{#snippet bad()}
				<SelectionBar count={0} commitLabel="OK" escape={false} oncommit={fn()} onexit={fn()} />
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	tags={["!dev"]}
	args={{ placement: "inline" }}
	play={async ({ args, userEvent }) => {
		await userEvent.keyboard("{Escape}");
		await waitFor(() => {
			if ((args.onexit as ReturnType<typeof fn>).mock.calls.length !== 1) {
				throw new Error("Escape must leave selection mode exactly once");
			}
		});
	}}
/>
