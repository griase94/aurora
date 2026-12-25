<script lang="ts" module>
	/**
	 * Badge variants. Every one renders through StatusPill:
	 *  - `neutral` (default): a classification chip, neutral ground, ink-700;
	 *  - `outline`: the same chip as an outline, for a second, quieter
	 *    classification beside the first;
	 *  - `count`: a number (StatusPill's count intent).
	 * The pink `default` and the red `destructive` are gone: pink never marks
	 * a category, and a red chip is a status (StatusPill `critical`, with its
	 * icon). `secondary` stays as a deprecated alias of `neutral` until the next major version.
	 */
	export type BadgeVariant = "neutral" | "outline" | "count" | "secondary";
</script>

<script lang="ts">
	import type { Snippet } from "svelte";
	import type { HTMLAnchorAttributes, HTMLAttributes } from "svelte/elements";
	import { cn, type WithElementRef } from "../../../utils.js";
	import { StatusPill, type StatusPillSize } from "../status-pill/index.js";

	/**
	 * Badge — a thin alias layer over StatusPill for classifications and
	 * counts. It has no app importer; new code should use StatusPill
	 * with an intent directly.
	 */
	let {
		ref = $bindable(null),
		href,
		class: className,
		variant = "neutral",
		size = "sm",
		children,
		...restProps
	}: WithElementRef<HTMLAnchorAttributes> & {
		/** `neutral` (a classification), `outline`, `count` (a number in a chip) or `secondary` (a deprecated alias of `neutral`). */
		variant?: BadgeVariant;
		/** `sm` (default) beside text, `md` on its own line. */
		size?: StatusPillSize;
		children?: Snippet;
	} = $props();

	const intent = $derived(variant === "count" ? "count" : "classification");
	const outline = $derived(variant === "outline");
</script>

{#snippet label()}{@render children?.()}{/snippet}

{#if href}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- caller-supplied in-app href -->
	<!-- Underlined at rest: a finger never hovers, and a linked badge looked
	     like any other. -->
	<!-- The anchor is the target: 24px tall on a fine pointer around the 22px
	     pill (WCAG 2.5.8 without the spacing exception), 44px on a coarse one
	     (hit-area). The focus ring follows the pill, which is what is seen.
	     In forced colours the system outlines the anchor, and the pill's own
	     ring goes: two would stand inside each other. -->
	<a
		bind:this={ref}
		{href}
		data-slot="badge"
		class={cn("group/badge hit-area inline-flex min-h-6 items-center rounded-inner focus-visible:outline-none", className)}
		{...restProps}
	>
		<StatusPill
			{intent}
			{size}
			leading="none"
			class={cn(
				"transition-colors group-focus-visible/badge:focus-ring forced-colors:group-focus-visible/badge:outline-none! underline decoration-ink-300 underline-offset-2 group-hover/badge:text-ink-900 group-hover/badge:decoration-current",
				outline && "border-(--tone-edge) bg-transparent"
			)}>{@render label()}</StatusPill
		>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<!-- Without an href the badge IS the pill: `ref` binds to its span, and
	     the anchor-only attributes have nothing to land on. -->
	<StatusPill
		bind:ref
		{intent}
		{size}
		leading="none"
		data-slot="badge"
		class={cn(outline && "border-(--tone-edge) bg-transparent", className)}
		{...restProps as HTMLAttributes<HTMLSpanElement>}>{@render label()}</StatusPill
	>
{/if}
