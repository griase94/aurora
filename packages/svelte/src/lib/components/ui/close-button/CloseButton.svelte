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

	/** The messages already warned, per module: not state, nothing renders it. */
	const warned: Record<string, true> = {};
	/** Warn once per message (dev only; the caller checks `DEV`). */
	function warnOnce(message: string): void {
		if (warned[message]) return;
		warned[message] = true;
		console.warn(message);
	}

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

	/**
	 * The Button icon sizes a close button took before 0.6, still mapped at
	 * run time by drawn size (`icon-sm`, 32 px, to `md`; `icon` and `icon-lg`,
	 * 40 px, to `lg`) with a dev warning, until a cleanup release. Not in the `size` type:
	 * the charter holds `size` to `sm | md | lg` (C-SIZE-1).
	 */
	type LegacyCloseButtonSize = "icon-sm" | "icon" | "icon-lg";
	const LEGACY_SIZES: Record<LegacyCloseButtonSize, CloseButtonSize> = {
		"icon-sm": "md",
		icon: "lg",
		"icon-lg": "lg",
	};

	export type CloseButtonProps = PlainButtonProps & {
		/**
		 * Drawn size: sm 24 px · md 32 px (default) · lg 40 px; the hit area
		 * stays 44 px under a coarse pointer. The old `icon-sm`, `icon` and
		 * `icon-lg` still map at run time until a cleanup release (to md, lg, lg) and warn in
		 * development.
		 */
		size?: ControlSize;
		/**
		 * Deprecated alias, ignored: a close button is always the quiet ghost.
		 * @deprecated Drop `variant`.
		 */
		variant?: ComponentProps<typeof Button>["variant"];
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
	import { DEV } from "esm-env";

	let {
		ref = $bindable(null),
		class: className,
		size: sizeProp = "md",
		variant,
		label: labelProp,
		"aria-label": ariaLabel,
		messages: ownMessages,
		...restProps
	}: CloseButtonProps = $props();
	const aurora = useAurora();
	const common = useMessages(commonMessages);
	const label = $derived(ariaLabel ?? labelProp ?? closeWordOf(ownMessages, aurora.messages, common));
	/** The size an old Button icon size maps to; undefined for a current size. */
	const legacy = $derived((LEGACY_SIZES as Record<string, CloseButtonSize | undefined>)[sizeProp]);
	const size = $derived(legacy ?? sizeProp);
	const drawn = $derived(closeSize(size));

	if (DEV) {
		$effect(() => {
			if (variant !== undefined)
				warnOnce("Aurora: CloseButton `variant` is deprecated and ignored: a close button is always the ghost X. Drop it.");
			if (legacy)
				warnOnce(`Aurora: CloseButton size="${sizeProp}" is deprecated: use size="${legacy}".`);
		});
	}
</script>

<ButtonComponent
	bind:ref
	variant="ghost"
	size="sm"
	data-close-size={size}
	aria-label={label}
	class={cn(
		// The square is this component's: the Button's `sm` height and padding give way.
		drawn.box,
		"min-h-0 p-0 [--press-scale:var(--press-scale-icon)]",
		// A small square takes the corner of a thing inside a surface.
		size !== "lg" && size !== "xl" && "rounded-inner",
		// The touch target follows the shared floor token (44px by default).
		"[--hit-min:var(--au-hit-min,44px)]",
		// aria-disabled (its overlay is refusing): the ink of a control that is off, no hover disc.
		"aria-disabled:cursor-not-allowed aria-disabled:text-ink-500 aria-disabled:hover:bg-transparent",
		className
	)}
	{...restProps}
	data-slot="close-button"
>
	<XIcon class={drawn.glyph} aria-hidden="true" />
</ButtonComponent>
