<!--
	DateQuickPicks: the row of quick picks a date field shows. In the line and
	in the frame they are quiet chips (a fill, no edge), a type step under the
	label so a pick never reads as one; in the label's row they are words.

	Internal to the date field; `look` is where it stands (`DateQuickAt`).
	The pick that names the field's day is marked and pressed. A press never
	takes focus from the input (`keepFocus`): the tap is not a leave, so the
	row cannot be swapped away under the finger.
-->
<script lang="ts">
	import { keepFocus } from '../smart-field/keep-focus.js';
	import { quickTestKey, type ResolvedQuick } from './quick-picks.js';

	let {
		picks,
		value,
		look = 'line',
		disabled = false,
		pending = false,
		forId,
		label,
		testIdPrefix,
		testIdKey = quickTestKey,
		onpick
	}: {
		picks: ResolvedQuick[];
		/** The field's day, ISO: its pick is marked. */
		value: string;
		look?: 'line' | 'inside' | 'label';
		disabled?: boolean;
		/** Drawn before the screen is known (`auto`): hidden where a frame of this size takes the row. */
		pending?: 'field' | 'hero' | false;
		/** The field's id: a row that is replaced hands its focus back to that field. */
		forId?: string;
		/** Names the group for a screen reader. */
		label: string;
		testIdPrefix?: string;
		testIdKey?: (key: string) => string;
		onpick: (iso: string) => void;
	} = $props();

	/** `data-more` / `data-scrolled` while the row runs past an edge: it fades there. */
	function scrollEdges(node: HTMLElement) {
		const update = () => {
			const from = Math.abs(node.scrollLeft);
			node.toggleAttribute('data-more', from + node.clientWidth < node.scrollWidth - 1);
			node.toggleAttribute('data-scrolled', from > 1);
		};
		update();
		node.addEventListener('scroll', update, { passive: true });
		const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
		ro?.observe(node);
		return {
			destroy() {
				node.removeEventListener('scroll', update);
				ro?.disconnect();
			}
		};
	}
</script>

<div
	use:scrollEdges
	role="group"
	aria-label={label}
	class="date-quick"
	data-look={look}
	data-pending={pending || undefined}
	data-quick-for={forId}
	data-slot="date-field-quick"
