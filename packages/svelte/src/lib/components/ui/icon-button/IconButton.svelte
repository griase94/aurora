<script lang="ts" module>
	import type { Component } from "svelte";
	import type { ButtonEmphasis, ButtonProps, ButtonSize } from "../button/index.js";

	/** Omit that keeps each member of a union (TypeScript's Omit flattens a union to its shared keys). */
	type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

	type NotForIcons =
		| "children"
		| "done"
		| "doneLabel"
		| "doneMs"
		| "size"
		| "loading"
		| "charge"
		| "chargeFor"
		| "chargeMoment"
		| "chargeFrom"
		| "chargeQuiet";

	/** An icon button has no visible words, so a name is required. */
	type Named = { "aria-label": string } | { "aria-labelledby": string };

	export type IconButtonProps = DistributiveOmit<ButtonProps, NotForIcons> &
		Named & {
			/** The glyph, at the size's glyph size (sm 16, md 20, lg 24, xl 28). */
			icon: Component;
			/** The square's side on the size map; default `md` (44px; 40px in a row scope). */
			size?: ButtonSize;
			/**
			 * Emphasis, with Button's `tone`; default `ghost` (a bare glyph). IconButton is new, so
			 * it takes only the emphasis names, never Button's old variant names.
			 */
			variant?: ButtonEmphasis;
		};

	/**
	 * The square per size: side from the control token, glyph optically sized. The glyph's size
	 * wears the selector Button's own does, so the merge drops Button's: a shorter one loses to it.
	 */
	const SQUARE: Record<ButtonSize, string> = {
		sm: "size-control-sm min-h-0 p-0 hit-area [--press-scale:var(--press-scale-icon)] [&_svg:not([class*='size-'])]:size-4 [&_svg]:[stroke-width:2]",
		md: "size-control-md min-h-0 p-0 [--press-scale:var(--press-scale-icon)] [&_svg:not([class*='size-'])]:size-5 [&_svg]:[stroke-width:1.75]",
		lg: "size-control-lg min-h-0 p-0 [&_svg:not([class*='size-'])]:size-6 [&_svg]:[stroke-width:1.75]",
		xl: "size-control-xl min-h-0 p-0 [&_svg:not([class*='size-'])]:size-7 [&_svg]:[stroke-width:1.75]",
	};
</script>

<!--
@component
A square button with one glyph and a required name (`aria-label` or `aria-labelledby`). Renders
Button (`data-slot="icon-button"`), default `variant="ghost"`, with Button's emphasis × tone,
`pending`, `gated` and `disabled`.
-->
<script lang="ts">
	import { cn } from "../../../utils.js";
	import Button from "../button/button.svelte";

	let {
		icon: Icon,
		size = "md",
		variant = "ghost",
		class: className,
		ref = $bindable(null),
		...rest
	}: IconButtonProps = $props();
</script>

<Button
	bind:ref
	{...rest as ButtonProps}
	variant={variant as ButtonProps["variant"]}
	{size}
	data-slot="icon-button"
	class={cn(SQUARE[size], className)}><Icon aria-hidden="true" /></Button
>
