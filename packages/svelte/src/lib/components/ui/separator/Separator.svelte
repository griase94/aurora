<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/** The direction of a separator's line. */
	export type SeparatorOrientation = "horizontal" | "vertical";
	/** Which edges of a horizontal line stay clear: none, the start edge, or both. */
	export type SeparatorInset = "none" | "start" | "both";

	export type SeparatorProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children">
	> & {
		/**
		 * Pure decoration, hidden from assistive technology; default `true`.
		 * `false` exposes `role="separator"` with its orientation.
		 */
		decorative?: boolean;
	} & (
			| {
					/** The direction of the line; default `horizontal`. A `vertical` line takes neither `inset` nor a label. */
					orientation?: "horizontal";
					/**
					 * Keeps a horizontal line clear of the start edge (`start`,
					 * 2.75rem: a list with leading icons) or of both edges (`both`,
					 * 1rem); default `none`. The knob `--au-separator-inset` sets
					 * another distance.
					 */
					inset?: SeparatorInset;
					/** A short label in the middle of a horizontal line ("or", a date). */
					children?: Snippet;
			  }
			| {
					/** The direction of the line; default `horizontal`. A `vertical` line takes neither `inset` nor a label. */
					orientation: "vertical";
					/** For a horizontal line only. */
					inset?: never;
					/** For a horizontal line only. */
					children?: never;
			  }
		);
</script>

<script lang="ts">
	/**
	 * Separator: a hairline between groups that space alone cannot separate.
	 * Horizontal or vertical, decorative by default, optionally labelled. Group
	 * with space first and add a line only where space cannot carry it.
	 */
	import { cn } from "../../../utils.js";

	let {
		ref = $bindable(null),
		class: className,
		orientation = "horizontal",
		decorative = true,
		inset = "none",
		children,
		...rest
	}: SeparatorProps = $props();

	const labelId = $props.id();
	const vertical = $derived(orientation === "vertical");
	const labelled = $derived(!!children && !vertical);

	/** A 1 px line; a border, so forced colours keep it. */
	const LINE_H =
		"h-0 border-t border-(--au-edge-hairline) forced-colors:border-[CanvasText]";
	const LINE_V =
		"w-0 min-h-[1em] self-stretch border-s border-(--au-edge-hairline) forced-colors:border-[CanvasText]";

	const insetClass = $derived(
		vertical || inset === "none"
			? ""
			: inset === "start"
				? "ms-[var(--au-separator-inset,2.75rem)]"
				: "mx-[var(--au-separator-inset,1rem)]",
	);
</script>

{#if labelled}
	<div
		bind:this={ref}
		data-slot="separator"
		data-orientation="horizontal"
		role={decorative ? undefined : "separator"}
		aria-orientation={decorative ? undefined : "horizontal"}
		aria-labelledby={decorative ? undefined : labelId}
		class={cn("flex items-center gap-stack-tight", insetClass, className)}
		{...rest}
	>
		<span
			data-slot="separator-line"
			aria-hidden="true"
			class={cn("min-w-4 flex-1", LINE_H)}
		></span>
		<span
			id={labelId}
			data-slot="separator-label"
			class="min-w-0 text-center text-meta font-medium text-(--au-ink-3) [overflow-wrap:anywhere]"
			>{@render children?.()}</span
		>
		<span
			data-slot="separator-line"
			aria-hidden="true"
			class={cn("min-w-4 flex-1", LINE_H)}
		></span>
	</div>
{:else}
	<div
		bind:this={ref}
		data-slot="separator"
		data-orientation={orientation}
		role={decorative ? "none" : "separator"}
		aria-hidden={decorative ? "true" : undefined}
		aria-orientation={decorative || !vertical ? undefined : "vertical"}
		class={cn(vertical ? LINE_V : LINE_H, insetClass, className)}
		{...rest}
	></div>
{/if}
