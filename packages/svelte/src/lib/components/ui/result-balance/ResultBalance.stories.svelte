<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { ResultBalance } from "./index.js";
	import UserXIcon from "@lucide/svelte/icons/user-x";
	import FileTextIcon from "@lucide/svelte/icons/file-text";
	import LockIcon from "@lucide/svelte/icons/lock";
	import ShieldCheckIcon from "@lucide/svelte/icons/shield-check";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const ZEILEN = [
		{ label: "Mitgliedsdaten pseudonymisiert", value: 1, icon: UserXIcon },
		{ label: "Buchungen anonymisiert", value: 14, icon: FileTextIcon },
		{ label: "Übersprungen: festgeschriebene Jahre", value: 3, icon: LockIcon, tone: "skip" as const },
	];

	const IMPORT_LINE = 'import { ResultBalance } from "@aurora/svelte/result-balance";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "After an action has run, say row by row what really happened.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/result-balance/ResultBalance.svelte",
		// No data-slot: the pins point at the section's aria-label, the
		// elements themselves and `data-tone`, which every counter row carries.
		anatomy: [
			{ n: 1, label: "Shell — a named section in CALLOUT_SHELL.ok's green frame", selector: "section[aria-label]" },
			{ n: 2, label: "Head — the success tile, title, subtitle (both wrap, never cut)", selector: "header" },
			{ n: 3, label: "Done row — green tile, text stays body ink", selector: "[data-tone]" },
			{ n: 4, label: "Skipped row — amber tile AND amber text, never mixed in with the green", selector: "[data-tone]:last-child" },
			{ n: 5, label: "Footnote — the assurance after the act", selector: "dl + p" },
		],
		keymap: [],
		canon: [{ size: "only", classes: "rounded-surface border, head p-4, body px-4 py-1.5, rows and footnote py-2.5, rows grid-cols-[1.625rem_minmax(0,1fr)_auto]", guard: "packages/svelte/src/lib/components/ui/result-balance/result-balance.test.ts" }],
		tokens: ["--sev-success-tile", "--sev-success-edge", "--positive-tint", "--sev-warn-tint", "--hairline", "--card", "--ink-900", "--ink-700", "--ink-500"],
		related: ["Components/Feedback/Callout", "Components/Feedback/Checklist",],
		guards: ["packages/svelte/src/lib/components/ui/result-balance/result-balance.test.ts"],
		knownIssues: [
			{
				date: "2026-09-15",
				kind: "note",
				what: "Fewer callers than the status ladder's three, no data-slot. The least guarded component on these pages — and it shows the result of an irreversible action.",
				where: "packages/svelte/src/lib/components/ui/result-balance/ResultBalance.svelte",
			},
		],
		history: [
			{
				date: "2026-08-28",
				ruling:
					"Born with the DSGVO pseudonymisation flow. The green frame comes from CALLOUT_SHELL.ok — a second definition of the same green would be exactly the drift the Callout canon was written against.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/ResultBalance",
		component: ResultBalance,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: { title: { control: "text" }, subtitle: { control: "text" }, footnote: { control: "text" } },
		args: {
			title: "Pseudonymisierung abgeschlossen",
			subtitle: "Julia Brenner",
			rows: ZEILEN,
			footnote: "Audit-Hash-Kette intakt",
			footnoteIcon: ShieldCheckIcon,
		},
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<div class="w-full max-w-md"><ResultBalance {...args} /></div>{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-md">
					<ResultBalance
						title="Pseudonymisierung abgeschlossen"
						subtitle="Julia Brenner"
						rows={ZEILEN}
						footnote="Audit-Hash-Kette intakt"
						footnoteIcon={ShieldCheckIcon}
					/>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-[28rem] max-w-full">
					<ResultBalance
						title="Pseudonymisierung abgeschlossen"
						subtitle="Julia Brenner"
						rows={ZEILEN}
						footnote="Audit-Hash-Kette intakt"
						footnoteIcon={ShieldCheckIcon}
					/>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- No variants on the component. The axis is the ROW tones: green done,
		     amber skipped. -->
		<VariantMatrix variants={["done", "skip"]} sizes={[]}>
			<!-- The section is named by its title and subtitle, and the matrix
			     renders every cell under Light AND Dark: one title per state, and a
			     different member in each theme, so the canvas never holds two
			     identical landmarks. -->
			{#snippet cell(t, _s, theme)}
				<div class="w-full max-w-sm">
					<!-- The title always says what the action did, and the head check
					     always fits it: the action ran. A skipped row is a part of a
					     finished result, never the result itself. -->
					<ResultBalance
						title={t === "done" ? "Pseudonymisierung abgeschlossen" : "Abgeschlossen, mit Ausnahmen"}
						subtitle={theme === "Light" ? "Julia Brenner" : "Jonas Weber"}
						rows={t === "done"
							? [{ label: "Buchungen anonymisiert", value: 14, icon: FileTextIcon }]
							: [
									{ label: "Buchungen anonymisiert", value: 11, icon: FileTextIcon },
									{ label: "Übersprungen: festgeschriebene Jahre", value: 3, icon: LockIcon, tone: "skip" as const },
								]}
					/>
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe"]}
			rule="Only the amber row colours its TEXT as well — the green one stays body text, so the skipped item stands out."
			ruleSource="ResultBalance.svelte:55-58, ROW_INK"
		>
			{#snippet specimen()}
				<div class="w-full max-w-md">
					<ResultBalance title="Pseudonymisierung abgeschlossen" subtitle="Julia Brenner" rows={ZEILEN} />
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The skipped row is there, even with a small number. After an irreversible action the skipped items are the ONLY thing the user can still influence."
			badWhy="Only the successes. The Vorstand reads „done“ and never learns that three years were left untouched — and later looks for the gap in the data."
		>
			{#snippet good()}
				<div class="w-full max-w-sm"><ResultBalance title="Abgeschlossen" rows={ZEILEN} /></div>
			{/snippet}
			{#snippet bad()}
				<div class="w-full max-w-sm">
					<ResultBalance title="Pseudonymisierung erledigt" rows={ZEILEN.filter((z) => z.tone !== "skip")} />
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- Real lengths: a name with an e-mail, a word of thirty letters, counts of
     seven digits and two rows with one label. -->
<Story name="Long words" exportName="LongWords">
	{#snippet template()}
		<div lang="de" class="w-full max-w-md">
			<ResultBalance
				title="Zuwendungsbestätigungsformulare verschickt"
				subtitle="Maximiliane Hohenleitner-Brandstätter, maximiliane.hohenleitner@beispiel.example"
				rows={[
					{ label: "Zuwendungsbestätigungsformulare", value: 1234567, icon: FileTextIcon },
					{ label: "Buchungen anonymisiert", value: 11, icon: FileTextIcon },
					{ label: "Buchungen anonymisiert", value: 3, icon: LockIcon, tone: "skip" },
				]}
				footnote="Audit-Hash-Kette intakt"
				footnoteIcon={ShieldCheckIcon}
			/>
		</div>
	{/snippet}
</Story>
