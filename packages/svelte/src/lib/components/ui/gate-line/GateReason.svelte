<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { GateGrammar } from "./grammar.js";
	import { BUTTON_FIT_CONTAINER } from "../button/index.js";

	/**
	 * The row that holds a gated Button and its reason: the reason sits beside
	 * the button from `sm` and under it on a phone, where a sentence beside a
	 * full-width button would squeeze both. From sm the reason wraps under the
	 * button once the line is too short for both; the button never grows past
	 * the row (Button's `max-w-full`), so its label wraps between words, and
	 * the row sets its width, so a word longer than the line breaks inside it
	 * (BUTTON_FIT_CONTAINER).
	 */
	export const GATED_ACTION_ROW =
		"flex flex-col items-stretch gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 " +
		BUTTON_FIT_CONTAINER;

	export interface GateReasonProps {
		/** Point the gated Button's `aria-describedby` at this id. */
		id: string;
		children: Snippet;
		class?: string;
		/**
		 * Be its own polite live region (default). Pass `false` when the reason
		 * sits inside a region that stays mounted while the reason comes and
		 * goes: a region inserted already filled is announced unreliably.
		 */
		live?: boolean;
		/** The look of the reason line; default GATE_GRAMMAR. Pass it only to show both. */
		grammar?: GateGrammar;
		"data-testid"?: string;
	}
</script>

<script lang="ts">
	/**
	 * GateReason: the one sentence that says why a gated Button waits
	 * („Wähl erst ein Mitglied aus.“). Quiet meta ink behind an hourglass,
	 * never amber or red: nothing is wrong yet, something is simply not
	 * there. The Button names it through `aria-describedby`, so the reason is
	 * read with the button, and it is polite-live so a reason that changes
	 * while the person works is heard once.
	 *
	 * Ink 700, the step above the meta floor: the spec's „ink-600“ is not a
	 * step of the ladder (900 / 700 / 500), and the reason is the sentence the
	 * person acts on, so it takes the label ink, not the caption ink.
	 */
	import { cn } from "../../../utils.js";
	import Hourglass from "@lucide/svelte/icons/hourglass";
	import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
	import { GATE_GRAMMAR } from "./grammar.js";

	let {
		id,
		children,
		class: className,
		live = true,
		grammar = GATE_GRAMMAR,
		"data-testid": testId,
	}: GateReasonProps = $props();
</script>

<p
	{id}
	data-slot="gate-reason"
	data-testid={testId}
	data-grammar={grammar}
	aria-live={live ? "polite" : undefined}
	class={cn(
		"flex min-w-0 items-start gap-1.5 text-pretty",
		grammar === "meta"
			? "text-meta font-medium text-ink-700"
			: "rounded-(--field-radius,var(--au-radius-control)) border border-severity-warn-edge bg-severity-warn-tint px-3 py-2 text-meta font-semibold text-severity-warn-text",
		className
	)}
>
	{#if grammar === "meta"}
		<Hourglass class="icon-sm mt-0.5 shrink-0 text-ink-500" aria-hidden="true" />
	{:else}
		<TriangleAlert class="icon-sm mt-0.5 shrink-0" aria-hidden="true" />
	{/if}
	<span class="min-w-0">{@render children()}</span>
</p>
