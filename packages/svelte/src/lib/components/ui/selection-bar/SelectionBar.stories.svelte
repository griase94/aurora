<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { fn, waitFor } from "storybook/test";
	import SelectionBar from "./SelectionBar.svelte";
	import { Button } from "../button/index.js";
	import { Checkbox } from "../checkbox/index.js";
	import SelectionBarMessagesProvider from "./SelectionBarMessagesProvider.svelte";
	import SelectionBarDock from "./SelectionBarDock.demo.svelte";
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
		tokens: ["--hairline", "--card", "--background", "--au-pinned-fade", "--au-pinned-shade"],
		related: ["Components/Data display/ListHead", "Components/Actions/Button", "Components/Choice/Checkbox"],
		guards: ["packages/svelte/src/lib/components/ui/selection-bar/SelectionBar.test.ts"],
		knownIssues: [],
	};

	const VIEWPORTS = {
		phone320: { name: "Phone 320", styles: { width: "320px", height: "640px" } },
		phone390: { name: "Phone 390", styles: { width: "390px", height: "844px" } },
		tablet768: { name: "Tablet 768", styles: { width: "768px", height: "1024px" } },
		desktop1280: { name: "Desktop 1280", styles: { width: "1280px", height: "800px" } },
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

<Story
	name="Own width"
	exportName="OwnWidth"
	parameters={{ docs: { description: { story: "The bar asks its own width, not the window's: under 34rem (544px) the commit takes a line of its own, from there everything stands on one." } } }}
	asChild
>
	<div class="flex flex-col gap-6">
		{#each [400, 543, 544, 720] as width (width)}
			<div class="flex max-w-full flex-col gap-2" style:width="{width}px" data-own-width={width}>
				<span class="text-meta text-ink-500">{width}px</span>
				<SelectionBar count={2} commitLabel="Mark 2 as paid" commitVariant="success" label="Selection, {width}px" escape={false} oncommit={fn()} onexit={fn()}
					selectAll={{ checked: false, indeterminate: true, label: "All 12", onchange: fn() }} />
			</div>
		{/each}
	</div>
</Story>

<!-- Long words beside everything the bar can hold: it wraps, nothing runs out of it. -->
<Story tags={["!dev"]} name="Long words" exportName="LongWords" asChild>
	<div lang="de">
		<SelectionBar count={0} commitLabel="Als erstattet markieren" commitVariant="success" {gate} escape={false} oncommit={fn()} onexit={fn()}
			selectAll={{ checked: false, indeterminate: false, label: "Alle Auslagen", onchange: fn() }}>
			{#snippet extra()}
				<Button size="sm" variant="outline" class="@max-[34rem]/sel:flex-1">Erstattungsdatum</Button>
				<Button size="sm" variant="outline" class="@max-[34rem]/sel:flex-1">Zahlungserinnerung</Button>
			{/snippet}
		</SelectionBar>
	</div>
</Story>

<!-- An app's own sentence of a count: whole while there is room, the number first. `docked` shows it in the dock. -->
<Story tags={["!dev"]} name="Long count" exportName="LongCount" argTypes={{ docked: { type: "boolean" } } as never} args={{ docked: false } as never}>
	{#snippet template(args)}
		{@const sentence = (n: number) => `${n} of 1,482 members selected and ready`}
		{#if (args as { docked?: boolean }).docked}
			<SelectionBarDock at="middle" countLabel={sentence} />
		{:else}
			<SelectionBar count={12} countLabel={sentence} commitLabel="Mark 12 as paid" commitVariant="success" escape={false} oncommit={fn()} onexit={fn()}
				selectAll={{ checked: false, indeterminate: true, label: "All", onchange: fn() }} />
		{/if}
	{/snippet}
</Story>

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

{#snippet dockFrame(open: boolean)}
	<!-- A page in a frame: the frame contains the fixed dock (contain), the
	     rows scroll in its own scroller and fade into the dock's edge. -->
	<div class="relative isolate h-[26rem] overflow-hidden rounded-surface bg-background shadow-elev-1 [contain:layout_paint] [--tabbar-h:0px]">
		<div class="h-full overflow-y-auto">
			<div class="mx-auto flex max-w-2xl flex-col gap-2 p-4">
				{#each Array.from({ length: 14 }, (_, i) => i + 1) as n (n)}
					<div class="text-body rounded-control bg-card px-3 py-2.5 text-ink-700 shadow-elev-1">Receipt {n} · €{(n * 7.3).toFixed(2)}</div>
				{/each}
				<SelectionBar placement="dock" {open} count={3} commitLabel="3 als erstattet markieren" commitVariant="success" escape={false} oncommit={fn()} onexit={fn()} />
			</div>
		</div>
	</div>
{/snippet}

<Story name="Dock" exportName="Dock" asChild>{@render dockFrame(true)}</Story>

<!-- The dock over a real list page, fixed to the window: one story per state,
     so the real component can be judged at true size. -->
<Story name="Dock open" exportName="DockOpen" asChild>
	<SelectionBarDock at="middle" />
</Story>
<Story name="Dock at top" exportName="DockTop" asChild>
	<SelectionBarDock at="top" />
</Story>
<Story name="Dock at end" exportName="DockEnd" asChild>
	<SelectionBarDock at="end" />
</Story>
<Story name="Dock leaving" exportName="DockLeaving" asChild>
	<SelectionBarDock at="middle" leaving />
</Story>
<Story name="Dock phone 320" exportName="DockPhone320" globals={{ viewport: { value: "phone320" } }} asChild>
	<SelectionBarDock at="middle" />
</Story>
<Story name="Dock dark" exportName="DockDark" globals={{ theme: "Dark" }} asChild>
	<SelectionBarDock at="middle" />
</Story>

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
				class="row-interactive min-h-12 w-full gap-3 px-3"
				labelProps={{ class: "flex flex-1 items-center justify-between" }}
			>
				<span class="text-sm text-ink-900">{i.t}</span>
				<span class="text-sm font-semibold tabular-nums text-ink-900">{i.c}</span>
			</Checkbox>
		{/each}
	</div>
</Story>

<Story exportName="Nacht" name="Dark" globals={{ theme: "Dark" }} args={{ selectAll: { checked: false, indeterminate: true, label: "Alle", onchange: fn() } }} />

<Story tags={["!dev"]} name="Phone 390 (dock)" globals={{ viewport: { value: "phone390" } }} asChild>
	<SelectionBarDock at="middle" />
</Story>

<Story tags={["!dev"]} name="Desktop 1440 (dock)" globals={{ viewport: { value: "desktop1440" } }} asChild>
	<SelectionBarDock at="middle" />
</Story>

<Story
	name="Reduced motion"
	parameters={{ docs: { description: { story: "Emulate `prefers-reduced-motion: reduce`: the dock comes and goes by opacity alone, without its rise." } } }}
	asChild
>
	{@render dockFrame(true)}
</Story>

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
				<!-- The host is as wide as its specimen, and the bar takes its width from its box. -->
				<div class="w-[44rem] max-w-full">
					<SelectionBar
						count={2}
						commitLabel="2 als erstattet markieren"
						commitVariant="success"
						escape={false}
						oncommit={fn()}
						onexit={fn()}
						selectAll={{ checked: false, indeterminate: true, label: "Alle", onchange: fn() }}
					/>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="At zero the commit waits and the gate says what is missing, in the place of the count. The person knows what to do next."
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
