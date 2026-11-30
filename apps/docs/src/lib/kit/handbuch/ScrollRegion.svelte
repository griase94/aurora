<script lang="ts">
	import type { Snippet } from "svelte";

	/**
	 * A horizontal scroll region a keyboard can reach.
	 *
	 * Every table, Stage and code block in the Handbuch sits in one, so a 390
	 * phone scrolls the wide thing instead of the page (scrollWidth == 390 on every docs page). While the content overflows, the region is a named
	 * tab stop (axe `scrollable-region-focusable`, WCAG 2.1.1) and the edge
	 * with more behind it fades (`data-kit-more` right, `data-kit-more-below`
	 * bottom, preview.css; a `specimen` region shades it instead, see the
	 * prop) so the cut reads as "scrolls": a capped code block
	 * that ended on a blank line looked complete with 60% of it hidden.
	 * When everything fits it is a plain box: a tab stop that scrolls nothing
	 * is a stop with nothing to do.
	 */
	interface Props {
		/** What the region holds, e.g. "Variant matrix, Light". */
		label: string;
		children: Snippet;
		class?: string;
		style?: string;
		/**
		 * The region is page UI (a keyboard, sizes or tokens table), not a
		 * specimen: its Canvas draws no card (preview.css, `data-kit-bare`).
		 */
		bare?: boolean;
		/**
		 * "x": the region scrolls sideways only, and clips nothing until its
		 * content is wider than it. An Anatomy specimen paints past its own
		 * box (a focus ring, the button glow, the pins): an always-on scroller
		 * cut all three, and a vertical one put the bottom fade over the demo.
		 * Once it is wide it scrolls sideways and hides the vertical overhang,
		 * so the caller pads it by that overhang (Anatomy.svelte).
		 */
		axis?: "x" | "both";
		/**
		 * false: a named group instead of a region landmark, for content that
		 * carries landmarks of its own (an Anatomy of MemberShell or ListHead
		 * holds a banner and a main, which must stay top-level).
		 */
		landmark?: boolean;
		/**
		 * The region holds specimens (a variant matrix, a Stage, a Do/Don't):
		 * its cut edge casts a shadow instead of fading, so a button cut at the
		 * edge still shows its real fill. A fade over a gradient Button read as
		 * a variant that fades to the page (Button at 390).
		 */
		specimen?: boolean;
	}

	let {
		label,
		children,
		class: className = "",
		style,
		bare = false,
		axis = "both",
		landmark = true,
		specimen = false,
	}: Props = $props();

	let el = $state<HTMLDivElement>();
	let overflows = $state(false);
	let more = $state(false);
	let less = $state(false);
	let below = $state(false);

	function sync() {
		if (!el) return;
		// Exactly axe's test (scrollable-region-focusable): one pixel of
		// overflow already makes the box scrollable, so it must be a stop.
		const wide = el.scrollWidth > el.clientWidth;
		// A code block with a max height scrolls down as well as sideways.
		const tall = axis === "both" && el.scrollHeight > el.clientHeight;
		overflows = wide || tall;
		more = wide && el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
		// Scrolled away from the start: a specimen region shades that edge too.
		less = wide && el.scrollLeft > 1;
		below = tall && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
	}

	$effect(() => {
		if (!el || typeof ResizeObserver === "undefined") return;
		const watch = new ResizeObserver(sync);
		watch.observe(el);
		// The content can grow without the box changing size (a frame that
		// widens inside a fixed column), so the first child is watched too.
		if (el.firstElementChild) watch.observe(el.firstElementChild);
		sync();
		return () => watch.disconnect();
	});
</script>

<!-- A scrollable region must be focusable for keyboard scrolling (WCAG 2.1.1,
     axe scrollable-region-focusable); Svelte's check does not know that case. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={el}
	role={overflows ? (landmark ? "region" : "group") : undefined}
	aria-label={overflows ? label : undefined}
	tabindex={overflows ? 0 : undefined}
	data-kit-more={more ? "" : undefined}
	data-kit-less={less ? "" : undefined}
	data-kit-specimen={specimen ? "" : undefined}
	data-kit-more-below={below ? "" : undefined}
	data-kit-bare={bare ? "" : undefined}
	onscroll={sync}
	{style}
	class={[
		"kit-scroll max-w-full min-w-0 overscroll-x-contain",
		axis === "both" && "overflow-x-auto",
		axis === "x" && (overflows ? "overflow-x-auto overflow-y-hidden" : "overflow-visible"),
		className,
	]}
>
	{@render children()}
</div>
