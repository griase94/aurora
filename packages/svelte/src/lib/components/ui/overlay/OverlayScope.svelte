<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type OverlayScopeProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children">,
		HTMLDivElement
	> & {
		/** The content: a preview, a frame, a phone mock. Overlays opened in it stay in it. */
		children: Snippet;
	};
</script>

<!--
@component
A live overlay container. Overlays opened inside portal into it, cover it
(not the page), lock its scroll (not the page's) and measure its box (not the
viewport), so a 20rem preview docks a dialog like a phone does. For a brand
preview, a docs frame that should stay usable, a phone mock.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { setOverlayPortal } from "./portal.js";
	import { frameCutsHeight } from "./framed.js";
	import { ScopeBox, setScopeBox } from "./scope.svelte.js";
	// Here and not in index.ts: a build drops what a module only imports for
	// its effect when it takes nothing but re-exports from that module.
	import "./overlay.css";

	let { ref = $bindable(null), class: className, children, ...rest }: OverlayScopeProps = $props();

	const box = new ScopeBox(frameCutsHeight());
	setScopeBox(box);
	setOverlayPortal(() => ref);

	$effect(() => {
		if (!ref) return;
		return box.observe(ref);
	});
</script>

<div
	bind:this={ref}
	data-slot="overlay-scope"
	data-overlay-scope=""
	data-compact={box.compact ? "" : undefined}
	data-short={box.short ? "" : undefined}
	class={cn("relative isolate [contain:layout_paint]", className)}
	{...rest}
>
	{@render children()}
</div>
