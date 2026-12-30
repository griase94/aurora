<!--
	Callout — the ONE inline notice, app-wide.

	A notice in a tone: an icon, a title, a sentence, optional actions. Promoted
	out of `public/`, when the admin side had grown its own
	banner family (LockBanner, StaleYearBanner, SphereOverrideBanner) in four
	radii and three paddings.

	One container, never three nested boxes. The tone arrives as a core
	Tone through `toneStyle()`, and each tone brings its own icon (`toneIcon`:
	info, check, triangle, octagon, the dashed ring for open; none for
	neutral), so a callout is never colour alone and a caller rarely passes an
	icon. Open and neutral share a grey family, so open ALWAYS shows its ring
	(even under `showIcon={false}`) and draws its lilac edge, as the open
	chip does: with a subject icon in its place, the edge still tells them
	apart. One radius at every
	density (`rounded-surface`, 14), flat (`--elev-0`), no coloured side stripe
	and no glow. How the one container is drawn is the prop
	`CALLOUT_CONTAINER`: `tile`, the shipped look, is the
	tone's tint without any edge, the icon on a 32px tile one step deeper and
	centred on the text's first two lines. How an action inside it is drawn is
	`CALLOUT_ACTION`.

	Tones are severity/brand tokens only: brand pink never carries a warning,
	and warn/critical never borrow brand. `crit` and `ok` are
	the deprecated names of `critical` and `success`.
