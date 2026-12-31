<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { ToastMessages } from "./messages.js";
	import { toneVar } from "../_shared/tone.js";
	import { TOAST_SHORT_MS } from "./timing.js";
	import type { ToastFace } from "./face.js";
	import { TOAST_EDGE, type ToasterAnchor } from "./place.js";
	import type { ToastTone } from "./toast.js";

	/** Where the stack sits: a logical corner, mapped by the writing direction. */
	export type ToasterPosition = "bottom-end" | "bottom-center" | "top-end" | "top-center";

	/**
	 * How several toasts share the corner.
	 *  - `deck` (default): a collapsed deck; hover or keyboard focus fans it out.
	 *  - `responsive`: the deck in a compact box, a readable list otherwise.
	 */
	export type ToasterStacking = "deck" | "responsive";

	export type ToasterProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">, HTMLDivElement> & {
		/**
		 * The window's edge the stack stands at, logical, at every width:
		 * `bottom-end`, `bottom-center`, `top-end` or `top-center`. Unset, the
		 * width decides: `bottom-end`, and `top-end` from a 2240px window where the
		 * page leaves that corner free. A compact box always uses the bottom
		 * centre, full width.
		 */
		position?: ToasterPosition;
		/**
		 * The placement before `position` followed the window's width: `page` stands
		 * an end corner beside the page column on a window much wider than the
		 * page, `window` keeps `bottom-end` at every width.
		 * @deprecated Drop it for the default, or name a `position`. The place beside the page has no replacement.
		 */
		anchor?: ToasterAnchor;
		/** `deck` (collapsed, hover or focus fans out) or `responsive` (deck when compact, list otherwise). */
		stacking?: ToasterStacking;
		/** Toasts visible at once; extras wait behind them. Default 3. */
		limit?: number;
		/**
		 * How a toast is drawn: `panel` (the tone in a panel at the start),
		 * `tint` (the whole toast on its tone's tint) or `quiet` (the tone only
		 * in the icon). Unset, the context's `toastFace` applies, else `panel`.
		 */
		face?: ToastFace;
		/** Overrides of this instance's words (the toast family). */
		messages?: Partial<ToastMessages>;
	};

	/**
	 * The gap between toasts in a list: 14px. svelte-sonner 1.1.1 stacks
	 * expanded toasts with a hard-coded 14px and reads the `gap` prop only for
	 * its hover bridge, so passing the same number keeps the two in agreement.
	 */
	export const TOAST_GAP = 14;

	/** The typed tones and the svelte-sonner type each one is drawn as. */
	export const TOAST_TYPE_TONE = {
		success: "success",
		info: "info",
		warning: "warn",
		error: "critical",
	} as const satisfies Record<string, Exclude<ToastTone, "neutral">>;

	/**
	 * The custom properties sonner's rich-colour rules read (`--success-bg`,
	 * …), plus the icon tile and mark and the description ink per type, for
	 * one face. Every face speaks the core Tone through toneVar(); none uses
	 * sonner's own palette. Pure, so a face is testable: feedback-tokens.test.ts
	 * holds title and description at 4.5:1 and the icon at 3:1 in every face.
	 */
	export function toastFaceStyle(face: ToastFace): string {
		const parts: string[] = [];
		for (const [type, tone] of Object.entries(TOAST_TYPE_TONE)) {
			const tinted = face === "tint";
			parts.push(
				`--${type}-bg: ${tinted ? toneVar(tone, "tint") : "var(--au-surface-overlay)"}`,
				`--${type}-border: ${tinted ? toneVar(tone, "edge") : "var(--au-edge)"}`,
				`--${type}-text: ${tinted ? toneVar(tone, "onTint") : "var(--au-ink-1)"}`,
				`--${type}-mark: ${toneVar(tone, "onTint")}`,
				`--${type}-tile: var(--sev-${tone}-tile)`,
				`--${type}-desc: ${face === "quiet" ? "var(--ink-700)" : toneVar(tone, "onTint")}`,
			);
		}
		return parts.join("; ");
	}

	/** The svelte-sonner corner of a logical position in a writing direction. */
	export function physicalPosition(
		position: ToasterPosition,
		dir: "ltr" | "rtl",
	): "bottom-right" | "bottom-left" | "bottom-center" | "top-right" | "top-left" | "top-center" {
		if (position === "bottom-center" || position === "top-center") return position;
		const [y] = position.split("-") as ["bottom" | "top"];
		return `${y}-${dir === "rtl" ? "left" : "right"}`;
	}

	/**
	 * The bottom offset of the stack: the safe area (at least 1rem), the
	 * app's `--au-toast-inset` (default: the shell's bottom inset, which
	 * AppShell publishes, a docked SelectionBar, or a StickyActionBar or
	 * sticky FormFooter pinned at the window's foot, whichever is tallest),
	 * and the on-screen keyboard on a coarse pointer. A bar's height holds the
	 * safe area already, so above it the stack keeps 1rem and no more.
	 * The old `--toaster-inset` is still read between the two, deprecated
	 * until a cleanup release.
	 */
	export const TOAST_BOTTOM_OFFSET =
		"calc(max(env(safe-area-inset-bottom, 0px), 1rem) + var(--au-toast-inset, var(--toaster-inset, max(var(--au-app-shell-inset-bottom, 0px), max(var(--au-selection-bar-dock-h, 0px), var(--au-pinned-foot-h, 0px)) + 1rem - max(env(safe-area-inset-bottom, 0px), 1rem)))) + var(--_au-toast-kb, 0px))";

	/**
	 * The top offset of a stack at the top: svelte-sonner's own distance, under
	 * the bar and the banners AppShell publishes the height of. An app with a
	 * top bar of its own sets `--au-toast-inset-top` to that height.
	 */
	export const TOAST_TOP_OFFSET = `calc(max(env(safe-area-inset-top, 0px), var(--au-toast-inset-top, var(--_au-toast-bar, 0px))) + ${TOAST_EDGE}px)`;

	/** The default lifetime the Toaster hands svelte-sonner (a toast sets its own). */
	export const TOASTER_DURATION = TOAST_SHORT_MS;

	/** The one Toaster that draws toasts in this document. */
	let owner: symbol | null = null;

	/** Claim the document's toasts; false (and a dev warning) when another Toaster has them. */
	export function claimToaster(me: symbol): boolean {
		if (typeof window === "undefined") return true;
		if (owner && owner !== me) return false;
		owner = me;
		return true;
	}

	/** Give the document's toasts back on unmount. */
	export function releaseToaster(me: symbol): void {
		if (owner === me) owner = null;
	}

	/**
	 * What the deprecated `clearTabBar` maps to: the toast inset becomes the
	 * app's tab-bar height (and its action button's overhang) where the app
	 * still sets that property, else the default inset (a no-op).
	 */
	export const CLEAR_TAB_BAR_INSET =
		"--au-toast-inset: calc(var(--tabbar-h, var(--au-app-shell-inset-bottom, 0px)) + var(--fab-overhang, 0px))";

	/** The dev warning the deprecated `clearTabBar` logs. */
	export const CLEAR_TAB_BAR_WARNING =
		"Aurora: Toaster `clearTabBar` is deprecated: set `--au-toast-inset` instead (AppShell publishes its bottom inset as the default).";

	let clearTabBarWarned = false;

	/** The dev warning a second Toaster logs. */
	export const SECOND_TOASTER_WARNING =
		"Aurora: a second <Toaster> renders nothing. Mount one Toaster in the root layout; every toast of the document shows there.";
