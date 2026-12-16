<script lang="ts">
	import { STRINGS } from "./strings";
	import { tokens as generated, type TokenRow } from "./generated";
	import Equal from "@lucide/svelte/icons/equal";
	import type { Snippet } from "svelte";

	interface Props {
		/** Token-name prefixes this ladder shows, e.g. ["--ink-", "--hairline"]. */
		prefixes: string[];
		/** One English sentence: what this family is FOR. */
		caption?: string;
		/** The family at work (an InUse block), between the caption and the swatches. */
		children?: Snippet;
	}

	let { prefixes, caption, children }: Props = $props();

	/** A note split into plain text and `--token` runs, so a name stays whole. */
	function splitTokens(note: string): { text: string; token: boolean }[] {
		return note
			.split(/(--[a-z0-9-]*[a-z0-9])/i)
			.filter((text) => text !== "")
			.map((text) => ({ text, token: text.startsWith("--") }));
	}

	/** A length, a percentage or a duration: shown as its value, not painted. */
	const isScalar = (value: string) => /^-?[\d.]+(%|px|rem|em|ms)?$/.test(value.trim());
	/** Shadows and rings paint as a box-shadow on a chip, not as a fill. */
	const isShadow = (value: string) =>
		/\b\d+px\b/.test(value) && !value.includes("gradient") && !/^\d+px$/.test(value.trim());

	const rows = $derived(
		(generated ?? []).filter((t) => prefixes.some((p) => t.name.startsWith(p))),
	);

	/** An old name kept until the cleanup release: its aurora.css note opens with @deprecated. */
	const DEPRECATED = /^@deprecated\b:?\s*/i;
	const isRetired = (row: TokenRow) => DEPRECATED.test(row.note ?? "");
	/** The live roles get the swatches; the old names fold away under them. */
	const live = $derived(rows.filter((row) => !isRetired(row)));
	const retired = $derived(
		rows.filter(isRetired).map((row) => ({
			name: row.name,
			// "alias of --positive-text" / "use --radius-stage": the first token
			// the note names, else the one the value points at.
			use:
				/--[a-z0-9-]*[a-z0-9]/i.exec(row.note!.replace(DEPRECATED, ""))?.[0] ??
				/var\((--[\w-]+)\)/.exec(row.light)?.[1] ??
				row.light,
		})),
	);
	/**
	 * A role that IS another token of this ladder in both themes (--primary is
	 * var(--primary-strong) in Light and Dark) paints the same chip twice, so
	 * it shows a reference instead of a second identical swatch.
	 */
	const liveNames = $derived(new Set(live.map((row) => row.name)));
	function sameAs(row: TokenRow): string | null {
		const target = /^var\((--[\w-]+)\)$/.exec(row.light.trim())?.[1];
		if (!target || row.dark.trim() !== row.light.trim()) return null;
		return liveNames.has(target) ? target : null;
	}

	/** A token's family: its name without the part suffixes (-text, -tint, …). */
	const PART = /-(on-tint|text|tint|edge|foreground|hover|accent|strong|ink-aa|ink|fill|source)$/;
	function family(name: string): string {
		let f = name;
		while (PART.test(f)) f = f.replace(PART, "");
		return f;
	}
	/** Neighbouring rows of one family, so a column never splits mark from tint. */
	const groups = $derived(
		live.reduce<Array<{ key: string; rows: typeof rows }>>((acc, row) => {
			const key = family(row.name);
			const last = acc.at(-1);
			if (last && last.key === key) last.rows.push(row);
			else acc.push({ key, rows: [row] });
			return acc;
		}, []),
	);
</script>