-->
<script lang="ts" module>
	import { CALLOUT_TILE_PLACE, type CalloutTilePlace } from './tile-place.js';
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Tone } from '../_shared/tone.js';

	/** A core Tone, or (deprecated) `crit` / `ok`. */
	export type CalloutTone = Tone | 'crit' | 'ok';

	/**
	 * How the one container is drawn:
	 *  - `tint`: the tone's tint, a bare icon on the first line; warn and
	 *    critical add the 1px tone edge so they stay loud, open its lilac
	 *    edge so it never reads as neutral (the first look shipped);
	 *  - `tile`: the tint without any edge, the icon on a 32px tile one step
	 *    deeper, centred on the text's first two lines (the shipped look);
	 *  - `edge`: the card's own ground with the 1px tone edge and a bare icon.
	 */
	export type CalloutContainer = 'tint' | 'tile' | 'edge';

	/** The shipped container look, in ONE place. */
	export const CALLOUT_CONTAINER: CalloutContainer = 'tile';

	/**
	 * How a secondary or ghost act in the callout's actions row is drawn.
	 * A primary, critical or success act keeps
	 * its own face: it is the one act of the view, not the notice's way on.
	 * Disabled and gated acts keep the Button's own locked face.
	 *  - `tinted` (recommended, shipped): the tone's tile, the same deeper
	 *    step of the tint the icon sits on, no edge, the tone's on-tint ink at
	 *    600; hover lays a faint wash of that ink over it;
	 *  - `ghost`: no ground and no edge until hovered, the on-tint ink at 600;
	 *  - `link`: a text link in the on-tint ink with a trailing arrow, the
	 *    underline on hover;
	 *  - `outline`: the kit's secondary Button unchanged, card ground behind
	 *    the field edge (main, before the pick).
	 */
	export type CalloutAction = 'tinted' | 'ghost' | 'link' | 'outline';

	/** The recommended answer to callout-action, in ONE place. */
	export const CALLOUT_ACTION: CalloutAction = 'tinted';

	export interface CalloutProps
		extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'role'> {
		/** The tone: `info` (default), `success`, `warn` or `critical`; `neutral`, `open` and `brand` for a quieter or branded notice. `crit` and `ok` are legacy names of `critical` and `success`. */
		tone?: CalloutTone;
		/** Bold lead line. Optional when `children` carries the whole body. */
		title?: string;
		/** Optional secondary line under the title. */
		subtitle?: string;
		/**
		 * The glyph. Defaults to the tone's own icon (none for neutral); pass
		 * one to name the subject instead (a lock, a cloud).
		 */
		icon?: Snippet;
		/**
		 * `false` draws no glyph at all, not even the tone's default. Open
		 * ignores it: its ring is what tells it from neutral.
		 */
		showIcon?: boolean;
		/**
		 * Free-form body, for the banners whose text is a sentence with an inline
		 * link or a `<strong>` in the middle of it — those can't be expressed as
		 * title + subtitle without losing the sentence.
		 */
		children?: Snippet;
		/** Optional trailing actions (buttons/links) row. */
		actions?: Snippet;
		/**
		 * One line instead of three: title and subtitle run as one sentence, the
		 * actions stand beside it. For a quiet status the person should
		 * notice but not stop at (a restored draft) — never for warn/critical,
		 * which have to stay loud.
		 */
		compact?: boolean;
		/**
		 * A slim banner: one paragraph with the title as its bold lead-in, a 16px
		 * glyph. For a notice that is ABOUT the control right under it (the
		 * sign-in reason above the e-mail field) — never a second header.
		 */
		slim?: boolean;
		/** Slim only: put the bold lead-in on its own line above the rest. */
		titleBreak?: boolean;
		/** ARIA role — 'status' (polite) by default, 'alert' for warn/critical. */
		role?: 'status' | 'alert' | 'note';
		/**
		 * @deprecated Drop it; every density has one radius now, so a callout
		 * inside the public stage card needs no flag. Accepted and ignored.
		 */
		stage?: boolean;
		/**
		 * Overrides {@link CALLOUT_CONTAINER} (the specimens show both).
		 * @studio
		 */
		container?: CalloutContainer;
		/**
		 * Where the icon stands beside a long text; not in `slim`. `lead`: by
		 * the title. `middle`, the place before, goes in a later minor.
		 * @studio
		 */
		tilePlace?: CalloutTilePlace;
		/**
		 * Overrides {@link CALLOUT_ACTION} (the specimens show every option).
		 * @studio
		 */
		actionStyle?: CalloutAction;
	}

	const LEGACY: Record<string, Tone> = { crit: 'critical', ok: 'success' };
	export const calloutTone = (tone: CalloutTone): Tone => LEGACY[tone] ?? (tone as Tone);

	/**
	 * Fill + edge per tone, as the callout drew them before the role tones: a frozen
	 * copy for apps that still import it. No part of the library reads it: the
	 * callout paints through `toneStyle()` and {@link CALLOUT_CONTAINER}.
	 *
	 * @deprecated Use `toneStyle()`.
	 */
	export const CALLOUT_SHELL: Record<CalloutTone, string> = {
		brand: 'border-brand-edge bg-brand-tint',
		open: 'border-hairline bg-open-tint',
		info: 'border-severity-info-edge bg-severity-info-tint',
		warn: 'border-severity-warn-edge bg-severity-warn-tint',
		critical: 'border-severity-critical-edge bg-severity-critical-tint',
		crit: 'border-severity-critical-edge bg-severity-critical-tint',
		success: 'border-severity-success-edge bg-severity-success-tint',
		ok: 'border-severity-success-edge bg-severity-success-tint',
		neutral: 'border-hairline bg-neutral-tint'
	};

	/**
	 * Icon-tile fill + ink per tone: a frozen copy, as {@link CALLOUT_SHELL}.
	 *
	 * @deprecated Use `toneStyle()`, as for {@link CALLOUT_SHELL}.
	 */
	export const CALLOUT_TILE: Record<CalloutTone, string> = {
		brand: 'bg-brand-tint-hover text-primary-text',
		open: 'bg-neutral-tile text-ink-500',
		info: 'bg-severity-info-tile text-severity-info-text',
		warn: 'bg-severity-warn-tile text-severity-warn-text',
		critical: 'bg-severity-critical-tile text-severity-critical-text',
		crit: 'bg-severity-critical-tile text-severity-critical-text',
		success: 'bg-severity-success-tile text-severity-success-text',
		ok: 'bg-severity-success-tile text-severity-success-text',
		neutral: 'bg-neutral-tile text-ink-500'
	};

	/**
	 * The `tile` container's icon tile (and the `tinted` action's ground): the
	 * tone at alpha, one step deeper than its tint. Brand has no alpha tile
	 * token, and `--brand-tint-hover` is an opaque mix only 2 points deeper
	 * than the 13 % tint in Light (ΔEok 0.01), so on a brand callout the tile
	 * vanished and the tinted action read as ghost. Brand takes the severity
	 * tiles' own rule instead: its tint source at 15 % alpha over the tint
	 * (ΔEok 0.075 Light, 0.061 Dark; info's is 0.065 and 0.085). On it the
	 * Sparkles mark holds 3.7:1 Light and 5.1:1 Dark, the tinted label 6.3:1
	 * and 7.1:1.
	 */
	const TILE: Record<Tone, string> = {
		brand: 'color-mix(in oklab, var(--brand-tint-source) 15%, transparent)',
		open: 'var(--neutral-tile)',
		neutral: 'var(--neutral-tile)',
		info: 'var(--sev-info-tile)',
		success: 'var(--sev-success-tile)',
		warn: 'var(--sev-warn-tile)',
		critical: 'var(--sev-critical-tile)'
	};

	/**
	 * The tones that keep their edge in the `tint` container: the loud ones,
	 * and open, whose tint alone is a near-twin of neutral's.
	 */
	const EDGED = new Set<Tone>(['warn', 'critical', 'open']);

	/** Container per style; the tone parts arrive as --tone-* properties. */
	function shell(container: CalloutContainer, tone: Tone): string {
		if (container === 'edge') return 'border-(--tone-edge) bg-card';
		// A neutral notice is a quiet surface: its edge is the look axis `data-aurora-quiet`'s, none by default.
		if (tone === 'neutral') return 'border-(--au-quiet-edge) bg-(--tone-tint)';
		if (container === 'tile') return 'border-transparent bg-(--tone-tint)';
		return cn('bg-(--tone-tint)', EDGED.has(tone) ? 'border-(--tone-edge)' : 'border-transparent');
	}

	const WORDS = `${HYPHENATE} [overflow-wrap:break-word]`;
	/** The words keep a readable line; the box may be as wide as its place. */
	const MEASURE = 'max-w-[65ch]';