</script>

<!--
@component
The stack that draws every toast of the document. Mount it once, in the root
layout; raise toasts with `toast()` and `undoToast()` from
`@aurora/svelte/toast`. Bottom centre and full width in a compact box,
at the bottom end otherwise, and at the top end from a 2240px window where the
page leaves that corner free; `position` names one corner for every width. The
top offset clears AppShell's top bar (`--au-toast-inset-top`), the bottom one reads
`--au-toast-inset`, which defaults to what stands at the window's foot (the
shell's bottom inset, a SelectionBar's dock, a StickyActionBar or a sticky
FormFooter), plus the on-screen keyboard on a coarse pointer.
-->
<script lang="ts">
	import { Toaster as Sonner, toast as sonner } from "svelte-sonner";
	import { onMount, untrack } from "svelte";
	import { DEV } from "esm-env";
	import { ensureAnnouncer } from "../../../a11y/announce.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { overlayPresentation } from "../overlay/presentation.svelte.js";
	import { aboveKeyboard } from "../sticky-action-bar/edges.js";
	import { cn } from "../../../utils.js";
	import { toastMessages } from "./messages.js";
	import { lendToastMessages } from "./words.svelte.js";
	import { lendToastLifetimes } from "./lifetime.js";
	import { TOAST_FACE } from "./face.js";
	import { followColumn, holdWideCorner } from "./place.js";
	import { followModal, type ModalRoom } from "./modal-room.js";
	import { followMenus } from "./menu-room.js";
	import { speakInModal } from "./modal-speech.js";
	import { followWidth } from "./remeasure.js";
	import { attachToaster, markClosePress } from "./toast.js";
	import Loader2Icon from "@lucide/svelte/icons/loader-2";
	import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
	import OctagonAlertIcon from "@lucide/svelte/icons/octagon-alert";
	import InfoIcon from "@lucide/svelte/icons/info";
	import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";

	let {
		ref = $bindable(null),
		class: className,
		position: named,
		anchor,
		stacking = "deck",
		limit = 3,
		messages: ownMessages,
		face: ownFace,
		specimen = false,
		clearTabBar = false,
		...restProps
	}: ToasterProps & {
		/**
		 * A docs specimen: draws in its frame beside the page's Toaster,
		 * every toast expanded, and claims nothing.
		 * @studio
		 */
		specimen?: boolean;
		/**
		 * Deprecated alias, still mapped: in a compact box the toast inset
		 * becomes the app's `--tabbar-h` plus `--fab-overhang` where the app
		 * sets them, else nothing changes. Set `--au-toast-inset` instead.
		 * @deprecated Set `--au-toast-inset`.
		 */
		clearTabBar?: boolean;
	} = $props();

	if (DEV) {
		$effect(() => {
			if (!clearTabBar || clearTabBarWarned) return;
			clearTabBarWarned = true;
			console.warn(CLEAR_TAB_BAR_WARNING);
		});
	}

	// The colour mode, the words, the face and the toast lifetimes come from AuroraContext.
	const aurora = useAurora();
	const face = $derived(ownFace ?? aurora.toastFace ?? TOAST_FACE);

	// One Toaster per document draws the toasts; a second warns and renders
	// nothing. Decided once, at init, so the second never flashes.
	const me = Symbol("toaster");
	const active = untrack(() => specimen) || claimToaster(me);
	if (!active && DEV) console.warn(SECOND_TOASTER_WARNING);
	onMount(() => () => releaseToaster(me));

	// The phone switch is the overlay family's, computed once (never a
	// viewport query of its own).
	const presentation = overlayPresentation();
	const compact = $derived(presentation.compact);

	// The writing direction of the place the Toaster stands in, read at
	// mount (svelte-sonner reads the document's, which a dir="rtl" frame
	// would not change).
	let dir = $state<"ltr" | "rtl">("ltr");
	onMount(() => {
		const from = ref?.closest("[dir]")?.getAttribute("dir");
		dir = from === "rtl" ? "rtl" : "ltr";
	});

	// Without a corner of the app's, the window's width chooses it, when the
	// first toast comes and before the list is drawn. The last answer stays, so
	// a toast leaves from where it stood.
	const showing = $derived(sonner.getActiveToasts().length > 0);
	const byWidth = $derived(active && !specimen && !compact && !named && !anchor);
	let cornerFree = $state(false);
	$effect.pre(() => {
		if (!byWidth || !showing) return;
		return holdWideCorner(dir, (free) => {
			// The list goes: what held its toasts open goes with it.
			if (untrack(() => cornerFree) && !free) letGo();
			cornerFree = free;
		});
	});
	const position = $derived<ToasterPosition>(named ?? (byWidth && cornerFree ? "top-end" : "bottom-end"));

	const corner = $derived(physicalPosition(compact && !specimen ? "bottom-center" : position, dir));
	const expand = $derived(specimen || (stacking === "responsive" && !compact));

	// The deprecated anchor="page": beside the page column. The last inset
	// stays, so a toast leaves from where it stood.
	const besideThePage = $derived(
		active && !specimen && !compact && anchor === "page" && position.endsWith("-end"),
	);
	let endInset = $state<number | null>(null);
	$effect(() => {
		if (besideThePage && showing) return followColumn(dir, (inset) => (endInset = inset));
	});
	// Clear of an open modal: on top of a docked one, beside a sheet at the same
	// side, else above its footer. Before the list is drawn, so a new toast does
	// not travel from the place it would have had without the modal.
	let room = $state<ModalRoom | null>(null);
	$effect.pre(() => {
		if (!active || specimen || !showing || !ref) return;
		const place = {
			compact,
			end: position.endsWith("-end"),
			top: !compact && position.startsWith("top"),
			inset: (besideThePage ? endInset : null) ?? TOAST_EDGE,
		};
		return followModal(ref, place, (next) => (room = next));
	});
	// Beside a sheet, or beside the page.
	const ownEnd = $derived(room?.end || (besideThePage && endInset !== null ? endInset : 0));
	// Clear of a menu that opens in the stack's own corner at the top.
	let menuEnd = $state(0);
	const atTopEnd = $derived(active && !specimen && !compact && position === "top-end");
	$effect(() => {
		if (atTopEnd && showing && ref) return followMenus(ref, dir, ownEnd || TOAST_EDGE, (next) => (menuEnd = next));
	});
	const end = $derived((atTopEnd && menuEnd) || ownEnd);
	const offset = $derived({
		top: TOAST_TOP_OFFSET,
		bottom: room?.bottom ? `calc(${room.bottom}px + 1rem + var(--_au-toast-kb, 0px))` : TOAST_BOTTOM_OFFSET,
		...(end ? { [dir === "rtl" ? "left" : "right"]: `${end}px` } : {}),
	});
	// A new width wraps the toasts anew: their gaps follow.
	$effect(() => {
		// Another corner is another list.
		void corner;
		if (active && showing && ref) return followWidth(ref);
	});
	// Heard over an open modal, once.
	$effect(() => {
		if (active && !specimen && ref) return speakInModal(ref);
	});
	// The old tab bar showed in a compact box only.
	const style = $derived(
		clearTabBar && compact ? [CLEAR_TAB_BAR_INSET, restProps.style].filter(Boolean).join("; ") : restProps.style,
	);

	/*
	 * Keyboard focus inside the stack holds the toasts (WCAG 2.2.1, 2.4.3,
	 * 2.4.11). sonner 1.1.1 pauses its timers and fans the deck out only
	 * while its own `expanded` is set: pointer over the list, or Alt+T. So
	 * keyboard focus (`:focus-visible`, or the list itself, which only Alt+T
	 * focuses) sets sonner's `expanded` the way the pointer does, by the
	 * list's own mouseenter, and clears it by its mouseleave when focus
	 * leaves or Escape is pressed. A click or tap that focuses a toast holds
	 * nothing, so the deck collapses when the pointer leaves, as sonner does.
	 */
	let focusHold = $state(false);
	let list: HTMLOListElement | null = null;
	let returnFocus: HTMLElement | null = null;
	const hold = () => list?.dispatchEvent(new MouseEvent("mouseenter"));
	function letGo() {
		focusHold = false;
		ref?.querySelector("[data-sonner-toaster]")?.dispatchEvent(new MouseEvent("mouseleave"));
	}
	function release() {
		focusHold = false;
		// A pointer still over the list keeps sonner's own hover hold.
		if (list && !list.matches(":hover")) list.dispatchEvent(new MouseEvent("mouseleave"));
	}
	function handleFocusIn(event: FocusEvent & { currentTarget: EventTarget & HTMLOListElement }) {
		list = event.currentTarget;
		if (focusHold) return;
		const target = event.target;
		const keyboard = target === list || (target instanceof Element && target.matches(":focus-visible"));
		if (!keyboard) return;
		const from = event.relatedTarget;
		returnFocus = from instanceof HTMLElement && !list.contains(from) ? from : null;
		focusHold = true;
		hold();
	}
	function handleFocusOut(event: FocusEvent & { currentTarget: EventTarget & HTMLOListElement }) {
		const next = event.relatedTarget;
		if (!focusHold || (next instanceof Node && event.currentTarget.contains(next))) return;
		if (next instanceof Node) return release();
		// No new owner: a click on the page, the window losing focus, or the
		// focused toast being unmounted. Decide once the dust settles.
		setTimeout(() => {
			if (focusHold && !list?.contains(document.activeElement)) release();
		}, 0);
	}
	function handleKeyDown(event: KeyboardEvent) {
		// sonner collapses on Escape (its document listener); the hold goes too.
		if (event.key === "Escape" && focusHold) release();
	}
	function handleMouseLeave(event: MouseEvent) {
		// A pointer passing over and leaving clears sonner's `expanded`; while
		// keyboard focus is inside, set it again.
		if (focusHold && event.isTrusted) queueMicrotask(hold);
	}
	/*
	 * When the toast that holds focus goes (closed, undone, swiped), focus
	 * moves to the next toast still shown, else back to where it came from,
	 * instead of falling to <body>. sonner marks a leaving toast
	 * data-removed="true" and unmounts it 200 ms later.
	 */
	$effect(() => {
		if (!focusHold || !list) return;
		const own = list;
		const observer = new MutationObserver(() => {
			const activeEl = document.activeElement;
			const leaving = activeEl instanceof Element && activeEl.closest('[data-sonner-toast][data-removed="true"]');
			const lost = !activeEl || activeEl === document.body;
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

	// A press on a close button: svelte-sonner reports it like a swipe.
	function handleClickCapture(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		restProps.onclickcapture?.(event);
		if (event.target instanceof Element && event.target.closest("[data-close-button]")) markClosePress();
	}

	// The Toaster creates the shared polite region at startup: readers often
	// skip the first change of a region that was only just inserted.
	onMount(() => {
		if (!active) return;
		ensureAnnouncer();
		// Before the attach, which draws the held toasts with these lifetimes.
		const release = specimen ? undefined : lendToastLifetimes(() => aurora.toastLifetimes);
		// After svelte-sonner's own mount, which clears its list: the toasts
		// raised before any Toaster was mounted are drawn now.
		const detach = attachToaster();
		return () => {
			detach();
			release?.();
		};
	});

	const t = useMessages(toastMessages, () => ownMessages);
	// The facade's toasts resolve their words through the mounted Toaster.
	onMount(() => (active && !specimen ? lendToastMessages(() => t) : undefined));

	// The keyboard's height, written as --kb-inset (read on a coarse pointer only).
	function keyboard(node: HTMLElement) {
		return aboveKeyboard(node);
	}
</script>

<!-- Every toast can be closed by hand (WCAG 2.2.1). The wrapper names the
     toaster for the overlays: an open modal keeps it in the accessibility
     tree and pressable, so a toast's action still runs. -->
<div
	data-aurora-plane={face === "tint" ? undefined : "overlay"}
	{...restProps}
	bind:this={ref}
	data-slot="toaster"
	data-specimen={specimen ? "" : undefined}
	class={cn("contents", className)}
	{style}
	use:keyboard
	onclickcapture={handleClickCapture}
>
	{#if active}
		<Sonner
			theme={aurora.mode}
			class="toaster group"
			position={corner}
			{dir}
			duration={TOASTER_DURATION}
			gap={TOAST_GAP}
			visibleToasts={specimen ? 7 : limit}
			closeButton
			pauseWhenPageIsHidden
			containerAriaLabel={t.region}
			closeButtonAriaLabel={t.close}
			style="--normal-bg: var(--au-surface-overlay); --normal-text: var(--au-ink-1); --normal-border: var(--au-edge); {toastFaceStyle(face)}"
			richColors
			data-stacking={stacking}
			data-face={face}
			data-expand-default={expand ? "" : undefined}
			data-focus-hold={focusHold ? "" : undefined}
			{offset}
			mobileOffset={offset}
			{expand}
			onfocusin={handleFocusIn}
			onfocusout={handleFocusOut}
			onkeydown={handleKeyDown}
			onmouseleave={handleMouseLeave}
		>
			<!-- The tones' own icons (toneIcon), on the tone's tile. -->
			{#snippet loadingIcon()}
				<Loader2Icon class="animate-spin motion-reduce:animate-none" />
			{/snippet}
			{#snippet successIcon()}
				<CircleCheckIcon />
			{/snippet}
			{#snippet errorIcon()}
				<OctagonAlertIcon />
			{/snippet}
			{#snippet infoIcon()}
				<InfoIcon />
			{/snippet}
			{#snippet warningIcon()}
				<TriangleAlertIcon />
			{/snippet}
		</Sonner>
	{/if}
</div>

<style>
	/*
	 * The stack's layer, its typeface and its keyboard lift. The toasts' layer
	 * is the top step of the overlay ladder (--au-toast-layer), not sonner's
	 * literal; sonner also sets the system font on its list, so the page's own
	 * is taken back here. The on-screen keyboard (aboveKeyboard writes
	 * --kb-inset on the wrapper) lifts a bottom stack on a coarse pointer only.
	 */
	:global([data-slot="toaster"] [data-sonner-toaster]) {
		z-index: var(--au-toast-layer, 60);
		font-family: inherit;
	}
	@media (pointer: coarse) {
		:global([data-slot="toaster"]) {
			--_au-toast-kb: var(--kb-inset, 0px);
		}
	}
	/* The bars over the window, read on the root: inside a main that scrolls,
	   AppShell sets its own inset back to 0. */
	:global(:root) {
		--_au-toast-bar: var(--au-app-shell-inset-top, 0px);
	}
	/* svelte-sonner's section is empty, its list is fixed to the window. Out of
	   the flow it takes no gap in a flex row or a grid the Toaster stands in. */
	:global([data-slot="toaster"] > section) {
		position: absolute;
	}
	/* A modal that opens under a toast, or leaves, moves the stack up or
	   aside: it travels with the surface instead of jumping. */
	@media (prefers-reduced-motion: no-preference) {
		:global([data-slot="toaster"] [data-sonner-toaster]) {
			transition: var(--dur-overlay) var(--ease-out-expo);
			transition-property: top, bottom, left, right;
		}
	}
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
	/*
	 * The surface: the surface radius, 16px padding, the elevation step of
	 * every overlay (--elev-3-drop, which deepens in Dark). Room at the
	 * inline end for the inset close X. (0,3,0) and up over sonner's (0,2,0).
	 *
	 * A toast of one line is as tall as that line: the icon's tile and the
	 * action are taller than it and reach into the padding instead
	 * (--_au-toast-pull), so the title stays level with the close X.
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"]) {
		--_au-toast-line: calc(1.5 * var(--text-body));
		--_au-toast-pull: clamp(-8px, (var(--_au-toast-line) - 28px) / 2, 0px);
		border-radius: var(--radius-surface);
		padding: 16px;
		padding-inline-end: calc(16px + 24px + 4px);
		gap: 12px;
		box-shadow: var(--elev-3-drop);
		flex-wrap: wrap;
		/* 8px between the text and an action that drops under it. */
		row-gap: calc(8px - var(--_au-toast-pull));
		align-items: center;
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"]:focus-visible) {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
		box-shadow: var(--elev-3-drop);
	}
	/*
	 * The panel face: the raised surface with no border, its ring inside the
	 * complete elevation step, and the icon as a panel of the tone's tile at
	 * the inline start, one hairline inside the ring. The panel is the icon's
	 * own box, so a waiting deck, which hides its toasts' content, hides it
	 * too. It stands out of the flow: an action that drops under the text
	 * lines up with the text. A neutral toast has a panel only when it brings an
	 * icon of its own; a loading one holds its spinner in a neutral panel.
	 *   --au-toast-panel-size   the panel's width (default 48px; the glyph is
	 *                           24px smaller, at least 16px, so 48 → 24)
	 */
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"]) {
		--_au-toast-panel: var(--au-toast-panel-size, 48px);
		border: 0;
		box-shadow: var(--elev-3);
	}
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"]:focus-visible) {
		box-shadow: var(--elev-3);
	}
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"]:has(> [data-icon])) {
		padding-inline-start: calc(var(--_au-toast-panel) + 14px);
	}
	/*
	 * Title 600 and description 400, both in text-body. The description
	 * reads the face's description ink: on a typed toast the tone's on-tint
	 * ink (4.5:1 on the tint, both themes), on a neutral toast ink-700.
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-content]) {
		flex: 1 1 11rem;
		min-width: 0;
		gap: 2px;
	}
	/* A short text shares its line with the action, on a narrow phone too. A
	   longer one takes the whole width, and the action drops under it. */
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"] [data-content]) {
		flex-basis: auto;
		overflow-wrap: anywhere;
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-title]) {
		font-size: var(--text-body);
		font-weight: 600;
		line-height: 1.5;
		text-wrap: pretty;
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-description]) {
		font-size: var(--text-body);
		font-weight: 400;
		line-height: 1.5;
		color: var(--ink-700);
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
	 * The icon: the tone's glyph on the tone's tile, as a Callout draws it.
	 * Two hooks make the final look one CSS line:
	 *   --au-toast-icon-size   the tile (default 28px; the glyph is 10px
	 *                          smaller, at least 16px, so 28 → 18); level
	 *                          with a title of one line up to 40px
	 *   --au-toast-icon-align  center (default: centred on the toast's
	 *                          content block) or start (on the first line)
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-icon]) {
		--_au-toast-icon: var(--au-toast-icon-size, 28px);
		display: grid;
		place-items: center;
		/* svelte-sonner packs the icon at its box's start. */
		justify-content: center;
		flex: none;
		width: var(--_au-toast-icon);
		height: var(--_au-toast-icon);
		margin: 0;
		margin-block: clamp(-12px, (var(--_au-toast-line) - var(--_au-toast-icon)) / 2, 0px);
		align-self: var(--au-toast-icon-align, center);
		border-radius: var(--radius-control);
		background: var(--neutral-tile);
		color: var(--ink-700);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-icon] > *),
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-icon] svg) {
		width: max(1rem, calc(var(--_au-toast-icon) - 10px));
		height: max(1rem, calc(var(--_au-toast-icon) - 10px));
		margin: 0;
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="success"] [data-icon]) {
		background: var(--success-tile);
		color: var(--success-mark);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="info"] [data-icon]) {
		background: var(--info-tile);
		color: var(--info-mark);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="warning"] [data-icon]) {
		background: var(--warning-tile);
		color: var(--warning-mark);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="error"] [data-icon]) {
		background: var(--error-tile);
		color: var(--error-mark);
	}
	/* The panel face's icon box: 1px in, so the toast's ring runs round it. */
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"] [data-icon]) {
		position: absolute;
		inset-block: 1px;
		inset-inline-start: 1px;
		width: var(--_au-toast-panel);
		height: auto;
		margin-block: 0;
		/* `center` would shrink an out-of-flow box to its glyph. */
		align-self: stretch;
		/* The toast's 16px less the hairline, and less again where the glyph is
		   taller than one line: in the shortest toast it still sits in the middle. */
		--_au-toast-glyph: max(1rem, calc(var(--_au-toast-panel) - 24px));
		padding-block: calc(15px + min(0px, (var(--_au-toast-line) - var(--_au-toast-glyph)) / 2));
		align-items: var(--au-toast-icon-align, center);
		border-radius: 0;
		border-start-start-radius: calc(var(--radius-surface) - 1px);
		border-end-start-radius: calc(var(--radius-surface) - 1px);
		background: var(--neutral-tile);
		/* The panel fades with the toast's text as the deck opens: the overlay
		   duration, next to svelte-sonner's own 400ms. */
		transition:
			opacity var(--dur-overlay),
			background-color var(--dur-fast) var(--ease-out),
			color var(--dur-fast) var(--ease-out);
	}
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"] [data-icon] > *),
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"] [data-icon] svg) {
		width: var(--_au-toast-glyph);
		height: var(--_au-toast-glyph);
	}
	/* The loading face: the spinner in ink-500 on the neutral tile. */
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"][data-type="loading"] [data-icon]) {
		color: var(--ink-500);
	}
	/*
	 * The action: the kit's ghost Button at sm, 28 tall, the control radius,
	 * 600 in the toast's own ink, a wash of that ink on hover (8 %) and press
	 * (12 %, with press-scale), the focus ring, and a 44px target on a coarse
	 * pointer. Drawn by the facade (ToastAction.svelte), before the close X.
	 * On the panel face it rests on a wash of 7 %, one step under hover and
	 * press, so it reads as a button beside plain text.
	 */
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]) {
		position: relative;
		flex: none;
		/* A label longer than the toast wraps inside it. */
		max-width: 100%;
		min-height: 28px;
		height: auto;
		margin-block: var(--_au-toast-pull);
		padding: 4px 10px;
		text-align: start;
		overflow-wrap: anywhere;
		border: 0;
		border-radius: var(--radius-control);
		font: inherit;
		font-size: var(--text-body);
		font-weight: 600;
		line-height: 20px;
		color: inherit;
		background: transparent;
		cursor: pointer;
		transition:
			background-color var(--dur-fast) var(--ease-out),
			scale var(--dur-fast) var(--ease-out);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]:hover) {
		background: color-mix(in oklab, currentColor 8%, transparent);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]:active) {
		background: color-mix(in oklab, currentColor 12%, transparent);
		/* In at once, back on the rule above: press-scale's timing. */
		transition-duration: var(--dur-instant);
	}
	/* On a tinted toast the wash takes the label under 4.5:1 (3.9:1 in Light),
	   so the label goes a step towards ink-900 with it, as a Callout's does. */
	:global([data-sonner-toaster][data-face="tint"] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]:is(:hover, :active)) {
		color: color-mix(in oklab, currentColor 62%, var(--ink-900));
	}
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]) {
		/* Under the text it starts where the text does; sonner's auto margin would
		   push it to the end. Beside the text the growing text holds it there. */
		margin-inline: 0;
		background: color-mix(in oklab, currentColor 7%, transparent);
	}
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]:hover) {
		background: color-mix(in oklab, currentColor 11%, transparent);
	}
	:global([data-sonner-toaster][data-face="panel"] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]:active) {
		background: color-mix(in oklab, currentColor 15%, transparent);
	}
	:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]:focus-visible) {
		box-shadow: none;
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	/*
	 * The close X, inset at the inline end on the title line: 24px drawn,
	 * the glyph in the face's ink at 70 %, hover and press as the action,
	 * the focus ring, and a 44px target on a coarse pointer. Logical sides,
	 * so it sits at the left in RTL. (0,5,0) with data-face: sonner's rules
	 * for a typed toast and for Dark weigh (0,4,0), and a tie would leave the
	 * look to the order of the stylesheets.
	 */
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-close-button]) {
		left: auto;
		right: auto;
		inset-inline-end: 12px;
		top: calc(16px + (var(--_au-toast-line) - 24px) / 2);
		transform: none;
		width: 24px;
		height: 24px;
		border: 0;
		border-radius: var(--radius-control);
		color: color-mix(in oklab, currentColor 70%, transparent);
		background: transparent;
		transition:
			background-color var(--dur-fast) var(--ease-out),
			color var(--dur-fast) var(--ease-out);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-close-button]:hover) {
		color: inherit;
		background: color-mix(in oklab, currentColor 8%, transparent);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-close-button]:active) {
		background: color-mix(in oklab, currentColor 12%, transparent);
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-close-button]:focus-visible) {
		box-shadow: none;
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}
	:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-close-button] svg) {
		width: 14px;
		height: 14px;
	}
	@media (any-pointer: coarse) {
		:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]::after),
		:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-close-button]::after) {
			content: "";
			position: absolute;
			left: 50%;
			top: 50%;
			width: max(100%, var(--hit-min, 44px));
			height: max(100%, var(--hit-min, 44px));
			translate: -50% -50%;
		}
		/* Beside the X stands the action, 8px away. A centred target took the
		   action's last pixels, and a tap there closed the toast and lost the
		   undo. So the X's lies towards the toast's edge, and 4px stay between. */
		:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"] [data-close-button]::after) {
			left: auto;
			inset-inline-start: -4px;
			translate: 0 -50%;
		}
	}
	/* Forced colours: the toast and its action keep an edge, the focus ring stays visible. */
	@media (forced-colors: active) {
		:global([data-sonner-toaster][data-face] [data-sonner-toast][data-styled="true"]) {
			border: 1px solid CanvasText;
		}
		:global([data-sonner-toaster] [data-sonner-toast][data-styled="true"] [data-slot="toast-action"]) {
			border: 1px solid ButtonText;
		}
	}
	/*
	 * The undo meter (undoToast countdown: 'meter'). Painted as a second
	 * background layer of the toast itself, clipped by its radius. Longhands
	 * only, and never on a toast that is being swiped out: sonner plays its
	 * swipe-out through the `animation` shorthand.
	 */
	:global(
		[data-sonner-toaster] [data-sonner-toast].toast-undo-meter:not([data-swipe-out="true"])
	) {
		background-image: linear-gradient(
			color-mix(in oklch, var(--undo-meter, currentColor) 60%, transparent),
			color-mix(in oklch, var(--undo-meter, currentColor) 60%, transparent)
		);
		background-repeat: no-repeat;
		background-position: left bottom;
		background-size: 100% 2px;
		animation-name: toast-undo-drain;
		animation-duration: var(--undo-ms);
		animation-timing-function: linear;
		animation-fill-mode: forwards;
	}
	/* It drains towards the start: the right edge in RTL. */
	:global([data-sonner-toaster][dir="rtl"] [data-sonner-toast].toast-undo-meter:not([data-swipe-out="true"])) {
		background-position: right bottom;
	}
	/*
	 * Pause exactly when sonner 1.1.1 pauses its timer: `expanded` (pointer
	 * over the stack, Alt+T, or keyboard focus inside it), mirrored on each
	 * toast as data-expanded, and `interacting` (pressed, `:active`). A list
	 * expanded BY DEFAULT marks every toast data-expanded, so there the meter
	 * reads the pointer from `:hover` and keyboard focus from data-focus-hold.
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
