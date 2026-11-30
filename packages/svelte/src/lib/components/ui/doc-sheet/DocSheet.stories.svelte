<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { DocSheet } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { STRINGS } from "$kit/handbuch/strings";

	const THEMES = ["Light", "Dark"] as const;
	const HEADS = ["full head", "title only", "no head"] as const;

	const IMPORT_LINE = 'import { DocSheet } from "@aurora/svelte/doc-sheet";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Show what is about to stand on paper — in paper colours that do not invert.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/doc-sheet/DocSheet.svelte",
		anatomy: [{ n: 1, label: "Sheet — fixed light palette, color-scheme: light", selector: '[data-slot="doc-sheet"]' }],
		keymap: [],
		canon: [{ size: "only", classes: "rounded-surface shadow-card, padding 30px 34px 26px", guard: "DocSheet.test.ts" }],
		tokens: [
			"--paper",
			"--paper-ink-900",
			"--paper-ink-700",
			"--paper-ink-500",
			"--paper-rule",
			"--paper-rule-soft",
			"--paper-accent",
			"--paper-accent-tint",
		],
		related: ["Components/Feedback/Checklist", "Components/Status & identity/IdChip", "Components/Data display/Money"],
		guards: ["packages/svelte/src/lib/components/ui/doc-sheet/DocSheet.test.ts"],
		knownIssues: [
			{
				date: "2026-10-29",
				what: "The eyebrow is 10 px, uppercase and tracked: under the kit's 11 px text floor, and a kicker the craft floor rules out.",
				where: "packages/svelte/src/lib/components/ui/doc-sheet/DocSheet.svelte:87",
			},
			{
				date: "2026-09-15",
				kind: "note",
				what: "Two callers. And the axe check in the dark theme deliberately measures dark ink on white here — that is not a contrast defect, it is paper.",
				where: "packages/svelte/src/lib/components/ui/doc-sheet/DocSheet.svelte",
			},
			{
				date: "2026-09-29",
				what: "The title prop renders a <p class=\"doc-title\">, not a heading, so the document title is missing from the heading outline. The Kassenbericht works around it with its own <h2> in the body.",
				where: "packages/svelte/src/lib/components/ui/doc-sheet/DocSheet.svelte:50",
			},
		],
		history: [
			{
				date: "2026-07-20",
				ruling: "The foundation ships dark mode and the shared primitives; DocSheet is born as fixed-light paper that does not invert.",
			},
			{
				date: "2026-07-21",
				ruling: "The Zuwendungsbestätigung gets the DocSheet anatomy, with the BMF wording as its single source.",
			},
			{
				date: "2026-09-02",
				ruling:
					"Eight local literals become the --paper-* family: the invoice sheet had reached for Tailwind's neutral-* and landed at 2.58:1.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/DocSheet",
		component: DocSheet,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			eyebrow: { control: "text" },
			title: { control: "text" },
			subtitle: { control: "text" },
		},
		args: {
			eyebrow: "Zuwendungsbestätigung",
			title: "Bestätigung über Geldzuwendungen an eine Körperschaft",
			subtitle: "im Sinne des § 5 Abs. 1 Nr. 9 des Körperschaftsteuergesetzes",
		},
	});
</script>

{#snippet beleg()}
	<div style="margin-top:18px; font-size:12px; line-height:1.7;">
		<p style="margin:0;">Nachbarschaftsgarten Wolkenstein e. V., Gartenweg 4, 86999 Wolkenstein</p>
		<p style="margin:10px 0 0; color: var(--dp-faint);">Zuwendende:r</p>
		<p style="margin:2px 0 0;">Julia Brenner, Lindenweg 11, 86999 Wolkenstein</p>
		<p style="margin:10px 0 0; color: var(--dp-faint);">Betrag der Zuwendung</p>
		<p style="margin:2px 0 0; font-weight:700;">250,00 € – zweihundertfünfzig Euro</p>
		<p style="margin:10px 0 0; color: var(--dp-faint);">Tag der Zuwendung</p>
		<p style="margin:2px 0 0;">14.03.2026</p>
	</div>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-lg"><DocSheet {...args}>{@render beleg()}</DocSheet></div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-lg">
					<DocSheet eyebrow="Zuwendungsbestätigung" title="Bestätigung über Geldzuwendungen an eine Körperschaft">
						{@render beleg()}
					</DocSheet>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-full max-w-lg">
					<DocSheet eyebrow="Zuwendungsbestätigung" title="Bestätigung über Geldzuwendungen" subtitle="§ 5 Abs. 1 Nr. 9 KStG">
						{@render beleg()}
					</DocSheet>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

{#snippet headSheet(v: (typeof HEADS)[number])}
	<DocSheet
		eyebrow={v === "full head" ? "Zuwendungsbestätigung" : undefined}
		title={v === "no head" ? undefined : "Bestätigung über Geldzuwendungen"}
		subtitle={v === "full head" ? "§ 5 Abs. 1 Nr. 9 KStG" : undefined}
	>
		{@render beleg()}
	</DocSheet>
{/snippet}

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- No variants. What changes is the HEAD: eyebrow, title and subtitle are
		     each independently optional. -->
		<!-- From sm a label beside each sheet. On a phone the label column would
		     push the sheet under the scroll fade, so each head kind stacks: its
		     name above, the sheet at the column's full width below. -->
		<!-- One root, visible at every width (the kit checks wait for it). -->
		<div>
		<div class="max-sm:hidden">
			<VariantMatrix variants={[...HEADS]} sizes={[]}>
				{#snippet cell(v)}{@render headSheet(v as (typeof HEADS)[number])}{/snippet}
			</VariantMatrix>
		</div>
		<div class="sm:hidden">
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					data-kit-bare
					class="mb-4 rounded-lg border border-hairline bg-card p-3 text-ink-900"
					class:dark={theme === "Dark"}
				>
					<p class="mb-2 text-xs text-ink-500">{STRINGS.themes[theme]}</p>
					<ul class="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-4 p-0">
						{#each HEADS as h (h)}
							<li class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
								<code class="text-xs font-medium text-ink-700">{h}</code>
								{@render headSheet(h)}
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe"]}
			rule="color-scheme: light and the --paper-* family — the sheet DELIBERATELY does not invert in the dark theme, like the Beleg photo."
			ruleSource="DocSheet.svelte:1-14, header comment"
		>
			{#snippet specimen()}
				<div class="w-full max-w-lg">
					<DocSheet eyebrow="Zuwendungsbestätigung" title="Bestätigung über Geldzuwendungen">
						{@render beleg()}
					</DocSheet>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Secondary text on the sheet uses the paper ladder (--paper-ink-500): a paper colour that stays the same in the dark theme, like the paper beneath it."
			badWhy="text-ink-500 is a THEME colour. In the dark theme it turns light and vanishes on the white sheet, which does not invert with it."
			badBreaks="color-contrast"
		>
			{#snippet good()}
				<DocSheet title="Zuwendungsbestätigung">
					<p style="margin-top:12px; font-size:12px; color: var(--paper-ink-500);">
						Es wird bestätigt, dass die Zuwendung nur zur Förderung steuerbegünstigter Zwecke
						verwendet wird.
					</p>
				</DocSheet>
			{/snippet}
			{#snippet bad()}
				<DocSheet title="Zuwendungsbestätigung">
					<p class="mt-3 text-xs text-ink-500">
						Es wird bestätigt, dass die Zuwendung nur zur Förderung steuerbegünstigter Zwecke
						verwendet wird.
					</p>
				</DocSheet>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>