</script>

<script lang="ts">
	import { ALERT_TONES, toneIcon, toneStyle } from '../_shared/tone.js';
	import { BUTTON_FIT_ANY_SIZE } from '../button/fit-any-size.js';
	import { HYPHENATE } from '../_shared/hyphenate.js';

	let {
		tone = 'info',
		title,
		subtitle,
		icon,
		showIcon = true,
		children,
		actions,
		role,
		compact = false,
		slim = false,
		titleBreak = false,
		stage: _stage = false,
		container = CALLOUT_CONTAINER,
		tilePlace = CALLOUT_TILE_PLACE,
		actionStyle = CALLOUT_ACTION,
		class: className,
		style,
		'data-testid': testId = 'callout',
		...restProps
	}: CalloutProps = $props();

	const resolved = $derived(calloutTone(tone));
	const resolvedRole = $derived(role ?? (ALERT_TONES.has(resolved) ? 'alert' : 'status'));
	/** Neutral is quiet: no glyph unless the caller names a subject. */
	const DefaultIcon = $derived(resolved === 'neutral' ? null : toneIcon[resolved]);
	const hasIcon = $derived((showIcon || resolved === 'open') && (!!icon || !!DefaultIcon));
	/** A title alone (no sentence under it) centres on the icon. */
	const oneLine = $derived(!subtitle && !children);
	const tiled = $derived(container === 'tile' && !slim);
	/**
	 * Acts that do not fit on one line fill their lines, so two under each
	 * other show one width; on one line there is nothing left to fill, since
	 * their row is no wider than they are.
	 */
	const fills = $derived(actionStyle === 'tinted' || actionStyle === 'outline');
	/** A bare glyph reads on the tint (on-tint ink) or, edge-only, on the card. */
	const glyphInk = $derived(container === 'edge' ? 'text-(--tone-text)' : 'text-(--tone-on-tint)');
	const toneVars = $derived(`${toneStyle(resolved)}; --callout-tile: ${TILE[resolved]}`);
