<script lang="ts" module>
	import { tv, type VariantProps } from "tailwind-variants";

	/**
	 * IconSwap — two glyphs in ONE fixed cell, cross-faded on a state change.
	 *
	 * Both icons stay mounted, stacked in a 1×1 grid, so a swap never nudges the
	 * label beside it and never pops (an `{#if}` swap on a 14px glyph reads as a
	 * flicker, not as a change). The outgoing glyph shrinks to 0.5, blurs 2px and
	 * fades while the incoming one does the reverse, over --dur-base.
	 *
	 * `draw`: the incoming glyph (b) is simply there and its strokes draw in
	 * (stroke-dashoffset 1 → 0 over --dur-base; a host retunes it through
	 * `--dur-draw`, `--ease-draw` and `--draw-delay`). Meant for success checks; any
	 * stroked icon works (lucide, or your own SVG).
	 *
	 * Motion is never the only channel: colour (the host's), the glyph shape
	 * and an optional `label` carry the change. The label is spoken through
	 * the shared polite region OUTSIDE the host ($lib/a11y/announce), so it
	 * never becomes part of a button's accessible name. Reduced motion: the two
	 * glyphs cross-fade, without scale or blur; with `draw`, b is there at once,
	 * complete, while a fades out.
	 */
	export const iconSwapVariants = tv({
		base: "relative inline-grid shrink-0 place-items-center align-middle [&_[data-layer]]:[grid-area:1/1] [&_[data-layer]]:grid [&_[data-layer]]:place-items-center",
		variants: {
			size: {
				/** The host sizes the svg (e.g. Button's `[&_svg]:size-4`). */
				inherit: "",
				sm: "[&_svg]:size-3.5",
				md: "[&_svg]:size-4",
				lg: "[&_svg]:size-5",
			},
		},
		defaultVariants: { size: "inherit" },
	});

	export type IconSwapSize = NonNullable<VariantProps<typeof iconSwapVariants>["size"]>;
</script>

<script lang="ts">
	import { untrack, type Snippet } from "svelte";
	import { cn } from "../../../utils.js";
	import { announce as announcePolite } from "../../../a11y/announce.js";

	let {
		swapped = false,
		draw = false,
		label,
		announce = announcePolite,
		size = "inherit",
		instant = false,
		class: className,
		a,
		b,
	}: {
		/** false shows `a`, true shows `b`. */
		swapped?: boolean;
		/** `b`'s strokes draw in instead of cross-fading in. */
		draw?: boolean;
		/**
		 * Spoken (politely) each time `b` appears, e.g. „Kopiert". It goes to a
		 * live region outside the host, so the host's name stays „Kopieren".
		 * Leave it out when the host already announces (CopyAnnouncer, a toast).
		 */
		label?: string;
		/** Where `label` is spoken. Default: the shared polite region. */
		announce?: (message: string) => void;
		/** The icon size: `sm`, `md`, `lg`, or `inherit` (default) when the host sizes the svg. */
		size?: IconSwapSize;
		/** Force the instant path (a still, a test). */
		instant?: boolean;
		class?: string;
		/** The resting glyph. */
		a: Snippet;
		/** The swapped-in glyph. */
		b: Snippet;
	} = $props();

	let bLayer: HTMLSpanElement | undefined = $state();

	// draw: every stroked shape in b gets pathLength=1, so one dash of length 1
	// covers it whatever its real length. A MutationObserver re-marks shapes
	// when b's markup changes after mount (a snippet that swaps its paths).
	const SHAPES = "path, line, polyline, polygon, circle, ellipse, rect";
	$effect(() => {
		if (!draw || !bLayer) return;
		const layer = bLayer;
		const mark = () => {
			for (const el of layer.querySelectorAll(SHAPES)) {
				if (el.getAttribute("pathLength") !== "1") el.setAttribute("pathLength", "1");
			}
		};
		mark();
		if (typeof MutationObserver === "undefined") return;
		const mo = new MutationObserver(mark);
		mo.observe(layer, { childList: true, subtree: true });
		return () => mo.disconnect();
	});

	// label: speak it when b APPEARS (a → b), never on mount and never on b → a.
	let wasSwapped = untrack(() => swapped);
	$effect(() => {
		const now = swapped;
		if (now && !wasSwapped && label) announce(label);
		wasSwapped = now;
	});
</script>

<span
	data-slot="icon-swap"
	data-state={swapped ? "b" : "a"}
	data-draw={draw ? "" : undefined}
	data-instant={instant ? "" : undefined}
	class={cn(iconSwapVariants({ size }), "icon-swap", className)}
>
	<span data-layer="a" aria-hidden={swapped ? "true" : undefined} inert={swapped}>{@render a()}</span>
	<span data-layer="b" bind:this={bLayer} aria-hidden={swapped ? undefined : "true"} inert={!swapped}
		>{@render b()}</span
	>
</span>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.icon-swap > [data-layer] {
			transition-property: opacity, scale, filter;
			transition-duration: var(--dur-swap, var(--dur-base));
			transition-timing-function: var(--ease-out);
		}
		.icon-swap[data-state="a"] > [data-layer="b"],
		.icon-swap[data-state="b"] > [data-layer="a"] {
			opacity: 0;
			scale: var(--swap-scale, 0.5);
			filter: blur(var(--swap-blur, 2px));
		}

		/* draw: b arrives at full size, instantly visible, and its strokes draw.
		   On the way out it fades like any glyph; the dash resets only after the
		   fade, so the check never un-draws in view. */
		.icon-swap[data-draw] > [data-layer="b"] :global(:is(path, line, polyline, polygon, circle, ellipse, rect)) {
			stroke-dasharray: 1;
			stroke-dashoffset: 1;
			transition: stroke-dashoffset 0s linear var(--dur-swap, var(--dur-base));
		}
		.icon-swap[data-draw][data-state="a"] > [data-layer="b"] {
			scale: 1;
			filter: none;
		}
		.icon-swap[data-draw][data-state="b"] > [data-layer="b"] {
			transition-duration: 1ms;
		}
		.icon-swap[data-draw][data-state="b"] > [data-layer="b"] :global(:is(path, line, polyline, polygon, circle, ellipse, rect)) {
			stroke-dashoffset: 0;
			transition: stroke-dashoffset var(--dur-draw, var(--dur-base)) var(--ease-draw, var(--ease-out))
				var(--draw-delay, 0ms);
		}

		.icon-swap[data-instant] > [data-layer],
		.icon-swap[data-instant] > [data-layer] :global(*) {
			transition: none !important;
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.icon-swap > [data-layer] {
				transition-property: opacity !important;
				scale: none !important;
				filter: none !important;
			}
			.icon-swap[data-draw][data-state="b"] > [data-layer="b"] :global(*) {
				transition: none !important;
			}
		}
	}
</style>
