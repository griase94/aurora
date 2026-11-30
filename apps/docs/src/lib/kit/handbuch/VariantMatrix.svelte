<script lang="ts" generics="V extends string, S extends string">
	import { STRINGS } from "./strings";
	import ScrollRegion from "./ScrollRegion.svelte";
	import type { Snippet } from "svelte";

	interface Props {
		/** Variant keys, enumerated from the component's own tv() definition. */
		variants: V[];
		/** Size keys, likewise. An empty array collapses the matrix to one row. */
		sizes: S[];
		/**
		 * One cell. The story owns what a cell is; this block owns the grid.
		 * The third argument names the half the cell is rendered in: every cell
		 * appears once under Light and once under Dark, so a specimen that names
		 * a landmark or an id needs it to stay unique on the canvas.
		 */
		cell: Snippet<[V, S, "Light" | "Dark"]>;
		/**
		 * Combinations the component itself forbids, as "variant/size" keys. Each
		 * entry must cite the compoundVariants line or guard that forbids it —
		 * the site invents no restrictions.
		 */
		forbidden?: Record<string, string>;
		/** Render Light above Dark. The Dark half is a scoped `.dark` subtree. */
		bothThemes?: boolean;
		/**
		 * With no size axis, below `sm` the variant's name stands above its
		 * specimen, so a wide specimen (a smart field) gets the phone's width
		 * instead of sharing it with a name column. Off by default: a row whose
		 * name reads beside its first line (Checklist, Timeline) keeps it there.
		 */
		stackOnPhone?: boolean;
	}

	let { variants, sizes, cell, forbidden = {}, bothThemes = true, stackOnPhone = false }: Props = $props();

	/** No size axis: one unnamed column, and no header row for it (390). */
	const sized = $derived(sizes.length > 0);
	const stack = $derived(stackOnPhone && !sized);
	const cols = $derived(sized ? sizes : (["—"] as unknown as S[]));
	const themes = $derived<("Light" | "Dark")[]>(bothThemes ? ["Light", "Dark"] : ["Light"]);
</script>

{#each themes as theme (theme)}
	<!-- Three things make a half independent of the page around it, and it took
	     measuring all three to find that out:
	     · `data-theme="aurora"` + `.dark` re-declare the TOKENS on the subtree —
	       this always worked, and measuring it is what ruled it out as the cause;
	     · `data-kit-theme` lets preview.css cancel the `dark:` UTILITY variant,
	       which otherwise matches from any ancestor and cannot be turned off
	       lower down;
	     · `text-ink-900` sets the half's own base colour. Without it a variant
	       that declares no text colour of its own — `outline` — simply INHERITS
	       the page's, so it read dark-on-dark under Light and white-on-white at
	       1.04:1 under Dark even after the variant was cancelled. -->
	<!-- data-kit-bare: each half is its own card, so the Canvas draws none
	     around them (preview.css). -->
	<div
		data-theme="aurora"
		data-kit-theme={theme}
		data-kit-bare
		class="bg-card border-hairline text-ink-900 mb-4 min-w-0 rounded-lg border p-3"
		class:dark={theme === "Dark"}
	>
		<p class="text-ink-500 mb-2 text-xs">{STRINGS.themes[theme]}</p>
		<ScrollRegion label={STRINGS.scroll.variants(STRINGS.themes[theme])} specimen>
		<!-- stackOnPhone: below sm the variant's name stands above its specimen. -->
		<table class={["border-collapse", stack && "max-sm:block!"]}>
			<thead class:sr-only={!sized}>
				<tr>
					<!-- A row-header column needs a head, and an empty <th> is an axe
					     finding (empty-table-header). It is named for assistive tech and
					     visually silent. -->
					<th class="text-ink-500 py-1 pr-3 text-left text-xs font-medium">
						<span class="sr-only">{STRINGS.variantMatrix.variantHeader}</span>
					</th>
					{#each cols as size (size)}
						<th class="text-ink-500 px-3 py-1 text-left text-xs font-medium"
							>{#if sized}<code>{size}</code>{:else}<span class="sr-only">{STRINGS.variantMatrix.specimenHeader}</span>{/if}</th
						>
					{/each}
				</tr>
			</thead>
			<tbody class={[stack && "max-sm:block!"]}>
				{#each variants as variant (variant)}
					<tr class={[stack && "max-sm:block!"]}>
						<th class={["text-ink-700 py-2 pr-3 text-left text-xs font-medium whitespace-nowrap", stack && "max-sm:block! max-sm:pb-0"]}
							><code>{variant}</code></th
						>
						{#each cols as size (size)}
							<td class={["px-3 py-2 align-middle", stack && "max-sm:block! max-sm:px-0"]}>
								{#if forbidden[`${variant}/${size}`]}
									<span class="text-ink-500 text-xs" title={forbidden[`${variant}/${size}`]}
										>{STRINGS.variantMatrix.forbidden}</span
									>
								{:else}
									{@render cell(variant, size, theme)}
								{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
		</ScrollRegion>
	</div>
{/each}

{#if Object.keys(forbidden).length > 0}
	<ul class="text-ink-500 m-0 list-none space-y-0.5 p-0 text-xs">
		{#each Object.entries(forbidden) as [key, why] (key)}
			<li><code>{key}</code> — {why}</li>
		{/each}
	</ul>
{/if}
