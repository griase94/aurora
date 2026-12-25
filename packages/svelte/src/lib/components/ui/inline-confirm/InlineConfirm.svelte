<script lang="ts" module>
	/**
	 * The three looks of the control, one place: the Handbuch's States rule
	 * prints these constants, so the page cannot drift from the code again.
	 */
	export const INLINE_CONFIRM_LOOK = {
		armed: 'bg-severity-critical text-severity-critical-foreground hover:bg-severity-critical-hover',
		rest: 'text-severity-critical-text hover:bg-severity-critical-tint hover:text-severity-critical-on-tint disabled:text-ink-500 disabled:hover:bg-transparent',
		restOnWarn:
			'text-severity-warn-on-tint underline decoration-1 underline-offset-3 hover:bg-severity-critical-tint hover:text-severity-critical-on-tint hover:no-underline disabled:text-ink-500'
	} as const;
</script>

<script lang="ts">
	import type { ConfirmMessages } from './messages.js';
	import { confirmMessages } from './messages.js';
	import { useMessages } from '../_shared/aurora-context.js';
	/**
	 * InlineConfirm — a two-step "armed" destructive control (`.inline-confirm`).
	 *
	 * First click arms (label swaps to the confirm phrasing, ghost → solid
	 * danger); the second click confirms. Esc or blur disarms — no nested dialog,
	 * no accidental commit. Arming and confirming are two gestures: a double
	 * click, a double tap or a held Enter takes one step, never both.
	 *
	 * Reusable L1 primitive (Storno / Befreiung-Aufheben today; any future inline
	 * destructive action). Danger tone uses the `severity-critical` token family.
	 *
	 * Two opt-in additions (feedback family, C37). Without them the markup is
	 * today's, apart from the touch hit area and the announcer below:
	 *  - `armedTimeout` (ms): the armed state disarms itself after this long,
	 *    and an underline drains across the armed button to show the window.
	 *    The window HOLDS while the pointer rests on the button or keyboard
	 *    focus is visible on it, so nobody who is about to press is timed out
	 *    (WCAG 2.2.1); a touch user who looks away finds it safe again. Under
	 *    reduced motion the underline is hidden and the timeout still applies.
	 *  - `consequence`: one quiet line under the button, shown while armed and
	 *    linked through `aria-describedby`. Where it lives is `consequencePlacement`:
	 *      `reserve` (default) keeps its row from the first paint (the control
	 *        renders inside an `inline-grid` wrapper), so arming never pushes the
	 *        layout down. Costs one line of height at rest; right for forms,
	 *        footers and any row with room below.
	 *      `overlay` reserves nothing: the line is drawn absolutely under the
	 *        button, on the popover surface, over whatever sits below, and only
	 *        while armed. The control keeps its bare size at rest; right for dense
	 *        list rows. The line is at most 32ch wide. Not for a container that
	 *        clips (`overflow: hidden|clip`): the line is drawn inside it and cut.
	 *    `align` (`end` by default) pins the line to the button's end or start
	 *    edge, so it reads with a trailing row action or a leading form action.
	 *    Under `overlay`, arming measures once: if the line would run past the
	 *    viewport on the chosen side and fits on the other, it flips there
	 *    (`data-align` on the wrapper reports the side in use).
	 *  - `reserveArmedWidth`: the control is as wide as the wider of its two
	 *    labels from the first paint (both in one grid cell, the way Button's
	 *    done stack works), so arming never pushes the row sideways. Costs the
	 *    difference at rest; right for a dense row whose title would otherwise
	 *    truncate at the moment of arming.
	 *
	 * Arming is spoken through the shared polite region (`$lib/a11y/announce`),
	 * not a live span inside the focused button, which readers treat unreliably.
	 * The button passes itself as `from`, so inside a modal sheet the message is
	 * spoken from a region inside that sheet.
	 *
	 * Touch: the `hit-area` utility grows the tap target to `--hit-min`
	 * (44px) each way on any coarse pointer; the drawn button is as
	 * tall as a small Button. `--au-inline-confirm-h` and `--au-inline-confirm-pad`
	 * set its height and side padding.
	 */
	let {
		label,
		confirmLabel,
		onConfirm,
		armedTimeout = 0,
		consequence,
		consequencePlacement = 'reserve',
		align = 'end',
		reserveArmedWidth = false,
		disabled = false,
		ground = 'card',
		armed = $bindable(false),
		'data-testid': testId,
		messages: ownMessages,
	}: {
		/** Resting label, e.g. "Stornieren". */
		label: string;
		/** Armed label. Default: the `confirm` family's `armed` ("{label}?" in English). */
		confirmLabel?: string;
		/** Called when the second gesture confirms the action. */
		onConfirm: () => void;
		/** Self-disarm after this many ms while armed. 0 (default) = armed until blur or Esc. */
		armedTimeout?: number;
		/** What confirming will do, shown under the armed button. */
		consequence?: string;
		/** `reserve` keeps the consequence row at rest; `overlay` draws it over what is below, only while armed. */
		consequencePlacement?: 'reserve' | 'overlay';
		/** Which edge of the button the consequence line aligns to. */
		align?: 'start' | 'end';
		/** Size the control to the wider of `label` and the armed label, so arming never changes its width. */
		reserveArmedWidth?: boolean;
		disabled?: boolean;
		/**
		 * What the control sits on. `warn`: inside a warn callout, where the
		 * resting label and the consequence line take the warn tint's on-tint
		 * ink (>= 4.5:1) instead of critical ink and ink-500.
		 */
		ground?: 'card' | 'warn';
		/**
		 * Whether the control is armed, bindable: a parent can disarm it (the
		 * row it acts on changed) or show it armed (a still in the Handbook).
		 */
		armed?: boolean;
		'data-testid'?: string;
		/** Overrides of this instance's words (the confirm family). */
		messages?: Partial<ConfirmMessages>;
	} = $props();
	const t = useMessages(confirmMessages, () => ownMessages);

	import { announce } from '../../../a11y/announce.js';

	let hovering = $state(false);
	let keyboardFocus = $state(false);
	const armedLabel = $derived(confirmLabel ?? t.armed(label));
	const timed = $derived(armed && armedTimeout > 0);
	const held = $derived(timed && (hovering || keyboardFocus));
	const consequenceId = $props.id();

	let buttonEl = $state<HTMLButtonElement | null>(null);
	let lineEl = $state<HTMLElement | null>(null);
	/** Arming found room only on the other side (overlay only). */
	let flipped = $state(false);
	/** The side the line is drawn on: `align`, unless arming flipped it. */
	const usedAlign = $derived(flipped ? (align === 'end' ? 'start' : 'end') : align);

	/** Viewport gutter the overlay keeps clear of (matches the 100vw - 2rem cap). */
	const EDGE_PX = 16;

	// Flip-inline, measured once at arming: the line's own width against the
	// room each side of the button leaves in the viewport. (CSS anchor
	// positioning could do this, but its fallbacks flip against the containing
	// block, which here is the button-sized wrapper, not the viewport.)
	function shouldFlip(): boolean {
		if (consequencePlacement !== 'overlay' || !buttonEl || !lineEl) return false;
		const b = buttonEl.getBoundingClientRect();
		const w = lineEl.offsetWidth;
		const vw = document.documentElement.clientWidth || window.innerWidth;
		const rtl = getComputedStyle(buttonEl).direction === 'rtl';
		// left edge of the line when pinned to each side, in physical px
		const leftIfEnd = rtl ? b.left : b.right - w;
		const leftIfStart = rtl ? b.right - w : b.left;
		const fits = (left: number) => left >= EDGE_PX && left + w <= vw - EDGE_PX;
		const preferred = align === 'end' ? leftIfEnd : leftIfStart;
		const other = align === 'end' ? leftIfStart : leftIfEnd;
		return !fits(preferred) && fits(other);
	}

	/**
	 * Two touch clicks closer than this are one double tap (ms). Safari on iOS
	 * reports both with `detail` 1; every other double click counts them.
	 */
	const DOUBLE_TAP_MS = 500;
	let touched = false;
	let lastClick = Number.NEGATIVE_INFINITY;

	function handleClick(e: MouseEvent) {
		if (disabled) return;
		// The rest of a double click or double tap belongs to the step it made.
		const sinceLast = performance.now() - lastClick;
		lastClick = performance.now();
		if (e.detail > 1 || (touched && sinceLast < DOUBLE_TAP_MS)) return;
		if (!armed) {
			flipped = shouldFlip();
			takeFocus();
			armed = true;
			announce(consequence ? `${armedLabel} ${consequence}` : armedLabel, { from: buttonEl });
			return;
		}
		armed = false;
		onConfirm();
	}

	/**
	 * Safari does not focus a button on click, and blur and Escape reach only
	 * the focused one. A key press has focus already, so focus taken here never
	 * came from the keyboard and does not hold the window. The button's explicit
	 * `tabindex` belongs to this: without it the mouse press of the SECOND click
	 * takes focus off the button in Safari, blur disarms it, and the click arms
	 * again instead of confirming.
	 */
	function takeFocus() {
		if (!buttonEl || document.activeElement === buttonEl) return;
		buttonEl.focus({ preventScroll: true });
		keyboardFocus = false;
	}

	function disarm() {
		armed = false;
	}

	const LABEL_HERE = 'transition-opacity duration-(--dur-fast) ease-out';
	const LABEL_AWAY = 'invisible opacity-0';

	function handleKeydown(e: KeyboardEvent) {
		// A held Enter clicks a button again and again: only the first press counts.
		if (e.key === 'Enter' && e.repeat) return e.preventDefault();
		// Esc disarms without bubbling to a parent dialog's close handler.
		if (e.key === 'Escape' && armed) {
			e.preventDefault();
			e.stopPropagation();
			disarm();
		}
	}

	function handleFocus(e: FocusEvent) {
		// `:focus-visible` is the browser's own verdict on "this came from a
		// keyboard"; engines without it simply never hold the window on focus.
		try {
			keyboardFocus = (e.currentTarget as HTMLElement).matches(':focus-visible');
		} catch {
			keyboardFocus = false;
		}
	}

	// The window: a pausable countdown (setTimeout + remaining time, the way
	// sonner times its toasts). The underline is a CSS animation of the same
	// length that pauses on the same `data-held` flag, so bar and timer agree.
	let remaining = 0;
	$effect(() => {
		if (!timed) return;
		remaining = armedTimeout;
	});
	$effect(() => {
		if (!timed || held) return;
		const started = Date.now();
		const t = setTimeout(disarm, remaining);
		return () => {
			clearTimeout(t);
			remaining = Math.max(0, remaining - (Date.now() - started));
		};
	});
