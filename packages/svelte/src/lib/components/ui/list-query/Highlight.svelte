<script lang="ts" module>
	import type { QueryToken } from '../../../engines/query/tokens.js';
	import type { MatchMark } from './knobs.js';

	export interface HighlightProps {
		/** The visible value of the row field. */
		text: string | null | undefined;
		/** The tokens of the live query (`tokenize(q, ctx)`), shared by every row. */
		tokens: readonly QueryToken[];
		/** How a matched run is marked in the text; defaults to {@link MATCH_MARK}. */
		mark?: MatchMark;
		/**
		 * `email`: the text is an address, and may break only after its “@”
		 * and before a dot (a `<wbr>` there), so a narrow row never cuts it
		 * mid-word.
		 */
		breaks?: 'email';
		class?: string;
	}
</script>

<script lang="ts">
	/**
	 * Highlight: why a row matched, marked in its visible text.
	 *
	 * Fold-aware: the match is found in the folded text and mapped back to the
	 * source, so typing „muller“ marks all of „Mül“ in „Müller“, and „mueller“
	 * marks „Müller“ whole. Words under two letters are not marked (a single
	 * letter matches nearly every row and the marks turn to noise).
	 *
	 * `<mark>` carries the meaning; weight is the cue that is not colour, and
	 * forced colours paint the system Mark pair. match-mark picks the look:
	 * `B` the selection indigo through the one tint formula plus 600 and a
	 * hairline indigo rule (default),
	 * `A` weight and ink-900 only, `C` a 2px Rose Ink underline. Never a fill
	 * of the brand pink: a mark says „found“, not „act here“.
	 */
	import { breakParts, emailBreaks, highlightParts } from './highlight.js';
	import { MATCH_MARK } from './knobs.js';

	let { text, tokens, mark = MATCH_MARK, breaks, class: className }: HighlightProps = $props();


	const parts = $derived(
		breakParts(highlightParts(text ?? '', tokens), breaks === 'email' ? emailBreaks(text ?? '') : new Set())
	);
</script>

<!-- `break-normal` with `breaks`: the address breaks at its <wbr>s only,
     whatever an ancestor's overflow-wrap says. -->
<span class={[className, breaks && '[overflow-wrap:normal]']} data-slot="highlight" data-match-mark={mark}
	>{#each parts as part, i (i)}{#if part.match}<mark class="lq-mark"
				>{#each part.pieces as p, j (j)}{#if p.wbr}<wbr />{/if}{p.text}{/each}</mark
			>{:else}{#each part.pieces as p, j (j)}{#if p.wbr}<wbr />{/if}{p.text}{/each}{/if}{/each}</span
>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.lq-mark {
			color: var(--ink-900);
			font-weight: 600;
			background: transparent;
			border-radius: var(--radius-inner);
			box-decoration-break: clone;
			-webkit-box-decoration-break: clone;
		}
		/* B: the indigo tint, flush with the glyphs (no spread, so a mark inside a
		   word never pushes its neighbours apart), plus a hairline indigo rule
		   under the match: the tint alone is about 1.2:1 against the card, and
		   600 against a 500 title is a small step, so the rule is the cue that
		   survives both (WCAG 1.4.1). */
		[data-match-mark='B'] .lq-mark {
			background: color-mix(in oklab, var(--selection) var(--tint-mix), var(--au-tint-plane));
			/* Full --selection: the rule is the mark's non-colour cue beside the
			   weight step, so it clears 3:1 over its own fill (pinned in
			   aurora-contrast-pairs.ts). */
			text-decoration: underline 1px var(--selection);
			text-underline-offset: 3px;
			text-decoration-skip-ink: none;
		}
		[data-match-mark='C'] .lq-mark {
			text-decoration: underline 2px var(--primary-text);
			text-underline-offset: 3px;
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			/* In the states layer, so every match-mark form above gives way. */
			[data-match-mark] .lq-mark {
				forced-color-adjust: none;
				background: Mark;
				color: MarkText;
				box-shadow: none;
				text-decoration: none;
			}
		}
	}
</style>
