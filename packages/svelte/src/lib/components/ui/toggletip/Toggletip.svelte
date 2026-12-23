<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize } from "../_shared/control-size.js";
	import type { OverlayAlign, OverlaySide } from "../overlay/index.js";
	import type { ToggletipMessages } from "./messages.js";

	/** The overlay foundation's side: `start` and `end` follow the writing direction. */
	export type ToggletipSide = OverlaySide;
	/** Where the bubble lines up along its side. */
	export type ToggletipAlign = OverlayAlign;
	/** How the button reaches the hit minimum (44px) under a coarse pointer. */
	export type ToggletipTouchTarget = "overlay" | "box";
	/** How the mark looks at rest: a ring, the brand's tint, or a filled disc. */
	export type ToggletipVariant = "outline" | "tint" | "solid";

	export type ToggletipProps = WithElementRef<
		Omit<HTMLAttributes<HTMLSpanElement>, "children" | "aria-label">
	> & {
		/**
		 * The message: text and at most one link. Anything with controls is a
		 * Popover, not a Toggletip.
		 */
		children: Snippet;
		/** The side of the mark the bubble opens to; default `top`, so the field under a label stays in sight. */
		side?: ToggletipSide;
		/** Where the bubble lines up along that side; default `start`. */
		align?: ToggletipAlign;
		/** Whether the bubble is shown. */
		open?: boolean;
		/** Called after the bubble opened or closed. */
		onOpenChange?: (open: boolean) => void;
		/** The trigger's size: `sm` 16, `md` 20 (default), `lg` 24, `xl` 32 px; the tap target is 44 under a coarse pointer. */
		size?: ControlSize;
		/**
		 * The mark's look. `outline` (default): a ring on the card, the firmest
		 * at rest without colour. `tint`: the brand's tint, for a page where the
		 * mark may stand out. `solid`: a filled grey disc, for a busy ground. A
		 * look of your own: the `--au-toggletip-mark*` hooks. No effect on a
		 * `child` trigger.
		 */
		variant?: ToggletipVariant;
		/**
		 * How the button gets room for a finger. `overlay`: the circle and the
		 * row keep their size, and a 44 px target lies invisibly around the
		 * circle; a field right under the label keeps its own area. `box`: the
		 * button's own box grows to 44 px and the row with it, for a row where
		 * another control stands that close. Unset, the app's
		 * `--au-toggletip-touch-box` decides, else `overlay`. No effect on a
		 * `child` trigger: that one brings its own target.
		 */
		touchTarget?: ToggletipTouchTarget;
		/** A trigger of your own: spread `props` on one focusable element. */
		child?: Snippet<[{ props: Record<string, unknown> }]>;
		/** The trigger's name when "More information" is too general ("About the hourly rate"). */
		"aria-label"?: string;
		/** Props of the bubble: class, an id, a test id. */
		contentProps?: Omit<HTMLAttributes<HTMLDivElement>, "children">;
		/** Overrides the words. */
		messages?: Partial<ToggletipMessages>;
	};
</script>

