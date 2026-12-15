<script lang="ts" module>
	import type { ComponentProps } from "svelte";
	import type { Button } from "../button/index.js";
	import type { OverlayMessages } from "./messages.js";
	import { resolveControlSize, type ControlSize } from "../_shared/control-size.js";

	/**
	 * The one placement of a dismiss button in a Dialog or Sheet corner. The
	 * button's centre sits on the centre of the title's first line, and the X
	 * glyph's end edge sits on the content's end edge: logical insets, so in a
	 * right-to-left page the X moves to the left corner. It keys on the
	 * overlay's `data-presentation` (a centred surface has more padding), not
	 * on the viewport.
	 */
	export const CLOSE_PLACEMENT =
		"absolute top-4 end-3 in-data-[presentation=centered]:top-5 in-data-[presentation=centered]:end-4";

	/** Drawn size: sm 24 px (toasts, chips) · md 32 px (every overlay) · lg 40 px. */
	export type CloseButtonSize = "sm" | "md" | "lg";

	/** The sizes a close button draws; the shared `xl` clamps to `lg`. */
	const CLOSE_SIZES: readonly ControlSize[] = ["sm", "md", "lg"];

	/** The drawn box and glyph classes of each size. The one place a size resolves. */
	export function closeSize(size: ControlSize | undefined): { box: string; glyph: string } {
		switch (resolveControlSize(size, CLOSE_SIZES)) {
			case "sm":
				return { box: "size-6", glyph: "size-3.5" };
			case "lg":
				return { box: "size-10", glyph: "icon-md" };
			default:
				return { box: "size-8", glyph: "icon-md" };
		}
	}

	// A dismiss button never charges: leave the charge union out of its props.
	type PlainButtonProps = Omit<
		ComponentProps<typeof Button>,
		| "children"
		| "variant"
		| "size"
		| "charge"
		| "chargeFor"
		| "chargeMoment"
		| "chargeFrom"
		| "chargeQuiet"
	>;

	export type CloseButtonProps = PlainButtonProps & {
		/** Drawn size: sm 24 px · md 32 px (default) · lg 40 px; the hit area stays 44 px under a coarse pointer. */
		size?: ControlSize;
		/** The button's accessible name; default: `common.close` ("Close" in English). Same as `aria-label`. */
		label?: string;
		/** Overrides of this instance's words (the overlay family). */
		messages?: Partial<OverlayMessages>;
	};
</script>

<!--
@component
CloseButton: the one dismiss affordance of every overlay. A 16px X glyph,
32px drawn by default, 44px to the touch under a coarse pointer. While its
overlay refuses to close it carries `aria-disabled="true"` and stays focusable.
-->
<script lang="ts">
	import { closeWordOf } from "./messages.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { Button as ButtonComponent } from "../button/index.js";
	import { cn } from "../../../utils.js";
	import XIcon from "@lucide/svelte/icons/x";

	let {
		ref = $bindable(null),
		class: className,
		size = "md",
		label: labelProp,
		"aria-label": ariaLabel,
		messages: ownMessages,
		...restProps
	}: CloseButtonProps = $props();
	const aurora = useAurora();
	const common = useMessages(commonMessages);
	const label = $derived(ariaLabel ?? labelProp ?? closeWordOf(ownMessages, aurora.messages, common));
	const drawn = $derived(closeSize(size));
</script>

<ButtonComponent
	bind:ref
	variant="ghost"
	size="icon-sm"
	data-close-size={size}
	aria-label={label}
	class={cn(
		drawn.box,
		// The touch target follows the shared floor token (44px by default).
		"[--hit-min:var(--au-hit-min,44px)]",
		// aria-disabled (its overlay is refusing): quiet glyph, no hover disc.
		"aria-disabled:cursor-not-allowed aria-disabled:text-ink-300 aria-disabled:hover:bg-transparent",
		className
	)}
	{...restProps}
	data-slot="close-button"
>
	<XIcon class={drawn.glyph} aria-hidden="true" />
</ButtonComponent>
