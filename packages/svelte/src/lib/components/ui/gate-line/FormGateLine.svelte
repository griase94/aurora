<script lang="ts" module>
	import { tv } from 'tailwind-variants';
	import type { FieldMessages, ListPart } from '../field-messages/index.js';
	import { jumpTo, type FormGap } from '../field-messages/jump.js';
	import { GATE_GRAMMAR, GATE_WRONG_MARK, type GateGrammar, type GateWrongMark } from './grammar.js';
	import HourglassIcon from '@lucide/svelte/icons/hourglass';

	/**
	 * Grammar (`grammar.ts`): the quiet meta line every
	 * gate reason shares (shipped), or the chip the forms wore before.
	 *
	 * Tones. The chip's missing tone is byte-identical to what EntryFormShell shipped.
	 * The ok tone reads the severity-success family instead of --type-einnahme:
	 * "complete" is a state, not the Einnahme booking type, and a brand or a
	 * product that has no Einnahme must still get a green that means "done"
	 * (brand-leaks.md, toolkit form-fields).
	 *
	 * Tokens read through the severity utilities: --sev-warn-text,
	 * --sev-warn-tint, --sev-success-text, --sev-success-tint. The corner is
	 * the field corner (--field-radius, else the brand's --radius-lg), so the
	 * line keeps the shape of the fields above it in every brand; in
	 * the reference app that is the same 10px as before.
	 *
	 * twMerge is off: tailwind-merge cannot tell `border` (width) from an
	 * arbitrary `border-[color-mix(…)]` and would drop one of them.
	 */
	export const formGateLineVariants = tv(
		{
			// GateReason's grammar exactly: the 14px meta-line icon on the first
			// line, the same chip tokens (one hourglass, one chip in the kit).
			base: 'flex items-start gap-1.5',
			variants: {
				grammar: {
					meta: 'text-meta font-medium',
					chip: 'rounded-(--field-radius,var(--radius-lg)) border px-3 py-2 text-meta font-semibold'
				},
				ok: { true: '', false: '' },
				caution: { true: '', false: '' }
			},
			compoundVariants: [
				{ grammar: 'meta', ok: false, class: 'text-ink-700' },
				{ grammar: 'meta', ok: true, caution: false, class: 'text-severity-success-text' },
				{ grammar: 'meta', ok: true, caution: true, class: 'text-severity-warn-text' },
				{
					grammar: 'chip',
					ok: true,
					caution: false,
					class:
						'border-severity-success-edge bg-severity-success-tint text-severity-success-text'
				},
				{
					grammar: 'chip',
					ok: true,
					caution: true,
					class: 'border-severity-warn-edge bg-severity-warn-tint text-severity-warn-text'
				},
				{
					grammar: 'chip',
					ok: false,
					class:
						'border-severity-warn-edge bg-severity-warn-tint text-severity-warn-text'
				}
			],
			defaultVariants: { grammar: GATE_GRAMMAR, caution: false }
		},
		{ twMerge: false }
	);

	/**
	 * One gap name. The two pseudo-elements are the layered hit areas
	 * described on the component: ::after is the full 14px catch-all (z -2),
	 * at least 44px wide where the name is short („IBAN“),
	 * ::before claims the upper half of the row gap below (z -1). Both sit
	 * under every text box, so a tap on a name always reaches that name.
	 */
	export const GATE_GAP_CLASS = [
		'pointer-events-auto relative cursor-pointer rounded-inner underline decoration-current/35 decoration-1 underline-offset-3 hover:decoration-current',
		'focus-visible:focus-ring',
		"after:absolute after:left-1/2 after:w-[max(100%_+_0.5rem,2.75rem)] after:-translate-x-1/2 after:-inset-y-3.5 after:-z-2 after:content-['']",
		"before:absolute before:-inset-x-1 before:top-0 before:-bottom-[calc(var(--gate-row-gap)/2)] before:-z-1 before:content-['']"
	].join(' ');

	interface FormGateLineBase {
		/** The look of the reason line; default {@link GATE_GRAMMAR}. Pass it only to show both. */
		grammar?: GateGrammar;
		/**
		 * Replaces the state glyph for a line that is neither a gap nor done:
		 * offline (WifiOff), sending (Loader). The tone still follows `ok`.
		 * Without it: the check when done, the hourglass (meta) or the
		 * triangle (chip) while something is missing (an offline line wore the hourglass that means „something is missing").
		 */
		icon?: typeof HourglassIcon;
		/** Override single strings of the FieldMessages pack in effect (gateCount, gateDone, gateDivider, listParts). */
		messages?: Partial<FieldMessages>;
		/** Overrides the element's `data-slot` hook, for styling and tests. */
		'data-slot'?: string;
		'data-testid'?: string;
	}

	/** Text mode (today): the whole readout as one sentence. */
	export interface FormGateLineTextProps extends FormGateLineBase {
		/** Green once nothing is missing, amber while something is. */
		ok: boolean;
		/**
		 * Ready, but worth one look before the press: the warn triangle in warn
		 * ink, while the action stays live. For a soft stop that held the first
		 * press (“A typo in the email address? …”): the line must not say
		 * “All set” beside a button that now reads “Create anyway”. Only with
		 * `ok`; a missing field is never a caution.
		 */
		caution?: boolean;
		/**
		 * The line names a value that is wrong (“Not right yet: IBAN.”), not
		 * only a missing one: the meta grammar wears the warn triangle instead
		 * of the hourglass. Only without `ok`.
		 */
		wrong?: boolean;
		/**
		 * The wrong mark; set it only to compare. Default {@link GATE_WRONG_MARK}.
		 * @studio
		 */
		wrongMark?: GateWrongMark;
		/** What the line says; in count mode only once nothing is open. */
		text: string;
		/** Count mode: the open gaps, in form order; the line is done when it is empty. */
		gaps?: never;
		/** Count mode: replaces the jump to gap `index`; needed where a gap is only a name. */
		onJump?: never;
		/**
		 * The old name of `onJump`.
		 * @deprecated Use `onJump`.
		 */
		onjump?: never;
	}

	interface FormGateLineCountBase extends FormGateLineBase {
		caution?: never;
		wrong?: never;
		wrongMark?: never;
		/** What the line says once `gaps` is empty. Default: FieldMessages `gateDone`. */
		text?: string;
		/** Count mode derives it from `gaps`. */
		ok?: never;
	}
	type Jump = (index: number) => void;

	/**
	 * Count mode: the open gaps, in form order. Renders
	 * "3 still open · Kund:in, Betrag, Datum" (count phrase, divider and list
	 * form come from the FieldMessages pack), each name a button that puts
	 * focus on its field: the gap's `target`, as at FormFooter. A gap that is
	 * only a name needs `onJump(index)`, which also replaces the jump of the
	 * others. The gaps are the one source of truth: the line is done
	 * exactly when `gaps` is empty, so there is no `ok` to contradict them.
	 * Once empty, the line shows `text`, else the pack's `gateDone`.
	 */
	export type FormGateLineCountProps = FormGateLineCountBase &
		(
			| { gaps: readonly FormGap[]; onJump?: Jump; onjump?: Jump }
			| { gaps: readonly (string | FormGap)[]; onJump: Jump; onjump?: Jump }
			| { gaps: readonly (string | FormGap)[]; onjump: Jump; onJump?: Jump }
		);

	export type FormGateLineProps = FormGateLineTextProps | FormGateLineCountProps;

	type GapItem = { index: number; name: string; tail: string } | { word: string };

	/**
	 * Lays the pack's list parts out as flex items: each name keeps the
	 * punctuation that follows it glued on ("Betrag,"), and a word between
	 * names ("und", "and") becomes an item of its own. The flex gap is the
	 * space, so a wrap can never strand a comma at the start of a row.
	 */
	export function gapItems(parts: ListPart[], names: string[]): GapItem[] {
		const items: GapItem[] = [];
		let i = 0;
		for (const p of parts) {
			if (p.type === 'element') {
				items.push({ index: i, name: names[i] ?? p.value, tail: '' });
				i++;
				continue;
			}
			const lead = p.value.match(/^\S*/)![0];
			const prev = items.at(-1);
			if (lead && prev && 'tail' in prev) prev.tail += lead;
			const word = p.value.slice(lead.length).trim();
			if (word) items.push({ word });
		}
		return items;
	}
