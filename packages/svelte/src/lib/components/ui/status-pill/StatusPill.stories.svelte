<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatusPill from "./StatusPill.svelte";
	import { EntityList, EntityRow } from "../entity-row/index.js";
	import { IdChip } from "../id-chip/index.js";
	import { Money } from "../money/index.js";
	import { CARD_SURFACE } from "../card-class.js";
	import { OpenRing, TONES as CORE_TONES, toneVar, type Tone } from "../_shared/tone";
	import { STRINGS } from "$kit/handbuch/strings";
	import Ban from "@lucide/svelte/icons/ban";
	import Lock from "@lucide/svelte/icons/lock";

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { StatusPill } from "@aurora/svelte/status-pill";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "The one chip primitive: a status in a Tone, a classification, a record's number or a count, two sizes, all from tokens.",
		source: "packages/svelte/src/lib/components/ui/status-pill/StatusPill.svelte",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "The shell: tone, size and intent are written on it as data attributes", selector: '[data-slot="status-pill"]' },
			{ n: 2, label: "The leading mark: the glyph OR the dot, never both", selector: '[data-slot="status-pill"] > span:first-child' },
			{ n: 3, label: "The label: wraps inside the chip when its column is narrower; truncate is opt-in, with the full text in title", selector: '[data-slot="status-pill"] > span:last-child' },
		],
		keymap: [],
		canon: [
			{ size: "sm", classes: "min-h-5.5 (22) gap-1 px-2 py-0.5 text-meta font-medium tracking-normal [&_svg]:size-3", guard: "packages/svelte/src/lib/components/ui/status-kit.test.ts: exactly two steps, on the type roles" },
			{ size: "md", classes: "min-h-7 (28) gap-1.5 px-2.5 py-0.5 text-body font-medium tracking-normal [&_svg]:size-3.5", guard: "packages/svelte/src/lib/components/ui/status-kit.test.ts: exactly two steps, on the type roles" },
			{ size: "count sm / md", classes: "h-4 min-w-4 / h-5 min-w-5, text-micro font-semibold tabular-nums", guard: "packages/svelte/src/lib/components/ui/status-kit.test.ts: grows instead of clipping" },
		],
		tokens: ["--neutral-tint", "--ink-700", "--ink-500", "--primary-strong", "--primary-foreground"],
		related: ["Components/ListStatusPill", "Components/AuslageStatusChip", "Components/LockChip", "Components/Status & identity/IdChip", "Components/Status & identity/CountBadge", "Components/Status & identity/Badge", "Components/Feedback/Callout"],
		guards: [
			"packages/svelte/src/lib/components/ui/status-kit.test.ts",
			"tests/unit/aurora-theme-contrast.test.ts",
		],
		history: [
			{
				date: "2026-09-15",
				ruling:
					"Tokens only: that is what buys the dark theme. Every raw palette replaced here would have needed a dark: twin, and roughly half never had one.",
				ref: "packages/svelte/src/lib/components/ui/status-pill/StatusPill.svelte",
			},
			{
				date: "2026-09-15",
				ruling:
					"Exactly two steps. The app had four (10/11/12/13 px) with five paddings and no rule; the 10 px step is banned outright.",
				ref: "packages/svelte/src/lib/components/ui/status-pill/StatusPill.svelte",
			},
			{
				date: "2026-09-29",
				ruling:
					"In a list, only a status a human must act on (amber, „Zu prüfen“) or a refusal (red, „Abgelehnt“) carries colour; every settled status is the quiet neutral pill, through ListStatusPill. The neutral ground (--ink-500 on --secondary) gets its own contrast pin.",
				ref: "tests/unit/aurora-theme-contrast.test.ts",
			},
			{
				date: "2026-10-26",
				ruling:
					"The one chip primitive: `intent` status | classification | identifier | count, `leading` dot | icon | none, the core Tone (with the new `open`: „Offen“ never reads as a warning) painted through toneStyle(). Sizes 22 / 28 on text-meta / text-body at 500, tracking 0. AuslageStatusChip, ListStatusPill, LockChip, CountBadge, IdChip and Badge render through it.",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Status & identity/StatusPill",
		component: StatusPill,
		tags: ["status:stable"],
		parameters: {
			kit,
		},
		argTypes: {
			tone: { control: "inline-radio", options: [...CORE_TONES] },
			size: { control: "inline-radio", options: ["sm", "md"] },
			intent: { control: "inline-radio", options: ["status", "classification", "identifier", "count"] },
			leading: { control: "inline-radio", options: ["dot", "icon", "none"] },
			dot: { control: false, description: "Deprecated: use leading=\"dot\"." },
			icon: { control: false },
			children: { control: false },
		},
		args: { tone: "success", size: "sm", intent: "status" },
	});

	/** The status tones, in the core order; brand is a voice, not a state. */
	const TONES = CORE_TONES.filter((t) => t !== "brand");
	const LABELS: Record<Tone, string> = {
		neutral: "Entwurf",
		open: "Offen",
		info: "Korrektur",
		success: "Bezahlt",
		warn: "Überfällig",
		critical: "Abgelehnt",
		brand: "Neu",
	};
	const PARTS = ["dot", "text", "tint", "edge", "onTint"] as const;

	/**
	 * The part as painted: a token name, or the mix toneVar() composes, as a
	 * short formula („--neutral-open 75 % · --ink-700") that wraps at its
	 * spaces instead of stretching its column.
	 */
	function partLabel(t: Tone, p: (typeof PARTS)[number]): string {
		return partPieces(t, p).join(" · ");
	}
	/**
	 * The label in its unbreakable pieces („--neutral-open 75 %", „--ink-700"):
	 * a line may break only at the „·" between them, never inside a token.
	 */
	function partPieces(t: Tone, p: (typeof PARTS)[number]): string[] {
		const v = toneVar(t, p);
		if (v.startsWith("var(")) return [v.slice(4, -1)];
		const mix = /^color-mix\(in oklab, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/.exec(v);
		return mix ? [`${mix[1]} ${mix[2]}\u00a0%`, mix[3] ?? ""] : [v];
	}
	const THEMES = ["Light", "Dark"] as const;
	const INTENTS = ["status", "classification", "identifier", "count"] as const;
	const SPHERES = [
		["Ideeller Bereich", "var(--sphere-ideeller)"],
		["Zweckbetrieb", "var(--sphere-zweckbetrieb)"],
		["Vermögen", "var(--sphere-vermoegen)"],
		["Wirtschaftlich", "var(--sphere-wirtschaftlich)"],
	] as const;
</script>

<!-- One part of one tone as a component paints it. The mark is drawn in
     its SHAPE as well as its colour: open is the four-dash ring every open
     chip, callout and timeline step wears, never a disc. -->
{#snippet tokenName(t: Tone, p: (typeof PARTS)[number])}
	{#each partPieces(t, p) as piece, i (i)}{#if i > 0} · {/if}<span class="whitespace-nowrap">{piece}</span>{/each}
{/snippet}
{#snippet tonePart(t: Tone, p: (typeof PARTS)[number], withToken = true)}
	<span class="flex min-w-0 flex-col items-start gap-1" title={partLabel(t, p)}>
		{#if p === "dot"}
			{#if t === "open"}<span class="grid size-4 place-items-center" style="color: {toneVar(t, 'dot')}"
					><OpenRing class="size-4" strokeWidth={3} /></span
				>{:else}<span class="size-4 rounded-full" style="background: {toneVar(t, 'dot')}"></span>{/if}
		{:else if p === "text"}
			<span class="text-body font-medium" style="color: {toneVar(t, 'text')}">{LABELS[t]}</span>
		{:else if p === "tint"}
			<span class="h-5 w-10 rounded-inner" style="background: {toneVar(t, 'tint')}"></span>
		{:else if p === "edge"}
			<span class="h-5 w-10 rounded-inner border-2" style="border-color: {toneVar(t, 'edge')}"></span>
		{:else}
			<span class="rounded-inner px-1.5 text-body font-medium" style="background: {toneVar(t, 'tint')}; color: {toneVar(t, 'onTint')}">{LABELS[t]}</span>
		{/if}
		{#if withToken}<code class="max-w-60 text-micro text-ink-500">{@render tokenName(t, p)}</code>{/if}
	</span>
{/snippet}
{#snippet allVariantsCell(tone: Tone, col: string)}
	<StatusPill tone={tone} size={col === "md" ? "md" : "sm"} leading={col === "dot" ? "dot" : col === "none" ? "none" : undefined}
		>{LABELS[tone]}</StatusPill
	>
{/snippet}
{#snippet banIcon()}<Ban aria-hidden="true" />{/snippet}
{#snippet lockIcon()}<Lock aria-hidden="true" />{/snippet}

<Story name="Playground" exportName="Playground">
	<!-- `children` is destructured away: with the component set in defineMeta it is
	     part of the args, and spreading it beside slot content sets the same prop
	     twice. -->
	{#snippet template({ children: _children, ...args })}
		<StatusPill {...args}>Bezahlt</StatusPill>
	{/snippet}
</Story>

<!-- Tone x size x leading, enumerated from the core Tone list. Light above
     Dark. sm and md show the DEFAULT: each tone's own mark (statusLeading:
     its icon, the four-dash ring for open, nothing for neutral), the one
     rule every wrapper inherits. `dot` and `none` are the explicit
     overrides; open keeps its ring even under none. -->
<Story name="All variants" exportName="AllVariants" tags={["visual"]}>
	{#snippet template()}
		<!-- From sm the four columns share one matrix. On a phone they do not
		     fit, and the two the caption speaks of (dot, none) would sit behind
		     the scroll fade, so the sizes and the leadings come as two matrices. -->
		<figure class="m-0">
			<div class="max-sm:hidden">
				<VariantMatrix variants={TONES} sizes={["sm", "md", "dot", "none"]}>
					{#snippet cell(tone, col)}{@render allVariantsCell(tone as Tone, col)}{/snippet}
				</VariantMatrix>
			</div>
			<div class="sm:hidden">
				<VariantMatrix variants={TONES} sizes={["sm", "md"]}>
					{#snippet cell(tone, col)}{@render allVariantsCell(tone as Tone, col)}{/snippet}
				</VariantMatrix>
				<VariantMatrix variants={TONES} sizes={["dot", "none"]}>
					{#snippet cell(tone, col)}{@render allVariantsCell(tone as Tone, col)}{/snippet}
				</VariantMatrix>
			</div>
			<figcaption class="mt-3 max-w-prose text-meta text-pretty text-ink-500">
				„Offen“ keeps its four-dash ring under <code>dot</code> and <code>none</code> on purpose: its
				lilac-grey tint sits next to neutral's grey, so without the ring a status would be told by
				colour alone (WCAG 1.4.1).
			</figcaption>
		</figure>
	{/snippet}
</Story>

<!-- The four intents side by side: what a row can carry without the chips
     competing. A status in its tint, a Sphäre as a quiet classification with
     its series dot, a Kennung as plain text, a count. -->
<!-- One Intents cell: an intent at a size. -->
{#snippet intentCell(intent: string, size: string)}
	<span class="flex flex-wrap items-center gap-1.5">
		{#if intent === "status"}
			<StatusPill tone="info" size={size as "sm" | "md"}>Korrektur</StatusPill>
			<StatusPill tone="open" size={size as "sm" | "md"}>Offen</StatusPill>
		{:else if intent === "classification"}
			{#each SPHERES.slice(0, 2) as [label, mark] (label)}
				<StatusPill intent="classification" size={size as "sm" | "md"} {mark}>{label}</StatusPill>
			{/each}
		{:else if intent === "identifier"}
			<StatusPill intent="identifier" size={size as "sm" | "md"}>AUS-2026-0042</StatusPill>
		{:else}
			<StatusPill intent="count" size={size as "sm" | "md"}>3</StatusPill>
			<StatusPill intent="count" tone="brand" size={size as "sm" | "md"}>12</StatusPill>
			<StatusPill intent="count" tone="brand" solid size={size as "sm" | "md"}>99+</StatusPill>
		{/if}
	</span>
{/snippet}

<Story name="Intents" exportName="Intents" tags={["visual"]}>
	{#snippet template()}
		<!-- From sm the matrix, an intent per row and a size per column. On a phone the md column hid under the scroll fade, so each intent lists its sizes one per line, caption beside specimen. -->
		<!-- One root, visible at every width (the kit checks wait for it). -->
		<div>
		<div class="max-sm:hidden">
			<VariantMatrix variants={[...INTENTS]} sizes={["sm", "md"]}>
				{#snippet cell(intent, size)}{@render intentCell(intent, size)}{/snippet}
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
					<ul class="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0">
						{#each INTENTS as variant (variant)}
							<li class="min-w-0 border-t border-hairline pt-3 first:border-t-0 first:pt-0">
								<code class="text-xs font-medium text-ink-700">{variant}</code>
								<!-- One size per line, its caption in a fixed column on the
								     specimen's centre line: every caption and every specimen
								     starts on one edge, in every row and every card. -->
								<dl class="mt-1.5 grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
									{#each ["sm", "md"] as size (size)}
										<dt class="text-micro text-ink-500"><code>{size}</code></dt>
										<dd class="m-0 min-w-0">{@render intentCell(variant, size)}</dd>
									{/each}
								</dl>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<!-- The Tone chapter: every tone's five parts, read from styles/tone.ts
     through toneVar() (the value a component really paints with, including
     the open tone's composed mark and edge), never typed out here. -->
<Story name="Tones" exportName="Tones" tags={["visual"]}>
	{#snippet template()}
		<!-- From lg: the matrix, a tone per row and a part per column. Below
		     it (a phone, an iPad upright) the five columns with their token
		     names do not fit, so each tone stacks its parts as a short list
		     instead of scrolling. -->
		<!-- One root, visible at every width (the kit checks wait for it). -->
		<div>
		<div class="max-lg:hidden">
			<VariantMatrix variants={[...CORE_TONES]} sizes={[...PARTS]}>
				{#snippet cell(tone, part)}
					{@render tonePart(tone as Tone, part as (typeof PARTS)[number])}
				{/snippet}
			</VariantMatrix>
		</div>
		<div class="lg:hidden">
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					data-kit-bare
					class="mb-4 rounded-lg border border-hairline bg-card p-3 text-ink-900"
					class:dark={theme === "Dark"}
				>
					<p class="mb-2 text-xs text-ink-500">{STRINGS.themes[theme]}</p>
					<!-- An upright iPad has room for two tones side by side; the second
					     column's first tone drops its rule like the first column's. -->
					<ul class="m-0 grid list-none gap-3 p-0 md:grid-cols-2 md:gap-x-8">
						{#each CORE_TONES as t (t)}
							<li class="border-t border-hairline pt-3 first:border-t-0 first:pt-0 md:nth-2:border-t-0 md:nth-2:pt-0">
								<code class="text-xs font-medium text-ink-700">{t}</code>
								<!-- The swatches only; the token names fold into one disclosure
								     per tone, so the phone column reads as colours, not code. -->
								<dl class="mt-1.5 grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
									{#each PARTS as p (p)}
										<dt class="text-micro text-ink-500"><code>{p}</code></dt>
										<dd class="m-0 min-w-0">{@render tonePart(t, p, false)}</dd>
									{/each}
								</dl>
								<!-- [&:not([open])_dl]:hidden: a closed disclosure's content still reports a
								     layout box in Chrome; display:none makes it none. -->
								<details class="mt-2 text-micro text-ink-500 [&:not([open])_dl]:hidden">
									<summary class="cursor-pointer rounded-inner py-1 text-ink-700 focus-visible:focus-ring">Tokens</summary>
									<dl class="mt-1 grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3 gap-y-1">
										{#each PARTS as p (p)}
											<dt><code>{p}</code></dt>
											<dd class="m-0 min-w-0"><code>{@render tokenName(t, p)}</code></dd>
										{/each}
									</dl>
								</details>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["visual"]} asChild>
	<div class="flex flex-wrap items-center gap-2">
		<StatusPill tone="success">Bezahlt</StatusPill>
		<StatusPill tone="warn">Überfällig seit 8 Tagen</StatusPill>
		<StatusPill tone="open">In Prüfung</StatusPill>
		<StatusPill tone="info">Korrektur</StatusPill>
		<StatusPill tone="neutral" icon={banIcon}>Befreit</StatusPill>
		<StatusPill tone="neutral" icon={lockIcon}>Festgeschrieben</StatusPill>
		<span class="inline-flex w-28"><StatusPill tone="open">In Prüfung beim Vorstand</StatusPill></span>
		<span class="inline-flex w-28"><StatusPill tone="open" overflow="truncate" title="In Prüfung beim Vorstand">In Prüfung beim Vorstand</StatusPill></span>
	</div>
</Story>

<!-- The three ways to draw the marks, in both sizes, and once more without
     colour: a state is told by its outline and its word, not by its hue. -->
<Story name="Marks" exportName="Marks">
	{#snippet template()}
		{@const states = [["success", "Paid"], ["critical", "Declined"], ["warn", "Overdue"], ["info", "Correction"], ["open", "In review"], ["neutral", "Draft"]] as const}
		<div class="grid gap-4 md:grid-cols-3">
			{#each ["plain", "outline", "solid"] as marks (marks)}
				<section data-aurora-marks={marks} class="grid content-start gap-4 bg-card p-4 {CARD_SURFACE}">
					<h3 class="m-0 text-body font-semibold"><code>{marks}</code></h3>
					{#each ["", "grayscale"] as look (look)}
						<div class={["grid grid-cols-[max-content_max-content] items-center gap-x-6 gap-y-2", look]}>
							{#each states as [tone, word] (tone)}
								<StatusPill {tone}>{word}</StatusPill>
								<StatusPill {tone} size="md">{word}</StatusPill>
							{/each}
						</div>
					{/each}
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- With and without the tone's edge, on the grounds a pill meets: the card, a row
     under the pointer, a chosen row of a list, and the stronger ground of a
     chosen card, which is what `edged` is for. -->
<Story name="Edge" exportName="Edge">
	{#snippet template()}
		{@const states = [["success", "Paid"], ["critical", "Declined"], ["warn", "Overdue"], ["info", "Correction"], ["open", "In review"], ["neutral", "Draft"]] as const}
		{@const grounds = [
			{ name: "On the card", look: "" },
			{ name: "Row under the pointer", look: "bg-muted" },
			{ name: "Chosen row", look: "row-interactive", chosen: true },
			{ name: "Coloured ground", look: "bg-(--au-selected-tint)" },
		]}
		<div class="grid gap-4 md:grid-cols-2">
			{#each ["plain", "edged"] as edge (edge)}
				<section data-aurora-status={edge} class="grid content-start gap-3 bg-card p-4 {CARD_SURFACE}">
					<h3 class="m-0 text-body font-semibold"><code>{edge}</code></h3>
					{#each grounds as ground (ground.name)}
						<div>
							<p class="mb-1 text-meta text-ink-500">{ground.name}</p>
							<div data-selected={ground.chosen ? "" : undefined} class={["-mx-2 flex flex-wrap items-center gap-2 rounded-inner px-3 py-2", ground.look]}>
								{#each states as [tone, word] (tone)}<StatusPill {tone}>{word}</StatusPill>{/each}
							</div>
						</div>
					{/each}
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Where the pill lives: a list with every state in it, one row chosen. -->
<Story name="In a list" exportName="InAList">
	{#snippet template()}
		{@const rows = [
			{ name: "Riverside Community Arts Centre", id: "I-2026-018", fact: "Bristol", tone: "warn", word: "8 days overdue", cents: 1_248_000 },
			{ name: "Porter & Co", id: "I-2026-019", fact: "York", tone: "success", word: "Paid", cents: 48_000 },
			{ name: "Northern Association for Neighbourhood Culture", id: "I-2026-020", fact: "Leeds", tone: "critical", word: "Declined", cents: 128_000, chosen: true },
			{ name: "City Youth Ring", id: "I-2026-021", fact: "York", tone: "open", word: "Waiting for approval", cents: 95_000 },
			{ name: "Highland Workshops", id: "I-2026-022", fact: "Fort William", tone: "info", word: "Correction", cents: 327_640 },
			{ name: "Morning Café", id: "I-2026-023", fact: "Leeds", tone: "neutral", word: "Draft", cents: 14_860 },
		] as const}
		<EntityList label="Invoices" class="max-w-3xl">
			{#each rows as row (row.id)}
				{#snippet meta()}<IdChip value={row.id} /><span>{row.fact}</span>{/snippet}
				{#snippet trailing()}<StatusPill tone={row.tone}>{row.word}</StatusPill><Money valueInCents={row.cents} class="text-lead font-semibold" />{/snippet}
				<EntityRow role="listitem" title={row.name} {meta} {trailing} class="row-interactive" data-selected={"chosen" in row ? "" : undefined} />
			{/each}
		</EntityList>
	{/snippet}
</Story>

<Story name="Sizes in context" exportName="SizeSpecimens" asChild>
	<div class="flex flex-col gap-3">
		<div class="flex flex-wrap items-center gap-2">
			<span class="w-10 font-mono text-xs text-ink-500">sm</span>
			<StatusPill tone="success" size="sm">Bezahlt</StatusPill>
			<StatusPill tone="open" size="sm">Offen</StatusPill>
			<StatusPill intent="classification" size="sm" mark="var(--sphere-ideeller)">Ideeller Bereich</StatusPill>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<span class="w-10 font-mono text-xs text-ink-500">md</span>
			<StatusPill tone="success" size="md">Bezahlt</StatusPill>
			<StatusPill tone="open" size="md">Offen</StatusPill>
			<StatusPill intent="classification" size="md" mark="var(--sphere-ideeller)">Ideeller Bereich</StatusPill>
		</div>
	</div>
</Story>

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check still
	sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<StatusPill tone="success" size="md">Bezahlt</StatusPill>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<StatusPill tone="success" size="md">Bezahlt</StatusPill>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The chip says the state as a word; the glyph only confirms it. Colour is never the only signal (WCAG 1.4.1)."
			badWhy="A tone for a category: then green means „bezahlt“ on one page and „Spende“ on the next, and the reader learns nothing. A category is the classification intent: neutral ground, its own series dot."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<div class="flex gap-2">
		<StatusPill tone="warn">Überfällig</StatusPill>
		<StatusPill tone="success">Bezahlt</StatusPill>
		<StatusPill intent="classification" mark="var(--sphere-ideeller)">Ideeller Bereich</StatusPill>
	</div>
{/snippet}

{#snippet dodontBad()}
	<div class="flex gap-2">
		<StatusPill tone="success">Spende</StatusPill>
		<StatusPill tone="critical">Ausgabe</StatusPill>
	</div>
{/snippet}

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-wrap items-center gap-2">
			<StatusPill tone="success">مدفوعة</StatusPill>
			<StatusPill tone="warn">متأخرة منذ ثمانية أيام</StatusPill>
			<StatusPill tone="open">قيد المراجعة</StatusPill>
			<StatusPill tone="neutral">مسودة</StatusPill>
		</div>
	{/snippet}
</Story>