>
	{#each picks as pick (pick.key)}
		<button
			type="button"
			use:keepFocus
			{disabled}
			aria-pressed={pick.iso === value}
			onclick={() => onpick(pick.iso)}
			data-smart-chip=""
			data-testid={testIdPrefix ? `${testIdPrefix}-${testIdKey(pick.key)}` : undefined}
			class="group/quick date-quick-pick press-scale rounded-full focus-visible:outline-none"
			><span class="date-quick-cap rounded-full group-focus-visible/quick:focus-ring" data-label={pick.label}>{pick.label}</span></button
		>
	{/each}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* One row: more picks than fit scroll sideways and fade at the edge. The
		   button is the target (44 px under a finger), the cap the visible chip;
		   the row's negative margin keeps the line its own height. */
		.date-quick {
			/* One chip row, 28 px. */
			--date-quick-row: 1.75rem;
			--date-quick-target: var(--date-quick-row);
			/* A scroller cuts what stands outside it: this room, given back by the
			   margins, is the focus ring's. */
			--date-quick-room: 0.25rem;
			display: flex;
			gap: var(--space-stack-tight, 0.5rem);
			min-width: 0;
			--date-quick-margin: calc(
				(var(--date-quick-row) - var(--date-quick-target)) / 2 - var(--date-quick-room)
			);
			margin-block: var(--date-quick-margin);
			margin-inline: -0.25rem;
			padding: var(--date-quick-room) 0.25rem;
			overflow-x: auto;
			scrollbar-width: none;
		}
		/* Will the frame take them? What a frame needs for its format, a mark, its
		   calendar and two picks, measured on the row's box, which is as wide: half
		   way between today / yesterday in English and in German, 0.75rem apart from
		   either. Only the browser knows it to the pixel (SmartDateField). */
		@media (width >= 48rem) {
			.date-quick[data-pending] {
				display: none;
			}
			@container (width < 21.5rem) {
				.date-quick[data-pending] {
					display: flex;
					margin-block: calc(var(--date-quick-margin) + var(--_quick-start, 0rem))
						calc(var(--date-quick-margin) + var(--_quick-end, 0rem));
				}
			}
			@container (width < 24.5rem) {
				.date-quick[data-pending='hero'] {
					display: flex;
					margin-block: calc(var(--date-quick-margin) + var(--_quick-start, 0rem))
						calc(var(--date-quick-margin) + var(--_quick-end, 0rem));
				}
			}
		}
		.date-quick::-webkit-scrollbar {
			display: none;
		}
		/* A mouse has no way to scroll a row it cannot see is longer: under the
		   field the picks wrap (the line keeps that height for the field's words). */
		@media (pointer: fine) {
			.date-quick[data-look='line'] {
				--date-quick-room: 0px;
				flex-wrap: wrap;
				overflow: visible;
			}
		}
		@media (pointer: coarse) {
			.date-quick {
				--date-quick-target: 2.75rem;
				/* Inside the 44 px already; more would take taps from the field above. */
				--date-quick-room: 0px;
			}
		}
		.date-quick-pick {
			display: flex;
			flex: none;
			align-items: center;
			justify-content: center;
			height: var(--date-quick-target);
			min-width: 2.75rem;
			cursor: pointer;
		}
		.date-quick-cap {
			display: inline-flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			height: min(1.625rem, var(--date-quick-row));
			padding-inline: 0.625rem;
			background: color-mix(in oklab, var(--ink-900) 7%, transparent);
			color: var(--ink-700);
			font-size: var(--text-meta);
			font-weight: 500;
			white-space: nowrap;
			transition:
				background-color var(--dur-fast) var(--ease-out),
				color var(--dur-fast) var(--ease-out);
		}
		/* Every word keeps the room of its chosen, bolder self: a hidden twin of
		   no height, so the pick beside it stays put. */
		.date-quick-cap::after {
			content: attr(data-label) / '';
			height: 0;
			overflow: hidden;
			visibility: hidden;
			font-weight: 600;
			pointer-events: none;
			user-select: none;
		}
		/* The field's own day: a step deeper than its neighbours, which have a
		   ground of their own. In a grey brand the tint of a chosen thing is paler
		   than they are, so the ground is twice their share, in the brand's ink; a
		   fifth of the page's ink in it holds the word at 4.5:1. No edge: the value
		   itself stands right above it, and a ring around a small chip reads as
		   focus. */
		.date-quick-pick[aria-pressed='true'] .date-quick-cap {
			--_on: color-mix(in oklab, var(--au-selected-text) 80%, var(--ink-900));
			background: color-mix(in oklab, var(--_on) 16%, transparent);
			color: var(--_on);
			font-weight: 600;
		}
		.date-quick-pick:disabled {
			cursor: not-allowed;
		}
		.date-quick-pick:disabled .date-quick-cap {
			background: transparent;
			color: var(--ink-500);
		}
		@media (hover: hover) {
			.date-quick .date-quick-pick:enabled:not([aria-pressed='true']):hover .date-quick-cap {
				background: color-mix(in oklab, var(--ink-900) 12%, transparent);
				color: var(--ink-900);
			}
		}

		/* In the label's row: words, not chips, in the look of a quiet link. The
		   row is 20 px and belongs to the label; a filled chip there reads as a
		   badge of the field. The chosen word is marked by its line and colour. */
		.date-quick[data-look='label'] {
			gap: 0;
			/* The last word ends where the frame below ends. */
			margin-inline-end: -0.75rem;
			--date-quick-row: 1.25rem;
		}
		.date-quick[data-look='label'] .date-quick-pick {
			min-width: 0;
		}
		.date-quick[data-look='label'] .date-quick-pick:enabled .date-quick-cap,
		.date-quick[data-look='label'] .date-quick-cap {
			height: 1.25rem;
			padding-inline: 0.5rem;
			background: transparent;
			text-decoration: underline 1px;
			text-decoration-color: color-mix(in oklab, currentColor 40%, transparent);
			text-underline-offset: 3px;
		}
		.date-quick[data-look='label'] .date-quick-pick[aria-pressed='true'] .date-quick-cap {
			color: var(--au-selected-text);
			text-decoration: underline 2px;
			font-weight: 500;
		}
		.date-quick[data-look='label'] .date-quick-cap::after {
			content: none;
		}
		.date-quick[data-look='label'] .date-quick-pick:disabled .date-quick-cap {
			color: var(--ink-500);
			text-decoration: none;
		}
		@media (pointer: coarse) {
			/* 44 px tall towards the free side: the label row above the field. */
			.date-quick[data-look='label'] {
				margin-block: -1.25rem -0.25rem;
			}
			.date-quick[data-look='label'] .date-quick-pick {
				align-items: flex-end;
				padding-block-end: 0.25rem;
				min-width: 2.75rem;
			}
		}

		.date-quick:global([data-more]) {
			mask-image: linear-gradient(to right, #000 calc(100% - 1.5rem), transparent);
		}
		.date-quick:global([data-scrolled]) {
			mask-image: linear-gradient(to right, transparent, #000 1.5rem);
		}
		.date-quick:global([data-more][data-scrolled]) {
			mask-image: linear-gradient(to right, transparent, #000 1.5rem, #000 calc(100% - 1.5rem), transparent);
		}
		:global([dir='rtl']) .date-quick:global([data-more]) {
			mask-image: linear-gradient(to left, #000 calc(100% - 1.5rem), transparent);
		}
		:global([dir='rtl']) .date-quick:global([data-scrolled]) {
			mask-image: linear-gradient(to left, transparent, #000 1.5rem);
		}
		:global([dir='rtl']) .date-quick:global([data-more][data-scrolled]) {
			mask-image: linear-gradient(to left, transparent, #000 1.5rem, #000 calc(100% - 1.5rem), transparent);
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.date-quick-cap {
				transition: none;
			}
		}
		@media (forced-colors: active) {
			.date-quick-cap {
				border: 1px solid ButtonText;
			}
			.date-quick-pick[aria-pressed='true'] .date-quick-cap {
				forced-color-adjust: none;
				background: Highlight;
				border-color: Highlight;
				color: HighlightText;
			}
			.date-quick-pick:disabled .date-quick-cap {
				border-color: GrayText;
				color: GrayText;
			}
		}
	}
</style>
