<!-- @kit-internal: a part the headers of Dialog and Sheet draw, not a kit component. -->
<!--
	The leading part of a dialog's or a sheet's header, and the column its title
	and description stand in. Without `icon` and `leading` it renders its
	children alone. overlay.css holds the sizes and the lines.
-->
<script lang="ts">
	import type { Snippet } from "svelte";
	import { toneStyle } from "../../../styles/tone.js";
	import { headLead, type HeadLeadProps } from "./head-lead.js";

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
