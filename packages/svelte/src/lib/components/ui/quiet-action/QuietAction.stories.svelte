<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import QuietAction from "./QuietAction.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	const IMPORT_LINE = 'import { QuietAction } from "@aurora/svelte/quiet-action";';

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/quiet-action",
		importLine: IMPORT_LINE,
		"status": "stable",
		"purpose": "The secondary way out of a row or a card: a verb plus the sliding chevron, one step below a Button.",
		"lineage": "kit-original",
		"source": "packages/svelte/src/lib/components/ui/quiet-action/QuietAction.svelte",
		"anatomy": [
			{
				"n": 1,
				"label": "The action: DrillLink's type role, chevron, focus ring and hit area",
				"selector": "[data-slot=\"quiet-action\"]"
			}
		],
		"keymap": [
			{
				"keys": "Enter",
				"effect": "Follows the link or runs the button.",
				"provenBy": "Keyboard"
			}
		],
		"canon": [
			{
				"size": "only",
				"classes": "text-action (13/600/20), 44 px hit area when interactive",
				"guard": "QuietAction.test.ts"
			}
		],
		"tokens": [
			"--ink-700",
			"--ink-900",
			"--primary-text"
		],
		"related": [
			"Components/Actions/DrillLink",
			"Components/Actions/ChevronSlide",
			"Components/Actions/Button"
		],
		"guards": [
			"packages/svelte/src/lib/components/ui/quiet-action/QuietAction.test.ts",
			"packages/svelte/src/lib/components/ui/drill-link/DrillLink.test.ts"
		],
		"knownIssues": [],
		"history": [
			{
				"date": "2026-10-26",
				"ruling": "Moved onto the template and the Actions group; the focus is DrillLink's focus-ring outline (no box-shadow ring with a card spacer); one hover cue, the shared 2px chevron nudge on --dur-fast.",
				"ref": "QuietAction.svelte, DrillLink.svelte"
			}
		]
	};

	// Until src/app.css imports the family partial (integration step).
	import "../../../styles/rows-selection.css";

	const VIEWPORTS = {
		phone390: { name: "Phone 390", styles: { width: "390px", height: "844px" } },
		desktop1440: { name: "Desktop 1440", styles: { width: "1440px", height: "900px" } },
	};

	const { Story } = defineMeta({
		title: "Components/Actions/QuietAction",
		component: QuietAction,
		tags: ["status:stable"],
		parameters: {
			kit,
			viewport: { options: VIEWPORTS },
			docs: {
				description: {
					component:
						"The secondary way out of a card or a row, one step below a Button: a verb plus the kit's ChevronSlide. " +
						"A PRESET of DrillLink (tone `ink`, the verb as a `label` string): type role, chevron, focus ring and hit area are " +
						"DrillLink's, so the kit has one label-plus-chevron implementation. Tones: `ink` (default) and `accent`; `primary` is an alias of `accent`. " +
						"`href` renders an <a>, `onclick` a <button>, neither a decorative <span> for use INSIDE a host link " +
						"(a whole row that is one link), so there is never a nested interactive. The element is a chevron host (`data-chevron-host`): the chevron " +
						"nudges 2px when it, or any host ancestor, is hovered or keyboard-focused. `fold` hides the verb visually " +
						"below a 520px container (it stays in the accessible name); it needs an `@container` ancestor. " +
						"Standalone forms get DrillLink's 44px hit area. Reduced motion: no nudge, instant rotation.",
				},
			},
		},
		argTypes: {
			label: { control: "text", description: "The verb. Always in the accessible name." },
			tone: { control: "inline-radio", options: ["ink", "accent", "primary"] },
			fold: { control: "boolean", description: "Verb becomes sr-only below a 520px container." },
			open: { control: "boolean", description: "Chevron turns 90° and stops nudging. On the button form (onclick) it is also exposed as aria-expanded." },
			href: { control: "text" },
		},
		args: { label: "Alle ansehen", tone: "ink", fold: false, open: false, href: "#" },
	});
</script>

<script lang="ts">
	let open = $state(false);
</script>

<Story name="Playground" />

<Story name="Tones" asChild>
	<div class="flex max-w-[560px] flex-wrap items-center gap-8 rounded-surface bg-card p-6 shadow-elev-1">
		<QuietAction href="#row" label="Alle ansehen" />
		<QuietAction href="#row" tone="accent" label="Zur Liste" />
	</div>
