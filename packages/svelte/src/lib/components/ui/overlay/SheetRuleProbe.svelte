<!-- @kit-internal: a Handbuch helper, not a kit component (Atlas's register skips it). -->
<script lang="ts">
	/**
	 * Handbook helper (not exported from the kit): the "Sheet rule" story's
	 * verdict, read the way an overlay reads it. It sets the policy for its
	 * subtree with `setOverlayPolicy({ sheetRule })` and asks
	 * `overlayPresentation()`, so the page shows what the policy resolves
	 * over the live viewport and pointer. The policy is read once, at
	 * initialisation: key the probe on the rule to switch it.
	 */
	import { setOverlayPolicy, type OverlaySheetRule } from "./policy.js";
	import { overlayPresentation } from "./presentation.svelte.js";
	import { MediaQuery } from "svelte/reactivity";

	let { sheetRule }: { sheetRule: OverlaySheetRule } = $props();

	// svelte-ignore state_referenced_locally
	setOverlayPolicy({ sheetRule });
	const pres = overlayPresentation();
	// Shown beside the verdict only; the verdict itself is the policy's.
	const narrowQuery = new MediaQuery("(width < 768px)", false);
</script>

<div class="flex max-w-xl flex-col gap-3" data-sheet-rule={sheetRule}>
	<p class="text-body m-0 text-ink-900">
		Rule <code>{sheetRule}</code>: an anchored surface opens as
		<strong data-sheet-verdict>{pres.sheet ? "a bottom sheet" : "an anchored popover"}</strong>.
	</p>
	<dl class="text-meta m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ink-500">
		<dt>Inline size under 40rem</dt>
		<dd class="m-0">{pres.compact ? "yes" : "no"}</dd>
		<dt>Block size under 30rem</dt>
		<dd class="m-0">{pres.short ? "yes" : "no"}</dd>
		<dt>Inline size under 768px</dt>
		<dd class="m-0">{narrowQuery.current ? "yes" : "no"}</dd>
		<dt>Coarse pointer</dt>
		<dd class="m-0">{pres.coarse ? "yes" : "no"}</dd>
	</dl>
	<div class="relative h-24 overflow-hidden rounded-surface bg-card shadow-elev-1" aria-hidden="true">
		{#if pres.sheet}
			<div class="absolute inset-x-0 bottom-0 flex h-14 items-start justify-center rounded-t-surface bg-popover pt-2 shadow-elev-4">
				<div class="h-1 w-10 rounded-full bg-ink-300"></div>
			</div>
		{:else}
			<div class="absolute start-6 top-4 h-9 w-24 rounded-control bg-primary"></div>
			<div class="absolute start-6 top-16 h-8 w-40 rounded-control bg-popover shadow-elev-4"></div>
		{/if}
	</div>
	<p class="text-meta m-0 text-ink-500">
		Under a mouse, <code>touch-small</code> keeps the anchored surface at any width; try
		<code>narrow-viewport</code> and narrow the window below 768px.
	</p>
</div>
