<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { OverlayBackProps } from "../overlay/back.svelte.js";
	import type { OverlayDismissDetails, OverlayInitialFocus } from "../overlay/types.js";
	import type { OverlayMessages } from "../close-button/messages.js";
	import type { Density } from "../density/index.js";
	import type { SheetLegacySide, SheetSide, SheetSize } from "./side.js";

	/**
	 * The physical side names an older Sheet took.
	 * @deprecated Use `SheetSide` (`top`, `bottom`, `start`, `end`).
	 */
	export type Side = "top" | "right" | "bottom" | "left";

	export type SheetContentProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children">,
		HTMLElement
	> &
		OverlayBackProps & {
			/** The header, body and footer. */
			children: Snippet;
			/**
			 * The edge it comes from: `start` or `end` (they follow `dir`), `bottom`
			 * or `top`. Default `end`. The deprecated `left` and `right` still map
			 * to `start` and `end` (warns in development).
			 */
			side?: SheetSide | SheetLegacySide;
			/**
			 * start/end: inline size sm 20rem, md 24rem (default), lg 32rem, never
			 * wider than the box minus 3rem (48px at most). top/bottom: block size up to sm 50%,
			 * md 85% (default), lg the box minus 3rem; inline size capped at 40rem.
			 * Exact: `--au-sheet-size`.
			 */
			size?: SheetSize;
			/** The density of this sheet; absent, the surrounding scope's. */
			density?: Density;
			/** The X at the inline end of the title line; default `true` (never rendered when `dismissible` is false). */
			showCloseButton?: boolean;
			/**
			 * In flight: Esc, the scrim, a drag, Back and the X refuse (the surface shakes
			 * once and the refusal is announced once), `data-pending` is set, the X
			 * stays focusable with `aria-disabled="true"`, the grabber hides. Default `false`.
			 */
			pending?: boolean;
			/**
			 * `false` for a sheet that must be answered: no X, no grabber, no
			 * dismissal by Esc, the scrim or Back. Default `true`.
			 */
			dismissible?: boolean;
			/**
			 * Bottom side only: a grabber across the top of the header, and a pull
			 * down on it dismisses (`onDismiss({ reason: "drag" })`). Default `true`;
			 * never under `dismissible={false}` or kiosk density.
			 */
			dragToDismiss?: boolean;
			/** Where focus lands on open; default `auto` (a field under a fine pointer, the title under a coarse one). */
			initialFocus?: OverlayInitialFocus;
			/** Where focus returns on close when the trigger is gone, disabled or hidden; default the trigger. */
			returnFocus?: () => HTMLElement | null;
			/** The person dismissed it, and how; fires before `onOpenChange(false)`, once per open cycle. */
			onDismiss?: (details: OverlayDismissDetails) => void;
			/** Esc was pressed; `preventDefault()` keeps the sheet open. */
			onEscapeKeydown?: (event: KeyboardEvent) => void;
			/** A press or a focus move landed outside; `preventDefault()` keeps the sheet open. */
			onInteractOutside?: (event: PointerEvent | FocusEvent) => void;
			/** Portal target; default the overlay portal in effect. `null` renders in place. */
			portal?: HTMLElement | null;
			/** Overrides of this instance's words (the overlay family). */
			messages?: Partial<OverlayMessages>;
			/**
			 * Deprecated alias, still mapped: a no-op; every sheet arrives on the spring.
			 * @deprecated Drop it; every sheet arrives on the spring.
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
			 * Deprecated alias, still mapped: `false` turns the focus trap off. All four FRAMED props make the sheet a picture: call `setFramedOverlays()` instead.
			 * @deprecated Use `setFramedOverlays()`.
			 */
			trapFocus?: boolean;
			/**
			 * Deprecated alias, still mapped: `false` leaves the page scrollable. All four FRAMED props make the sheet a picture: call `setFramedOverlays()` instead.
			 * @deprecated Use `setFramedOverlays()`.
			 */
			preventScroll?: boolean;
			/**
			 * Deprecated alias, still mapped: `"ignore"` keeps the sheet open on a press outside (use `onInteractOutside` with `preventDefault()`).
			 * @deprecated Use `onInteractOutside` and call `preventDefault()`.
			 */
			interactOutsideBehavior?: string;
			/**
			 * Deprecated alias, still mapped: `"ignore"` keeps the sheet open on Esc (use `onEscapeKeydown` with `preventDefault()`).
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
The sheet's surface. It portals itself with its scrim, comes from its side
(`start` and `end` follow `dir`), holds focus inside while open, hides the
background from assistive technology, closes on Esc, the scrim, the X, Back
and (bottom side) a pull on its grabber, each reported through `onDismiss`,
and returns focus to the trigger.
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
	import { overlayMotion, type OverlayTravel } from "../overlay-motion/index.js";
	import { CloseButton, CLOSE_PLACEMENT } from "../close-button/index.js";
	import { overlayMessages } from "../close-button/messages.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { densityAttrs, useDensity } from "../density/index.js";
	import { formRhythmAttrs } from "../field-group/form-rhythm.js";
	import { overlayPresentation } from "../overlay/presentation.svelte.js";
	import { useOverlayPortal } from "../overlay/portal.js";
	import { framedOverlays } from "../overlay/framed.js";
	import { getScopeBox, lockScopeScroll } from "../overlay/scope.svelte.js";
	import { hideOutside, ignoreToasterPress } from "../overlay/hide-outside.js";
	import { focusable, returnFocus as returnFocusTo } from "../overlay/focus.js";
	import { createOverlayBack } from "../overlay/back.svelte.js";
	import { pushOpenModal } from "../overlay/modal-stack.js";
	import { useOverlayPolicy } from "../overlay/policy.js";
	import { dragDismiss } from "../overlay/drag-dismiss.js";
	import type { OverlayDismissReason } from "../overlay/types.js";
	import { getDialogContext, getDialogPortalInPlace, warnOnce } from "../dialog/context.js";
	import SheetOverlay from "./sheet-overlay.svelte";
	import { getSheetPreset } from "./preset.js";
	import { resolveSheetSide } from "./side.js";
	// The overlay foundation (scrim blur, nesting, layers, a pressable toaster)
	// first, so a page that only imports the sheet entry gets it too. The
	// motion sheet comes before it: overlay.css's reduced-motion step-back
	// (opacity and filter) must win over `.overlay-motion`'s opacity-only
	// transition, and both rules weigh the same, so the later file wins.
	import "../overlay-motion/overlay-motion.css";
	import "../overlay/overlay.css";
	import "./sheet.css";

	let {
		ref = $bindable(null),
		class: className,
		children,
		side = "end",
		size = "md",
		density,
		showCloseButton = true,
		pending = false,
		dismissible = true,
		dragToDismiss = true,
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
	}: SheetContentProps = $props();

	const ctx = getDialogContext();
	const t = useMessages(overlayMessages, () => ownMessages);
	const dens = useDensity(() => density);
	const pres = overlayPresentation(() => ref);
	const policy = useOverlayPolicy();
	const preset = getSheetPreset();
	const resolvePortal = useOverlayPortal();
	/** A deprecated Sheet.Portal above with `disabled`. */
	const portalInPlace = getDialogPortalInPlace();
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
				warnOnce(`Aurora: Sheet.Content \`${name}\` is deprecated: ${instead}`);
			if (motion !== undefined) warn("motion", "drop it; every sheet arrives on the spring.");
			if (side === "left" || side === "right")
				warn(`side="${side}"`, `use side="${side === "left" ? "start" : "end"}" (it follows \`dir\`).`);
			// BottomSheet hands its own `portalProps` down here and warns itself.
			if (portalProps !== undefined && preset !== "bottom-sheet") warn("portalProps", "use `portal={target}` (or `portal={null}` to render in place).");
			if (onOpenAutoFocus) warn("onOpenAutoFocus", "use `initialFocus`.");
			if (onCloseAutoFocus) warn("onCloseAutoFocus", "use `returnFocus`.");
			if (legacyFramed)
				warn("trapFocus/preventScroll/…Behavior", "call `setFramedOverlays()` in the frame instead of spreading FRAMED.");
			else if (legacyAny)
				warn(
					"trapFocus/preventScroll/…Behavior",
					"use `dismissible`, `onEscapeKeydown` or `onInteractOutside` (call `preventDefault()`) instead.",
				);
		});
	}

	/** A picture: no trap, no lock, no dismissal, no autofocus, no Back. */
	const framed = $derived(framedByContext || legacyFramed);

	const modal = $derived(!framed && !scoped);
	const resolvedSide = $derived(resolveSheetSide(side));
	const TRAVEL = { start: "left", end: "right", top: "top", bottom: "bottom" } as const satisfies Record<
		string,
		OverlayTravel
	>;
	/** Docked in a compact box (a phone): the tighter padding and a stacked footer. */
	const presentation = $derived(pres.compact ? "docked" : "sheet");

	const portalDisabled = $derived(
		portal === null || (portal === undefined && (portalProps?.disabled === true || portalInPlace())),
	);
	const portalTo = $derived.by(() => {
		if (portal) return portal;
		if (portalProps?.to) return portalProps.to;
		return resolvePortal() ?? undefined;
	});

	const isOpen = $derived(ctx ? ctx.open : !!ref);
	const hasClose = $derived(showCloseButton && dismissible);
	// The bottom side wears a grabber under the `all` policy; under
	// `bottom-sheet` only the BottomSheet preset does. Never in a kiosk (a
	// shared screen at arm's length) and never on a sheet that must be answered.
	const hasGrabber = $derived(
		resolvedSide === "bottom" &&
			dragToDismiss &&
			dismissible &&
			dens.current !== "kiosk" &&
			(policy.grabber === "all" || (policy.grabber === "bottom-sheet" && preset === "bottom-sheet")),
	);

	// ── one open cycle: the first dismissal reason wins ────────────────────
	let cycleReason: OverlayDismissReason | null = null;
	let announced = false;
	let refused = $state(false);
	let refuseTimer: ReturnType<typeof setTimeout> | undefined;
	let trigger: HTMLElement | null = null;
	let restoreHide: (() => void) | null = null;

	function refuse(): void {
		refused = false;
		clearTimeout(refuseTimer);
		requestAnimationFrame(() => {
			refused = true;
			refuseTimer = setTimeout(() => (refused = false), 400);
		});
		if (!announced) {
			announced = true;
			announce(t.pendingRefuse, { from: ref });
		}
	}

	/** The gate every gesture goes through: false when the sheet refuses. */
	function gate(reason: OverlayDismissReason): boolean {
		if (!dismissible) return false;
		if (pending) {
			refuse();
			return false;
		}
		if (cycleReason) return true;
		cycleReason = reason;
		onDismiss?.({ reason });
		return true;
	}

	// Read once: Back is armed per surface, not per render.
	const back = createOverlayBack({
		router,
		closeOnBack: scoped || framedByContext ? false : untrack(() => closeOnBack),
		historyEntry: scoped || framedByContext ? undefined : untrack(() => historyEntry),
		onDismiss: ({ reason }) => {
			const ok = gate(reason);
			if (ok && reason === "back") ctx?.setOpen(false);
			return ok;
		},
		onRestore: () => ctx?.setOpen(true),
	});

	/** Ask to dismiss for `reason`; false when refused (the gesture is then cancelled). */
	function attempt(reason: OverlayDismissReason): boolean {
		if (cycleReason) return true;
		if (back.open) {
			back.dismiss(reason);
			return cycleReason !== null;
		}
		return gate(reason);
	}
	if (ctx) ctx.attempt = attempt;

	$effect(() => {
		if (!isOpen) return;
		untrack(() => {
			cycleReason = null;
			announced = false;
			back.start();
		});
		return () => back.end();
	});
	$effect(() => () => {
		back.destroy();
		clearTimeout(refuseTimer);
	});
	// The history entry came back on mount (a reload): reopen. Read once, on
	// mount only: after a close the entry is still current until the
	// controller's own `history.back()` lands, and must not reopen it.
	$effect(() => {
		untrack(() => {
			if (!isOpen && back.restored()) ctx?.setOpen(true);
		});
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
		const title = node.querySelector<HTMLElement>('[data-slot="sheet-title"]');
		const self = () => focusEl(node);
		if (typeof initialFocus === "function") {
			if (!focusEl(initialFocus())) self();
			return;
		}
		if (initialFocus === "none") return void self();
		if (initialFocus === "title") return void (focusEl(title) || self());
		const own = (el: Element) => !el.closest('[data-slot="sheet-close-anchor"]');
		const tabbables = [...node.querySelectorAll<HTMLElement>(TABBABLE)].filter(own);
		const field = [...node.querySelectorAll<HTMLElement>(FIELD)].find(own);
		if (pres.coarse) {
			// A finger: the title, so the keyboard does not cover half the sheet.
			if (focusEl(title)) return;
		} else if (focusEl(field ?? tabbables[0])) return;
		if (!focusEl(title)) self();
	}

	const keyboardEdge: Attachment<HTMLElement> = (node) => aboveKeyboard(node).destroy;

	// Pull down from the grabber strip: armed on a live bottom sheet only (a
	// framed picture shows the grabber but never leaves).
	const drag = dragDismiss({
		handle: '[data-slot="sheet-grabber"]',
		enabled: () => hasGrabber && !framed,
		pending: () => pending,
		refuse,
		dismiss: () => {
			if (!attempt("drag")) return false;
			ctx?.setOpen(false);
			// A controlled `open` (a function binding that keeps the sheet
			// for unsaved input) refused: settle back, as for `pending`.
			if (ctx?.open) {
				cycleReason = null;
				refuse();
				return false;
			}
			return true;
		},
	});
</script>

<DialogPrimitive.Portal to={portalTo} disabled={portalDisabled}>
	<SheetOverlay {...densityAttrs(dens.current)} />
	<DialogPrimitive.Content
		bind:ref
		trapFocus={modal && trapFocus !== false}
		preventScroll={modal && preventScroll !== false}
		onOpenAutoFocus={(e) => {
			trigger =
				ctx?.trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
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
			const target = focusable(trigger) ? trigger : (returnFocus?.() ?? trigger);
			returnFocusTo(target);
		}}
		onEscapeKeydown={(e) => {
			onEscapeKeydown?.(e);
			if (e.defaultPrevented) return back.rearm();
			if (framed || escapeKeydownBehavior === "ignore") return e.preventDefault();
			if (scoped && !ref?.contains(document.activeElement)) return e.preventDefault();
			if (!attempt("escape")) e.preventDefault();
		}}
		onInteractOutside={(e) => {
			if (ignoreToasterPress(e)) return;
			onInteractOutside?.(e);
			if (e.defaultPrevented) return;
			if (framed || interactOutsideBehavior === "ignore") return e.preventDefault();
			if (scoped) {
				const scope = ref?.closest("[data-overlay-scope]");
				if (!(e.target instanceof Node && scope?.contains(e.target))) return e.preventDefault();
			}
			if (!attempt("outside")) e.preventDefault();
		}}
		data-slot="sheet-content"
		class={cn(
			// The travel class names the left-to-right edge; sheet.css keys the
			// real one on data-side and the writing direction.
			overlayMotion({ travel: TRAVEL[resolvedSide] }),
			"bg-popover text-popover-foreground flex flex-col text-sm",
			// The transparent outline is the edge forced colours paints, where
			// every shadow is dropped; outside the box, so the sticky footer's
			// ground cannot cover it.
			"outline! outline-transparent! outline-offset-0!",
			className
		)}
		{...restProps as Omit<DialogPrimitive.ContentProps, "ref" | "class" | "child" | "children">}
	>
		{#snippet child({ props })}
			<div
				{...props}
				{@attach keyboardEdge}
				{@attach drag}
				aria-modal={scoped || framed ? "false" : "true"}
				data-slot="sheet-content"
				data-overlay-surface=""
				{...densityAttrs(density ?? dens.current)}
				{...formRhythmAttrs(aurora.formRhythm)}
				data-side={resolvedSide}
				data-size={size}
				data-presentation={presentation}
				data-has-close={hasClose ? "" : undefined}
				data-pending={pending && dismissible ? "" : undefined}
				data-refused={refused ? "" : undefined}
				data-has-grabber={hasGrabber ? "" : undefined}
			>
				{#if hasGrabber}
					<!-- The drag zone: a 24px strip across the top of the header,
					     the pill in it. Hidden from assistive technology: the X and
					     Esc are the named ways out; the title helps a pointer. -->
					<div data-slot="sheet-grabber" aria-hidden="true" title={t.dragHandle}>
						<span data-slot="sheet-grabber-pill"></span>
					</div>
				{/if}
				{#if hasClose}
					<!-- First in the DOM (the X is the first tab stop), pinned to the
					     inline-end corner on the title line. -->
					<div
						data-slot="sheet-close-anchor"
						class="pointer-events-none absolute inset-x-0 top-0 z-20 h-0"
					>
						<DialogPrimitive.Close
							onclick={(e: MouseEvent) => {
								if (!attempt("close-button")) e.preventDefault();
							}}
							onkeydown={(e: KeyboardEvent) => {
								if ((e.key === "Enter" || e.key === " ") && !attempt("close-button")) e.preventDefault();
							}}
						>
							{#snippet child({ props: closeProps })}
								<CloseButton
									{...closeProps}
									messages={ownMessages}
									class="pointer-events-auto {CLOSE_PLACEMENT}"
									aria-disabled={pending ? "true" : undefined}
									data-overlay-close="sheet"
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
