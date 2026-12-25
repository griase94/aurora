<script lang="ts" module>
	import { tv, type VariantProps } from "tailwind-variants";

	/**
	 * ChevronSlide — the decorative chevron that answers its host.
	 *
	 * At rest it points (`dir`). When the host is hovered, pressed or holds
	 * keyboard focus, it nudges 2px the way it points, so "this goes somewhere" is felt
	 * before the click. `open` turns it into a disclosure indicator: a right
	 * chevron rotates down, a down chevron flips up, and the nudge stops.
	 *
	 * HOST CONTRACT: the chevron reads one inherited custom property,
	 * `--chevron-nudge` (0 at rest). A host sets it to 2px while it is hovered
	 * or focused. Mark a host with the `data-chevron-host` attribute (the rules
	 * below ship with this component), or use a utility that sets the property
	 * itself (`lift` does). The chevron never names a host class. `.cs-host` is
	 * still read as a legacy alias until its call sites move.
	 *
	 * RTL: a right chevron points to the inline end, so it mirrors and nudges
	 * the other way; `open` still turns it to point down. The chevron is
	 * aria-hidden: the host's own label and `aria-expanded` carry the meaning.
	 *
	 * Motion: --dur-fast on --ease-out for the nudge and the open turn, one
	 * shared nudge of 2px; hover on hover-capable pointers only, keyboard focus
	 * and a press everywhere. Reduced motion: no nudge, the
	 * open rotation is instant.
	 */
	export const chevronSlideVariants = tv({
		base: [
			"chevron-slide inline-block shrink-0 text-current",
			"transition-[translate,rotate] duration-(--dur-fast) ease-out",
			"motion-reduce:transition-none motion-reduce:[--chevron-nudge:0px]",
		],
		variants: {
			dir: {
				/** Points to the inline end: mirrors under RTL. */
				right: "rtl:-scale-x-100",
				down: "",
			},
			open: { true: "", false: "" },
			size: {
				sm: "size-3.5",
				md: "size-4",
				lg: "size-5",
			},
		},
		compoundVariants: [
			// A mirrored right chevron turns the other way to end up pointing down.
			{ dir: "right", open: true, class: "rotate-90 rtl:-rotate-90" },
			{ dir: "down", open: true, class: "rotate-180" },
		],
		defaultVariants: { dir: "right", open: false, size: "md" },
	});

	export type ChevronSlideDir = NonNullable<VariantProps<typeof chevronSlideVariants>["dir"]>;
	export type ChevronSlideSize = NonNullable<VariantProps<typeof chevronSlideVariants>["size"]>;
</script>

<script lang="ts">
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import { cn } from "../../../utils.js";

	let {
		open = false,
		dir = "right",
		size = "md",
		class: className,
	}: {
		/** Disclosure state: rotates the chevron and stops the nudge. */
		open?: boolean;
		/** Which way it points at rest. `right` means the inline end (mirrors in RTL). */
		dir?: ChevronSlideDir;
		/** sm 14px · md 16px · lg 20px. A `size-*` class still wins. */
		size?: ChevronSlideSize;
		/** Colour and extra layout, e.g. `text-ink-500`. */
		class?: string;
	} = $props();

	const Icon = $derived(dir === "down" ? ChevronDown : ChevronRight);
</script>

<span
	data-slot="chevron-slide"
	data-dir={dir}
	data-state={open ? "open" : "rest"}
	aria-hidden="true"
	class={cn(chevronSlideVariants({ dir, open, size }), className)}
>
	<Icon class="size-full" strokeWidth={2} />
</span>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The nudge: the host's --chevron-nudge along the way the chevron points.
		   Under RTL "right" is the inline end, so the physical nudge flips. */
		.chevron-slide {
			--_dx: 1;
			--_dy: 0;
			translate: calc(var(--chevron-nudge, 0px) * var(--_dx)) calc(var(--chevron-nudge, 0px) * var(--_dy));
		}
		.chevron-slide[data-dir="down"] {
			--_dx: 0;
			--_dy: 1;
		}
		/* A [dir] ancestor, not :dir(): the CSS build lowers :dir() to :lang() selectors that never match. */
		:global([dir="rtl"]) .chevron-slide[data-dir="right"] {
			--_dx: -1;
		}
		.chevron-slide[data-state="open"] {
			translate: none;
		}

		/* Hosts: hover only where hovering exists; keyboard focus everywhere. */
		@media (hover: hover) {
			:global(:is([data-chevron-host], .cs-host):is(:hover, [data-hovered])) {
				--chevron-nudge: 2px;
			}
		}
		:global(:is([data-chevron-host], .cs-host):is(:focus-visible, :has(:focus-visible))) {
			--chevron-nudge: 2px;
		}
		/* A press, at every pointer: a tap never hovers. */
		:global(:is([data-chevron-host], .cs-host):is(:active, [data-pressed]):not(:disabled, [aria-disabled="true"], [aria-haspopup]:not([aria-haspopup="false"]))) {
			--chevron-nudge: 2px;
		}
	}
</style>
