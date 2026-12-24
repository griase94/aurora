<!--
	GateLine — the Beleg-oder-Verzicht gate (a shared primitive).

	A bordered gate with a 2-way segment ("Beleg hochladen" |
	"Verzicht begründen"), a body that swaps per choice, and a completion
	readout: the shared gate grammar while something is missing (a quiet
	ink line behind an hourglass, never amber: nothing is wrong yet) that
	turns to success ink with a check once the gate is
	satisfied. Flow A/B wires the real upload / reason field into
	the `body` snippet and drives `status`.
-->
<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';
	import SegmentedControl from '../segmented-control/segmented-control.svelte';
	import FormGateLine from './FormGateLine.svelte';

	export interface GateOption {
		value: string;
		label: string;
		/**
		 * Optional leading icon snippet (aria-hidden). It takes the option's
		 * value as an argument because the shared segment track passes one; the
		 * existing callers ignore it, which Svelte allows.
		 */
		icon?: Snippet<[string]>;
	}

	export interface GateStatus {
		/** true → satisfied (green "bereit …"); false → missing (amber "Fehlt …"). */
		ok: boolean;
		text: string;
	}

	export interface GateLineProps {
		/** The question the gate asks, as the group's label. */
		label: string;
		/**
		 * Kept for the callers; draws nothing since the kit's required-field
		 * grammar (no asterisks). Say „Pflicht“ through `pending` instead.
		 */
		required?: boolean;
		/** Selected segment value (bindable). */
		value: string;
		/** Called with the chosen option's value. */
		onValueChange?: (value: string) => void;
		/**
		 * The old name of `onValueChange`.
		 * @deprecated Use `onValueChange`.
		 */
		onChange?: (value: string) => void;
		/** Segment options. Required: both callers pass their own. */
		options: GateOption[];
		/** Right-aligned hint in the head (e.g. "Pflicht"). */
		pending?: string;
		/** The completion readout (the gate grammar's line). Omit to hide it. */
		status?: GateStatus;
		/** A snippet rendered under the line for the chosen option; it receives the option's value. */
		body?: Snippet<[string]>;
		class?: string;
		'data-testid'?: string;
	}

</script>

<script lang="ts">
	let {
		label,
		required: _required = false,
		value = $bindable(),
		onValueChange,
		onChange,
		options,
		pending,
		status,
		body,
		class: className,
		'data-testid': testId = 'gate-line'
	}: GateLineProps = $props();

	function choose(v: string) {
		if (v === value) return;
		value = v;
		onValueChange?.(v);
		onChange?.(v);
	}
</script>

<div
	class={cn(
		'overflow-hidden rounded-surface border border-border',
		// An opaque wash from card to a 40 % secondary step: no alpha over the page.
		'bg-[linear-gradient(180deg,var(--card),color-mix(in_oklch,var(--card),var(--secondary)_40%))]',
		className
	)}
	data-testid={testId}
	data-slot="gate-line"
>
	<!-- head: the label and the optional pending hint. `required` draws no
	     asterisk (the one required-field grammar: the optional field is the
	     one that gets marked); the pending word says „Pflicht“ when it matters. -->
	<div class="flex items-center gap-2 px-4 pt-3.5 pb-1.5">
		<span class="text-action flex items-center gap-1.5 text-ink-700">
			{label}
		</span>
		{#if pending}<span class="text-micro ml-auto text-ink-500">{pending}</span>{/if}
	</div>

	<!-- segmented pill track — the shared kit primitive, which is where the
	     keyboard lives. This used to be a hand-rolled radiogroup with neither
	     `onkeydown` nor `tabindex`: every option was its own tab stop and no
	     arrow key did anything. -->
	<!-- The options share one row, equally wide, while each says its label on one
	     line. Where one cannot, the row wraps and what stands alone in a line fills
	     it, never a label of two lines squeezed into a chip. A narrow gate gives up
	     the icons first. A wrapped option is as high as one in a single row (the
	     track without its inset and edge), and under a finger the rows stand 44 px
	     apart. -->
	<div class="@container mx-4 mt-1.5 [contain-intrinsic-inline-size:16rem]" style:--_share="calc(100% / {options.length} - 0.25rem)">
		<SegmentedControl
			variant="gate"
			class="flex-wrap pointer-coarse:gap-y-2.5 [&>button]:min-h-[calc(var(--spacing-control-row)_-_0.625rem)] [&>button]:min-w-fit [&>button]:basis-(--_share) @max-[22rem]:[&>button>svg]:hidden"
			ariaLabel={label}
			{options}
			{value}
			onValueChange={choose}
		/>
	</div>

	<!-- body: caller renders the branch for the current value -->
	<div class="px-4 pt-3.5 pb-4">
		{@render body?.(value)}

		<!-- One readout, not two. This box used to be a hand-copy of FormGateLine
		     living in the same barrel as the real thing — same colours, 1px less
		     radius, 4px more height, and no state icon at all. The `mt-3` stays
		     with the caller: a child component carries no outer margin.
-->
		{#if status}
			<div class="mt-3">
				<FormGateLine ok={status.ok} text={status.text} data-slot="gate-readout" />
			</div>
		{/if}
	</div>
</div>