</Story>

<Story exportName="ElementsLinkButtonDecorative" name="Element types" asChild>
	<!-- A card of real width; the row link bleeds into the card's padding so its
	     text starts on the same edge as the two actions above it. -->
	<div class="flex max-w-[560px] flex-col gap-4 rounded-surface bg-card p-6 shadow-elev-1">
		<QuietAction href="#row" label="Ansehen" />
		<QuietAction label={open ? "Weniger zeigen" : "Details zeigen"} onclick={() => (open = !open)} {open} />
		<a href="#row" data-chevron-host class="row-interactive -mx-3 flex min-h-12 items-center gap-3 rounded-control px-3">
			<span class="text-body min-w-0 flex-1 text-ink-900">Die ganze Zeile ist der Link</span>
			<QuietAction label="Prüfen" />
		</a>
	</div>
</Story>

<Story exportName="FoldAtTwoContainerWidths" name="Two container widths" asChild>
	<!-- The two containers keep their real widths and scroll inside this
	     frame on a phone, so the page itself never scrolls sideways. -->
	<div class="flex max-w-full flex-col gap-3 overflow-x-auto p-1">
		{#each [560, 340] as w (w)}
			<a href="#row" data-chevron-host class="row-interactive @container flex min-h-12 items-center gap-3 rounded-surface bg-card px-3 shadow-elev-1" style:width="{w}px">
				<span class="text-body min-w-0 flex-1 truncate text-ink-900">Erstattung freigegeben · {w}px</span>
				<QuietAction label="Zur Überweisungswerkstatt" fold />
			</a>
		{/each}
	</div>
</Story>

<Story exportName="OpenDisclosureTrigger" name="Disclosure trigger" args={{ open: true, label: "Weniger zeigen", href: undefined }} />

<Story exportName="Nacht" name="Dark" globals={{ theme: "Dark" }} asChild>
	<div class="flex max-w-[560px] flex-wrap items-center gap-8 rounded-surface bg-card p-6 shadow-elev-1">
		<QuietAction href="#row" label="Alle ansehen" />
		<QuietAction href="#row" tone="accent" label="Zur Liste" />
	</div>
</Story>

<Story tags={["!dev"]} name="Phone 390" globals={{ viewport: { value: "phone390" } }} args={{ fold: true }} />
<Story tags={["!dev"]} name="Desktop 1440" globals={{ viewport: { value: "desktop1440" } }} />

<Story
	name="Reduced motion"
	parameters={{
		docs: {
			description: {
				story:
					"Emulate `prefers-reduced-motion: reduce` (DevTools > Rendering). The chevron no longer nudges on hover or focus and the open rotation is instant.",
			},
		},
	}}
/>

{#snippet overview()}
	<div class="flex max-w-md items-center justify-between gap-3 rounded-surface bg-card p-4 shadow-elev-1">
		<span class="text-lead text-ink-900">Offene Auslagen</span>
		<QuietAction href="#" label="Alle ansehen" />
	</div>
{/snippet}
{#snippet anatomy()}{@render overview()}{/snippet}
{#snippet dodont()}
	<DoDont
		goodWhy="A quiet way out beside the card's content; the card's one action stays the Button."
		badWhy="A second Button in the card head: two buttons compete and neither reads as the way out."
	>
		{#snippet good()}<QuietAction href="#" label="Alle ansehen" />{/snippet}
		{#snippet bad()}<span class="text-body text-ink-700">[Alle ansehen] als zweiter Button</span>{/snippet}
	</DoDont>
{/snippet}

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		await userEvent.tab();
		const link = canvas.getByRole("link", { name: "Alle ansehen" });
		if (document.activeElement !== link) throw new Error("Tab did not reach the action");
	}}
>
	{#snippet template()}<QuietAction href="#" label="Alle ansehen" />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}{@render overview()}{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}{@render anatomy()}{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}{@render dodont()}{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-wrap items-center gap-8">
			<QuietAction href="#row" label="عرض الكل" />
			<QuietAction href="#row" tone="accent" label="إلى القائمة" />
		</div>
	{/snippet}
</Story>
