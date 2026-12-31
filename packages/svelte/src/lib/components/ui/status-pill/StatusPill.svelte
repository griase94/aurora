<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { StatusTone as DomainStatusTone } from '../../../styles/tone.js';
	import { OpenRing, toneStyle, type Tone } from '../_shared/tone.js';
	import StatusSign from '../_shared/StatusSign.svelte';

	// Aliased on import and re-exported as an alias: with the plain
	// `import type { StatusTone } … export type { StatusTone };` pair,
	// svelte-eslint-parser reads the re-export as an assignment to the
	// imported binding and `no-import-assign` fires (a false positive that
	// only happens inside `<script module>`, not in a .ts file).
	export type StatusTone = DomainStatusTone;

	/** The whole chip scale, both steps of it: 22 and 28 tall. */
	export type StatusPillSize = 'sm' | 'md';

	/**
	 * What the chip says, which decides how it is drawn:
	 *  - `status`: how a record STANDS. Tinted ground in the tone, a full pill on one line.
	 *  - `classification`: what a record IS (a Sphäre, a category). Neutral
	 *    ground, ink-700 label, an 8px mark in the series colour, the inner
	 *    radius, so it never competes with a status beside it.
	 *  - `identifier`: a Kennung (AUS-2026-0042). Plain `text-id`, no fill: the
	 *    amount next to it outranks it.
	 *  - `count`: a number. Tabular, at least as wide as it is tall.
	 */
	export type StatusPillIntent = 'status' | 'classification' | 'identifier' | 'count';

	/** The leading mark: a dot, an icon (the `icon` snippet, else the tone's own), or nothing. */
	export type StatusPillLeading = 'dot' | 'icon' | 'none';

	/**
	 * Which tones a status chip marks with their icon by default, set in
	 * ONE place.
	 *  - `every` (recommended, shipped): every tone that says something wears
	 *    its own glyph (StatusSign): success the check, critical the cross,
	 *    info the i, warn the triangle, open the four-dash ring; neutral and
	 *    brand go bare. One tone, one mark, in every wrapper.
	 *  - `needs-someone`: only warn and critical carry a glyph and open its
	 *    ring; success and info are bare words (a quieter list).
	 */
	export type StatusPillMarks = 'every' | 'needs-someone';
	export const STATUS_PILL_MARKS: StatusPillMarks = 'every';

	/**
	 * The default leading of a STATUS chip, from the tone alone, so a word in
	 * one tone draws one mark in AuslageStatusChip, ListStatusPill, LockChip
	 * or a bare StatusPill alike (status-kit.test.ts walks every wrapper).
	 * `markTone` is the tone whose mark is drawn: a ledger keeps a settled
	 * word's colour neutral but still shows the check it earned.
	 */
	export function statusLeading(markTone: Tone, marks: StatusPillMarks = STATUS_PILL_MARKS): StatusPillLeading {
		if (markTone === 'neutral' || markTone === 'brand') return 'none';
		if (markTone === 'open') return 'dot';
		if (marks === 'needs-someone' && (markTone === 'success' || markTone === 'info')) return 'none';
		return 'icon';
	}

	export interface StatusPillProps extends HTMLAttributes<HTMLSpanElement> {
		/** Bindable: the chip's root span. */
		ref?: HTMLElement | null;
		/** How the thing stands. `brand` is for counts and tips, never a record's state. */
		tone?: Tone;
		/** `sm` (default, 22 px tall) for lists and tables; `md` (28 px tall) for headers and cards. */
		size?: StatusPillSize;
		/** What the chip says: `status` the state of a record (coloured by `tone`), `classification` a category, `identifier` a record number, `count` a number. */
		intent?: StatusPillIntent;
		/**
		 * The mark before the label: `dot`, `icon` or `none`. Left out, it is the `icon` when one is passed, a classification's `dot`, a status chip's tone mark ({@link statusLeading}: the tone's icon, the ring for open, nothing for neutral) and nothing for an identifier or a count. An `open` mark never goes missing: under `none` it keeps its ring, so open never looks like a neutral chip.
		 */
		leading?: StatusPillLeading;
		/** Leading glyph. Sized by the pill; pass a Lucide icon or an inline svg. Default under `icon`: the tone's own. */
		icon?: Snippet;
		/**
		 * Status only: the tone whose mark is drawn, when it differs from the
		 * colour's (a ledger's “Reimbursed” is neutral, as every settled status, but keeps the
		 * success check). Default: `tone`.
		 */
		markTone?: Tone;
		/**
		 * @deprecated Use `leading="dot"`. Draws a filled dot instead of an icon.
		 */
		dot?: boolean;
		/**
		 * Classification only: the colour of the 8px mark, as a CSS colour
		 * (`var(--sphere-ideeller)`). Defaults to the tone's dot.
		 */
		mark?: string;
		/**
		 * Count only: the solid brand disc that has to be found without looking
		 * for it (the unread count on the tab bar). One per view.
		 */
		solid?: boolean;
		/**
		 * What a label does when its column is narrower than the label (200 %
		 * text, a phone): `wrap` (default) breaks onto a second line inside the
		 * chip, so the word is never lost (WCAG 1.4.4); `truncate` keeps one
		 * line with an ellipsis, for a fixed-width table column only, and then
		 * needs the full text in `title`.
		 */
		overflow?: 'wrap' | 'truncate';
		/** The label. */
		children: Snippet;
	}

	/**
	 * EXACTLY two steps, on the type roles: sm 22 tall with `text-meta`
	 * (12), md 28 tall with `text-body` (13), both weight 500 and tracking 0.
	 * The height is a floor, not left to the line box, so a chip with an icon
	 * and one without stand equally tall in one column, whatever text block
	 * they land in; a label that has to wrap grows the chip instead of being
	 * cut. A count is narrower: 16 and 20 with `text-micro`/600.
	 */
	export const SIZE: Record<StatusPillSize, string> = {
		sm: 'min-h-5.5 gap-1 px-2 py-0.5 text-meta [&_svg]:size-3',
		md: 'min-h-7 gap-1.5 px-2.5 py-0.5 text-body [&_svg]:size-3.5'
	};
	/** What one line leaves of the height floor above and below it, less the border; never under SIZE's 2px. */
	const STATUS_PAD: Record<StatusPillSize, string> = {
		sm: 'py-[max(0.125rem,calc((1.375rem-2px-1.25em)/2))]',
		md: 'py-[max(0.125rem,calc((1.75rem-2px-1.25em)/2))]'
	};
	export const COUNT_SIZE: Record<StatusPillSize, string> = {
		sm: 'h-4 min-w-4 px-1 text-micro',
		md: 'h-5 min-w-5 px-1.5 text-micro'
	};

	/**
	 * Surface and ink per intent. The tone's five parts arrive as `--tone-*`
	 * custom properties from `toneStyle()` (packages/svelte/src/lib/styles/tone.ts), so this
	 * file names no palette and no tone: a theme retunes the tokens, and a new
	 * tone needs no edit here.
	 */
	const INTENT: Record<StatusPillIntent, string> = {
		// 0.875rem (14px): half of md's height, so one line is a full pill at both sizes,
		// and a label that wraps stands in a rounded box, not in an egg. There the
		// mark stays on the first line: both start at the top, the mark as tall as a
		// line (leading-tight), and STATUS_PAD centres one line in the pill's height.
		// Flex, not a grid: in a squeezed table column a grid's label (min-w-0) gives
		// the pill no least width, and its words break letter by letter.
		// The share of the tone's edge is the look axis `data-aurora-status`: none by default.
		status:
			'items-start rounded-(--au-status-pill-radius,0.875rem) border-[color-mix(in_srgb,var(--tone-edge)_var(--au-status-edge,0%),var(--_quiet-edge,transparent))] bg-(--tone-tint) text-(--tone-on-tint) ' +
			'[&>:is([data-slot=status-pill-icon],.status-pill-ring)]:h-[1.25em] [&>[data-slot=status-pill-dot]:not(.status-pill-ring)]:mt-[calc((1.25em-0.375rem)/2)]',
		classification: 'rounded-inner border-(--au-quiet-edge) bg-(--neutral-tint) text-ink-700',
		// text-meta: `text-id` sets no size, so md's text-body would survive;
		// a Kennung is 12/500 at every size.
		identifier: 'rounded-none border-0 bg-transparent px-0 text-meta text-id text-ink-500',
		count: 'justify-center rounded-full border-transparent bg-(--tone-tint) font-semibold text-(--tone-on-tint) tabular-nums'
	};