<script lang="ts">
	/**
	 * Toggletip: an explanation behind an info button, for touch and keyboard
	 * alike. A press opens the bubble, a second press, Esc or a press outside
	 * closes it, and focus stays on the button. The message is spoken through
	 * a status region beside the button, because the bubble itself is only
	 * drawn. It stays anchored at every width: one sentence does not earn a
	 * sheet. Text and at most one link; anything with controls is a Popover.
	 */
	import { DEV } from "esm-env";
	import { Popover as Primitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { resolveControlSize } from "../_shared/control-size.js";
	import InfoMark from "../_shared/InfoMark.svelte";
	import { OVERLAY_ANCHORED } from "../overlay-motion/index.js";
	import { framedOverlays, useOverlayPortal } from "../overlay/index.js";
	import { toggletipMessages } from "./messages.js";
	// Here and not in index.ts: a build drops what a module only imports for
	// its effect when it takes nothing but re-exports from that module.
	import "../overlay/overlay.css";
	import "./toggletip.css";

	let {
		ref = $bindable(null),
		class: className,
		children,
		side = "top",
		align = "start",
		open = $bindable(false),
		onOpenChange,
		size,
		touchTarget,
		variant = "outline",
		child: renderTrigger,
		"aria-label": ariaLabel,
		contentProps,
		messages,
		...rest
	}: ToggletipProps = $props();

	const t = useMessages(toggletipMessages, () => messages);
	const aurora = useAurora();
	const resolvePortal = useOverlayPortal();
	/** The bubble's own props without the two the component merges itself. */
	const contentRest = $derived.by(() => {
		const { class: _class, style: _style, ...kept } = contentProps ?? {};
		return kept;
	});
	/** The floating layer's inline style, then the caller's. */
	const joinStyle = (floating: unknown, own: unknown) =>
		[floating, own].filter((x) => typeof x === "string" && x).join(";") || undefined;
	/** A docs specimen is a picture: it neither closes nor takes focus back. */
	const framed = framedOverlays();
	const scale = $derived(resolveControlSize(size));
	/** The glyph by trigger size: 14 px in the 20 px circle, with strokes near 2 px. */
	const GLYPH = { sm: 11, md: 14, lg: 16, xl: 21 } as const;

	const PHYSICAL = {
		top: { ltr: "top", rtl: "top" },
		bottom: { ltr: "bottom", rtl: "bottom" },
		start: { ltr: "left", rtl: "right" },
		end: { ltr: "right", rtl: "left" },
	} as const;
	const LOGICAL = {
		top: { ltr: "top", rtl: "top" },
		bottom: { ltr: "bottom", rtl: "bottom" },
		left: { ltr: "start", rtl: "end" },
		right: { ltr: "end", rtl: "start" },
	} as const;
	const physicalSide = $derived(PHYSICAL[side][aurora.dir]);

	let triggerEl = $state<HTMLElement | null>(null);
	let contentEl = $state<HTMLElement | null>(null);
	/** The tip's height, and the room between it and the mark. */
	const POINTER = 10;
	const GAP = POINTER + 2;
	/**
	 * How far the bubble stands from the mark: the tip and 2px, or as far as the
	 * target around the mark reaches, so the open bubble never covers a part of
	 * the button that closes it. The tip lets a tap through.
	 */
	const gap = $derived.by(() => {
		if (!open || !triggerEl || !globalThis.matchMedia?.("(any-pointer: coarse)")?.matches) return GAP;
		const target = parseFloat(getComputedStyle(triggerEl, "::after").height);
		return Math.max(GAP, (target - triggerEl.offsetHeight) / 2 || 0);
	});
	/** What the status region says: the message, one frame after opening; empty while closed. */
	let status = $state("");
	/** A link in the bubble is reachable by Tab from the trigger, so the bubble cannot be hidden from readers. */
	let hasLink = $state(false);

	/** The change goes through here, so a function binding on `open` can refuse it. */
	function setOpen(next: boolean) {
		const before = open;
		open = next;
		if (open !== before) onOpenChange?.(open);
	}

	const link = () => contentEl?.querySelector<HTMLElement>("a[href]") ?? null;

	$effect(() => {
		if (!open) {
			status = "";
			hasLink = false;
			return;
		}
		// A region that is already in the page speaks a change; one that was
		// inserted with its text does not. So the text arrives a frame later.
		const frame = requestAnimationFrame(() => {
			status = (contentEl?.textContent ?? "").replace(/\s+/g, " ").trim();
			hasLink = !!link();
			if (
				DEV &&
				contentEl &&
				(contentEl.querySelectorAll("a[href]").length > 1 ||
					contentEl.querySelector("button, input, select, textarea, [role=button]"))
			)
				console.warn(
					"[Toggletip] holds text and at most one link. Anything with controls is a Popover.",
				);
		});
		return () => cancelAnimationFrame(frame);
	});

	/** Tab leaves the trigger: into the link when there is one, else on, closing the bubble. */
	function onTriggerKeydown(event: KeyboardEvent) {
		if (event.key !== "Tab" || event.shiftKey || !open) return;
		const a = link();
		if (a) {
			event.preventDefault();
			a.focus();
		} else setOpen(false);
	}

	/** From the link, Tab goes on past the trigger and Shift+Tab back to it. */
	function onContentKeydown(event: KeyboardEvent) {
		if (event.key !== "Tab") return;
		if (event.shiftKey) event.preventDefault();
		triggerEl?.focus();
		if (!event.shiftKey) setOpen(false);
	}

	function triggerProps(props: Record<string, unknown>) {
		const { "aria-haspopup": _popup, onkeydown, ...kept } = props;
		return {
			...kept,
			"aria-label": ariaLabel ?? t.trigger,
			onkeydown: (event: KeyboardEvent) => {
				(onkeydown as ((e: KeyboardEvent) => void) | undefined)?.(event);
				onTriggerKeydown(event);
			},
		};
	}
</script>

<span bind:this={ref} data-slot="toggletip" class={cn(className)} {...rest}>
	<Primitive.Root bind:open={() => open, setOpen}>
		<Primitive.Trigger bind:ref={triggerEl}>
			{#snippet child({ props })}
				{#if renderTrigger}
					{@render renderTrigger({ props: triggerProps(props) })}
				{:else}
					<button
						{...triggerProps(props)}
						type="button"
						data-slot="toggletip-trigger"
						data-size={scale}
						data-variant={variant}
						data-touch-target={touchTarget}
						class="hit-area [--hit-min:var(--au-hit-min,44px)] focus-visible:focus-ring"
					>
						<!-- Inline, so a field's rule for the icons in its slots leaves it. -->
						<InfoMark size={GLYPH[scale]} strokeWidth={3.25} style="width: {GLYPH[scale]}px; height: {GLYPH[scale]}px" />
					</button>
				{/if}
			{/snippet}
		</Primitive.Trigger>
		<Primitive.Portal to={resolvePortal() ?? undefined}>
			<Primitive.Content
				side={physicalSide}
				{align}
				sideOffset={gap - POINTER}
				arrowPadding={14}
				collisionPadding={8}
				trapFocus={false}
				interactOutsideBehavior={framed ? "ignore" : "close"}
				escapeKeydownBehavior={framed ? "ignore" : "close"}
				onCloseAutoFocus={(event) => framed && event.preventDefault()}
				onOpenAutoFocus={(event) => event.preventDefault()}
			>
				{#snippet child({ wrapperProps, props, open: shown })}
					<div {...wrapperProps}>
						<div
							{...props}
							{...contentRest}
							bind:this={contentEl}
							aria-hidden={hasLink ? undefined : "true"}
							data-slot="toggletip-content"
							data-state={shown ? "open" : "closed"}
							data-side={LOGICAL[(props["data-side"] as keyof typeof LOGICAL) ?? physicalSide][aurora.dir]}
							class={cn(OVERLAY_ANCHORED, contentProps?.class)}
							style={joinStyle(props.style, contentProps?.style)}
							onkeydown={onContentKeydown}
						>
							{@render children()}
							<Primitive.Arrow>
								{#snippet child({ props: pointer })}
									<span {...pointer} data-slot="toggletip-pointer">
										<svg viewBox="0 0 22 10" width="22" height="10" aria-hidden="true">
											<path d="M0-.5C5.5-.5 7.7 2.2 9.95 7.5C10.5 8.7 11.5 8.7 12.05 7.5C14.3 2.2 16.5-.5 22-.5" />
										</svg>
									</span>
								{/snippet}
							</Primitive.Arrow>
						</div>
					</div>
				{/snippet}
			</Primitive.Content>
		</Primitive.Portal>
	</Primitive.Root>
	<span role="status" data-slot="toggletip-status" class="sr-only">{status}</span>
</span>