</script>

<script lang="ts">
	/**
	 * FormGateLine — the footer readout that names what a form is still missing
	 * (entry-modal-v4 `.gate-line`).
	 *
	 * Quiet while something is MISSING, green once the form is complete. Never
	 * red: nothing is wrong, something is simply not there yet; the shipped
	 * grammar is not even amber (`grammar.ts`). It is
	 * advisory: the CTA is never disabled for a missing field, because a
	 * disabled button cannot explain itself; a click with a gap open jumps to
	 * the gap instead.
	 *
	 * Two modes on one anatomy, typed as a union. Text (`ok` + `text`, today):
	 * one sentence. Count (`gaps`): the number first, then every
	 * gap as a button that jumps to its field (option A). The
	 * count keeps the line honest when the names wrap on a phone; the buttons
	 * make it useful. In count mode the gaps are the state: empty is done.
	 *
	 * HIT AREAS. On a single line each name reaches 44px tall (14px above and
	 * below its text) without making the line any taller. When the names wrap,
	 * neighbouring rows would share that extension, so the areas are layered
	 * so that the nearer row wins (in a diagonal sliver beside a name's end,
	 * a few pixels wide, either neighbour may take the tap):
	 *   1. a name's own text box beats every extension: a tap ON a name always
	 *      reaches that name (the pill is `isolate`; the extensions sit at a
	 *      negative z-index, under all text, the count included);
	 *   2. each name claims the upper half of the row gap below it (::before,
	 *      z -1), so the space between two rows splits at its middle;
	 *   3. the full 14px extension (::after, z -2) decides only what nothing
	 *      nearer claims: above the first row, below the last, beside a short
	 *      row.
	 * Negative z-index paints (and hit-tests) under every in-flow box of the
	 * pill, so the list and each name's wrapper are `pointer-events: none`
	 * and hand hit testing through to the extensions; their text children
	 * (count, divider, names, commas, the joining word) take it back.
	 * Under a coarse pointer the rows sit 24px apart (row gap 8px instead of
	 * 4px), which meets WCAG 2.5.8's spacing rule for targets under 24px. The
	 * lab's browser check (decision-lab/scripts/check-form-fields.mjs) probes
	 * a wrapped four-gap line at 300px with elementFromPoint, under a fine
	 * and an emulated coarse pointer.
	 *
	 * Strings, the divider and the list form ("a, b, c" / "a, b und c") come
	 * from the FieldMessages pack.
	 *
	 * Root: data-slot="form-gate-line" (overridable), data-ok, data-mode.
	 *
	 * Extracted from EntryFormShell so the entry modal and the manual-import
	 * sheet cannot drift into two different-looking answers to the same
	 * question.
	 */
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check-big';
	import { getFieldMessages } from '../field-messages/index.js';

	let {
		ok: okProp,
		caution: cautionProp = false,
		wrong: wrongProp = false,
		wrongMark = GATE_WRONG_MARK,
		text,
		gaps,
		onJump: onJumpProp,
		onjump,
		messages,
		grammar = GATE_GRAMMAR,
		icon: iconProp,
		'data-slot': dataSlot = 'form-gate-line',
		'data-testid': testId
	}: FormGateLineProps = $props();

	const onJump = $derived(onJumpProp ?? onjump);
	const pack = getFieldMessages();
	const m = $derived({ ...pack, ...messages });
	// Count mode: the gaps decide. Text mode: the caller does.
	const ok = $derived(gaps !== undefined ? gaps.length === 0 : !!okProp);
	const caution = $derived(ok && cautionProp);
	// A wrong value in the meta grammar wears the warn triangle in warn ink
	// (gate-wrong „warn"); the words stay quiet ink.
	const wrongMarked = $derived(!ok && wrongProp && grammar === 'meta' && wrongMark === 'warn');
	const Icon = $derived(
		iconProp ??
			(caution
				? TriangleAlertIcon
				: ok
					? CircleCheckIcon
					: grammar === 'meta' && !wrongMarked
						? HourglassIcon
						: TriangleAlertIcon)
	);
	const counting = $derived(gaps !== undefined && gaps.length > 0);
	// Count mode never renders an empty pill: once done, the pack says so.
	const shown = $derived(text ?? (gaps !== undefined ? m.gateDone : ''));
	const list: readonly (string | FormGap)[] = $derived(gaps ?? []);
	const names = $derived(list.map((gap) => (typeof gap === 'string' ? gap : gap.label)));
	const items = $derived(counting ? gapItems(m.listParts(names), names) : []);
	function jump(index: number) {
		const gap = list[index];
		if (onJump) onJump(index);
		else if (typeof gap === 'object') jumpTo(gap.target);
	}
	// A real space between the list items (see the markup). A literal one at
	// the start of an {#each} body is trimmed by the compiler.
	const SPACE = ' ';