</script>

<script lang="ts">
	/**
	 * StatusPill — the ONE chip primitive.
	 *
	 * Every chip in the kit renders through it: status pills, the Sphäre
	 * classification chips, the Kennung, counters. A wrapper (LockChip,
	 * ListStatusPill, AuslageStatusChip, CountBadge, Badge) is a state → tone
	 * map and adds no classes of its own, so a chip can no longer be invented
	 * at a callsite, and `tests/unit/status-palette-guard.test.ts` makes sure
	 * one isn't.
	 *
	 * Status is never colour alone: a status chip always carries its label,
	 * and the two greys a colour-blind reader could confuse differ in shape:
	 * an `open` chip always wears a dashed ring (on its way, not there yet), a
	 * neutral one a filled dot or nothing. A label that does not fit its
	 * column wraps inside the chip (`overflow="wrap"`, the default; an
	 * `identifier` never breaks, it is one token); only a
	 * fixed-width table column asks for `truncate`, with the full text in
	 * `title`.
	 */
	let {
		ref = $bindable(null),
		tone = 'neutral',
		size = 'sm',
		intent = 'status',
		leading,
		icon,
		markTone,
		dot = false,
		mark,
		solid = false,
		overflow = 'wrap',
		children,
		class: className,
		style,
		...restProps
	}: StatusPillProps = $props();

	const mt = $derived<Tone>(markTone ?? tone);
	/** An open status mark is a ring, not a disc: the shape is the difference. */
	const ring = $derived(intent === 'status' && mt === 'open');
	const lead = $derived.by<StatusPillLeading>(() => {
		const asked =
			leading ??
			(icon
				? 'icon'
				: dot || intent === 'classification'
					? 'dot'
					: intent === 'status'
						? statusLeading(mt)
						: 'none');
		// An open status never goes bare: without its own icon it keeps the
		// ring, even under `leading="none"`, or it would read as neutral. The
		// ring is ONE glyph (OpenRing) in the dot slot and the icon slot.
		if (ring && !(asked === 'icon' && icon)) return 'dot';
		return asked;
	});
	/** The tone's own glyph when `icon` is asked for without a snippet. */
	const sign = $derived(intent === 'status' && mt !== 'neutral' && mt !== 'brand' && mt !== 'open' ? mt : null);
	const solidCount = $derived(intent === 'count' && solid);
	const toneVars = $derived(toneStyle(tone));
	const markStyle = $derived(mark ? `background: ${mark}` : undefined);