</script>

{#snippet glyph(size: string)}
	<span
		data-slot="callout-icon"
		class={cn(
			'grid flex-none place-items-center',
			tiled ? 'size-8 rounded-control bg-(--callout-tile) text-(--tone-on-tint)' : glyphInk,
			size
		)}
		aria-hidden="true"
	>
		{#if icon}{@render icon()}{:else if DefaultIcon}<DefaultIcon />{/if}
	</span>
{/snippet}

{#if slim}
	<div
		class={cn(
			'grid grid-cols-[16px_minmax(0,1fr)] items-start gap-x-2.5 rounded-surface border py-2.5 ps-3 pe-3.5 text-start text-body text-ink-700',
			shell(container, resolved),
			!hasIcon && 'grid-cols-1',
			className
		)}
		style={[toneVars, style].filter(Boolean).join('; ')}
		role={resolvedRole}
		data-testid={testId}
		data-tone={resolved}
		data-container={container}
		data-slot="callout"
		data-slim="true"
		{...restProps}
	>
		{#if hasIcon}
			<span class={cn('grid h-[1lh] place-items-center [&_svg]:size-4', glyphInk)} aria-hidden="true">
				{#if icon}{@render icon()}{:else if DefaultIcon}<DefaultIcon />{/if}
			</span>
		{/if}
		<!-- One paragraph: the lead-in and the rest are one sentence pair. -->
		<p class={cn('text-pretty', WORDS, MEASURE)}>
			{#if title}<b class={cn('font-semibold text-ink-900', titleBreak && 'block')}>{title}</b>{/if}
			{#if subtitle}{subtitle}{/if}
			{#if children}{@render children()}{/if}
		</p>
		{#if actions}
			<div
				data-slot="callout-actions"
				data-action-style={actionStyle}
				class={cn('mt-1.5 flex flex-wrap gap-2', fills && 'max-w-full justify-self-start *:grow', BUTTON_FIT_ANY_SIZE, hasIcon && 'col-start-2')}
			>
				{@render actions()}
			</div>
		{/if}
	</div>
{:else if compact}
	<div
		class={cn(
			'flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-surface border py-2 ps-3 pe-2',
			// The glyph and the gap behind it: where the sentence starts.
			hasIcon ? (tiled ? '[--_callout-indent:2.375rem]' : '[--_callout-indent:1.625rem]') : '[--_callout-indent:0rem]',
			shell(container, resolved),
			className
		)}
		style={[toneVars, style].filter(Boolean).join('; ')}
		role={resolvedRole}
		data-testid={testId}
		data-tone={resolved}
		data-container={container}
		data-slot="callout"
		data-compact="true"
		{...restProps}
	>
		<!-- The sentence keeps 10rem, else the actions wrap under it and start on
		     its edge, not on the glyph's: they carry the indent always, and the
		     head gives it back at its own end, so beside the sentence it costs
		     nothing. The factor stands last: Tailwind keeps the underscore of a
		     name only where `var(` begins the term, and makes it a space
		     after `-1*`. The head is no wider than the box, nor than its glyph
		     and the measure (in the sentence's own type size), so in a wide box
		     the actions follow the words instead of the box's far end. -->
		<div
			data-slot="callout-head"
			class="me-[calc(var(--_callout-indent)*-1)] flex max-w-[min(100%,65ch_+_var(--_callout-indent))] text-body min-w-[min(100%,10rem_+_var(--_callout-indent))] flex-1 basis-0 items-center gap-x-2.5"
		>
			{#if hasIcon && tilePlace === 'lead'}
				<!-- Centred on the sentence's first two lines, as in the default density. -->
				<span data-slot="callout-tile-place" class="grid max-h-[2lh] flex-none place-items-center self-stretch text-body">
					{@render glyph(tiled ? 'size-7 [&_svg]:size-4' : '[&_svg]:size-4')}
				</span>
			{:else if hasIcon}
				{@render glyph(tiled ? 'size-7 [&_svg]:size-4' : '[&_svg]:size-4')}
			{/if}
			<p class={cn('min-w-0 flex-1 text-body text-ink-700', WORDS, MEASURE)}>
				{#if title}<b class="font-semibold text-ink-900">{title}</b>{/if}
				{#if subtitle}<span>{subtitle}</span>{/if}
				{#if children}<span>{@render children()}</span>{/if}
			</p>
		</div>
		{#if actions}
			<div
				data-slot="callout-actions"
				data-action-style={actionStyle}
				class={cn('ms-[calc(var(--_callout-indent)_-_var(--_callout-well,0px))] flex max-w-[calc(100%_-_var(--_callout-indent)_+_var(--_callout-well,0px))] flex-none flex-wrap items-center gap-2', fills && '*:grow', BUTTON_FIT_ANY_SIZE)}
			>
				{@render actions()}
			</div>
		{/if}
	</div>
{:else}
	<div
		class={cn('flex flex-col gap-3 rounded-surface border px-4 py-3.5', shell(container, resolved), className)}
		style={[toneVars, style].filter(Boolean).join('; ')}
		role={resolvedRole}
		data-testid={testId}
		data-tone={resolved}
		data-container={container}
		data-slot="callout"
		{...restProps}
	>
		<!-- The head: glyph and text. A tile centres on the text's first two
		     lines, so a long notice starts with it; a bare glyph sits on the first line's
		     centre (a 1lh box), so a title alone centres on it too. The text
		     keeps 10rem beside the glyph, else it wraps under it: at 200 % text on a phone the column beside the glyph
		     held nine letters and „eingereicht" broke as „eingereich / t". -->
		<div
			data-slot="callout-head"
			class={cn('flex flex-wrap gap-3', tiled || oneLine ? 'items-center' : 'items-start')}
		>
			{#if hasIcon && tiled && tilePlace === 'lead'}
				<!-- As tall as the text, but two lines at most: the tile is centred
				     in that, so it moves up without a jump as the text grows. -->
				<span data-slot="callout-tile-place" class="grid max-h-[calc(2lh+0.125rem)] flex-none place-items-center self-stretch text-body">
					{@render glyph('[&_svg]:size-4.5')}
				</span>
			{:else if hasIcon}
				{@render glyph(tiled ? '[&_svg]:size-4.5' : 'h-[1lh] text-body [&_svg]:size-5')}
			{/if}
			<!-- Long German compounds hyphenate rather than push the callout past a
			     phone's edge at 200 % text (at 320). Only words
			     of 12+ letters break, with 5 on each side („Steu-erberatung",
			     „Zah-lung" and „im-mer" hyphenated four lines of six); Safari reads
			     the -webkit pair. -->
			<div
				class={cn(
					'min-w-[min(100%,10rem)] flex-1 basis-0 text-body',
					WORDS,
					MEASURE
				)}
			>
				{#if title}
					<div class="font-semibold text-ink-900 text-pretty">{title}</div>
				{/if}
				{#if subtitle}
					<div class="mt-0.5 text-ink-700 text-pretty">{subtitle}</div>
				{/if}
				{#if children}
					<div class={cn('text-ink-700 text-pretty', title && 'mt-0.5')}>
						{@render children()}
					</div>
				{/if}
			</div>
		</div>
		{#if actions}
			<!-- The actions start under the text, not under the glyph: an
			     indent as wide as the glyph and the same 10rem floor, so this
			     row wraps at exactly the width the head does, and once the
			     text has gone under the glyph the actions follow it to the
			     padding. -->
			<div data-slot="callout-actions" data-action-style={actionStyle} class={cn('flex flex-wrap gap-x-3', BUTTON_FIT_ANY_SIZE)}>
				{#if hasIcon}
					<span data-slot="callout-actions-indent" aria-hidden="true" class={cn('h-0 flex-none', tiled ? 'w-8' : 'w-5')}></span>
				{/if}
				<div class="flex min-w-[min(100%,10rem)] flex-1 basis-0 flex-wrap gap-2">
					{#if fills}
						<div class="flex max-w-full flex-wrap gap-2 *:grow">{@render actions()}</div>
					{:else}
						{@render actions()}
					{/if}
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	/* A composition: the callout restyles the Buttons it hosts, so these rules
	   must beat the Button's own utilities. They sit in `utilities` with
	   selectors far heavier than one class (packages/svelte/src/lib/styles/layers.ts), so a
	   caller's plain utility on such a Button loses as it did before the
	   layers; an important utility (`!bg-…`) still wins. */
	@layer utilities {
		/*
		 * A secondary or ghost act in the actions row, per
		 * `data-action-style` (CALLOUT_ACTION). It outranks the Button's
		 * utilities without `!important`; a disabled or gated act is
		 * left to the Button's own locked face, and the focus ring (an outline)
		 * is never touched. The tone parts arrive from the callout's own style
		 * (`--tone-on-tint`, `--callout-tile`).
		 */
		:global(
			[data-slot='callout-actions']:not([data-action-style='outline'])
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				)
		) {
			border-color: transparent;
			background-color: transparent;
			color: var(--tone-on-tint);
			font-weight: 600;
			box-shadow: none;
			transition:
				background-color var(--dur-fast) var(--ease-out),
				color var(--dur-fast) var(--ease-out);
		}
		/* tinted: the tone's tile, the same deeper step of the tint the icon
		   sits on; hover and press lay a wash of the on-tint ink over it. */
		:global(
			[data-slot='callout-actions'][data-action-style='tinted']
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				)
		) {
			background-color: var(--callout-tile);
			/* The tile is one step deeper than the tint the on-tint ink was
			   measured on, which took that ink under 4.5:1 in Light (info 3.78,
			   success 3.86, warn 4.02, critical 4.41). A third of the way to
			   ink-900 (near-black in Light, near-white in Dark) keeps the tone's
			   hue and clears AA in both modes at rest. */
			color: color-mix(in oklab, var(--tone-on-tint) 62%, var(--ink-900));
		}
		:global(
			[data-slot='callout-actions']:is([data-action-style='tinted'], [data-action-style='ghost'])
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				):hover
		) {
			background-image: linear-gradient(color-mix(in oklab, currentColor 9%, transparent) 0 0);
		}
		:global(
			[data-slot='callout-actions']:is([data-action-style='tinted'], [data-action-style='ghost'])
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				):active
		) {
			/* The one press here: the Button's own layer over this wash would cost the label its contrast. */
			--button-press-mix: 0%;
			background-image: linear-gradient(color-mix(in oklab, currentColor 14%, transparent) 0 0);
		}
		/* Under a wash every label goes one step further towards ink-900: a ghost
		   label, on the tint itself, to the ink `tinted` has at rest, and
		   `tinted`, on the deeper tile, past the middle. Both hold 4.5:1 there. */
		:global(
			[data-slot='callout-actions'][data-action-style='ghost']
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				):is(:hover, :active)
		) {
			color: color-mix(in oklab, var(--tone-on-tint) 62%, var(--ink-900));
		}
		:global(
			[data-slot='callout-actions'][data-action-style='tinted']
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				):is(:hover, :active)
		) {
			color: color-mix(in oklab, var(--tone-on-tint) 40%, var(--ink-900));
		}
		/* ghost: at rest the first label stands on the text's edge, and its
		   invisible well reaches out by the button's padding and border. The
		   row moves, not the button, so a second line of actions lines up with
		   the first. The row's floor grows by the same amount, so it
		   still wraps where the head does. A locked secondary act has its own
		   box back, so its row stays. In a callout without a glyph the well ends
		   at the callout's own edge. */
		:global(
			:is(
					[data-slot='callout-actions'][data-action-style='ghost'] > div,
					[data-slim] > [data-slot='callout-actions'][data-action-style='ghost']
				):has(
					> [data-slot='button'][data-button-size='sm']:first-child:is(
							[data-variant='ghost'],
							[data-variant='secondary']:not(:disabled, [aria-disabled='true'], [data-gate])
						)
				)
		) {
			--_callout-well: calc(0.75rem + 1px);
			margin-inline-start: calc(-1 * var(--_callout-well));
			min-inline-size: min(100%, 10rem + var(--_callout-well));
		}
		:global(
			:is(
					[data-slot='callout-actions'][data-action-style='ghost'] > div,
					[data-slim] > [data-slot='callout-actions'][data-action-style='ghost']
				):has(
					> [data-slot='button'][data-button-size='md']:first-child:is(
							[data-variant='ghost'],
							[data-variant='secondary']:not(:disabled, [aria-disabled='true'], [data-gate])
						)
				)
		) {
			--_callout-well: calc(1rem + 1px);
			margin-inline-start: calc(-1 * var(--_callout-well));
			min-inline-size: min(100%, 10rem + var(--_callout-well));
		}
		/* The same in a compact callout, whose row takes the well off its indent. */
		:global(
			[data-compact] > [data-slot='callout-actions'][data-action-style='ghost']:has(
					> [data-slot='button']:first-child:is(
							[data-variant='ghost'],
							[data-variant='secondary']:not(:disabled, [aria-disabled='true'], [data-gate])
						)
				)
		) {
			--_callout-well: calc(0.75rem + 1px);
		}
		:global(
			[data-compact] > [data-slot='callout-actions'][data-action-style='ghost']:has(
					> [data-slot='button'][data-button-size='md']:first-child
				)
		) {
			--_callout-well: calc(1rem + 1px);
		}
		/* link: no box at all; the label in the on-tint ink with a trailing
		   arrow (Lucide's arrow-right, drawn through a mask in currentColor).
		   The arrow is the button's ::before, put last by `order`: ::after is
		   the coarse-pointer hit area. A done moment takes ::before too, and
		   this rule leaves it alone; the Button's press layer is a ::before as
		   well, so its place, layer and corner are set back here. */
		:global(
			[data-slot='callout-actions'][data-action-style='link']
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				)
		) {
			padding-inline: 0;
			gap: 0.25rem;
			text-align: start;
			text-decoration-line: none;
			text-underline-offset: 0.25em;
			text-decoration-thickness: 1px;
		}
		:global(
			[data-slot='callout-actions'][data-action-style='link']
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate]
				):is(:hover, :active)
		) {
			text-decoration-line: underline;
		}
		:global(
			[data-slot='callout-actions'][data-action-style='link']
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate],
					[data-done],
					[data-charge-pop]
				)::before
		) {
			content: '';
			position: static;
			z-index: auto;
			border-radius: 0;
			order: 1;
			flex: none;
			width: 1rem;
			height: 1rem;
			background-color: currentColor;
			mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12h14'/%3E%3Cpath d='m12 5 7 7-7 7'/%3E%3C/svg%3E")
				center / contain no-repeat;
			scale: var(--_callout-dir, 1) 1;
			transition: translate var(--dur-fast) var(--ease-out);
		}
		:global(
			[data-slot='callout-actions'][data-action-style='link']
				[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
					:disabled,
					[aria-disabled='true'],
					[data-gate],
					[data-done],
					[data-charge-pop]
				):is(:hover, :active)::before
		) {
			translate: calc(var(--_callout-dir, 1) * 0.125rem) 0;
		}
		/* Right to left the arrow and its travel point the other way. */
		:global([dir='rtl'] [data-slot='callout-actions']) {
			--_callout-dir: -1;
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			:global(
				[data-slot='callout-actions'][data-action-style='link']
					[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost']):not(
						:disabled,
						[aria-disabled='true'],
						[data-gate],
						[data-done],
						[data-charge-pop]
					):is(:hover, :active)::before
			) {
				translate: none;
			}
		}
		/* Forced colours paint the system's ButtonText on ButtonFace for every
		   act: the tile and the transparent grounds drop, so each act keeps a
		   visible box (the link keeps its underline instead). */
		@media (forced-colors: active) {
			:global(
				[data-slot='callout-actions']:not([data-action-style='outline'], [data-action-style='link'])
					[data-slot='button']:is([data-variant='secondary'], [data-variant='ghost'])
			) {
				border-color: ButtonText;
			}
			:global([data-slot='callout-actions'][data-action-style='link'] [data-slot='button']) {
				text-decoration-line: underline;
			}
		}
	}
</style>
