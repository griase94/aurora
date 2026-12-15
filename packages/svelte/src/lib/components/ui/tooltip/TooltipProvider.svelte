<script lang="ts" module>
	import type { Snippet } from "svelte";

	export type TooltipProviderProps = {
		/** The tooltips below share one skip delay: the next opens at once. */
		children: Snippet;
		/** Open on the first hover too, with no delay (a dense toolbar). */
		instant?: boolean;
	};
</script>

<script lang="ts">
	/**
	 * TooltipProvider: mount one at the root of an app and every Tooltip below
	 * it shares the skip delay, so moving along a toolbar opens each tooltip at
	 * once. A Tooltip with no provider above mounts its own.
	 */
	import { Tooltip as Primitive } from "bits-ui";
	import { TOOLTIP_OPEN_DELAY_MS, TOOLTIP_SKIP_DELAY_MS } from "../_shared/timing.js";
	import { setTooltipProvided } from "./context.js";

	let { children, instant = false }: TooltipProviderProps = $props();

	setTooltipProvided();
</script>

<Primitive.Provider
	delayDuration={instant ? 0 : TOOLTIP_OPEN_DELAY_MS}
	skipDelayDuration={TOOLTIP_SKIP_DELAY_MS}
	ignoreNonKeyboardFocus
>
	{@render children()}
</Primitive.Provider>
