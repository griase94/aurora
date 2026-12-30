<!-- @kit-internal: what Popover.Content draws, loaded on its own. -->
<!--
@component
The popover's surface: small and anchored under a mouse, the kit's bottom
sheet under a finger on a small screen (`presentation`). Both read and write
the Root's one `open`. Anchored it is non-modal: Tab past its last control
closes it and moves on. Loaded on demand by Popover.Content
(load-surface.svelte.ts). Internal.
-->
<script lang="ts">
	import { Popover as PopoverPrimitive } from "bits-ui";
	import { DEV } from "esm-env";
	import { tick, untrack } from "svelte";
	import { cn } from "../../../utils.js";
	import { OVERLAY_ANCHORED } from "../overlay-motion/index.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { tabbables, tabGoesOn, tabLeaves } from "../_shared/focus-exit.js";
	import { densityAttrs, useDensity } from "../density/index.js";
	import { warnOnce } from "../dialog/context.js";
	import { focusable, returnFocus as returnFocusTo } from "../overlay/focus.js";
	import { createFocusOnce } from "../overlay/focus-once.js";
	import { watchArrival } from "../overlay/arrival.svelte.js";
	import { createEarlyTap, pressInside } from "../overlay/early-tap.js";
	import { framedOverlays } from "../overlay/framed.js";
	import { ignoreToasterPress, refusePress } from "../overlay/hide-outside.js";
	import { trackKeys } from "../overlay/key-run.js";
	import { useOverlayPortal } from "../overlay/portal.js";
	import { overlayPresentation } from "../overlay/presentation.svelte.js";
	import { getScopeBox } from "../overlay/scope.svelte.js";
	import type { OverlayDismissReason } from "../overlay/types.js";
	import {
		getPopoverContext,
		getPopoverPortalInPlace,
		setPopoverSurface,
		type PopoverEngine,
		type PopoverPart,
	} from "./context.js";
	import { loadPopoverSheet, popoverSheet } from "./sheet-surface.svelte.js";
	import type { PopoverContentProps } from "./types.js";

	let {
		ref = $bindable(null),
		class: className,
		id,
		role = "dialog",
		children,
		child: renderSurface,
		presentation = "auto",
		side = "bottom",
		align = "start",
		sideOffset = 4,
		size = "md",
		matchTriggerWidth = false,
		anchor = null,
		density,
		dir,
		initialFocus = "auto",
		returnFocus,
		onDismiss,
		onEscapeKeydown,
		onInteractOutside,
		onFocusOutside,
		onOpenAutoFocus,
		onCloseAutoFocus,
		interactOutsideBehavior = "close",
		escapeKeydownBehavior = "close",
		closeOnBack,
		historyEntry,
		portal,
		onkeydown,
		// The anchored surface's; docked it is the Sheet's.
		"data-slot": slot,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		"aria-describedby": ariaDescribedby,
		// the anchored surface only
		alignOffset,
		arrowPadding,
		avoidCollisions,
		collisionBoundary,
		// 8px clear of the viewport edge by default; a caller may pass more.
		collisionPadding = 8,
		sticky,
		hideWhenDetached = true,
		updatePositionStrategy,
		strategy,
		preventScroll,
		preventOverflowTextSelection,
		forceMount,
		trapFocus = false,
		// deprecated
		customAnchor,
		portalProps,
		...restProps
	}: PopoverContentProps = $props();

	/** What is left after the props set below: plain attributes. */
	type AnchoredRest = Omit<PopoverPrimitive.ContentProps, keyof PopoverContentProps>;

	const uid = $props.id();
	const ctx = getPopoverContext();
	const aurora = useAurora();
	const dens = useDensity(() => density);
	const resolvePortal = useOverlayPortal();
	const portalInPlace = getPopoverPortalInPlace();
	const scoped = getScopeBox() !== undefined;
	const framedByContext = framedOverlays();
	const contentId = $derived(id ?? `${uid}-content`);

	// ── deprecated props: map the value, warn once in development ──────────
	if (DEV) {
		$effect(() => {
			const warn = (name: string, instead: string) =>
				warnOnce(`Aurora: Popover.Content \`${name}\` is deprecated: ${instead}`);
			if (side === "left" || side === "right")
				warn(`side="${side}"`, `use side="${side === "left" ? "start" : "end"}" (it follows \`dir\`).`);
			if (customAnchor !== undefined) warn("customAnchor", "use `anchor={element}`.");
			if (portalProps !== undefined)
				warn("portalProps", "use `portal={target}` (or `portal={null}` to render in place).");
		});
	}

	const anchorTo = $derived(anchor ?? customAnchor ?? null);
	const anchorEl = $derived.by(() => {
		if (typeof anchorTo === "string")
			return typeof document === "undefined" ? null : document.querySelector<HTMLElement>(anchorTo);
		return typeof HTMLElement !== "undefined" && anchorTo instanceof HTMLElement ? anchorTo : null;
	});
	const portalDisabled = $derived(
		portal === null || (portal === undefined && (portalProps?.disabled === true || portalInPlace())),
	);
	const portalTo = $derived.by(() => {
		if (portal) return portal;
		const to = portalProps?.to;
		if (typeof to === "string")
			return (typeof document === "undefined" ? undefined : document.querySelector<HTMLElement>(to)) ?? undefined;
		return (to as HTMLElement | undefined) ?? resolvePortal() ?? undefined;
	});

	// ── presentation ────────────────────────────────────────────────────────
	const pres = overlayPresentation(() => anchorEl ?? ctx.trigger);
	/** The FRAMED spread of a docs specimen: a picture of the anchored surface. */
	const legacyFramed = $derived(
		interactOutsideBehavior === "ignore" && escapeKeydownBehavior === "ignore" && preventScroll === false,
	);
	const framed = $derived(framedByContext || legacyFramed);
	const wanted = $derived<"anchored" | "sheet">(
		presentation === "auto"
			? pres.sheet && dens.current !== "kiosk" && !legacyFramed
				? "sheet"
				: "anchored"
			: presentation,
	);
	let sheetFailed = $state(false);
	// Loaded ahead of the first tap; after a failure asked for again at each opening.
	$effect(() => {
		if (wanted !== "sheet") return;
		if (!ctx.open && untrack(() => sheetFailed)) return;
		void loadPopoverSheet().then((ok) => (sheetFailed = !ok));
	});
	const Sheet = $derived(wanted === "sheet" ? popoverSheet.current : null);
	/** The anchored surface is the one on screen: it stays until the Sheet can replace it. */
	let anchoredShown = false;
	const engine = $derived.by<PopoverEngine>(() => {
		if (wanted === "anchored") return "anchored";
		if (Sheet) return "sheet";
		return sheetFailed || !ctx.open || anchoredShown ? "anchored" : "pending";
	});
	$effect.pre(() => {
		anchoredShown = ctx.open && engine === "anchored";
		ctx.engine = engine;
		ctx.sheetId = engine === "sheet" && ctx.open ? contentId : undefined;
	});

	// ── a flip while open ───────────────────────────────────────────────────
	// The other surface takes over in the same frame: no motion, no dismissal,
	// focus on the control with the same place in the tab order.
	let anchoredEl = $state<HTMLElement | null>(null);
	let sheetEl = $state<HTMLElement | null>(null);
	const surfaceEl = $derived(engine === "sheet" ? sheetEl : anchoredEl);
	/** Unmounted: a tick that was still waiting has nothing left to do. */
	let gone = false;
	$effect(() => () => {
		gone = true;
	});
	/** Focus has been in the anchored surface since it opened. */
	let held = false;
	const hold = () => {
		held = true;
	};
	/**
	 * A surface mounted (its element) or left (null): what `ref` is now. In a
	 * flip the outgoing surface may go last; it clears only its own element.
	 */
	const refAfter = (kind: "anchored" | "sheet", el: HTMLElement | null) =>
		untrack(() => {
			const own = kind === "sheet" ? sheetEl : anchoredEl;
			if (kind === "sheet") sheetEl = el;
			else {
				anchoredEl = el;
				el?.addEventListener("focusin", hold);
			}
			return el || ref === own ? el : ref;
		});
	const stops = (el: HTMLElement) =>
		tabbables(el).filter((t) => !t.closest('[data-slot="sheet-close-anchor"]'));
	let swapping = $state(false);
	/** The focused control's place in the tab order, -1 for the surface itself. */
	let swapIndex = -1;
	let shownEngine: PopoverEngine = untrack(() => engine);
	$effect.pre(() => {
		const next = engine;
		untrack(() => {
			const from = shownEngine;
			shownEngine = next;
			if (from === next || from === "pending" || next === "pending" || !ctx.open) return;
			const old = from === "sheet" ? sheetEl : anchoredEl;
			const active = document.activeElement;
			swapIndex = old && active instanceof HTMLElement ? stops(old).indexOf(active) : -1;
			swapping = true;
			void tick().then(() => {
				if (gone) return;
				const now = shownEngine === "sheet" ? sheetEl : anchoredEl;
				if (now && !now.contains(document.activeElement)) focusSwapped(now);
				requestAnimationFrame(() => requestAnimationFrame(() => (swapping = false)));
			});
		});
	});
	const swapTarget = (el: HTMLElement) => stops(el)[swapIndex] ?? el;
	const focusSwapped = (el: HTMLElement) => swapTarget(el).focus({ preventScroll: true });

	// ── parts ───────────────────────────────────────────────────────────────
	let parts = $state<Record<PopoverPart, number>>({ header: 0, title: 0, description: 0, body: 0, footer: 0 });
	let named = $state<{ title?: string; description?: string }>({});
	let above = $state(false);
	let below = $state(false);
	setPopoverSurface({
		titleId: `${uid}-title`,
		descriptionId: `${uid}-description`,
		register(part, partId) {
			parts[part]++;
			if (part === "title" || part === "description") named[part] = partId;
			return () => {
				parts[part]--;
			};
		},
		scrolled(isAbove, isBelow) {
			above = isAbove;
			below = isBelow;
		},
		report,
	});
	const hasParts = $derived(parts.header + parts.body + parts.footer > 0);
	/**
	 * Without a Body the surface itself scrolls. With nothing focusable in it,
	 * it takes the tab stop, so a keyboard can scroll it (axe
	 * scrollable-region-focusable); Popover.Body does the same for itself.
	 */
	let scrollStop = $state(false);
	$effect(() => {
		const el = anchoredEl;
		scrollStop = false;
		if (!el || parts.body > 0) return;
		const update = () => {
			scrollStop = el.scrollHeight > el.clientHeight + 1 && tabbables(el).length === 0;
		};
		update();
		if (typeof ResizeObserver === "undefined") return;
		const sizes = new ResizeObserver(update);
		sizes.observe(el);
		for (const child of el.children) sizes.observe(child);
		return () => sizes.disconnect();
	});
	/** Without a Title or a name of its own it borrows the trigger's. */
	const labelledby = $derived(
		ariaLabelledby ??
			(ariaLabel ? undefined : parts.title > 0 ? named.title : ctx.trigger?.id || undefined),
	);
	const describedby = $derived(ariaDescribedby ?? (parts.description > 0 ? named.description : undefined));
	if (DEV) {
		$effect(() => {
			if (ctx.open && surfaceEl && !ariaLabel && !ariaLabelledby && parts.title === 0)
				warnOnce("Aurora: a Popover.Content has no name: give it a Popover.Title or an `aria-label`.");
		});
	}

	// ── dismissal: the first reason wins, once per open cycle ───────────────
	let reported: OverlayDismissReason | null = null;
	/** A Tab went on from the trigger: do not pull focus back. */
	let focusMoved = false;
	/** What had focus when it opened: where focus returns without a trigger or an anchor. */
	let openedFrom: HTMLElement | null = null;
	$effect.pre(() => {
		if (!ctx.open) return;
		untrack(() => {
			reported = null;
			focusMoved = false;
			// Closed and opened again in one go (a caller that refuses in `onOpenChange`), focus is still in here.
			held = !!anchoredEl?.contains(document.activeElement);
			const active = document.activeElement;
			openedFrom = active instanceof HTMLElement && active !== document.body ? active : null;
		});
	});
	function report(reason: OverlayDismissReason): void {
		if (reported) return;
		reported = reason;
		onDismiss?.({ reason });
		// A controlled `open` that refused keeps the cycle: the next try reports again.
		void tick().then(() => {
			if (!gone && ctx.open) reported = null;
		});
	}

	function focusHome(): HTMLElement | null {
		const inAnchor = anchorEl && anchorEl.tabIndex < 0 && (tabbables(anchorEl)[0] ?? anchorEl);
		const candidates = [returnFocus?.(), ctx.trigger, inAnchor || anchorEl, openedFrom];
		return candidates.find((el) => focusable(el)) ?? ctx.trigger ?? null;
	}

	// ── the anchored surface ────────────────────────────────────────────────
	const direction = $derived.by(() => {
		if (dir) return dir;
		const own = ctx.open && (anchorEl ?? ctx.trigger)?.closest("[dir]")?.getAttribute("dir");
		return own === "rtl" || own === "ltr" ? own : aurora.dir;
	});
	const PHYSICAL = {
		start: { ltr: "left", rtl: "right" },
		end: { ltr: "right", rtl: "left" },
	} as const;
	const legacySide = $derived(side === "left" || side === "right");
	const physicalSide = $derived(side === "start" || side === "end" ? PHYSICAL[side][direction] : side);
	/** The side it landed on, in the words `side` was given in. */
	function stampedSide(placed: unknown): string | undefined {
		if (legacySide || (placed !== "left" && placed !== "right")) return placed as string | undefined;
		return (placed === "left") === (direction === "ltr") ? "start" : "end";
	}
	/** An anchor without a box (a test DOM, `display: contents`) is never scrolled out of view. */
	const hasBox = $derived.by(() => {
		const box = ctx.open ? (anchorEl ?? ctx.trigger)?.getBoundingClientRect() : undefined;
		return !!box && box.width > 0 && box.height > 0;
	});
	const boundary = $derived(collisionBoundary ?? (scoped && !portalDisabled ? portalTo : undefined));

	const inOrigin = (t: EventTarget | null) =>
		t instanceof Node && (!!ctx.trigger?.contains(t) || !!anchorEl?.contains(t));
	/** An overlay opened from this one (a Select's list, a dialog) is not outside. */
	function inLayerAbove(t: Element): boolean {
		const layer = t.closest(
			'[data-overlay-surface], [data-bits-floating-content-wrapper], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
		);
		const origin = ctx.trigger ?? anchorEl;
		return !!layer && !(origin && layer.contains(origin));
	}

	/** The last press; `asked` once the focus it moved has asked for it. */
	let press = { asked: false };
	$effect(() => {
		if (!ctx.open || engine !== "anchored") return;
		press = { asked: false };
		const pressed = () => {
			press = { asked: false };
		};
		document.addEventListener("pointerdown", pressed, true);
		return () => document.removeEventListener("pointerdown", pressed, true);
	});
	// The key that closes the surface comes later than this.
	trackKeys();
	// A press beside it closes it also while the page is busy.
	const earlyTap = createEarlyTap((e) => {
		if (inOrigin(e.target) || !interactOutsideBehavior.endsWith("close")) return;
		pressOutside(e);
		if (!e.defaultPrevented) ctx.setOpen(false);
	});
	$effect(() => {
		const node = anchoredEl;
		if (!ctx.open || engine !== "anchored" || !node || framed) return;
		return earlyTap.hold(node);
	});
	watchArrival(() => anchoredEl, () => ctx.open && engine === "anchored", () => ctx.complete(true));
	function pressOutside(e: PointerEvent): void {
		if (earlyTap.heard()) return refusePress(e);
		if (ignoreToasterPress(e)) return;
		// The press gave another control focus, and that move got its answer.
		if (press.asked || pressInside(anchoredEl, e)) return refusePress(e);
		onInteractOutside?.(e);
		if (e.defaultPrevented || inOrigin(e.target)) return;
		report("outside");
	}
	function focusOutside(e: FocusEvent): void {
		onFocusOutside?.(e);
		if (trapFocus || !ctx.open || e.defaultPrevented) return;
		if (interactOutsideBehavior === "ignore" || interactOutsideBehavior === "defer-otherwise-ignore") return;
		const target = e.target;
		if (!(target instanceof Element) || inOrigin(target) || inLayerAbove(target) || ignoreToasterPress(e)) return;
		press.asked = true;
		if (onInteractOutside) {
			// A native focusin cannot be cancelled; the caller gets one that can.
			const ask = new FocusEvent("focusin", { cancelable: true, relatedTarget: e.relatedTarget });
			Object.defineProperty(ask, "target", { value: target });
			onInteractOutside(ask);
			if (ask.defaultPrevented) return;
		}
		report("outside");
		ctx.setOpen(false);
	}
	/**
	 * Tab off either end: close, and go on from the trigger. The surface is
	 * portalled to the end of the page, so the browser's own Tab would leave
	 * the document from there. Forward the browser runs on from the trigger,
	 * unless an overlay around it has the Tab end or go round there; backward
	 * the trigger is the stop.
	 */
	function onSurfaceKeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }): void {
		onkeydown?.(e);
		if (e.key !== "Tab" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
		const active = document.activeElement;
		const box = anchoredEl;
		if (trapFocus || framed || !ctx.open || !box?.contains(active)) return;
		if (!tabLeaves(box, active, e.shiftKey)) return;
		const home = focusHome();
		if (!home) return;
		report("outside");
		ctx.setOpen(false);
		if (ctx.open) return e.preventDefault();
		focusMoved = true;
		returnFocusTo(home);
		if (e.shiftKey || tabGoesOn(home, box)) e.preventDefault();
	}

	const once = createFocusOnce(() => ctx.open, () => anchoredEl);
	function openAnchored(e: Event): void {
		if (once.hadIt(e)) return;
		if (swapping) {
			e.preventDefault();
			if (anchoredEl) focusSwapped(anchoredEl);
			return;
		}
		onOpenAutoFocus?.(e);
		if (e.defaultPrevented) return;
		if (framed || initialFocus === "none") return e.preventDefault();
		if (initialFocus === "auto") return;
		e.preventDefault();
		const target =
			typeof initialFocus === "function"
				? initialFocus()
				: anchoredEl?.querySelector<HTMLElement>('[data-slot="popover-title"]');
		const el = target ?? anchoredEl;
		if (el && el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
		el?.focus({ preventScroll: true });
	}
	function closeAnchored(e: Event): void {
		if (once.stays(e)) return;
		if (swapping) return e.preventDefault();
		onCloseAutoFocus?.(e);
		if (e.defaultPrevented) return;
		e.preventDefault();
		// Focus that was never in here, or has gone elsewhere since, stays there.
		if (framed || focusMoved || !held) return;
		const active = document.activeElement;
		if (active && active !== document.body && !anchoredEl?.contains(active) && !inOrigin(active)) return;
		const home = focusHome();
		if (home) returnFocusTo(home);
	}

	// ── the sheet ───────────────────────────────────────────────────────────
	/** Ask a caller's focus handler; true when it took over. */
	function takenOver(handler: ((event: Event) => void) | undefined): boolean {
		if (!handler) return false;
		const e = new Event("focus", { cancelable: true });
		handler(e);
		return e.defaultPrevented;
	}
	const sheetInitialFocus = $derived.by(() => {
		if (!swapping && !onOpenAutoFocus) return initialFocus;
		return () => {
			const el = sheetEl ?? document.getElementById(contentId);
			if (!el) return null;
			if (swapping) return swapTarget(el);
			const active = takenOver(onOpenAutoFocus) ? document.activeElement : null;
			if (active instanceof HTMLElement && el.contains(active)) return active;
			return typeof initialFocus === "function"
				? initialFocus()
				: el.querySelector<HTMLElement>('[data-slot="sheet-title"]');
		};
	});
	function sheetReturnFocus(): HTMLElement | null {
		if (!swapping && takenOver(onCloseAutoFocus)) {
			const active = document.activeElement;
			if (active instanceof HTMLElement && focusable(active)) return active;
		}
		return focusHome();
	}
</script>

<!-- Docked, the surface and its parts keep the Sheet's `data-slot` names: the
     Sheet's layout is keyed on them. `data-popover-content` marks both. -->
{#if engine === "anchored"}
	<PopoverPrimitive.Portal to={portalTo} disabled={portalDisabled}>
		<PopoverPrimitive.Content
			bind:ref={() => anchoredEl, (el) => (ref = refAfter("anchored", el))}
			data-slot={slot}
			data-aurora-plane="overlay"
			id={contentId}
			{role}
			side={physicalSide}
			{align}
			{sideOffset}
			{alignOffset}
			{arrowPadding}
			{avoidCollisions}
			collisionBoundary={boundary}
			{collisionPadding}
			{sticky}
			hideWhenDetached={hideWhenDetached && hasBox}
			{updatePositionStrategy}
			{strategy}
			dir={direction}
			{preventScroll}
			{preventOverflowTextSelection}
			{forceMount}
			{trapFocus}
			customAnchor={anchorTo}
			interactOutsideBehavior={framedByContext ? "ignore" : interactOutsideBehavior}
			escapeKeydownBehavior={framedByContext ? "ignore" : escapeKeydownBehavior}
			onOpenAutoFocus={openAnchored}
			onCloseAutoFocus={closeAnchored}
			onEscapeKeydown={(e) => {
				onEscapeKeydown?.(e);
				if (!e.defaultPrevented) report("escape");
			}}
			onInteractOutside={pressOutside}
			onFocusOutside={focusOutside}
			onkeydown={onSurfaceKeydown}
			aria-label={ariaLabel}
			aria-labelledby={labelledby}
			aria-describedby={describedby}
			class={cn(
				// Fades and scales out of its trigger (--elev-3, the menu level); the
				// nested radius role reads this surface's corner and padding.
				// The transparent outline is the edge forced colours paints (the
				// shadow is dropped there). Not a border: the shadow's hairline
				// lies inside one, and the ground beyond it reads as a second
				// rim. Width, padding and the pinned parts live in popover.css.
				OVERLAY_ANCHORED,
				"origin-(--bits-popover-content-transform-origin) bg-popover text-popover-foreground rounded-surface shadow-elev-3 [--nest-outer:var(--radius-surface)] [--nest-pad:var(--popover-pad)]",
				scrollStop
					? "outline outline-transparent outline-offset-0 focus-visible:focus-ring-inset"
					: "outline! outline-transparent! outline-offset-0!",
				className
			)}
			{...restProps as AnchoredRest}
		>
			{#snippet child({ props, wrapperProps, open: shown })}
				{@const stamped = {
					...props,
					id: contentId,
					...(scrollStop ? { tabindex: 0 } : {}),
					...densityAttrs(density),
					"data-overlay-surface": "",
					"data-presentation": "anchored",
					"data-size": size,
					"data-side": stampedSide(props["data-side"]),
					"data-match-trigger": matchTriggerWidth ? "" : undefined,
					"data-traps-focus": trapFocus ? "" : undefined,
					"data-has-parts": hasParts ? "" : undefined,
					"data-has-body": parts.body > 0 ? "" : undefined,
					"data-has-footer": parts.footer > 0 ? "" : undefined,
					"data-body-above": above ? "" : undefined,
					"data-body-below": below ? "" : undefined,
					"data-swap": swapping ? "" : undefined,
				}}
				{#if renderSurface}
					{@render renderSurface({ props: stamped, wrapperProps, open: shown })}
				{:else}
					<div {...wrapperProps}>
						<!-- Inert while it leaves, so the Tab that closed it never lands back in it. -->
						<div {...stamped} inert={!shown}>
							{@render children?.()}
						</div>
					</div>
				{/if}
			{/snippet}
		</PopoverPrimitive.Content>
	</PopoverPrimitive.Portal>
{:else if engine === "sheet" && Sheet}
	<Sheet
		bind:ref={() => sheetEl, (el) => (ref = refAfter("sheet", el))}
		swapped={swapping}
		id={contentId}
		{role}
		class={className}
		dir={direction}
		{density}
		initialFocus={sheetInitialFocus}
		returnFocus={sheetReturnFocus}
		{closeOnBack}
		{historyEntry}
		portal={portalDisabled ? null : portalTo}
		{onkeydown}
		onDismiss={({ reason }) => report(reason)}
		onEscapeKeydown={(e) => {
			onEscapeKeydown?.(e);
			if (escapeKeydownBehavior === "ignore") e.preventDefault();
		}}
		onInteractOutside={(e) => {
			onInteractOutside?.(e);
			if (interactOutsideBehavior === "ignore") e.preventDefault();
		}}
		aria-label={ariaLabel}
		aria-labelledby={labelledby}
		aria-describedby={ariaDescribedby}
		{...restProps}
		data-popover-content=""
		data-has-parts={hasParts ? "" : undefined}
		data-has-body={parts.body > 0 ? "" : undefined}
		data-has-footer={parts.footer > 0 ? "" : undefined}
		data-swap={swapping ? "" : undefined}
	>
		{#if renderSurface}
			{@render renderSurface({ props: {}, wrapperProps: {}, open: ctx.open })}
		{:else}
			{@render children?.()}
		{/if}
	</Sheet>
{/if}
