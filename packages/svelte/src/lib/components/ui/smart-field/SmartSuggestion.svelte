<script lang="ts" module>
	export type SuggestionKind = 'correction' | 'completion' | 'starters' | 'undo' | 'confirm';

	/** One piece of a suggested value; `changed` pieces are marked (and roll in on accept). */
	export interface SuggestionPart {
		t: string;
		changed: boolean;
		/**
		 * Characters the suggestion takes out right here (a correction that only
		 * deletes: „gmx.dee" → „gmx.de"), and how the chip marks the spot:
		 * `caret` a 2 px accent bar, `strike` the removed text in quiet ink
		 * under an accent strike. Visual only; the chip's name says the whole
		 * value.
		 */
		removed?: string;
		removedLook?: 'caret' | 'strike';
	}
</script>

<script lang="ts">
	import { useMessages } from '../_shared/aurora-context.js';
	/**
	 * SmartSuggestion — the suggestion surface a smart field shows in its line.
	 * Rendered through SmartField's `suggestion`
	 * snippet, so it lives in the ONE line (rank 3) and obeys its height and
	 * timing rules. One surface at a time; the field decides which.
	 *
	 *  - correction: „Meintest du [max@gmail.com]?" — the corrected value IS
	 *    the button (name „Ändern in …"), plus × („Nein, passt so"). A
	 *    correction, never applied by itself (doctrine 6).
	 *  - completion: the ghost's completion as ONE chip, for coarse pointers
	 *    where a ghost cannot be tapped.
	 *  - starters: 2–4 chips at a costly fork (mail domains after a bare @),
	 *    `role="group"` with a name, buttons, no listbox semantics.
	 *  - confirm: a question the field cannot settle by itself („‚.zzq‘ kennen
	 *    wir nicht – stimmt’s?") with a quiet „Ja, passt so" (`value` is the
	 *    question, `onaccept` the answer).
	 *  - undo: „Übernommen · Rückgängig" after an accepted suggestion, with no
	 *    timer (WCAG 2.2.1): it goes with the next edit, leave or submit.
	 *
	 * Every chip keeps focus in the input on a pointer press (the keyboard
	 * stays up) and is in the tab order right after the input. After an action
	 * taken from the keyboard, focus returns to the input (`for`).
	 */
	import X from '@lucide/svelte/icons/x';
	import { onMount } from 'svelte';
	import { keepFocus } from './keep-focus.js';
	import { getSmartStill } from './still.js';
	import { SUGG_LEAD_ON_INVALID } from './problem-look.js';
	import { smartFieldMessages, type SmartFieldMessages } from './messages.js';

	let {
		kind,
		for: forId,
		value = '',
		parts,
		lead,
		items = [],
		onaccept,
		ondismiss,
		onpick,
		onundo,
		leadFit = 'whole',
		keepWhole = false,
		messages
	}: {
		kind: SuggestionKind;
		/** The input's id: focus returns there after a keyboard action. */
		for: string;
		/** correction / completion: the suggested value; confirm: the question. */
		value?: string;
		/** correction: the value in pieces, changed ones marked. */
		parts?: SuggestionPart[];
		/** completion: quiet words before the chip (a remembered address: „Deine Adresse:"). Visual only; the chip's name says it. */
		lead?: string;
		/** starters */
		/** `name` replaces the accessible name; `popup` marks a chip that opens a list (aria-haspopup / aria-expanded). */
		items?: { value: string; label?: string; name?: string; popup?: 'listbox'; expanded?: boolean }[];
		onaccept?: () => void;
		ondismiss?: () => void;
		onpick?: (value: string) => void;
		onundo?: () => void;
		/**
		 * The lead words of a correction or completion („Meintest du") when the
		 * row is short: `whole` (default) shows them whole or not at all, never
		 * „M…" (the chip's name and the description keep the sentence); `keep`
		 * never lets them go, and the chip elides instead (EmailField's
		 * email-frame `keep`).
		 */
		leadFit?: 'whole' | 'keep';
		/**
		 * The chip never gives way: no part of its value elides. For a value
		 * whose every character matters (an amount: „12.345,0…" left the
		 * person choosing between two numbers they could not read); the row around it wraps instead.
		 */
		keepWhole?: boolean;
		messages?: Partial<SmartFieldMessages>;
	} = $props();
	const still = getSmartStill();
	/**
	 * A hair space each side of the struck letters: the strike runs a hair
	 * past them, so a narrow glyph („l", „i") still shows a line, not a dot
	 * on its stem (it read as hard to see).
	 */
	const HAIR = '\u200a';

	let root = $state<HTMLElement>();
	const m = useMessages(smartFieldMessages, () => messages);
	// The part that gives way when the row is narrow: the LONGEST unchanged
	// part (the changed characters must stay visible; the full value is the
	// button's name).
	const cutAt = $derived.by(() => {
		if (!parts?.length) return -1;
		let at = -1;
		for (let i = 0; i < parts.length; i++)
			if (!parts[i]!.changed && (at < 0 || parts[i]!.t.length > parts[at]!.t.length)) at = i;
		if (at < 0)
			// Everything changed: the longest part still gives way rather than overprint.
			for (let i = 0; i < parts.length; i++) if (at < 0 || parts[i]!.t.length > parts[at]!.t.length) at = i;
		// A part shorter than four characters never gives way: its 1.5ch floor
		// would open a gap inside the word („G rün"), and a chip
		// that short never needs to shrink.
		return at >= 0 && parts[at]!.t.length >= 4 ? at : -1;
	});
	/** Nothing in the chip may give way: the chip keeps its width, the lead words give way first. */
	const whole = $derived(keepWhole || (!!parts?.length && cutAt < 0));
	// Tabular figures only beside a numeric field (IBAN, amount): in an address
	// they reshape the very text the person is asked to compare.
	let numeric = $state(false);
	onMount(() => {
		numeric = !!document
			.querySelector(`[data-smart-for="${forId}"][data-slot="smart-shell"]`)
			?.hasAttribute('data-numeric');
	});

	// All or nothing: a lead the row would cut steps out, and comes back only
	// when the row has grown past the width it left at (no flicker between
	// the two). Measured on the row's resize and on a new value or lead.
	let leadOff = $state(false);
	$effect(() => {
		void value;
		void lead;
		void m.didYouMean;
		if (!root || leadFit !== 'whole' || (kind !== 'correction' && kind !== 'completion')) {
			leadOff = false;
			return;
		}
		const node = root;
		let offAt = 0;
		let raf = 0;
		const check = () => {
			const el = node.querySelector<HTMLElement>('.smart-sugg-frame');
			if (!el) return;
			if (!leadOff) {
				if (el.scrollWidth > el.clientWidth + 0.5) {
					offAt = node.clientWidth;
					leadOff = true;
				}
			} else if (node.clientWidth > offAt + 0.5) {
				leadOff = false;
				raf = requestAnimationFrame(check);
			}
		};
		leadOff = false;
		raf = requestAnimationFrame(check);
		const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(check);
		});
		ro?.observe(node);
		return () => {
			ro?.disconnect();
			cancelAnimationFrame(raf);
		};
	});

	// The chip elides only when it is really squeezed. Its cut part used to
	// shrink always, and Chrome's line layout drew an umlaut address a pixel
	// wider than the part's own measure, so „juergen@bäcker…" wore an ellipsis
	// with the row half free (twice). Now the part keeps its whole width
	// until the chip overflows the row (a real squeeze: more than a pixel), and
	// it gets its whole width back once the row has grown past the width it
	// squeezed at (no flicker between the two).
	let squeezed = $state(false);
	$effect(() => {
		void value;
		void parts;
		void leadOff;
		if (!root || whole) {
			squeezed = false;
			return;
		}
		const node = root;
		let at = 0;
		let raf = 0;
		const check = () => {
			const chips = [...node.querySelectorAll<HTMLElement>('.smart-chip')];
			if (!chips.length) return;
			if (!squeezed) {
				if (chips.some((chip) => chip.scrollWidth > chip.clientWidth + 1)) {
					at = node.clientWidth;
					squeezed = true;
				}
			} else if (node.clientWidth > at + 0.5) {
				squeezed = false;
				raf = requestAnimationFrame(check);
			}
		};
		squeezed = false;
		raf = requestAnimationFrame(check);
		const ro =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(() => {
						cancelAnimationFrame(raf);
						raf = requestAnimationFrame(check);
					});
		ro?.observe(node);
		return () => {
			ro?.disconnect();
			cancelAnimationFrame(raf);
		};
	});

	function act(fn: (() => void) | undefined, e: Event) {
		// From the keyboard the chip has focus: give it back to the input FIRST,
		// so the take runs with focus in the field and lands on the browser's
		// own undo stack (light mode), the same one step as a pointer take.
		// A touch take also arrives as a click with detail 0 (keepFocus clicks for it):
		// only a real keyboard activation gives focus back, or the phone keypad
		// would come back over the result on every tap.
		const touch = (e.currentTarget as Element | null)?.hasAttribute?.('data-kf-touch');
		// A still drives its chips from script: the field takes focus without
		// scrolling the page to it, so a board of stills opens at its top.
		if ((e as MouseEvent).detail === 0 && !touch)
			document.getElementById(forId)?.focus({ preventScroll: !!still });
		fn?.();
	}
