<!-- @kit-internal: a Handbuch helper, not a kit component (Atlas's register skips it). -->
<script lang="ts">
	/**
	 * Handbook helper (not exported from the kit): a frame an overlay can open
	 * inside, so a docs page shows a dialog, sheet or menu without the overlay
	 * covering the page, trapping focus or locking its scroll.
	 *
	 * A thin wrapper over OverlayScope plus `setFramedOverlays()`: the scope
	 * is the containing block of the surface's `position: fixed` and the
	 * portal target of every overlay inside, and measures its own box (a
	 * narrow frame docks a dialog like a phone does); the framed marker makes
	 * a Dialog in it a picture (no trap, no lock, no dismissal by Esc or a
	 * press elsewhere, no autofocus). The snippet still receives the frame's
	 * element, for surfaces that take a portal target (`portalProps={{ to }}`).
	 *
	 * `fit`: the frame grows to the surface's own height plus 3rem of scrim
	 * (`height` is then the minimum), so a specimen is never clipped at any
	 * width. For a dialog or a bottom sheet, whose height is its content; a
	 * side sheet fills the frame and keeps the fixed `height`.
	 *
	 * `motion`: off by default, the specimen is a still. An overlay that opens
	 * on page load would otherwise be measured (the Stage's hit area, axe's
	 * contrast) mid-arrival, at 96 % size and half opacity. Pass `motion` for
	 * a frame whose trigger replays the arrival.
	 *
	 * `page`: a quiet page drawn under the overlay, so its scrim dims a page
	 * the way it does in the app. Without one the scrim lies on an empty
	 * ground and reads as a grey slab (Atlas's wall tiles).
	 *
	 * `short`: the frame shows a low window, so an overlay in a frame under
	 * 30rem takes its form for one. Without it a low frame is a cut-out.
	 */
	import type { Snippet } from "svelte";
	import OverlayScope from "../overlay/OverlayScope.svelte";
	import { setFramedOverlays } from "../overlay/framed.js";

	let {
		children,
		height = "30rem",
		label,
		fit = false,
		motion = false,
		page = false,
		short = false,
	}: {
		children: Snippet<[HTMLElement]>;
		height?: string;
		label?: string;
		fit?: boolean;
		motion?: boolean;
		page?: boolean;
		short?: boolean;
	} = $props();

	setFramedOverlays({
		get short() {
			return short;
		},
	});

	const SURFACE = '[data-slot="dialog-content"], [data-slot="sheet-content"][data-side="bottom"], [data-slot="sheet-content"][data-side="top"]';
	const SCRIM_PX = 48;

	let el = $state<HTMLDivElement | null>(null);
	let surfacePx = $state(0);

	$effect(() => {
		if (!fit || !el) return;
		const frame = el;
		let ro: ResizeObserver | null = null;
		const watch = () => {
			const s = frame.querySelector<HTMLElement>(SURFACE);
			if (!s) return;
			ro?.disconnect();
			ro = new ResizeObserver(() => (surfacePx = s.scrollHeight));
			ro.observe(s);
			surfacePx = s.scrollHeight;
		};
		const mo = new MutationObserver(watch);
		mo.observe(frame, { childList: true, subtree: true });
		watch();
		return () => {
			mo.disconnect();
			ro?.disconnect();
		};
	});

	const shownHeight = $derived(fit && surfacePx ? `max(${height}, ${surfacePx + SCRIM_PX}px)` : height);
</script>

<!-- Never wider than 64rem: on an ultrawide canvas a frame the width of the
     window drew a 3400px band of scrim around a 520px dialog. -->
<figure class="m-0 flex w-full min-w-0 max-w-5xl flex-col gap-2">
	{#if label}<figcaption class="text-meta text-ink-500"><bdi dir="ltr">{label}</bdi></figcaption>{/if}
	<!-- Forced colours draw no frame, so its rounding would only cut the
	     corners off the edge of a docked surface at its bottom. -->
	<OverlayScope
		bind:ref={el}
		data-overlay-frame={motion ? "motion" : "still"}
		data-fit={fit ? "" : undefined}
		class="w-full overflow-hidden rounded-surface bg-background shadow-elev-1 forced-colors:rounded-none"
		style="height: {shownHeight}"
	>
		{#if page}
			<!-- Shapes large and inked enough to survive the scrim's blur: a
			     title, the page's one pink action, and rows with a figure each,
			     so the dimmed ground reads as a page, not a grey slab. The darker
			     ink and the figure's width are inline styles: this file is in the
			     app's Tailwind scan, and the ghost page alone would add two
			     utilities to every app visitor's CSS. -->
			<div class="absolute inset-0 flex flex-col gap-2.5 p-5" aria-hidden="true" data-ghost-page>
				<div class="flex items-center justify-between gap-4">
					<div class="h-4 w-2/5 rounded-full" style:background-color="var(--color-ink-700)"></div>
					<div class="h-9 w-24 rounded-control bg-primary"></div>
				</div>
				{#each [0.55, 0.4, 0.62, 0.48] as w, i (i)}
					<div class="flex h-12 items-center gap-3 rounded-control bg-card px-4 shadow-elev-1">
						<div class="h-2.5 rounded-full bg-ink-500" style:width="{w * 60}%"></div>
						<div class="ms-auto h-2.5 rounded-full" style:width="3.5rem" style:background-color="var(--color-ink-700)"></div>
					</div>
				{/each}
			</div>
		{/if}
		{#if el}{@render children(el)}{/if}
	</OverlayScope>
</figure>