</script>

<span
	bind:this={ref}
	class={cn(
		'inline-flex w-fit max-w-full shrink-0 items-center border align-middle leading-none font-medium tracking-normal whitespace-nowrap',
		intent === 'count' ? COUNT_SIZE[size] : SIZE[size],
		INTENT[intent],
		intent === 'status' && STATUS_PAD[size],
		solidCount && 'border-transparent bg-primary-strong text-primary-foreground',
		className
	)}
	style={[toneVars, style].filter(Boolean).join('; ')}
	data-slot="status-pill"
	data-tone={tone}
	data-size={size}
	data-intent={intent}
	{...restProps}
>
	<!-- No whitespace between the nodes below: a text node of one space is
	     part of the chip's textContent (a count of „ 3"), and screen readers
	     and tests read it. The label is a block with its own line box, so
	     `truncate` can clip (an inline span ignores overflow) and descenders
	     keep their room at leading-tight. -->
	{#if lead === 'icon' && (icon || sign)}<span
			data-slot="status-pill-icon"
			data-mark={icon ? 'custom' : mt}
			class="grid shrink-0 place-items-center"
			aria-hidden="true">{#if icon}{@render icon()}{:else if sign}<StatusSign tone={sign} />{/if}</span
		>{:else if lead === 'dot' && ring}<span
			data-slot="status-pill-dot"
			data-shape="ring"
			data-mark="open"
			class="status-pill-ring grid shrink-0 place-items-center text-(--tone-dot)"
			aria-hidden="true"><OpenRing strokeWidth={2.4} /></span
		>{:else if lead === 'dot'}<span
			data-slot="status-pill-dot"
			class={cn(
				'shrink-0 rounded-full bg-(--tone-dot)',
				intent === 'classification' ? 'size-2' : 'size-1.5'
			)}
			style={markStyle}
			aria-hidden="true"
		></span>{/if}<span
			data-slot="status-pill-label"
			class={cn(
				'block min-w-0 leading-tight',
				// Digits are capitals: centred on their height, not on the line box.
				intent === 'count' && '[text-box:trim-both_cap_alphabetic]',
				overflow === 'truncate'
					? 'truncate'
					: // A Kennung never breaks at its hyphens („INV- / 2026-005"): an identifier is one token.
						intent === 'identifier'
						? 'whitespace-nowrap'
						: 'whitespace-normal [overflow-wrap:break-word] text-balance'
			)}>{@render children()}</span
	>
</span>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora-states {
		/* The open mark is OpenRing at the icon size (SIZE's [&_svg]: 12px at sm,
		   14px at md), so it lines up with the other tones' glyphs in a column of
		   chips. Its circle is Lucide's (r 10) and its 2.4-unit stroke draws
		   1.2 / 1.4px: between the 1px of the i's ring, whose ink the four gaps
		   take away here, and the 1.4 / 1.6px of the bare check and cross, so
		   the ring weighs what they weigh (3.6 outweighed them). An open status
		   always lands in this dot slot, with or without `leading="icon"`.
		   Forced colours paint backgrounds as Canvas, which
		   would blank a dot and leave an empty gutter: draw the marks in the text
		   colour instead. */
		@media (forced-colors: active) {
			[data-slot='status-pill-dot']:not(.status-pill-ring) {
				forced-color-adjust: none;
				background: CanvasText !important;
			}
			.status-pill-ring {
				color: CanvasText;
			}
		}
	}
</style>
