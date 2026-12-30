<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { OverlayBackProps } from "../overlay/back.svelte.js";
	import type { OverlayDismissDetails, OverlayInitialFocus } from "../overlay/types.js";
	import type { OverlayMessages } from "../close-button/messages.js";
	import type { Density } from "../density/index.js";
	import type { OverlayScrollEdge } from "../overlay/footer-looks.js";

	/** sm 25rem · md 32.5rem · lg 40rem. */
	export type DialogSize = "sm" | "md" | "lg";
	/**
	 * `auto` (default): centred from 40rem, docked to the bottom edge below it.
	 * `centered` | `docked`: forced. `fullscreen`: fills the box below 40rem
	 * (long phone forms), centred above it.
	 */
	export type DialogPresentation = "auto" | "centered" | "docked" | "fullscreen";
	/** `center` (default) or `top`: a command palette; floats at every width, hangs from 12vh. */
	export type DialogPlacement = "center" | "top";

	export type DialogContentProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children">,
		HTMLElement
	> &
		OverlayBackProps & {
			/** The header, body and footer. */
			children: Snippet;
			/** The width: sm 25rem · md 32.5rem (default) · lg 40rem. */
			size?: DialogSize;
			/**
			 * The density of this dialog; absent, the surrounding scope's. Under
			 * `kiosk` the dialog never docks and the scrim does not blur.
			 */
			density?: Density;
			/** Where the surface sits; default `auto` (docks in a box under 40rem). */
			presentation?: DialogPresentation;
			/** `center` (default) or `top` (a command palette: floats at every width, hangs from 12vh). */
			placement?: DialogPlacement;
			/** The X in the inline-end corner; default `true` (never rendered when `dismissible` is false). */
			showCloseButton?: boolean;
			/**
			 * In flight: Esc, the scrim, a drag, Back and the X refuse (the surface shakes
			 * once and the refusal is announced once), `data-pending` is set, the X
			 * stays focusable with `aria-disabled="true"`. Default `false`.
			 */
			pending?: boolean;
			/**
			 * `false` for a dialog that must be answered: no X, no dismissal by Esc,
			 * the scrim or Back, and no pending look. Default `true`.
			 */
			dismissible?: boolean;
			/**
			 * Docked only: a grabber across the top of the header, and a pull
			 * down on it dismisses (`onDismiss({ reason: "drag" })`). Default
			 * `true`; never under `dismissible={false}`, kiosk density or the
			 * fullscreen presentation.
			 * `false`: no grabber and no pull, for a dialog that holds typed input.
			 * `"resist"`: the grabber stays and a pull never closes; the dialog
			 * gives way by a few pixels and springs back.
			 */
			dragToDismiss?: boolean | "resist";
			/**
			 * What says that the contents go on under the pinned header and footer: `fade`, `line` (a
			 * hairline) or `both`. Default: the app's `overlayScrollEdge`, else `fade`.
			 */
			scrollEdge?: OverlayScrollEdge;
			/** Where focus lands on open; default `auto` (a field under a fine pointer, the title under a coarse one). */
			initialFocus?: OverlayInitialFocus;
			/** Where focus returns on close when the trigger is gone, disabled or hidden (a deleted row); default the trigger. */
			returnFocus?: () => HTMLElement | null;
			/** The person dismissed it, and how; fires before `onOpenChange(false)`, once per open cycle (again after a controlled `open` refused the close). */
			onDismiss?: (details: OverlayDismissDetails) => void;
			/** Esc was pressed; `preventDefault()` keeps the dialog open. */
			onEscapeKeydown?: (event: KeyboardEvent) => void;
			/** A press or a focus move landed outside; `preventDefault()` keeps the dialog open. */
			onInteractOutside?: (event: PointerEvent | FocusEvent) => void;
			/** Portal target; default the overlay portal in effect. `null` renders in place. */
			portal?: HTMLElement | null;
			/** Overrides of this instance's words (the overlay family). */
			messages?: Partial<OverlayMessages>;
			/**
			 * Deprecated alias, still mapped: a no-op; every dialog arrives on the spring.
			 * @deprecated Drop it; every dialog arrives on the spring.
			 */
			motion?: "spring" | "overshoot";
			/**
			 * Deprecated alias, still mapped: use `portal` (`{ to }` maps to `portal={to}`, `{ disabled: true }` to `portal={null}`).
			 * @deprecated Use `portal`.
			 */
			portalProps?: { to?: string | HTMLElement | null; disabled?: boolean };
			/**
			 * Deprecated alias, still mapped: use `initialFocus`; a handler that calls `preventDefault()` still takes over.
			 * @deprecated Use `initialFocus`.
			 */
			onOpenAutoFocus?: (event: Event) => void;
			/**
			 * Deprecated alias, still mapped: use `returnFocus`; a handler that calls `preventDefault()` still takes over.
			 * @deprecated Use `returnFocus`.
			 */
			onCloseAutoFocus?: (event: Event) => void;
			/**
			 * Deprecated alias, still mapped: `false` turns the focus trap off. All four FRAMED props make the dialog a picture: call `setFramedOverlays()` instead.
			 * @deprecated Use `setFramedOverlays()`.
			 */
			trapFocus?: boolean;
			/**
			 * Deprecated alias, still mapped: `false` leaves the page scrollable. All four FRAMED props make the dialog a picture: call `setFramedOverlays()` instead.
			 * @deprecated Use `setFramedOverlays()`.
			 */
			preventScroll?: boolean;
			/**
			 * Deprecated alias, still mapped: `"ignore"` keeps the dialog open on a press outside (use `onInteractOutside` with `preventDefault()`).
			 * @deprecated Use `onInteractOutside` and call `preventDefault()`.
			 */
			interactOutsideBehavior?: string;
			/**
			 * Deprecated alias, still mapped: `"ignore"` keeps the dialog open on Esc (use `onEscapeKeydown` with `preventDefault()`).
			 * @deprecated Use `onEscapeKeydown` and call `preventDefault()`.
			 */
			escapeKeydownBehavior?: string;
		};

	const TABBABLE =
		'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
	const FIELD =
		'input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"]';