</script>

{#snippet valueParts()}
	{#if parts}{#each parts as p, i (i)}{#if p.removed && p.removedLook === 'strike'}<s
					class="smart-chip-removed"
					aria-hidden="true">{HAIR}{p.removed}{HAIR}</s
				>{:else if p.removed && p.removedLook === 'caret'}<span
					class="smart-chip-del"
					aria-hidden="true"
				></span>{/if}{#if p.t}<span
				class="smart-chip-part"
				data-cut={i === cutAt && !keepWhole ? '' : undefined}
				>{#if p.changed}<b>{p.t}</b>{:else}{p.t}{/if}</span
			>{/if}{/each}{:else}<span class="smart-chip-part" data-cut={keepWhole ? undefined : ''}>{value}</span>{/if}
{/snippet}

<div
	bind:this={root}
	class="smart-sugg"
	data-kind={kind}
	data-numeric={numeric || undefined}
	data-lead-tone={SUGG_LEAD_ON_INVALID}
	data-lead-fit={leadFit}
	data-lead-off={leadOff || undefined}
	data-squeezed={squeezed || undefined}
>
	{#if kind === 'correction'}
		{#if m.didYouMean}<span class="smart-sugg-prompt smart-sugg-lead smart-sugg-frame"
				>{m.didYouMean}</span
			>{/if}
		<!-- One line always: the chip shrinks (an ellipsis in its unchanged
		     lead, the changed characters stay visible; the full value is the
		     button's name) and „?" and × never wrap away from it. -->
		<span class="smart-sugg-ask">
		<button
			type="button"
			class="smart-chip hit-area"
			data-smart-chip=""
			aria-label={m.acceptCorrection(value)}
			data-whole={whole || undefined}
			use:keepFocus
			onclick={(e) => act(onaccept, e)}
		>
			{@render valueParts()}
		</button><span class="smart-sugg-prompt" aria-hidden="true">{m.didYouMeanAfter}</span>
		{#if ondismiss}
			<button
				type="button"
				class="smart-chip-x hit-area"
				data-smart-chip=""
				data-label={m.dismiss}
				aria-label={m.dismiss}
				use:keepFocus
				onclick={(e) => act(ondismiss, e)}
			>
				<X aria-hidden="true" />
			</button>
		{/if}
		</span>
	{:else if kind === 'completion'}
		{#if lead}<span class="smart-sugg-prompt smart-sugg-lead smart-sugg-frame" aria-hidden="true">{lead}</span>{/if}
		<button
			type="button"
			class="smart-chip hit-area"
			data-smart-chip=""
			aria-label={m.acceptCompletion(value)}
			data-whole={whole || undefined}
			use:keepFocus
			onclick={(e) => act(onaccept, e)}
		>
			{@render valueParts()}
		</button>
	{:else if kind === 'starters'}
		<div role="group" aria-label={m.starters} class="smart-sugg-row">
			{#each items as it (it.value)}
				<button
					type="button"
					class="smart-chip hit-area"
					data-smart-chip=""
					aria-label={it.name ?? m.acceptStarter(it.label ?? it.value)}
					aria-haspopup={it.popup}
					aria-expanded={it.popup ? !!it.expanded : undefined}
					use:keepFocus
					onclick={(e) => act(() => onpick?.(it.value), e)}
				>
					<span class="smart-chip-part" data-cut="">{it.label ?? it.value}</span>
				</button>
			{/each}
		</div>
	{:else if kind === 'confirm'}
		<span class="smart-sugg-prompt smart-sugg-lead" title={value}>{value}</span>
		<span class="smart-sugg-dot" aria-hidden="true">·</span>
		<button
			type="button"
			class="smart-linkbtn hit-area"
			data-smart-chip=""
			use:keepFocus
			onclick={(e) => act(onaccept, e)}
		>
			{m.confirmYes}
		</button>
	{:else}
		<span class="smart-sugg-prompt">{m.accepted}</span>
		<span class="smart-sugg-dot" aria-hidden="true">·</span>
		<button
			type="button"
			class="smart-linkbtn hit-area"
			data-smart-chip=""
			aria-label={m.undoName}
			use:keepFocus
			onclick={(e) => act(onundo, e)}
		>
			{m.undo}
		</button>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.smart-sugg,
		.smart-sugg-row {
			display: flex;
			flex-wrap: wrap;
			/* The words and the chip share one baseline: 12 px words beside a 13 px
			   label sat 1.3 px apart under `center`. The
			   × has no text and stays centred on the chip. */
			align-items: baseline;
			gap: 0.375rem;
		}
		/* Under a finger wrapped rows of chips part until each has its 44 px for itself. */
		@media (any-pointer: coarse) {
			.smart-sugg-row {
				row-gap: max(0.375rem, var(--hit-min, 44px) - var(--smart-chip-h, 1.5rem));
			}
		}
		/* ONE row at every width. What gives way: the chip's longest unchanged part
		   (six times as readily, down to 1.5ch), then a long lead prompt
		   (ellipsis; the full text stays in the DOM, the title and the
		   description). The changed characters, the „?" and the × always stay
		   whole, together, inside the row. */
		.smart-sugg[data-kind='correction'],
		.smart-sugg[data-kind='completion'] {
			flex-wrap: nowrap;
			/* The question is one sentence and the chip a word in it: a word's
			   space before it, the same before its „?". MoneyField's has it too. */
			gap: 0.25rem;
			min-width: 0;
			max-width: 100%;
		}
		.smart-sugg-ask {
			display: inline-flex;
			flex: 0 6 auto;
			align-items: baseline;
			gap: 0.25rem;
			min-width: 0;
		}
		.smart-sugg-prompt {
			flex: none;
			white-space: nowrap;
		}
		.smart-sugg-lead {
			/* Its own width, never a reserved minimum (a fixed floor left a gap after
			   a short „Meintest du"); the chip gives way six times as readily. */
			flex: 0 1 auto;
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		/* The frame words are whole or gone („M…" read as nothing); under `keep` they never shrink and the chip elides instead. */
		.smart-sugg[data-lead-off] .smart-sugg-frame {
			display: none;
		}
		.smart-sugg[data-lead-fit='keep'] .smart-sugg-frame {
			flex-shrink: 0;
		}
		.smart-sugg {
			padding-top: 0.125rem;
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
			color: var(--ink-700);
		}
		/* A question around a chip („Meintest du [max@gmail.com]?") is ONE
		   sentence: its words and its „?" take the chip's own size, so the three
		   share one baseline and one x-height. At the line's 12 px beside the
		   chip's 14 px the „?" sat small and low past the pill and read as
		   displaced (the text alignment looked off).
		   Sentence rows without a chip (the confirm and undo rows) keep the line's
		   meta size. */
		.smart-sugg[data-kind='correction'],
		.smart-sugg[data-kind='completion'] {
			font-size: var(--text-body);
		}
		.smart-sugg-prompt {
			color: var(--ink-700);
		}
		/* `SUGG_LEAD_ON_INVALID`: under a red field the lead
		   words stay ink (a) or take the critical text (b); an ancestor's
		   data-sugg-lead shows either on a real field. The chip stays neutral. */
		:global(.smart-line[data-tone='critical']) .smart-sugg[data-lead-tone='critical'] .smart-sugg-prompt,
		:global([data-sugg-lead='critical'] .smart-line[data-tone='critical']) .smart-sugg .smart-sugg-prompt {
			color: var(--sev-critical-text);
		}
		:global([data-sugg-lead='ink'] .smart-line[data-tone='critical']) .smart-sugg .smart-sugg-prompt {
			color: var(--ink-700);
		}
		.smart-chip {
			display: inline-flex;
			align-items: center;
			height: var(--smart-chip-h, 1.5rem);
			/* Three to two: 7.5 px from the edge to a figure's ink, 5.3 px over a
			   capital (13 px text in the 20 px that are painted). */
			padding-inline: 0.4375rem;
			border-radius: 999px;
			/* The quiet well of a chip in a sentence: 5 % ink, a step under the
			   hover's 10 %, so the pill reads as part of the question rather than
			   a block beside it („blend into the question"). */
			background: color-mix(in oklch, var(--ink-900) 5%, var(--card));
			/* A box of 24 px for the pointer, 20 px of it painted: 4 px free under
			   the field's focus ring (2 px, 2 px off), and as many above whatever
			   follows the row (form-rhythm.css places it). */
			border-block: 0.125rem solid transparent;
			background-clip: padding-box;
			color: var(--ink-900);
			font-weight: 500;
			/* The body role, as the date field's quick-pick chips beside it. */
			font-size: var(--text-body);
			white-space: nowrap;
			cursor: pointer;
			/* The chip may shrink; inside it only the cut part gives way (down to
			   1.5ch), so its text never spills over the „?" and the ×. */
			min-width: 0;
			max-width: 100%;
			transition: background-color var(--dur-fast) var(--ease-out);
		}
		.smart-chip[data-whole],
		.smart-sugg-ask:has(> .smart-chip[data-whole]) {
			flex-shrink: 0;
		}
		.smart-sugg[data-numeric] .smart-chip {
			font-variant-numeric: tabular-nums;
		}
		.smart-chip-part {
			flex: none;
		}
		.smart-chip-part[data-cut] {
			/* Whole until the chip is really squeezed (`data-squeezed`, measured):
			   a part that may always shrink was elided by a sub-pixel. */
			flex: none;
		}
		.smart-sugg[data-squeezed] .smart-chip-part[data-cut] {
			flex: 0 1 auto;
			min-width: 1.5ch;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.smart-chip-x,
		.smart-sugg-ask > .smart-sugg-prompt {
			flex: none;
		}
		.smart-chip-x {
			align-self: center;
		}
		/* Where a correction only takes characters out. */
		.smart-chip-del {
			flex: none;
			align-self: center;
			inline-size: 2px;
			block-size: 1em;
			margin-inline: 1px;
			border-radius: 0;
			background: var(--smart-accent, var(--primary-text));
		}
		/* The removed letters: quiet ink under an accent strike. A 1.5 px
		   strike in the letter's own pink at 60 % hid in an „e"'s crossbar
		   (hard to see); two inks and a
		   stroke heavier than the crossbar keep the line readable on any glyph.
		   The stroke grows with the text (2 px at 14 px, 3.5 px at 200 % text),
		   and the hair spaces around the letters carry it past a narrow glyph.
		   Ink-500 on the chip's fill: 4.8:1 Light, 5.6:1 Dark (never faded). */
		.smart-chip-removed {
			flex: none;
			color: var(--ink-500);
			text-decoration-line: line-through;
			text-decoration-color: var(--smart-accent, var(--primary-text));
			text-decoration-thickness: max(2px, 0.125em);
			text-decoration-skip-ink: none;
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.smart-chip-removed {
				text-decoration-color: CanvasText;
			}
		}
		@media (forced-colors: active) {
			.smart-chip-del {
				background: CanvasText;
			}
		}
	}

	@layer aurora.components {
		.smart-chip :global(b) {
			color: var(--smart-accent, var(--primary-text));
			font-weight: 700;
		}
		.smart-sugg-ask > .smart-chip-x {
			margin-inline-start: 0.125rem;
		}
		/* A finger's 44 px start at the field's frame, not above it, or the chip
		   takes taps from the field: they reach further down instead. The chip's
		   middle stands 15 px and half a label's way under the frame; half a pixel
		   more keeps it off the frame where the browser rounds. */
		.smart-chip,
		.smart-chip-x {
			--hit-shift: max(0px, var(--hit-min, 44px) / 2 - 0.90625rem - var(--_form-label, 0.375rem) / 2);
		}
		.smart-chip-x {
			display: inline-grid;
			place-items: center;
			width: 1.5rem;
			height: var(--smart-chip-h, 1.5rem);
			border: 0.125rem solid transparent;
			border-radius: 999px;
			background-clip: padding-box;
			color: var(--ink-500);
			cursor: pointer;
		}
		.smart-chip-x :global(svg) {
			width: 0.875rem;
			height: 0.875rem;
		}
		@media (hover: hover) {
			.smart-chip:hover {
				background-color: color-mix(in oklch, var(--ink-900) 10%, var(--card));
			}
			.smart-chip-x:hover {
				background-color: color-mix(in oklch, var(--ink-900) 6%, var(--card));
			}
		}
		/* The focus-ring utility's outline, written out: a scoped style
		   cannot apply a utility. */
		.smart-chip:focus-visible,
		.smart-chip-x:focus-visible,
		.smart-linkbtn:focus-visible {
			outline: 2px solid var(--ring);
			outline-offset: 2px;
		}
		/* The words stand 4 px away: an outer ring would touch them. The chip's
		   own ring sits on its edge instead (the pill keeps its size). */
		.smart-sugg-ask > .smart-chip:focus-visible {
			outline-offset: -2px;
		}
		.smart-linkbtn {
			/* The ring follows a rounded box a hair wider than the word, like the
			   chips' pills one Tab earlier, never a square hugging the glyphs. The
			   padding is paid back by the margin, so the word does not move. */
			border-radius: var(--radius-inner);
			padding-inline: 0.125rem;
			margin-inline: -0.125rem;
			color: var(--ink-900);
			font-weight: 600;
			text-decoration: underline;
			text-underline-offset: 2px;
			text-decoration-color: color-mix(in oklch, var(--ink-900) 35%, transparent);
			cursor: pointer;
		}
		.smart-sugg-dot {
			color: var(--ink-500);
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.smart-chip {
				transition: none;
			}
		}
	}
</style>
