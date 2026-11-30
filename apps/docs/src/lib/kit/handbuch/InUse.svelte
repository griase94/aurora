<script lang="ts">
	import { STRINGS } from "./strings";
	import type { Snippet } from "svelte";

	/**
	 * A token family shown at work: the same specimen once in a Light half and
	 * once in a Dark half, side by side from md. A swatch says what a token IS;
	 * this says what it looks like on the button, the field or the pill that
	 * wears it.
	 *
	 * Each half is independent of the page's own theme, for the three reasons
	 * VariantMatrix documents: `data-theme` + `.dark` re-declare the tokens,
	 * `data-kit-theme` lets preview.css cancel the `dark:` variant, and
	 * `text-ink-900` sets the half's own base colour.
	 */
	interface Props {
		/** One specimen, told which half it renders in so ids stay unique. */
		specimen: Snippet<["Light" | "Dark"]>;
	}

	let { specimen }: Props = $props();

	const THEMES = ["Light", "Dark"] as const;
</script>

<!-- Light and Dark side by side once the box fits two 20rem halves (about
     41rem), stacked below that. The 81rem cap holds each half to 40rem: at
     3440 an uncapped pair stretched to about 950px around 230px of pills. A
     fixed 40rem track maximum would make auto-fit count by the maximum, so
     the pair only met at 81rem (1296px) and stacked at 1024 and 1280. The cap
     is TokenLadder's too, so a family's specimen and its swatches end on one
     right edge. Inline, not utilities: see TokenLadder's note on story-only
     utilities. -->
<div
	class="mb-6 grid gap-4"
	style="max-width: 81rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr))"
>
	{#each THEMES as theme (theme)}
		<div
			data-theme="aurora"
			data-kit-theme={theme}
			class="bg-card border-hairline text-ink-900 min-w-0 rounded-lg border p-4"
			class:dark={theme === "Dark"}
		>
			<p class="text-ink-500 mt-0 mb-3 text-xs">{STRINGS.themes[theme]}</p>
			{@render specimen(theme)}
		</div>
	{/each}
</div>