</script>

<!--
@component
The dialog's surface. It portals itself with its scrim, docks or centres by
`presentation`, holds focus inside while open, hides the background from
assistive technology, closes on Esc, the scrim, the X and Back (each reported
through `onDismiss`), and returns focus to the trigger.
-->
<script lang="ts">
	import { Dialog as DialogPrimitive } from "bits-ui";
	import { DEV } from "esm-env";
	import { untrack } from "svelte";
	import type { Attachment } from "svelte/attachments";
	import { cn } from "../../../utils.js";
	import { announce } from "../../../a11y/announce.js";
	import { aboveKeyboard } from "../sticky-action-bar/edges.js";
	import { openAtTop } from "../overlay-motion/open-at-top.js";
	import { overlayMotion, warnOverlayMotionProp } from "../overlay-motion/index.js";
	import { CloseButton, CLOSE_PLACEMENT } from "../close-button/index.js";
	import { overlayMessages } from "../close-button/messages.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { densityAttrs, useDensity } from "../density/index.js";
	import { formRhythmAttrs } from "../field-group/form-rhythm.js";
	import { overlayPresentation } from "../overlay/presentation.svelte.js";
	import { claimSurfacePortal } from "../overlay/portal.js";
	import { framedOverlays } from "../overlay/framed.js";
	import { getScopeBox, lockScopeScroll } from "../overlay/scope.svelte.js";
	import { hideOutside, ignoreToasterPress, refusePress } from "../overlay/hide-outside.js";
	import { focusable, returnFocus as returnFocusTo } from "../overlay/focus.js";
	import { menuButtonOf, rowLeaving } from "../overlay/menu-row.js";
	import { createDismissal } from "../overlay/dismissal.svelte.js";
	import { pushOpenModal } from "../overlay/modal-stack.js";
	import { watchArrival } from "../overlay/arrival.svelte.js";
	import { createEarlyTap, pressInside } from "../overlay/early-tap.js";
	import { createOpeningPress } from "../overlay/opening-press.js";
	import { useOverlayPolicy } from "../overlay/policy.js";
	import { OVERLAY_SCROLL_EDGE } from "../overlay/footer-looks.js";
	import { dragDismiss } from "../overlay/drag-dismiss.js";
	import { surfaceScrolled } from "../overlay/surface-scrolled.js";
	import DialogOverlay from "./dialog-overlay.svelte";
	import { getDialogContext, setInDialogContent, warnOnce } from "./context.js";
	// The overlay foundation (scrim blur, nesting, layers, a pressable toaster)
	// first, so a page that only imports the dialog entry gets it too.
	import "../overlay/overlay.css";
	import "./dialog.css";

	let {
		ref = $bindable(null),
		class: className,
		children,
		size = "md",
		presentation = "auto",
		density,
		placement = "center",
		showCloseButton = true,
		pending = false,
		dismissible = true,
		dragToDismiss = true,
		scrollEdge,
		initialFocus = "auto",
		returnFocus,
		onDismiss,
		onEscapeKeydown,
		onInteractOutside,
		closeOnBack = true,
		historyEntry,
		portal,
		messages: ownMessages,
		motion,
		portalProps,
		onOpenAutoFocus,
		onCloseAutoFocus,
		trapFocus,
		preventScroll,
		interactOutsideBehavior,
		escapeKeydownBehavior,
		...restProps
	}: DialogContentProps = $props();

	const ctx = getDialogContext();
	setInDialogContent();
	const t = useMessages(overlayMessages, () => ownMessages);
	const dens = useDensity(() => density);
	const pres = overlayPresentation(() => ref);
	const policy = useOverlayPolicy();
	/** The overlay portal in effect, or what a deprecated Dialog.Portal above asks for. */
	const portalAbove = claimSurfacePortal();
	const framedByContext = framedOverlays();
	/** Inside an OverlayScope: covers, locks and measures the scope only. */
	const scoped = getScopeBox() !== undefined;
	const aurora = useAurora();
	const { router } = aurora;

	// ── deprecated props: map the value, warn once in development ──────────
	// Only the full FRAMED spread makes a picture; one of these props alone
	// maps to just its own behaviour and the surface stays modal.
	const legacyFramed = $derived(
		trapFocus === false &&
			preventScroll === false &&
			interactOutsideBehavior === "ignore" &&
			escapeKeydownBehavior === "ignore",
	);
	const legacyAny = $derived(
		trapFocus !== undefined ||
			preventScroll !== undefined ||
			interactOutsideBehavior !== undefined ||
			escapeKeydownBehavior !== undefined,
	);
	if (DEV) {
		$effect(() => {
			const warn = (name: string, instead: string) =>
				warnOnce(`Aurora: Dialog.Content \`${name}\` is deprecated: ${instead}`);
			warnOverlayMotionProp("Dialog.Content", motion);
			if (portalProps !== undefined) warn("portalProps", "use `portal={target}` (or `portal={null}` to render in place).");
			if (onOpenAutoFocus) warn("onOpenAutoFocus", "use `initialFocus`.");
			if (onCloseAutoFocus) warn("onCloseAutoFocus", "use `returnFocus`.");
			if (legacyFramed)
				warn("trapFocus/preventScroll/…Behavior", "call `setFramedOverlays()` in the frame instead of spreading FRAMED.");
			else if (legacyAny)
				warn(
					"trapFocus/preventScroll/…Behavior",
					"use `dismissible`, `onEscapeKeydown` or `onInteractOutside` (call `preventDefault()`) instead.",
				);
			if (dismissible === false && !pending)
				warnOnce(
					"Aurora: Dialog.Content `dismissible={false}` now means a dialog that must be answered (no X, no dismissal). For a request in flight use `pending` instead.",
				);
		});
	}

	/** A picture: no trap, no lock, no dismissal, no autofocus, no Back. */
	const framed = $derived(framedByContext || legacyFramed);
	const modal = $derived(!framed && !scoped);

	const resolved = $derived.by(() => {
		if (placement === "top") return "centered";
		// A kiosk is a shared screen at arm's length: it never docks to an edge.
		if (dens.current === "kiosk") return "centered";
		if (presentation === "auto") return pres.compact ? "docked" : "centered";
		if (presentation === "fullscreen") return pres.compact ? "fullscreen" : "centered";
		return presentation;
	});

	const portalDisabled = $derived(
		portal === null || (portal === undefined && (portalProps?.disabled === true || portalAbove.inPlace())),
	);
	const portalTo = $derived.by(() => {
		if (portal) return portal;
		if (portalProps?.to) return portalProps.to;
		return portalAbove.target() ?? undefined;
	});

	const isOpen = $derived(ctx ? ctx.open : !!ref);
	const hasClose = $derived(showCloseButton && dismissible);
	// Every bottom surface wears a grabber under the `all` policy; a docked
	// dialog only, never a fullscreen one (a scroll in a long form must not
	// pull it away) and never a kiosk (it never docks).
	// An alertdialog asks for a decision, so it is never pulled away: a drag
	// would lose what was typed into it, like a scrim press it never honours.
	const hasGrabber = $derived(
		resolved === "docked" &&
			dragToDismiss &&
			dismissible &&
			!ctx?.alert &&
			policy.grabber === "all",
	);

	let trigger: HTMLElement | null = null;
	/** The button of the menu whose row opened this, for when the row is gone. */
	let menuButton: HTMLElement | null = null;
	let restoreHide: (() => void) | null = null;

	const dismissal = createDismissal({
		root: ctx,
		open: () => isOpen,
		dismissible: () => dismissible,
		pending: () => pending,
		onDismiss: (details) => onDismiss?.(details),
		announce: () => announce(t.pendingRefuse, { from: ref }),
		router,
		// Read once: Back is armed per surface, not per render.
		closeOnBack: scoped || framedByContext ? false : untrack(() => closeOnBack),
		historyEntry: scoped || framedByContext ? undefined : untrack(() => historyEntry),
	});

	// ── the background: hidden from assistive technology while open ────────
	$effect(() => {
		const node = ref;
		if (!isOpen || !node || !modal) return;
		const restore = hideOutside(node);
		restoreHide = restore;
		return () => {
			restore();
			if (restoreHide === restore) restoreHide = null;
		};
	});
	$effect(() => {
		const node = ref;
		if (!isOpen || !node || framed) return;
		return pushOpenModal(node);
	});
	// The second tap of a double tap, or an Enter still held, belongs to the
	// opener: it neither answers nor closes what has just opened.
	const openingPress = createOpeningPress();
	$effect(() => {
		const node = ref;
		if (!isOpen || !node || framed) return;
		return openingPress.hold(node);
	});
	// A press beside it closes it also while the page is busy.
	const earlyTap = createEarlyTap((e) => {
		pressOutside(e);
		if (!e.defaultPrevented) ctx?.setOpen(false);
	});
	$effect(() => {
		const node = ref;
		if (!isOpen || !node || framed) return;
		return earlyTap.hold(node);
	});
	function pressOutside(e: PointerEvent): void {
		if (earlyTap.heard()) return refusePress(e);
		if (ignoreToasterPress(e)) return;
		if (pressInside(ref, e)) return refusePress(e);
		if (openingPress.goesOn()) return refusePress(e);
		onInteractOutside?.(e);
		if (e.defaultPrevented) return;
		if (framed || ctx?.alert || interactOutsideBehavior === "ignore") return refusePress(e);
		if (scoped) {
			const scope = ref?.closest("[data-overlay-scope]");
			if (!(e.target instanceof Node && scope?.contains(e.target))) return refusePress(e);
		}
		if (!dismissal.attempt("outside")) refusePress(e);
	}
	watchArrival(() => ref, () => isOpen, () => ctx?.complete(true));
	// Inside a scope: lock the scope's scroll, not the page's.
	$effect(() => {
		const scope = ref?.closest<HTMLElement>("[data-overlay-scope]");
		if (!isOpen || !scope || framed) return;
		return lockScopeScroll(scope);
	});

	// ── focus ───────────────────────────────────────────────────────────────
	function focusEl(el: HTMLElement | null | undefined): boolean {
		if (!el) return false;
		if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
		el.focus({ preventScroll: true });
		return true;
	}
	function focusInitial(node: HTMLElement): void {
		const title = node.querySelector<HTMLElement>('[data-slot="dialog-title"]');
		const self = () => focusEl(node);
		if (typeof initialFocus === "function") {
			if (!focusEl(initialFocus())) self();
			return;
		}
		if (initialFocus === "none") return void self();
		if (initialFocus === "title") return void (focusEl(title) || self());
		const own = (el: Element) => !el.closest('[data-slot="dialog-close-anchor"]');
		const tabbables = [...node.querySelectorAll<HTMLElement>(TABBABLE)].filter(own);
		const field = [...node.querySelectorAll<HTMLElement>(FIELD)].find(own);
		const footerButton = node.querySelector<HTMLElement>('[data-slot="dialog-footer"] button:not([disabled])');
		const isAlert = ctx?.alert ?? node.getAttribute("role") === "alertdialog";
		if (isAlert) {
			const cancel = node.querySelector<HTMLElement>("[data-dialog-cancel]");
			if (focusEl(cancel ?? field ?? footerButton ?? tabbables[0])) return;
		} else if (pres.coarse) {
			// A finger: the title, so the keyboard does not cover half the dialog.
			if (focusEl(title)) return;
		} else if (focusEl(field ?? tabbables[0] ?? footerButton)) return;
		if (!focusEl(title)) self();
	}

	const keyboardEdge: Attachment<HTMLElement> = (node) => aboveKeyboard(node).destroy;

	// Pull down from the grabber strip: armed on a live docked dialog only
	// (a framed picture shows the grabber but never leaves).
	const drag = dragDismiss({
		handle: '[data-slot="dialog-grabber"]',
		enabled: () => hasGrabber && !framed,
		resists: () => dragToDismiss === "resist",
		pending: () => pending,
		refuse: dismissal.refuse,
		dismiss: () => dismissal.attempt("drag"),
	});
