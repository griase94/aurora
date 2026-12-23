<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Pagination } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { Pagination } from "@aurora/svelte/pagination";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "Page through a long list, and say where you are while doing it.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/pagination/pagination.svelte",
		anatomy: [
			{ n: 1, label: "nav — aria-label “Pagination”", selector: '[data-slot="pagination"]' },
			{ n: 2, label: "Previous — a Kit Button, outline, size row", selector: '[data-slot="pagination-prev"]' },
			{ n: 3, label: "The range — “26–50 of 118”", selector: '[data-slot="pagination-range"]' },
			{ n: 4, label: "Next — the same Button, its chevron after the word", selector: '[data-slot="pagination-next"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Reaches Previous and Next; a disabled button drops out, and hands its focus to the other one.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Turns the page. Native button semantics.", provenBy: "Keyboard" },
		],
		canon: [{ size: "row", classes: "Button size=\"row\" — h-11 min-h-11 md:h-10 md:min-h-10, the row-control canon", guard: "pagination.test.ts, control-height-canon.test.ts" }],
		tokens: ["--field-edge", "--card", "--muted", "--ink-500", "--ink-900", "--ring"],
		related: ["Components/Actions/Button", "Components/Feedback/EmptyState"],
		guards: [
			"packages/svelte/src/lib/components/ui/pagination/pagination.test.ts",
			"tests/unit/control-height-canon.test.ts",
		],
		knownIssues: [
			{
				date: "2026-10-06",
				what: "The nav's name is the pagination family's one label („Pagination“; German „Seitennavigation“) and the component takes no label of its own, so two paginations on one screen are two landmarks nobody can tell apart (axe landmark-unique). A list with a pagination above and below the rows cannot be built correctly today; this Handbuch hits it on every canvas that shows two specimens.",
				where: "packages/svelte/src/lib/components/ui/pagination/pagination.svelte:114",
				axeRule: "landmark-unique",
				axeScope: { target: '[data-slot="pagination"]' },
			},
		],
		history: [
			{
				date: "2026-06-10",
				ruling: "Born with the three-tab rebuild of the transactions.",
			},
			{
				date: "2026-09-08",
				ruling:
					"The pager gets its focus ring back: the two controls are now Kit Buttons instead of a hand-copied outline chain that lacked the one thing the Kit never drops.",
			},
			{
				date: "2026-09-28",
				ruling: "The pager's buttons move from size=cta to size=row — byte-identical to the old cta, so nothing moves; cta became a flat 44 px for form submits.",
				ref: "packages/svelte/src/lib/components/ui/pagination/pagination.svelte:119",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Pagination",
		component: Pagination,
		tags: ["status:gap"],
		parameters: { kit },
		argTypes: {
			page: { control: { type: "number", min: 1 } },
			pageSize: { control: { type: "number", min: 1 } },
			total: { control: { type: "number", min: 0 } },
		},
		args: { page: 2, pageSize: 25, total: 118 },
	});
</script>

<script lang="ts">
	let seite = $state(2);
	let tastaturSeite = $state(2);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<Pagination page={seite} pageSize={args.pageSize} total={args.total} onPageChange={(p) => (seite = p)} />
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<Pagination page={2} pageSize={25} total={118} onPageChange={() => {}} />
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<Pagination page={2} pageSize={25} total={118} onPageChange={() => {}} />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!--
			No variants. What changes is the POSITION in the list, and the three
			interesting positions are first page, middle and last page, because a
			different button is disabled at each.
		-->
		<VariantMatrix variants={["first page", "middle", "last page"]} sizes={[]}>
			{#snippet cell(v)}
				<Pagination
					page={v === "first page" ? 1 : v === "middle" ? 3 : 5}
					pageSize={25}
					total={118}
					onPageChange={() => {}}
				/>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "gesperrt"]}
			rule="Below the threshold the component renders NOTHING — the whole output sits in an if block on total > pageSize, or rows with page above 1; on the first page Previous is disabled. A page past the end (a filter left fewer rows) shows the last page's range."
			ruleSource="pagination.svelte:108, 122"
		>
			{#snippet specimen(state)}
				{#if state === "gesperrt"}
					<Pagination page={1} pageSize={25} total={40} onPageChange={() => {}} />
				{:else}
					<Pagination page={2} pageSize={25} total={118} onPageChange={() => {}} />
				{/if}
			{/snippet}
		</StatesRow>
		<!-- Not one of StatesRow's state keys, so it stands below in the same figure. -->
		<figure class="m-0 mt-4 flex min-w-0 max-w-full flex-col items-start gap-1">
			<Pagination page={7} pageSize={25} total={118} onPageChange={() => {}} />
			<figcaption class="text-ink-500 text-xs">Past the end</figcaption>
		</figure>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const zurueck = canvas.getByRole("button", { name: /Previous/ });
	await userEvent.tab();
	if (document.activeElement !== zurueck) {
		throw new Error("Tab must reach the Previous button first");
	}
	// The focus ring was restored by making these kit Buttons. pagination.test.ts
	// pins the class; here we prove the control is actually focusable, which the
	// class alone does not say.
	const ring = Array.from(zurueck.classList).some((c) => c.startsWith("focus-visible:"));
	if (!ring) {
		throw new Error("The pager buttons must carry a focus-visible ring from buttonVariants");
	}
	await userEvent.keyboard("{Enter}");
	// Enter turned the page back to 1, so Previous now leads nowhere: disabled,
	// and with that out of the tab order. One task for Svelte to flush.
	await new Promise((resolve) => setTimeout(resolve, 0));
	if (!(zurueck as HTMLButtonElement).disabled) {
		throw new Error("Enter must turn to page 1, where Previous is disabled");
	}
	if (document.activeElement !== canvas.getByRole("button", { name: /Next/ })) {
		throw new Error("Focus must go to Next when Previous reaches the first page");
	}
}}>
	{#snippet template()}
		<Pagination page={tastaturSeite} pageSize={25} total={118} onPageChange={(p) => (tastaturSeite = p)} />
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The range says where you are and how much there is in total. “26–50 of 118” answers both questions in one line."
			badWhy="Only arrows. The reader knows neither how far along they are nor how much is still to come — and on the last page finds out only when nothing happens any more."
		>
			{#snippet good()}
				<Pagination page={2} pageSize={25} total={118} onPageChange={() => {}} />
			{/snippet}
			{#snippet bad()}
				<nav class="flex items-center gap-2" aria-label="Seitennavigation">
					<button type="button" class="rounded-lg border border-border px-3 py-2 text-sm">‹</button>
					<button type="button" class="rounded-lg border border-border px-3 py-2 text-sm">›</button>
				</nav>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
