<script lang="ts" module>
	import { lendToastMessages, toastMessages, toastMessagesEn } from "./messages.js";
	import type { ToasterProps as SonnerProps } from "svelte-sonner";
	import { toneVar, type Tone } from "../_shared/tone.js";
	import { applyAlertDurations, TOAST_DURATION } from "./toast-defaults.js";

	// Warning and error toasts default to 12 s (toast-defaults.ts), once, for
	// every call site that imports `toast` from svelte-sonner.
	applyAlertDurations();

	/**
	 * The gap between toasts in a list: 14px, the spacing step 3.5.
	 * svelte-sonner 1.1.1 stacks expanded toasts with a hard-coded 14px
	 * (Toast.svelte, `GAP`) and reads the `gap` prop only for its hover
	 * bridge, so any other value would draw 14 and claim another. Passing
	 * the same number keeps the bridge and the stack in agreement.
	 */
	export const TOAST_GAP = 14;

	/**
	 * What the toast region and the close control are called in English.
	 * svelte-sonner appends its hotkey to the region's name ("… alt+T"), so
	 * the label ends on it: "Notifications, pause with alt+T". The Toaster
	 * reads the toast family of AuroraContext; this constant is its English.
	 *
	 * @deprecated since 0.1, remove in 0.2: use `toastMessagesEn` (or the pack in effect).
	 */
	export const TOASTER_LABELS = {
		containerAriaLabel: toastMessagesEn.region,
		closeButtonAriaLabel: toastMessagesEn.close,
	} as const;

	/**
	 * How several toasts share the corner (feedback family).
	 *  - `deck` (default, today): sonner's collapsed deck; hover fans it out.
	 *  - `responsive`: the deck on a phone, a readable list from 48rem up
	 *    (`expand`), both capped at three visible toasts with the
	 *    {@link TOAST_GAP}.
	 */
	export type ToasterStacking = "deck" | "responsive";

	/** Where `responsive` switches from deck to list. */
	export const TOASTER_WIDE_QUERY = "(min-width: 48rem)";

	/**
	 * The sonner props one stacking mode implies at one width. Pure, so the
	 * mapping is testable without a DOM; the component feeds it a live
	 * MediaQuery. Explicit props on `<Toaster>` still win over these.
	 */
	export function toasterStacking(
		stacking: ToasterStacking,
		wide: boolean,
	): Pick<SonnerProps, "expand" | "visibleToasts" | "gap"> {
		if (stacking === "deck") return {};
		return { expand: wide, visibleToasts: 3, gap: TOAST_GAP };
	}

	/**
	 * How a typed toast is drawn (`TOAST_FACE`). Every face
	 * speaks the core Tone through toneVar(); none uses sonner's own palette.
	 *  - `loud` (the first look shipped): success and info sit
	 *    on the popover with the tone's mark as the icon; warning and error
	 *    take their tone's tint, edge and on-tint ink;
	 *  - `tint` (the shipped look): every typed toast on its
	 *    tone's tint, edge and on-tint ink (main's richColors look, on
	 *    Aurora's tones); a plain toast stays on the popover;
	 *  - `quiet`: every toast on the popover, the tone only in the icon.
	 */
	export type ToastFace = "loud" | "tint" | "quiet";

	/** The shipped toast face, in ONE place. */
	export const TOAST_FACE: ToastFace = "tint";

	/** sonner's toast types and the Tone each one speaks. */
	export const TOAST_TYPE_TONE = {
		success: "success",
		info: "info",
		warning: "warn",
		error: "critical",
	} as const satisfies Record<string, Tone>;

	/**
	 * The custom properties sonner's rich-colour rules read (`--success-bg`,
	 * …), plus the icon mark and the description ink per type, for one face.
	 * Set as the Toaster's inline style, which outranks sonner's per-theme
	 * declarations on the same element. Pure, so a face is testable.
	 */
	export function toastFaceStyle(face: ToastFace): string {
		const parts: string[] = [];
		for (const [type, tone] of Object.entries(TOAST_TYPE_TONE) as [string, Tone][]) {
			const tinted = face === "tint" || (face === "loud" && (tone === "warn" || tone === "critical"));
			parts.push(
				`--${type}-bg: ${tinted ? toneVar(tone, "tint") : "var(--color-popover)"}`,
				`--${type}-border: ${tinted ? toneVar(tone, "edge") : "var(--color-border)"}`,
				`--${type}-text: ${tinted ? toneVar(tone, "onTint") : "var(--color-popover-foreground)"}`,
				`--${type}-mark: ${tinted ? toneVar(tone, "onTint") : toneVar(tone, "dot")}`,
				`--${type}-desc: ${tinted ? toneVar(tone, "onTint") : "var(--ink-500)"}`,
			);
		}
		return parts.join("; ");
	}