</script>

{#snippet control()}
	<button
		bind:this={buttonEl}
		type="button"
		tabindex="0"
		{disabled}
		data-testid={testId}
		data-armed={armed ? 'true' : undefined}
		data-held={held ? '' : undefined}
		aria-describedby={armed && consequence ? consequenceId : undefined}
		onpointerdown={(e) => (touched = e.pointerType !== 'mouse')}
		onclick={handleClick}
		onblur={() => {
			keyboardFocus = false;
			disarm();
		}}
		onfocus={handleFocus}
		onpointerenter={() => (hovering = true)}
		onpointerleave={() => (hovering = false)}
		onkeydown={handleKeydown}
		style:--confirm-window={timed ? `${armedTimeout}ms` : undefined}
		class="hit-area text-action relative inline-flex min-h-(--au-inline-confirm-h,var(--au-control-h-sm)) items-center gap-1.5 rounded-control px-(--au-inline-confirm-pad,0.75rem) py-1.5 transition-[color,background-color,scale] duration-(--dur-fast) ease-out press-scale focus-visible:focus-ring disabled:cursor-default {armed
			? INLINE_CONFIRM_LOOK.armed
			: ground === 'warn'
				? INLINE_CONFIRM_LOOK.restOnWarn
				: INLINE_CONFIRM_LOOK.rest}"
	>
		{#if reserveArmedWidth}
			<!-- Both labels share one grid cell, so the button is as wide as the
			     wider one at rest and armed. The inactive layer is invisible, which
			     also keeps it out of the accessible name. The label that leaves is
			     gone at once, the one that arrives fades in: two words never overlap. -->
			<span data-slot="inline-confirm-label-stack" class="inline-grid justify-items-center [&>*]:[grid-area:1/1]">
				<span class={armed ? LABEL_AWAY : LABEL_HERE} aria-hidden={armed ? 'true' : undefined}>{label}</span>
				<span class={armed ? LABEL_HERE : LABEL_AWAY} aria-hidden={armed ? undefined : 'true'}>{armedLabel}</span>
			</span>
		{:else}
			<span>{armed ? armedLabel : label}</span>
		{/if}
		{#if timed}
			<span class="confirm-drain" data-slot="inline-confirm-drain" aria-hidden="true"></span>
		{/if}
	</button>
{/snippet}

{#if consequence}
	<span
		class={consequencePlacement === 'overlay'
			? 'relative inline-flex'
			: `inline-grid ${usedAlign === 'start' ? 'justify-items-start' : 'justify-items-end'}`}
		data-slot="inline-confirm"
		data-placement={consequencePlacement}
		data-align={usedAlign}
	>
		{@render control()}
		<span
			bind:this={lineEl}
			id={consequenceId}
			data-slot="inline-confirm-consequence"
			class="consequence text-meta text-balance {usedAlign === 'start' ? 'text-start' : 'text-end'} {consequencePlacement ===
			'overlay'
				? 'absolute top-full z-10 mt-1 w-max rounded-control bg-popover px-2 py-1 text-ink-700 shadow-elev-3 ' +
					(usedAlign === 'start' ? 'start-0' : 'end-0')
				: `mt-1 ${ground === 'warn' ? 'text-severity-warn-on-tint' : 'text-ink-500'}`}"
			data-shown={armed ? '' : undefined}>{consequence}</span
		>
	</span>
{:else}
	{@render control()}
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The draining underline: 2px, inset 8px from the button's sides, on the
		   solid critical fill. */
		.confirm-drain {
			position: absolute;
			inset-inline-start: 8px;
			inset-inline-end: 8px;
			bottom: 4px;
			height: 2px;
			border-radius: 9999px; /* a pill: round caps on a 2px line */
			background: var(
				--confirm-drain,
				color-mix(in oklch, var(--sev-critical-foreground, #fff) 85%, transparent)
			);
			transform-origin: left center;
			animation: confirm-drain var(--confirm-window) linear forwards;
			pointer-events: none;
			transition: background-color var(--dur-fast) var(--ease-out);
		}
		/* Held: the drain pauses and turns from the on-critical white to the
		   critical tint, so the hold reads as a deliberate state, never a fade. */
		[data-held] .confirm-drain {
			animation-play-state: paused;
			background: var(--sev-critical-tint);
		}
		/* A still (the Handbuch, a screenshot): an ancestor with
		   `data-pin-drain` stops the window half-way, so the underline shows what
		   is left without ever running out. */
		:global([data-pin-drain]) .confirm-drain {
			animation-play-state: paused;
			animation-delay: calc(var(--confirm-window) * -0.5);
		}
		:global([dir="rtl"]) .confirm-drain {
			transform-origin: right center;
		}
		@keyframes confirm-drain {
			to {
				transform: scaleX(0);
			}
		}
		/* Reserved at rest (visibility, not display), so arming never reflows the
		   row; `visibility: hidden` also keeps the line out of the accessibility
		   tree until it is true. */
		.consequence {
			visibility: hidden;
			opacity: 0;
			translate: 0 -3px;
			transition:
				opacity var(--dur-fast) var(--ease-out),
				translate var(--dur-base) var(--ease-out),
				visibility 0s linear var(--dur-fast);
		}
		/* 32ch reads as one or two lines, and the line is never wider than the
		   viewport minus its gutters. Its POSITION is the side it is pinned to;
		   under overlay, arming flips that side when only the other one fits. */
		.consequence {
			max-width: min(32ch, calc(100vw - 2rem));
		}
		.consequence[data-shown] {
			visibility: visible;
			opacity: 1;
			translate: 0 0;
			transition-delay: 0s;
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.confirm-drain {
				display: none;
			}
			.consequence {
				translate: none;
				transition: none;
			}
		}
	}
</style>
