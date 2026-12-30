<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import Highlight from "./Highlight.svelte";
	import MatchNote from "./MatchNote.svelte";
	import { tokenize } from "../../../engines/query/tokens.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import StateGrid from "$kit/list-query/StateGrid.svelte";

	const IMPORT_LINE = 'import { Highlight, MatchNote } from "@aurora/svelte/list-query";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "Show why a row matched: the found part marked in its visible text, folded, and the hidden field named when the match is there.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/list-query/Highlight.svelte",
		anatomy: [
			{ n: 1, label: "<mark>: weight 600 always, the match-mark look on top", selector: '[data-slot="highlight"]' },
			{ n: 2, label: "The match-mark look, one data attribute (A weight, B indigo, C rose underline)", selector: '[data-match-mark]' },
		],
		tokens: ["--selection", "--tint-mix", "--au-tint-plane", "--primary-text", "--ink-900"],
		related: ["Components/Data display/List query/SearchField", "Components/Data display/EntityRow"],
		guards: ["tests/unit/list-query/highlight.test.ts", "packages/svelte/src/lib/components/ui/list-query/Highlight.test.ts"],
		knownIssues: [],
		history: [
			{ date: "2026-10-28", ruling: "Born (match-mark B behind MATCH_MARK): fold-aware spans, Mark and MarkText in forced colours, „Treffer in …“ generalises ⌘K's matched_payer." },
		],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/List query/Highlight",
		component: Highlight,
		tags: ["status:stable"],
		parameters: { kit },
	});

	const MARKS = ["B", "A", "C"] as const;
	const MARK_NAME = { A: "A · weight only", B: "B · indigo mark (shipped)", C: "C · Rose underline" } as const;
	const rows = [
		{ name: "Käthe Müller", meta: "Ordentliches Mitglied · seit 2013", email: "kaethe.mueller@example.net" },
		{ name: "Jonas Mueller-Lüdenscheidt", meta: "Fördermitglied · seit 2021", email: "jonas.ml@example.net" },
		{ name: "Anna Schäfer", meta: "Vorstand · seit 2019", email: "anna.muller@example.org" },
		{ name: "Maximiliane von Hohenzollern-Sigmaringen", meta: "Ordentliches Mitglied · seit 2008", email: "maxi.mueller@example.net" },
	];
	const t = tokenize("muller");

	const FOLDING: readonly { q: string; text: string }[] = [
		{ q: "muller", text: "Müller, Mueller, Muller" },
		{ q: "mül", text: "Müller, Mueller" },
		{ q: "strasse", text: "Hauptstraße 3, Strassenfest" },
		{ q: "manul", text: "Manuel, Manuela (the over-match: „ue“ folds to „u“)" },
	];
</script>

{#snippet ledger(mark: "A" | "B" | "C")}
	<ul class="divide-y divide-hairline rounded-surface bg-card shadow-elev-1" data-match-mark={mark}>
		{#each rows as r (r.name)}
			{@const inName = /m[uü]e?ller/i.test(r.name)}
			<li class="flex min-h-14 flex-col justify-center gap-0.5 px-4 py-2.5">
				<span class="text-lead text-ink-900"><Highlight text={r.name} tokens={t} {mark} /></span>
				<span class="text-meta text-ink-500">{r.meta}</span>
				{#if !inName}
					<MatchNote hits={[{ key: "email", label: "E-Mail", value: r.email }]} tokens={t} {mark} />
				{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template()}<div class="w-full max-w-lg">{@render ledger("B")}</div>{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Stage storyId={c.id} kit={c.parameters.kit}>
			{#snippet specimen()}<div class="w-full max-w-lg">{@render ledger("B")}</div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, c)}
		<Anatomy parts={c.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="w-full max-w-lg">{@render ledger("B")}</div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- The three marks on the same rows, searched for „muller“. -->
<Story name="Marks" exportName="Marks">
	{#snippet template()}
		<StateGrid columns={3} frames={MARKS.map((m) => ({ id: m, label: MARK_NAME[m] }))}>
			{#snippet frame(id)}{@render ledger(id as "A" | "B" | "C")}{/snippet}
		</StateGrid>
	{/snippet}
</Story>

<Story name="Folding" exportName="Folding">
	{#snippet template()}
		<dl class="grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-body">
			{#each FOLDING as { q, text } (q)}
				<dt class="font-medium text-ink-700">„{q}“</dt>
				<dd class="text-ink-900"><Highlight {text} tokens={tokenize(q)} /></dd>
			{/each}
		</dl>
	{/snippet}
</Story>
<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A mark in the selection family reads as „found“ and keeps its weight, so it still shows without colour."
			badWhy="A pink fill reads as „act here“ and spends the brand colour on every row of a 50-row page."
		>
			{#snippet good()}<p class="text-lead"><Highlight text="Käthe Müller" tokens={tokenize("muller")} /></p>{/snippet}
			{#snippet bad()}<p class="text-lead">Käthe <span class="rounded bg-primary px-0.5 text-primary-foreground">Müller</span></p>{/snippet}
		</DoDont>
	{/snippet}
</Story>