</script>

<script lang="ts">
	import type { ToastMessages } from './messages.js';
	import { Toaster as Sonner } from "svelte-sonner";
	import { MediaQuery } from "svelte/reactivity";
	import { onMount } from "svelte";
	import { ensureAnnouncer } from "../../../a11y/announce.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import Loader2Icon from '@lucide/svelte/icons/loader-2';
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import OctagonAlertIcon from '@lucide/svelte/icons/octagon-alert';
	import InfoIcon from '@lucide/svelte/icons/info';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';

	let {
		stacking = "deck",
		clearTabBar = false,
		face = TOAST_FACE,
		richColors = true,
		messages: ownMessages,
		...restProps
	}: SonnerProps & {
		/** How several toasts stack: `deck` a compact stack, `responsive` (a deck on a phone, a readable list from 48rem up). */
		stacking?: ToasterStacking;
		/**
		 * Overrides {@link TOAST_FACE} (the specimens show both).
		 * @studio
		 */
		face?: ToastFace;
		/**
		 * The page has the bottom tab bar below md (the /app shell): toasts
		 * rise above it and above the FAB that overhangs it, instead of landing
		 * behind them. The lift is the shell's `--tabbar-h` plus
		 * `--fab-overhang`; the safe area is added on phones.
		 */
		clearTabBar?: boolean;
		/** Overrides of this instance's words (the toast family). */
		messages?: Partial<ToastMessages>;
	} = $props();

	// Bottom on a phone (sonner spans the width under 600px), bottom-right from
	// there on. With the tab bar, the bottom offset grows by its height and
	// the FAB's overhang while the bar is shown (below md, the bar's own
	// md:hidden; set in the stylesheet below).
	const offset = { bottom: "calc(24px + var(--toaster-inset, 0px))" };
	const mobileOffset = {
		bottom: "calc(16px + var(--toaster-inset, 0px) + env(safe-area-inset-bottom, 0px))",
	};

	// Reactive: rotating a tablet or resizing a window re-decides deck vs list.
	// Created only for `responsive`, so today's deck Toaster asks no media query.
	const wide = $derived(stacking === "responsive" ? new MediaQuery(TOASTER_WIDE_QUERY, false) : null);
	const stackingProps = $derived(toasterStacking(stacking, wide?.current ?? false));
	/*
	 * Keyboard focus inside the corner holds the toasts (WCAG 2.2.1, 2.4.3,
	 * 2.4.11). sonner 1.1.1 pauses its timers and fans the deck out only
	 * while its own `expanded` is set: pointer over the list, or Alt+T. A
	 * toast reached with Tab stayed scaled behind the front one, and its
	 * timer ran on: an undo toast vanished under the focused „Rückgängig"
	 * and focus fell to <body>. So keyboard focus (`:focus-visible`, or the
	 * list itself, which only Alt+T focuses) sets sonner's `expanded` the
	 * way the pointer does, by the list's own mouseenter, and clears it by
	 * its mouseleave when focus leaves or Escape is pressed. A click or tap
	 * that focuses a toast holds nothing, so the deck collapses when the
	 * pointer leaves, as sonner does.
	 *
	 * focusin/focusout bubble from the toasts to the list (sonner's own
	 * onfocus on the list fires only for the list itself).
	 */
	let focusHold = $state(false);
	let list: HTMLOListElement | null = null;
	let returnFocus: HTMLElement | null = null;
	const hold = () => list?.dispatchEvent(new MouseEvent("mouseenter"));
	function release() {
		focusHold = false;
		// A pointer still over the list keeps sonner's own hover hold.
		if (list && !list.matches(":hover")) list.dispatchEvent(new MouseEvent("mouseleave"));
	}
	function handleFocusIn(event: FocusEvent & { currentTarget: EventTarget & HTMLOListElement }) {
		restProps.onfocusin?.(event);
		list = event.currentTarget;
		if (focusHold) return;
		// The list itself (tabindex -1) takes focus only from sonner's Alt+T,
		// which Chromium does not mark :focus-visible (a modifier key).
		const target = event.target;
		const keyboard = target === list || (target instanceof Element && target.matches(":focus-visible"));
		if (!keyboard) return;
		const from = event.relatedTarget;
		returnFocus = from instanceof HTMLElement && !list.contains(from) ? from : null;
		focusHold = true;
		hold();
	}
	function handleFocusOut(event: FocusEvent & { currentTarget: EventTarget & HTMLOListElement }) {
		restProps.onfocusout?.(event);
		const next = event.relatedTarget;
		if (!focusHold || (next instanceof Node && event.currentTarget.contains(next))) return;
		if (next instanceof Node) return release();
		// No new owner: a click on the page, the window losing focus, or the
		// focused toast being unmounted. Decide once the dust settles: focus
		// still in the list (the window came back, or the removal handler
		// below moved it to the next toast) keeps the hold.
		setTimeout(() => {
			if (focusHold && !list?.contains(document.activeElement)) release();
		}, 0);
	}
	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLOListElement }) {
		restProps.onkeydown?.(event);
		// sonner collapses on Escape (its document listener); the hold goes too,
		// until the next keyboard focus inside the list.
		if (event.key === "Escape" && focusHold) release();
	}
	function handleMouseLeave(event: MouseEvent & { currentTarget: EventTarget & HTMLOListElement }) {
		restProps.onmouseleave?.(event);
		// A pointer passing over and leaving clears sonner's `expanded`; while
		// keyboard focus is inside, set it again.
		if (focusHold && event.isTrusted) queueMicrotask(hold);
	}
	/*
	 * When the toast that holds focus goes (closed, undone, swiped), focus
	 * moves to the next toast still shown, else back to where it came from,
	 * instead of falling to <body>. sonner marks a leaving toast
	 * data-removed="true" and unmounts it 200 ms later; a toast leaving the
	 * stack also resets sonner's `expanded` (one toast left), so the hold
	 * is set again.
	 */
	$effect(() => {
		if (!focusHold || !list) return;
		const own = list;
		const observer = new MutationObserver(() => {
			const active = document.activeElement;
			const leaving = active instanceof Element && active.closest('[data-sonner-toast][data-removed="true"]');
			const lost = !active || active === document.body;
			if (leaving || lost) {
				const next = own.querySelector<HTMLElement>('[data-sonner-toast]:not([data-removed="true"])');
				if (next) next.focus({ preventScroll: true });
				else {
					const back = returnFocus?.isConnected ? returnFocus : null;
					focusHold = false;
					back?.focus({ preventScroll: true });
					return;
				}
			}
			hold();
		});
		observer.observe(own, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-removed"] });
		return () => observer.disconnect();
	});
	const expand = $derived(restProps.expand ?? stackingProps.expand ?? false);
	// Sonner marks every toast data-expanded="true" when the list is expanded
	// by default, so the meter cannot read its pause from that flag there.
	// This attribute tells the stylesheet which signal to trust.
	const expandDefault = $derived(expand);

	// The Toaster is mounted once, app-wide, so it creates the shared polite
	// region at startup: readers often skip the first change of a region that
	// was only just inserted, which would lose a session's first announcement.
	onMount(ensureAnnouncer);

	// The colour mode and the words come from AuroraContext: the app names
	// its mode (`provideAurora({ mode })`), so the package needs no mode
	// library of its own; `system` lets the toasts follow the device.
	const aurora = useAurora();
	const t = useMessages(toastMessages, () => ownMessages);
	// Code that raises a toast outside any component (an action's result
	// handler, `undoToast`) speaks with the mounted Toaster's words.
	onMount(() => lendToastMessages(() => t));
</script>

<!-- Every toast can be closed by hand (WCAG 2.2.1): the close button is on
     by default, named from the toast family, with a 24px box and a 44px touch target.
     The wrapper names the toaster for the overlays: an open modal keeps it in
     the accessibility tree and pressable, so a toast's Undo still runs. -->
<div data-slot="toaster" class="contents">
<Sonner
	theme={aurora.mode}
	class="toaster group"
	duration={TOAST_DURATION}
	gap={TOAST_GAP}
	closeButton
	containerAriaLabel={t.region}
	closeButtonAriaLabel={t.close}
	style="--normal-bg: var(--color-popover); --normal-text: var(--color-popover-foreground); --normal-border: var(--color-border); {toastFaceStyle(face)}"
	{richColors}
	data-stacking={stacking}
	data-face={face}
	data-expand-default={expandDefault ? "" : undefined}
	data-clear-tabbar={clearTabBar ? "" : undefined}
	data-focus-hold={focusHold ? "" : undefined}
	{offset}
	{mobileOffset}
	{...stackingProps}
	{...restProps}
	{expand}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onkeydown={handleKeyDown}
	onmouseleave={handleMouseLeave}
>
	<!-- The type icons are the tones' own (toneIcon): the same check, info,
	     triangle and octagon a Callout or a list pill of that tone carries. -->
	{#snippet loadingIcon()}
		<Loader2Icon class="size-4 animate-spin" />
	{/snippet}
	{#snippet successIcon()}
		<CircleCheckIcon class="size-4" />
	{/snippet}
	{#snippet errorIcon()}
		<OctagonAlertIcon class="size-4" />
	{/snippet}
	{#snippet infoIcon()}
		<InfoIcon class="size-4" />
	{/snippet}
	{#snippet warningIcon()}
		<TriangleAlertIcon class="size-4" />
	{/snippet}
</Sonner>
</div>

<style>
	/*
	 * Motion: a toast arrives over --dur-base on the expo ease-out and
	 * leaves on the exit curve over --dur-fast (sonner unmounts 200 ms after
	 * the exit starts, so the exit must be shorter). Sonner's own rule for
	 * reduced motion (`transition: none !important`) still wins.
	 */
	:global([data-sonner-toaster] [data-sonner-toast]) {
		transition:
			transform var(--dur-base) var(--ease-out-expo),
			opacity var(--dur-base) var(--ease-out-expo),
			height var(--dur-base) var(--ease-out-expo),
			box-shadow var(--dur-fast) var(--ease-out);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-removed="true"]) {
		transition-duration: var(--dur-fast);
		transition-timing-function: var(--ease-exit);
	}
	/* The tab bar is shown below md (MobileTabBar is md:hidden): lift the
	   toasts by its height and the FAB's overhang there, so a full-width
	   phone toast clears the FAB too. */
	@media (max-width: 47.99rem) {
		:global([data-sonner-toaster][data-clear-tabbar]) {
			--toaster-inset: calc(var(--tabbar-h) + var(--fab-overhang, 0px));
		}
	}
	/*
	 * The face (toastFaceStyle): the icon carries the tone's mark, the
	 * description the face's quiet ink. (0,5,0) and up, above sonner's
	 * rich-colour and dark-theme description rules (0,4,0).
	 */
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-description]) {
		color: var(--ink-500);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-type="success"] [data-icon]) {
		color: var(--success-mark);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-type="info"] [data-icon]) {
		color: var(--info-mark);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-type="warning"] [data-icon]) {
		color: var(--warning-mark);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-type="error"] [data-icon]) {
		color: var(--error-mark);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="success"] [data-description]) {
		color: var(--success-desc);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="info"] [data-description]) {
		color: var(--info-desc);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="warning"] [data-description]) {
		color: var(--warning-desc);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="error"] [data-description]) {
		color: var(--error-desc);
	}
	/*
	 * A toast is an overlay: it stands on the popover/menu/toast step of the
	 * elevation ladder (--elev-3-drop, which deepens on Nacht), not on
	 * sonner's literal 10 % black drop, which vanished on the Dark popover.
	 * (0,3,0) over sonner's (0,2,0).
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"]) {
		box-shadow: var(--elev-3-drop);
	}
	/*
	 * A toast is a tab stop of its own (sonner gives the li tabindex 0): it
	 * takes the kit's focus ring like its close button and action, not
	 * sonner's 2px rgba(0,0,0,.2) halo (about 1.5:1 in Light, invisible on
	 * the Dark popover). The box-shadow stays the resting drop, so the halo
	 * does not fill the ring's 2px offset as a second, grey ring. (0,4,0)
	 * over sonner's (0,3,0).
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"]:focus-visible) {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		box-shadow: var(--elev-3-drop);
	}
	/*
	 * A narrow toast (a 320 phone) gives its text the width: the action
	 * wraps under the text, at the end of its own row, once the text would
	 * get less than 11rem beside it. „Auslage gelöscht" then reads on one
	 * line instead of in a 100px column. Wider toasts keep one row.
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"]) {
		flex-wrap: wrap;
		row-gap: 8px;
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-content]) {
		flex: 1 1 11rem;
		min-width: 0;
	}
	/*
	 * The action („Rückgängig") is drawn as the kit's ghost Button at sm: 28
	 * tall, the control radius, 13/600 in the toast's own ink, a faint wash of
	 * that ink on hover, the focus-ring outline, and a 44px tap target on a
	 * coarse pointer (the hit-area recipe, motion.css).
	 *
	 * svelte-sonner 1.1.1 marks the action `data-button` and the cancel
	 * `data-button data-cancel`; there is no data-action (a rule that
	 * targets one is dead). Sonner's own [data-button] rules
	 * are (0,3,0); these are (0,5,0) and up, so they win whatever the order.
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-button]:not([data-cancel])) {
		position: relative;
		height: 28px;
		padding-inline: 10px;
		border-radius: var(--radius-control);
		font-size: var(--text-body);
		font-weight: 600;
		color: inherit;
		background: transparent;
		box-shadow: none;
		transition: background-color var(--dur-fast) var(--ease-out);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-button]:not([data-cancel]):hover) {
		background: color-mix(in oklab, currentColor 9%, transparent);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-button]:not([data-cancel]):focus-visible) {
		box-shadow: none;
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	@media (any-pointer: coarse) {
		:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-button]:not([data-cancel])::after) {
			content: "";
			position: absolute;
			left: 50%;
			top: 50%;
			width: max(100%, var(--hit-min, 44px));
			height: max(100%, var(--hit-min, 44px));
			translate: -50% -50%;
		}
	}
	/*
	 * The close button (on for every toast): 24px, on the popover with the
	 * hairline edge, ink-700, the focus-ring outline, and a 44px touch target
	 * on a coarse pointer. sonner seats it on the toast's top-left corner,
	 * a third of it outside the toast, on purpose: there it covers no icon,
	 * no title and no action at any toast height, which no inset spot
	 * inside a 16px padding can promise. (0,4,0) over sonner's (0,3,0).
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-close-button]) {
		width: 24px;
		height: 24px;
		color: var(--ink-700);
		background: var(--color-popover);
		border: 1px solid var(--color-border);
		transition:
			background-color var(--dur-fast) var(--ease-out),
			color var(--dur-fast) var(--ease-out);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-close-button]:hover) {
		color: var(--ink-900);
		background: var(--color-muted);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-close-button]:focus-visible) {
		box-shadow: none;
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-close-button] svg) {
		width: 14px;
		height: 14px;
	}
	@media (any-pointer: coarse) {
		:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-close-button]::after) {
			content: "";
			position: absolute;
			left: 50%;
			top: 50%;
			width: var(--hit-min, 44px);
			height: var(--hit-min, 44px);
			translate: -50% -50%;
		}
	}
	/*
	 * The icon sits on the title's first line, as a Callout's does (sonner
	 * centres it on the whole block, so on two lines it floated between
	 * them): the row aligns to the top and the 16px icon is nudged to the
	 * centre of the 13 × 1.5 title line. The action stays centred on the
	 * block. A plain toast (no type) has no tone and so no icon: its text
	 * starts at the padding, deliberately (sonner.mdx).
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"]) {
		align-items: flex-start;
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-icon]) {
		margin-top: calc((1.5em - 16px) / 2);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-button]) {
		align-self: center;
	}
	/*
	 * The undo meter (undoToast countdown: 'meter'). Painted as a second
	 * background layer of the toast itself: no extra element, no pseudo-element
	 * (sonner already uses both ::before and ::after), clipped by the toast's own
	 * radius for free. (0,4,0) outranks sonner's `[data-sonner-toast]
	 * [data-styled]` background shorthand whatever the stylesheet order.
	 *
	 * Longhands only, and never on a toast that is being swiped out: sonner
	 * plays its swipe-out through the `animation` shorthand, so a shorthand
	 * here tied with it on specificity and won or lost by stylesheet order. Now
	 * the two never meet: on swipe-out this rule stops matching, sonner's
	 * animation runs alone and the meter leaves with the toast instead of
	 * snapping back to full width.
	 */
	:global(
		[data-sonner-toaster] [data-sonner-toast].toast-undo-meter:not([data-swipe-out="true"])
	) {
		background-image: linear-gradient(
			color-mix(in oklch, var(--undo-meter, var(--primary)) 60%, transparent),
			color-mix(in oklch, var(--undo-meter, var(--primary)) 60%, transparent)
		);
		background-repeat: no-repeat;
		background-position: left bottom;
		background-size: 100% 2px;
		animation-name: toast-undo-drain;
		animation-duration: var(--undo-ms, 8000ms);
		animation-timing-function: linear;
		animation-fill-mode: forwards;
	}
	/*
	 * Pause exactly when sonner 1.1.1 pauses its timer, keyed on sonner's own
	 * state: `expanded` (pointer over the stack, the Alt+T hotkey, or
	 * keyboard focus inside it, see focusHold), which each toast mirrors as
	 * data-expanded, and `interacting` (pressed on the stack, `:active`). A
	 * list that is expanded BY DEFAULT marks every toast data-expanded, so
	 * there the meter reads the pointer from `:hover` and keyboard focus
	 * from the list's data-focus-hold instead (Alt+T focuses the list, so
	 * it holds too). The meter never claims more time than the toast has.
	 */
	:global(
		[data-sonner-toaster]:not([data-expand-default]) [data-sonner-toast][data-expanded="true"].toast-undo-meter
	),
	:global([data-sonner-toaster][data-expand-default]:hover [data-sonner-toast].toast-undo-meter),
	:global([data-sonner-toaster][data-focus-hold] [data-sonner-toast].toast-undo-meter),
	:global([data-sonner-toaster]:active [data-sonner-toast].toast-undo-meter) {
		animation-play-state: paused;
	}
	@media (prefers-reduced-motion: reduce) {
		:global(
			[data-sonner-toaster] [data-sonner-toast].toast-undo-meter:not([data-swipe-out="true"])
		) {
			background-image: none;
			animation-name: none;
		}
	}
	@keyframes -global-toast-undo-drain {
		to {
			background-size: 0% 2px;
		}
	}
</style>