</script>

<DialogPrimitive.Portal to={portalTo} disabled={portalDisabled}>
	<DialogOverlay {...densityAttrs(dens.current)} />
	<DialogPrimitive.Content
		bind:ref
		trapFocus={modal && trapFocus !== false}
		preventScroll={modal && preventScroll !== false}
		onOpenAutoFocus={(e) => {
			trigger =
				ctx?.opener ??
				ctx?.trigger ??
				(document.activeElement instanceof HTMLElement ? document.activeElement : null);
			if (ctx) ctx.opener = null;
			menuButton = menuButtonOf(trigger);
			onOpenAutoFocus?.(e);
			if (!e.defaultPrevented) {
				e.preventDefault();
				if (ref && !framed) focusInitial(ref);
			}
			openAtTop(ref);
		}}
		onCloseAutoFocus={(e) => {
			// Release the background first, so focus never lands in a subtree
			// that is still hidden.
			restoreHide?.();
			restoreHide = null;
			onCloseAutoFocus?.(e);
			if (e.defaultPrevented) return;
			e.preventDefault();
			if (framed) return;
			// The trigger when it can take focus; else the caller's target (a
			// disabled or hidden trigger counts as gone), then the page's fallback.
			const target = focusable(trigger) && !rowLeaving(trigger) ? trigger : (returnFocus?.() ?? menuButton ?? trigger);
			returnFocusTo(target);
		}}
		onEscapeKeydown={(e) => {
			onEscapeKeydown?.(e);
			if (e.defaultPrevented) return dismissal.rearm();
			if (framed || escapeKeydownBehavior === "ignore") return e.preventDefault();
			if (scoped && !ref?.contains(document.activeElement)) return e.preventDefault();
			if (!dismissal.attempt("escape")) e.preventDefault();
		}}
		onInteractOutside={pressOutside}
		data-slot="dialog-content"
		class={cn(
			overlayMotion({ travel: placement === "top" ? "zoom" : "dock" }),
			"bg-popover text-popover-foreground text-sm",
			// The transparent outline is the edge forced colours paints, where
			// every shadow is dropped; important, because an alertdialog's
			// inline `outline: none` (bits-ui) would remove it.
			"outline! outline-transparent! outline-offset-0!",
			(ctx?.body && !pres.short) || resolved === "fullscreen"
				? // With a Body: a column whose body alone scrolls (short: the
					// grid below, the whole surface scrolls and the X stays
					// pinned). Fullscreen is always a column, so its footer can
					// sit at the block end.
					"flex flex-col gap-4 data-short:gap-3"
				: // One column pinned to the container: a grid item's
					// `min-width: auto` would let the widest child set the track.
					"grid grid-cols-[minmax(0,1fr)] content-start gap-4 data-short:gap-3",
			// The close X rides in a zero-height sticky anchor (first in the
			// DOM, so it is the first tab stop) that shares the first row
			// with the next child; a `display: contents` form hands its own
			// first child to the grid instead.
			"[&.grid>[data-slot=dialog-close-anchor]+*]:row-start-1 [&.grid>[data-slot=dialog-close-anchor]+*]:col-start-1",
			"[&.grid>[data-slot=dialog-close-anchor]+.contents>:first-child]:row-start-1 [&.grid>[data-slot=dialog-close-anchor]+.contents>:first-child]:col-start-1",
			className
		)}
		{...restProps as Omit<DialogPrimitive.ContentProps, "ref" | "class" | "child" | "children">}
	>
		{#snippet child({ props })}
			<!-- Fullscreen the dialog is the page: without the light film of its step a tint in a well would be its own ground. -->
			<div
				data-aurora-plane={resolved === "fullscreen" ? "page" : "overlay"}
				{...props}
				{@attach framed ? undefined : keyboardEdge}
				{@attach surfaceScrolled}
				{@attach drag}
				aria-modal={scoped || framed ? "false" : "true"}
				data-slot="dialog-content"
				data-overlay-surface=""
				{...densityAttrs(density ?? dens.current)}
				{...formRhythmAttrs(aurora.formRhythm)}
				data-presentation={resolved}
				data-short={pres.short ? "" : undefined}
				data-size={size}
				data-placement={placement}
				data-scroll-edge={scrollEdge ?? aurora.overlayScrollEdge ?? OVERLAY_SCROLL_EDGE}
				data-has-close={hasClose ? "" : undefined}
				data-pending={pending && dismissible ? "" : undefined}
				data-refused={dismissal.refused ? "" : undefined}
				data-has-grabber={hasGrabber ? "" : undefined}
			>
				{#if hasGrabber}
					<!-- The drag zone: a 24px strip across the top of the header,
					     the pill in it. Hidden from assistive technology: the X and
					     Esc are the named ways out; the title helps a pointer. -->
					<div
						data-slot="dialog-grabber"
						aria-hidden="true"
						data-resist={dragToDismiss === "resist" ? "" : undefined}
						title={dragToDismiss === "resist" ? undefined : t.dragHandle}
					>
						<span data-slot="dialog-grabber-pill"></span>
					</div>
				{/if}
				{#if hasClose}
					<!-- First in the DOM (the X is the first tab stop of the header),
					     pinned to the corner. In the default grid the anchor is
					     sticky: it spans the padding box at the top edge, so the X
					     never scrolls out of a tall dialog. With a Body, or a caller
					     that turns the content into a flex column, it stays absolute.
					     Short and fullscreen is a flex column that scrolls as one:
					     sticky there too, at the place dialog.css gives it. -->
					<div
						data-slot="dialog-close-anchor"
						class="pointer-events-none z-20 h-0 {pres.short && resolved === 'fullscreen'
							? 'sticky'
							: 'absolute inset-x-0 top-0'} [.grid>&]:sticky [.grid>&]:inset-x-auto [.grid>&]:top-[calc(-1*var(--dialog-pad,0px))] [.grid>&]:col-start-1 [.grid>&]:row-start-1 [.grid>&]:-mx-(--dialog-pad) [.grid>&]:-mt-(--dialog-pad) [.grid>&]:self-start"
					>
						<DialogPrimitive.Close
							onclick={(e: MouseEvent) => {
								if (!dismissal.attempt("close-button")) e.preventDefault();
							}}
							onkeydown={(e: KeyboardEvent) => {
								if ((e.key === "Enter" || e.key === " ") && !dismissal.attempt("close-button")) e.preventDefault();
							}}
						>
							{#snippet child({ props: closeProps })}
								<CloseButton
									{...closeProps}
									messages={ownMessages}
									class="pointer-events-auto {CLOSE_PLACEMENT}"
									aria-disabled={pending ? "true" : undefined}
									data-overlay-close="dialog"
								/>
							{/snippet}
						</DialogPrimitive.Close>
					</div>
				{/if}
				{@render children?.()}
			</div>
		{/snippet}
	</DialogPrimitive.Content>
</DialogPrimitive.Portal>