</script>

<div
	class={[formGateLineVariants({ ok, grammar, caution }), counting && 'isolate']}
	data-slot={dataSlot}
	data-grammar={grammar}
	data-ok={ok}
	data-caution={caution || undefined}
	data-wrong={(!ok && wrongProp) || undefined}
	data-mode={gaps !== undefined ? 'count' : 'text'}
	data-testid={testId}
	role="status"
	aria-live="polite"
>
	<!-- The icon holds the first line (a count or a long reason can wrap). -->
	<Icon
		class={[
			'icon-sm mt-0.5 shrink-0',
			grammar === 'meta' && !ok && (wrongMarked ? 'text-severity-warn-text' : 'text-ink-500')
		]}
		aria-hidden="true"
	/>
	{#if counting && gaps}
		<span
			class="pointer-events-none flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-(--gate-row-gap) [--gate-row-gap:--spacing(1)] pointer-coarse:[--gate-row-gap:--spacing(2)]"
			data-slot="form-gate-list"
		>
			<!--
				Every item is preceded by a real space text node. A whitespace-only
				text node inside a flex container makes no box, so the layout is
				the flex gap alone; but copy, textContent and assistive technology
				get the sentence as written: "Noch 3 offen · Kund:in, Betrag und
				Datum". The joining word and the commas are read (only the divider
				mark is decorative).
			--><span class="pointer-events-auto whitespace-nowrap tabular-nums" data-slot="form-gate-count"
				>{m.gateCount(gaps.length)}</span
			>{SPACE}<span aria-hidden="true" class="pointer-events-auto text-ink-500" data-slot="form-gate-divider"
				>{m.gateDivider}</span
			>{#each items as item, k (k)}{SPACE}{#if 'word' in item}<span
						class="pointer-events-auto font-medium"
						data-slot="form-gate-word">{item.word}</span
					>{:else}<span class="pointer-events-none max-w-full min-w-0 font-medium [overflow-wrap:anywhere] hyphens-auto"
						><button
							type="button"
							data-slot="form-gate-gap"
							class={GATE_GAP_CLASS}
							onclick={() => jump(item.index)}>{item.name}</button
						>{#if item.tail}<span class="pointer-events-auto" data-slot="form-gate-tail">{item.tail}</span>{/if}</span
					>{/if}{/each}
		</span>
	{:else}
		{shown}
	{/if}
</div>
