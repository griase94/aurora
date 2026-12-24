<script lang="ts">
	import Check from "@lucide/svelte/icons/check";
	import X from "@lucide/svelte/icons/x";
	import ScrollRegion from "./ScrollRegion.svelte";
	import { STRINGS } from "./strings";
	import type { Snippet } from "svelte";

	interface Props {
		/** What to do, rendered live with real kit components. */
		good: Snippet;
		/** What not to do, rendered live so the difference is visible, not described. */
		bad: Snippet;
		/** One English sentence saying WHY the left one is right. */
		goodWhy: string;
		/** One English sentence saying what the right one costs. */
		badWhy: string;
		/**
		 * The axe rule the Don't breaks ON PURPOSE, when breaking it is the
		 * lesson (theme ink on the always-white DocSheet paper is a contrast
		 * failure by construction). apps/docs/tests/kit/axe-stories.spec.ts then scans the
		 * Don't on its own: that rule must still fire there (in one theme at least), every other rule
		 * still counts, and nothing outside the Don't is excused.
		 */
		badBreaks?: string;
	}

	let { good, bad, goodWhy, badWhy, badBreaks }: Props = $props();
</script>

<!-- The specimen sits on the card ground, not on a tint. A kit component
     never rests on a success or critical tint in the app, and a translucent
     fill measured over that tint reported contrast ratios the component never
     has (BeitragCell's warn chip read 4.12:1 over the green, DecisionBand's
     fill 3.65:1 instead of its real 3.44:1). The verdict is carried by the
     caption (icon plus word) and a 1px border in its tone; no side rail and
     no second card inside the first (detector side-tab and
     nested-cards). -->
<div data-kit-bare class="grid gap-4 md:grid-cols-2">
	<figure class="border-severity-success/50 bg-card m-0 flex min-w-0 flex-col rounded-lg border">
		<figcaption
			class="bg-severity-success-tint text-severity-success-text flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold"
		>
			<Check class="size-3.5" aria-hidden="true" />{STRINGS.doDont.good}
		</figcaption>
		<!-- A wide specimen scrolls inside the figure, never the page. -->
		<ScrollRegion label={STRINGS.doDont.good} specimen>
			<div class="p-3">{@render good()}</div>
		</ScrollRegion>
		<p class="text-ink-700 border-hairline mt-auto mb-0 border-t px-3 py-2 text-sm text-pretty">{goodWhy}</p>
	</figure>
	<figure class="border-severity-critical/50 bg-card m-0 flex min-w-0 flex-col rounded-lg border">
		<figcaption
			class="bg-severity-critical-tint text-severity-critical-text flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold"
		>
			<X class="size-3.5" aria-hidden="true" />{STRINGS.doDont.bad}
		</figcaption>
		<!-- A wide specimen scrolls inside the figure, never the page. -->
		<ScrollRegion label={STRINGS.doDont.bad} specimen>
			<div class="p-3" data-kit-dont data-kit-dont-breaks={badBreaks}>{@render bad()}</div>
		</ScrollRegion>
		<p class="text-ink-700 border-hairline mt-auto mb-0 border-t px-3 py-2 text-sm text-pretty">{badWhy}</p>
	</figure>
</div>
