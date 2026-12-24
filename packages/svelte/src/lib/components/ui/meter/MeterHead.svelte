<!-- @kit-internal: the label and the readout Meter and StackedMeter share. -->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import type { ToneGlyph } from "../_shared/tone.js";
	import { Skeleton } from "../skeleton/index.js";
	import { quieten, type ReadoutParts } from "./readout.js";

	interface Props {
		/** The label's id: the bar and the legend are named by it. */
		labelId: string;
		label: string;
		layout: "line" | "figure";
		/** The readout; none leaves the label alone. */
		parts?: ReadoutParts;
		/** Set where there is no figure: `parts` draws the dash, and this is read in its place. */
		noValue?: string;
		/** The decimal separator the figure was written with. */
		decimal: string;
		/** The sign of a state, before the readout. */
		glyph?: ToneGlyph;
		glyphClass?: string;
		/** What the skeleton says while the figure is on its way; set, it takes the readout's place. */
		loadingLabel?: string;
	}

	let { labelId, label, layout, parts, noValue, decimal, glyph: Glyph, glyphClass, loadingLabel }: Props = $props();

	const quiet = $derived(parts ? quieten(parts.figure, decimal) : undefined);
	/** The figure's length in digits; its quieter ends count about half. */
	const chars = $derived(
		quiet ? Math.max(10, quiet.main.length + (quiet.lead.length + quiet.rest.length) * 0.55) : 10,
	);
	/** A space on either side stands between the parts, where a line may break. */
	const before = $derived(parts?.before.trimEnd() ?? "");
	const after = $derived(parts?.after.trimStart() ?? "");
	const gapBefore = $derived(before !== (parts?.before ?? "") ? " " : "");
	const gapAfter = $derived(after !== (parts?.after ?? "") ? " " : "");
</script>

{#snippet unread()}
	{#if noValue}<span class="sr-only">{noValue}</span>{/if}
{/snippet}

{#snippet mark(size: string)}
	{#if Glyph}
		<span data-slot="meter-glyph" class={cn("grid flex-none place-items-center self-center", glyphClass)} aria-hidden="true">
			<Glyph class={cn("block", size)} />
		</span>
	{/if}
{/snippet}

{#if layout === "figure"}
	<div class="flex min-w-0 flex-col gap-1.5">
		<span
			id={labelId}
			data-slot="meter-label"
			class="min-w-0 text-figure-label break-words hyphens-auto [--figure-label-ink:var(--au-ink-2)] [--figure-label-leading:var(--text-body--line-height)] [--figure-label-size:var(--text-body)]"
			>{label}</span
		>
		{#if loadingLabel}
			<div class="text-figure-s"><Skeleton shape="block" label={loadingLabel} class="h-[1lh] w-36 max-w-full" /></div>
		{:else if parts && quiet}
			<!-- The figure's own size container: it steps down to the card's width before it would leave it. -->
			<div class="@container min-w-0">
				<div data-slot="meter-readout" class={cn("relative flex min-w-0 gap-2 text-figure-s tabular-nums text-ink-900", Glyph && "[--figure-fit-basis:calc(100cqi-1.75rem)]")}>
					{@render unread()}
					{@render mark("size-5")}
					<span class="min-w-0" aria-hidden={noValue ? "true" : undefined}
						>{#if before}<span class="text-figure-ratio-of [--figure-ratio-of-size:var(--text-body)]">{before}</span>{gapBefore}{/if}<span
							data-slot="meter-value"
							class="text-figure-fit [--figure-fit-max:var(--text-figure-s)] [--figure-fit-min:max(var(--text-body),min(var(--text-lead),calc(100cqi/(var(--figure-chars)*0.62))))]"
							style:--figure-chars={chars}
							>{#if quiet.lead}<span class="text-figure-cents">{quiet.lead}</span>{/if}{quiet.main}{#if quiet.rest}<span class="text-figure-cents"
									>{quiet.rest}</span
								>{/if}</span
						>{#if after}{gapAfter}<span class="text-figure-ratio-of [--figure-ratio-of-size:var(--text-body)]">{after}</span>{/if}</span
					>
				</div>
			</div>
		{/if}
	</div>
{:else}
	<!-- Side by side while both fit; then the readout starts under the label. -->
	<div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
		<span id={labelId} data-slot="meter-label" class="min-w-0 text-body font-medium [overflow-wrap:anywhere] hyphens-auto text-ink-700">{label}</span>
		{#if loadingLabel}
			<Skeleton lineRole="lead" label={loadingLabel} class="w-20" />
		{:else if parts}
			<span data-slot="meter-readout" class="relative flex min-w-0 items-baseline gap-1.5 text-lead tabular-nums">
				{@render unread()}
				{@render mark("size-4")}
				<span class="min-w-0" aria-hidden={noValue ? "true" : undefined}
					>{#if before}<span class="text-body whitespace-nowrap text-ink-500">{before}</span>{gapBefore}{/if}<span
						data-slot="meter-value"
						class={cn("font-semibold text-ink-900", (before || after) && "whitespace-nowrap")}>{parts.figure}</span
					>{#if after}{gapAfter}<span class="text-body whitespace-nowrap text-ink-500">{after}</span>{/if}</span
				>
			</span>
		{/if}
	</div>
{/if}
