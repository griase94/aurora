<script lang="ts" module>
	import type { ComponentProps, Snippet } from 'svelte';
	import type { OverlayMotion } from '../overlay-motion/index.js';
	import type { Content as SheetContent } from '../sheet/index.js';
	import { useAurora } from '../_shared/aurora-context.js';

	/**
	 * Navigate OUT of an open sheet. `replaceState` consumes the sheet's own
	 * history entry, so the destination replaces it instead of leaving a sheet
	 * the Back button would re-open.
	 *
	 * Call it during component initialisation: it reads the AuroraContext
	 * router there and returns the function that navigates.
	 */
	export function useNavigateFromSheet(): (href: string) => void {
		const { router } = useAurora();
		return (href) => void router.goto(href, { replaceState: true });
	}

	/**
	 * How the sheet offers a named way out besides Esc, the scrim, the drag and
	 * Back (none of which a voice-control, switch or screen-reader user on a
	 * phone can name). `button`: the overlay close X in the corner, always.
	 * `focus`: the same X, visually hidden until keyboard focus reaches it.
	 * The owner's pick; the default is the one place.
	 */
	export type BottomSheetDismiss = 'button' | 'focus';
	export const BOTTOM_SHEET_DISMISS: BottomSheetDismiss = 'button';

	export interface BottomSheetProps {
		/**
		 * Reads the sheet's own `page.state` flag. A getter, not a value: the
		 * primitive has to re-read it at dismiss time to stay idempotent.
		 */
		isOpen: () => boolean;
		/**
		 * Closes the sheet without history, for when the router left no entry of
		 * its own on top (a router stand-in that only writes `page.state`, an
		 * entry already popped). Default: clear the router's shallow state with
		 * `replaceState`.
		 */
		onclose?: () => void;
		/** The sheet's heading and accessible name. */
		title: string;
		/** A sentence under the title; with `srOnlyHeader` it is read by screen readers only. */
		description?: string;
		/** Title/description carry the surface for screen readers only. */
		srOnlyHeader?: boolean;
		/** The named dismiss control; see {@link BottomSheetDismiss}. */
		dismiss?: BottomSheetDismiss;
		/** @deprecated No-op: the sheet arrives, and a released drag settles, on the spring. */
		motion?: OverlayMotion;
		/** Where the sheet portals to (default: body). Docs and the lab frame it in a phone. */
		portalProps?: ComponentProps<typeof SheetContent>['portalProps'];
		/** Extra props for the surface (bits-ui Dialog.Content), e.g. a framed preview's positioning. */
		contentProps?: Record<string, unknown>;
		'data-testid'?: string;
		children: Snippet;
	}
</script>