{#if caption}
	<p class="text-ink-700 mb-3 text-sm">{caption}</p>
{/if}
{@render children?.()}

{#if generated === null}
	<p class="text-ink-500 text-sm">
		{STRINGS.common.notGenerated.before} <code>{STRINGS.common.notGenerated.command}</code>
		{STRINGS.common.notGenerated.after}
	</p>
{:else if rows.length === 0}
	<p class="text-severity-warn-text text-sm">
		{STRINGS.tokenLadder.noMatch}
	</p>
{:else}
	<!-- The key to every swatch, so it comes before them: under the ladder it
	     sat below the shortest column, or alone beside one swatch at 2560. -->
	<p class="ladder-legend text-ink-500 mt-0 mb-3 text-xs text-pretty">
		{STRINGS.tokenLadder.legend}
	</p>
	<!-- Columns, not a row-major grid: a family (mark, text, tint, on-tint,
	     edge) reads top to bottom instead of zig-zagging across two columns. -->
	<ul class="ladder m-0 list-none p-0">
		{#each groups as group (group.key + group.rows[0]!.name)}
		<li class="m-0 p-0">
		<ul class="m-0 list-none p-0">
		{#each group.rows as row (row.name)}
			{@const alias = sameAs(row)}
			<li class="ladder-row flex items-center gap-3">
				{#if alias}
				<!-- Same value as a swatch in this ladder: an empty slot of the
				     swatch's size keeps the names on one edge. -->
				<span class="ladder-alias text-ink-500 flex shrink-0 items-center justify-center rounded-inner" aria-hidden="true">
					<Equal class="icon-sm" strokeWidth={1.75} absoluteStrokeWidth />
				</span>
				{:else}
				<!-- Each half is a themed probe: the token resolves in a Light and a
				     Dark scope of its own, so a formula that only the Light block
				     declares still shows its Dark value. A hairline edge keeps a
				     swatch that matches its ground visible. -->
				<span data-kit-swatch class="ring-hairline flex shrink-0 overflow-hidden rounded-inner ring-1">
					{#each ["", "dark"] as mode (mode)}
						<span data-theme="aurora" class="{mode} bg-card text-ink-700 inline-flex size-8 items-center justify-center">
							{#if isScalar(mode ? row.dark : row.light)}
								<span class="text-micro tabular-nums">{mode ? row.dark : row.light}</span>
							{:else if isShadow(row.light)}
								<span class="bg-card inline-block size-5 rounded-inner" style="box-shadow: var({row.name})"></span>
							{:else}
								<span class="ladder-chip inline-block size-8" style="background: var({row.name})"></span>
							{/if}
						</span>
					{/each}
				</span>
				{/if}
				<span class="min-w-0">
					<code class="ladder-code text-xs">{row.name}</code>
					{#if alias}
						<span class="text-ink-700 text-micro block"
							>{STRINGS.tokenLadder.aliasOf} <code style="white-space: nowrap">{alias}</code></span
						>
					{/if}
					<span class="text-ink-500 text-micro block tabular-nums"
						>aurora.css:{row.line}</span
					>
					{#if row.note}
						<!-- A token name never breaks at its hyphen ("via --" / "control)"). -->
						<span class="text-ink-500 text-micro block"
							>{#each splitTokens(row.note) as part, i (i)}{#if part.token}<span
										style="white-space: nowrap">{part.text}</span
									>{:else}{part.text}{/if}{/each}</span
						>
					{/if}
				</span>
			</li>
		{/each}
		</ul>
		</li>
		{/each}
	</ul>
	{#if retired.length > 0}
		<!-- Old names fold away below the live roles, so a builder reading the
		     ladder meets the role to use first. Closed by default. -->
		<details class="ladder-retired text-ink-500 text-meta">
			<summary class="text-ink-700 font-medium">{STRINGS.tokenLadder.retired}</summary>
			<ul class="m-0 list-none p-0">
				{#each retired as old (old.name)}
					<li class="ladder-retired-row">
						<code style="white-space: nowrap">{old.name}</code>
						{STRINGS.tokenLadder.retiredUse}
						<code class="text-ink-700" style="white-space: nowrap">{old.use}</code>
					</li>
				{/each}
			</ul>
		</details>
	{/if}
{/if}
<!-- Layout lives in this <style>, not in utilities: the preview only
     generates utilities the APP also uses (app.css's @source exclusions win
     over apps/docs/.storybook/preview.css), so a story-only utility renders nothing. -->
<style>
	.ladder > li {
		break-inside: avoid;
	}
	/* Rows on the story card's own surface, divided by a hairline: a bordered
	   card per token inside the bordered Canvas was a card in a card. */
	.ladder-row {
		padding-block: 0.5rem;
		border-block-end: 1px solid var(--hairline);
	}
	/* A label is as wide as its name: in Dark Storybook paints code with a
	   ground, and a block code grew a bar as wide as the longest sibling. */
	.ladder-code {
		display: block;
		width: fit-content;
	}
	.ladder-legend {
		max-width: 65ch;
	}
	/* The alias slot: the swatch pair's size (two 2rem probes), drawn as a
	   dashed hairline so it reads as a reference, not an empty colour. */
	.ladder-alias {
		width: 4rem;
		height: 2rem;
		border: 1px dashed var(--ink-300);
	}
	.ladder-retired {
		max-width: 81rem;
		margin-block-start: 1rem;
	}
	.ladder-retired summary {
		cursor: pointer;
		width: fit-content;
		padding-block: 0.25rem;
		min-height: 1.5rem;
	}
	.ladder-retired ul {
		margin-block-start: 0.5rem;
	}
	@media (width >= 40rem) {
		.ladder-retired ul {
			columns: 22rem 4;
			column-gap: 2rem;
		}
	}
	.ladder-retired-row {
		padding-block: 0.25rem;
		break-inside: avoid;
	}
	/* A paint chip carries its own inset edge, drawn in the half's ink, so a
	   token that matches its ground (white --primary-foreground on the Light
	   card) still reads as a filled tile rather than an empty one. */
	.ladder-chip {
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--ink-900) 16%, transparent);
	}
	/* Columns of about 22rem, at most four: two on a laptop, three from
	   about 1300px. Six columns at 2560 left a one-token family alone in the
	   first column. The ladder stops at 81rem, InUse's cap, so the specimen
	   above and the swatches below share one right edge at 2560 and 3440. */
	.ladder {
		max-width: 81rem;
	}
	@media (width >= 40rem) {
		.ladder {
			columns: 22rem 4;
			column-gap: 2rem;
		}
	}
</style>
