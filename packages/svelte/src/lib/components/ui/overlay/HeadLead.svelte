<!-- @kit-internal: a part the headers of Dialog and Sheet draw, not a kit component. -->
<script lang="ts" module>
	import type { Component, Snippet } from "svelte";
	import type { Tone } from "../../../styles/tone.js";

	/** What a surface's header may carry at its leading edge. */
	export interface HeadLeadProps {
		/**
		 * An icon in a tile at the leading edge, on the title's line: what kind of
		 * thing this is about. Decorative: the title names it.
		 */
		icon?: Component;
		/**
		 * The colour of the icon's tile; default `brand`. A colour of your own:
		 * `--au-overlay-head-tile` and `--au-overlay-head-tile-ink` on the header.
		 */
		tone?: Tone;
		/** Your own part in the tile's place, such as an avatar; up to 40px. Wins over `icon`. */
		leading?: Snippet;
	}
</script>

<!--
	The leading part of a dialog's or a sheet's header, and the column its title
	and description stand in. Without `icon` and `leading` it renders its
	children alone. overlay.css holds the sizes and the lines.
-->
<script lang="ts">
	import { toneStyle } from "../../../styles/tone.js";
	import { headLead } from "./head-lead.js";

	let { icon: Icon, tone = "brand", leading, children }: HeadLeadProps & { children?: Snippet } = $props();
</script>

{#if leading || Icon}
	<div data-slot="overlay-head-lead">
		{#if leading}
			{@render leading()}
		{:else if Icon}
			<span data-slot="overlay-head-tile" style={toneStyle(tone)} aria-hidden="true"><Icon /></span>
		{/if}
	</div>
	<div {@attach headLead} data-slot="overlay-head-text" class="flex min-w-[min(100%,10rem)] flex-1 basis-0 flex-col gap-1.5">
		{@render children?.()}
	</div>
{:else}
	{@render children?.()}
{/if}
