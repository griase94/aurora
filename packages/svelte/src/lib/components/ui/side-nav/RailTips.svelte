<script lang="ts">
	/**
	 * The tooltips of a rail without labels: the first opens after the same rest
	 * as a flyout, the next at once. Internal to SideNav.
	 */
	import type { Snippet } from "svelte";
	import { Tooltip as Primitive } from "bits-ui";
	import { TOOLTIP_SKIP_DELAY_MS } from "../_shared/timing.js";
	import { setTooltipProvided } from "../tooltip/context.js";
	import { FLYOUT_OPEN_DELAY_MS } from "./timing.js";

	let { children }: { children: Snippet } = $props();

	setTooltipProvided();
</script>

<Primitive.Provider delayDuration={FLYOUT_OPEN_DELAY_MS} skipDelayDuration={TOOLTIP_SKIP_DELAY_MS} ignoreNonKeyboardFocus>
	{@render children()}
</Primitive.Provider>