<script lang="ts">
	/**
	 * BottomSheet — the mobile sheet chrome, once.
	 *
	 * CreateSheet and MehrSheet had built the same four mechanisms side by side,
	 * and each one is the sort that breaks quietly:
	 *
	 *  - HISTORY: the open state IS a history entry (shallow routing), so Android
	 *    Back and the iOS edge-swipe close the sheet instead of the page. Dismiss
	 *    must be idempotent — Esc plus a drag would otherwise pop twice and take
	 *    the page with it.
	 *  - FOCUS RETURN: `pushState` opens the sheet without bits-ui ever seeing a
	 *    trigger, so nothing restores focus on close. The element that had focus
	 *    at open time is captured and re-focused.
	 *  - DRAG-DISMISS: 1:1 finger tracking from the grabber; 96px or a
	 *    downward flick commits. A grab mid-open (or mid-settle) takes the
	 *    surface from where the curve has it, so the finger interrupts it.
	 *    A release that does not commit settles back on the sheet's own
	 *    curve, from where the finger let go.
	 *  - SAFE AREA + motion: the overlay motion contract (the spring), run as
	 *    transitions so a close during the open retargets; padding clear of
	 *    the home indicator, and a 24px bleed of the sheet's own ground below
	 *    its edge, so the spring's 1 % past rest never uncovers the screen.
	 *
	 * What stays at the callsite: the content, and which `page.state` key owns it.
	 */
	import * as Sheet from '../sheet/index.js';
	import { CloseButton, CLOSE_PLACEMENT } from '../close-button/index.js';

	const { router } = useAurora();

	let {
		isOpen,
		onclose,
		title,
		description,
		srOnlyHeader = false,
		dismiss: dismissMode = BOTTOM_SHEET_DISMISS,
		motion,
		portalProps,
		contentProps,
		'data-testid': testId,
		children
	}: BottomSheetProps = $props();

	const open = $derived(isOpen());

	let triggerEl: HTMLElement | null = null;
	$effect(() => {
		if (open && triggerEl === null) {
			triggerEl = document.activeElement as HTMLElement | null;
		} else if (!open) {
			triggerEl = null;
		}
	});

	function dismiss(): void {
		// Only pop history when WE still own the top entry, so a double dismiss
		// (Esc + drag, or Back + close) never runs history.back() twice.
		if (!isOpen()) return;
		const t = triggerEl;
		// The sheet's open state is a history entry ONLY when the router really
		// pushed one that is still on top. Anything else must never call
		// `history.back()`: on a phone that navigated the whole window away.
		if (router.hasShallowEntry()) history.back();
		else if (onclose) onclose();
		else router.replaceState('', {});
		setTimeout(() => t?.focus?.(), 0);
	}

	// ── Drag-dismiss 1:1 (grabber zone) ─────────────────────────────────────
	const DISMISS_AFTER_PX = 96;
	/** A downward flick this fast (px/ms) commits even below the distance. */
	const FLICK_PX_PER_MS = 0.6;
	const FLICK_MIN_PX = 24;
	let dragY = $state(0);
	/** idle → dragging (1:1, no transition) → released: settle back, or leave. */
	let phase = $state<'idle' | 'dragging' | 'leaving'>('idle');
	let startY = 0;
	/** Where the surface was when the finger took it (0 = at rest). */
	let grabFrom = 0;
	let lastY = 0;
	/** The sheet surface, so a grab can read where the curve has it right now. */
	let surface: HTMLElement | null = $state(null);
	let lastT = 0;
	let velocity = 0;

	/**
	 * Where the surface is on screen right now, relative to rest: mid-open,
	 * mid-settle or mid-close it is part-way through a transition. Grabbing
	 * there takes it from THAT spot, so the finger interrupts the curve
	 * instead of snapping the sheet to rest first.
	 */
	function liveOffsetY(): number {
		if (!surface) return 0;
		const t = getComputedStyle(surface).translate;
		if (!t || t === 'none') return 0;
		// mid-transition the value can be a percentage of the sheet's height
		const raw = t.split(' ')[1] ?? '0';
		const n = parseFloat(raw);
		const y = raw.endsWith('%') ? (n / 100) * surface.offsetHeight : n;
		return Number.isFinite(y) ? Math.max(0, y) : 0;
	}

	function onPointerDown(e: PointerEvent): void {
		if (!open) return;
		const from = liveOffsetY();
		grabFrom = from;
		phase = 'dragging';
		dragY = from;
		startY = e.clientY - from;
		lastY = e.clientY;
		// 0 = no move sampled yet: the first move after the press only records
		lastT = 0;
		velocity = 0;
		(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
	}
	function onPointerMove(e: PointerEvent): void {
		if (phase !== 'dragging') return;
		const dt = e.timeStamp - lastT;
		// Two MOVE samples with real time between them make a velocity; a
		// single move (or a synthetic one with no time) never counts as a flick.
		if (dt > 0 && lastT > 0) velocity = (e.clientY - lastY) / dt;
		lastY = e.clientY;
		lastT = e.timeStamp;
		dragY = Math.max(0, e.clientY - startY);
	}
	function onPointerEnd(): void {
		if (phase !== 'dragging') return;
		// The FINGER's travel decides, not the offset: a sheet taken mid-open
		// sits far from rest, and a tap on its grabber must not dismiss it.
		const travel = dragY - grabFrom;
		const commit =
			travel > DISMISS_AFTER_PX || (travel > FLICK_MIN_PX && velocity > FLICK_PX_PER_MS);
		if (commit) {
			// Leave from where the finger let go: the transition runs from dragY
			// to off-screen instead of snapping up first.
			phase = 'leaving';
			dismiss();
		} else {
			// Hand the position back to the stylesheet: the sheet settles from
			// dragY to rest on its own curve (transition, so it is interruptible).
			phase = 'idle';
			dragY = 0;
		}
	}

	// Closed (by the drag or anything else): hand the position back to the
	// stylesheet, whose closed state is the same off-screen translate.
	$effect(() => {
		if (!open) {
			phase = 'idle';
			dragY = 0;
		}
	});

	const dragStyle = $derived(
		phase === 'dragging'
			? `translate: 0 ${dragY}px; transition: none;`
			: phase === 'leaving'
				? 'translate: 0 100%;'
				: undefined
	);
</script>

<Sheet.Root
	bind:open={
		() => open,
		(v) => {
			if (!v) dismiss();
		}
	}
>
	<Sheet.Content
		side="bottom"
		bind:ref={surface}
		{motion}
		{portalProps}
		showCloseButton={false}
		data-has-close=""
		class="gap-0 border-hairline bg-background pb-[max(env(safe-area-inset-bottom),1rem)] after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-inherit after:content-['']"
		style={dragStyle}
		data-testid={testId}
		{...contentProps}
	>
		<!-- Grabber (4px grid) — also the drag-dismiss handle -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="cursor-grab touch-none pb-2 pt-2 {dismissMode === 'button' && srOnlyHeader ? 'min-h-12' : ''}"
			data-testid="sheet-grabber"
			onpointerdown={onPointerDown}
			onpointermove={onPointerMove}
			onpointerup={onPointerEnd}
			onpointercancel={onPointerEnd}
		>
			<div aria-hidden="true" class="mx-auto h-1 w-9 rounded-full bg-ink-300"></div>
		</div>

		<Sheet.Title
			class={srOnlyHeader ? 'sr-only' : 'ps-5 pe-5 text-left in-data-has-close:pe-14'}
		>
			{title}
		</Sheet.Title>
		{#if description}
			<Sheet.Description class={srOnlyHeader ? 'sr-only' : 'text-meta px-5 pt-1 text-left text-ink-500'}>
				{description}
			</Sheet.Description>
		{/if}

		{@render children()}

		<!-- Last in the DOM, so opening still focuses the first choice; in the
		     overlay corner, centred on the title's first line (or in the
		     grabber row, which grows to hold it when the title is hidden). -->
		<CloseButton
			class="{CLOSE_PLACEMENT} z-10 {dismissMode === 'focus' ? 'not-focus-visible:sr-only' : ''}"
			data-testid="sheet-close"
			onclick={dismiss}
		/>
	</Sheet.Content>
</Sheet.Root>
