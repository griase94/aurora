<!-- @kit-internal: the label and the readout Meter and StackedMeter share. -->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import { LONG_WORDS } from "../_shared/long-words.js";
	import type { ToneGlyph } from "../_shared/tone.js";
	import { Skeleton } from "../skeleton/index.js";
	import { splitMinor } from "../stat-card/split-minor.js";
	import type { ReadoutParts } from "./readout.js";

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
		/** The sign of a state: before the readout of a line, after the words of a figure. */
		glyph?: ToneGlyph;
		glyphClass?: string;
		/** What the skeleton says while the figure is on its way; set, it takes the readout's place. */
		loadingLabel?: string;
	}

	let { labelId, label, layout, parts, noValue, decimal, glyph: Glyph, glyphClass, loadingLabel }: Props = $props();

	/** A large amount is set as StatCard sets it: the cents quieter, the rest at one size. */
	const amount = $derived(splitMinor(parts?.figure ?? "", decimal));
	/** The figure's length in digits; the cents count about half. */
	const chars = $derived(Math.max(10, amount.main.length + amount.rest.length * 0.55));
	/** A space on either side stands between the parts, where a line may break. */
	const before = $derived(parts?.before.trimEnd() ?? "");
	const after = $derived(parts?.after.trimStart() ?? "");
	const gapBefore = $derived(before !== (parts?.before ?? "") ? " " : "");
	const gapAfter = $derived(after !== (parts?.after ?? "") ? " " : "");
</script>

{#snippet unread()}
	{#if noValue}<span class="sr-only">{noValue}</span>{/if}
{/snippet}

{#snippet mark(place: string, size: string)}
	{#if Glyph}
		<span data-slot="meter-glyph" class={cn("place-items-center", place, glyphClass)} aria-hidden="true">
			<Glyph class={cn("block", size)} />
		</span>
	{/if}
{/snippet}

<!-- The words beside a large figure: a line of their own height, so they stand close under it when they wrap. -->
{#snippet aside(words: string, sign: boolean)}
	<span class="min-w-0 text-figure-ratio-of whitespace-normal [--figure-ratio-of-size:var(--text-body)] leading-(--text-body--line-height)"
		>{words}{#if sign}{@render mark("ms-1.5 inline-grid align-middle", "size-4")}{/if}</span
	>
{/snippet}

{#if layout === "figure"}
	<div class="flex min-w-0 flex-col gap-1.5">
		<span
			id={labelId}
			data-slot="meter-label"
			class="{LONG_WORDS} min-w-0 text-figure-label break-words [--figure-label-ink:var(--au-ink-2)] [--figure-label-leading:var(--text-body--line-height)] [--figure-label-size:var(--text-body)]"
			>{label}</span
		>
		{#if loadingLabel}
			<div class="text-figure-s"><Skeleton shape="block" label={loadingLabel} class="h-[1lh] w-36 max-w-full" /></div>
		{:else if parts}
			<!-- The figure's own size container: it steps down to the card's width before it would leave it. -->
			<div class="@container min-w-0">
				<div
					data-slot="meter-readout"
					class={cn("relative flex min-w-0 text-figure-s tabular-nums text-ink-900", Glyph && !after && "[--figure-fit-basis:calc(100cqi-1.75rem)]")}
				>
					{@render unread()}
					<!-- <bdi>: words of the other direction keep their own order. -->
					<bdi
						class={cn("flex min-w-0 flex-wrap items-baseline gap-y-1", (gapBefore || gapAfter || (Glyph && !after)) && "gap-x-2")}
						aria-hidden={noValue ? "true" : undefined}
						>{#if before}{@render aside(before, false)}{gapBefore}{/if}<span
							data-slot="meter-value"
							class="text-figure-fit [--figure-fit-max:var(--text-figure-s)] [--figure-fit-min:max(var(--text-body),min(var(--text-lead),calc(100cqi/(var(--figure-chars)*0.62))))]"
							style:--figure-chars={chars}
							>{amount.main}{#if amount.rest}<span class="text-figure-cents">{amount.rest}</span>{/if}</span
						>{#if after}{gapAfter}{@render aside(after, true)}{:else}{@render mark("grid flex-none self-center", "size-5")}{/if}</bdi
					>
				</div>
			</div>
		{/if}
	</div>
{:else}
	<!-- Side by side while both fit; then the readout starts under the label. -->
	<div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
		<span id={labelId} data-slot="meter-label" class="{LONG_WORDS} min-w-0 text-body font-medium [overflow-wrap:anywhere] text-ink-700">{label}</span>
		{#if loadingLabel}
			<Skeleton lineRole="lead" label={loadingLabel} class="w-20" />
		{:else if parts}
			<span data-slot="meter-readout" class="relative flex min-w-0 items-baseline gap-1.5 text-lead tabular-nums">
				{@render unread()}
				{@render mark("grid flex-none self-center", "size-4")}
				<!-- <bdi>: words of the other direction keep their own order. -->
				<span class="min-w-0" aria-hidden={noValue ? "true" : undefined}
					><bdi
						>{#if before}<span class="text-body whitespace-nowrap text-ink-500">{before}</span>{gapBefore}{/if}<span
							data-slot="meter-value"
							class={cn("font-semibold text-ink-900", (before || after) && "whitespace-nowrap")}>{parts.figure}</span
						>{#if after}{gapAfter}<span class="text-body whitespace-nowrap text-ink-500">{after}</span>{/if}</bdi
					></span
				>
			</span>
		{/if}
	</div>
{/if}
