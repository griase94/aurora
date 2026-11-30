<script lang="ts" module>
	/**
	 * The one placement of a dismiss button in a Dialog or Sheet corner. The
	 * button's centre sits on the centre of the title's first line (20px padding
	 * plus half an 18/23 title on a phone, 24px from `sm`), and the X glyph's
	 * end edge sits on the content's end edge: logical insets, so in a
	 * right-to-left page the X moves to the left corner and never covers the
	 * title's icon.
	 */
	export const CLOSE_PLACEMENT = "absolute top-4 end-3 sm:top-5 sm:end-4";
</script>

<script lang="ts">
	import type { OverlayMessages } from "./messages.js";
	import { overlayMessages } from "./messages.js";
	import { useMessages } from "../_shared/aurora-context.js";
	/**
	 * CloseButton: the one dismiss affordance of every overlay.
	 *
	 * 32px drawn (`icon-sm`), 44px to the touch: the hit area grows under a
	 * coarse pointer, so a phone thumb finds it and a desktop corner stays
	 * quiet. The glyph is a 16px Lucide X on the optical centre.
	 */
	import { Button } from "../button/index.js";
	import XIcon from "@lucide/svelte/icons/x";
	import type { ComponentProps } from "svelte";

	// A dismiss button never charges: leave the charge union out of its props.
	type PlainButtonProps = Omit<
		ComponentProps<typeof Button>,
		"children" | "charge" | "chargeFor" | "chargeMoment" | "chargeFrom" | "chargeQuiet"
	>;

	let {
		label: labelProp,
		messages: ownMessages,
		...restProps
	}: PlainButtonProps & {
		/** The button's accessible name; default: the overlay family's `close` ("Close" in English). */
		label?: string;
		/** Overrides of this instance's words (the overlay family). */
		messages?: Partial<OverlayMessages>;
	} = $props();
	const t = useMessages(overlayMessages, () => ownMessages);
	const label = $derived(labelProp ?? t.close);
</script>

<Button variant="ghost" size="icon-sm" aria-label={label} {...restProps}>
	<XIcon class="icon-md" aria-hidden="true" />
</Button>
