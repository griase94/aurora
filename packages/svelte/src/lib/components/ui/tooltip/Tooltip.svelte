<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { OverlayAlign, OverlaySide } from "../overlay/index.js";
	import type { KbdKey } from "../kbd/index.js";

	/** The overlay foundation's side, under the Tooltip's name: `start` and `end` follow the writing direction. */
	export type TooltipSide = OverlaySide;
	/** Where the bubble lines up along its side. */
	export type TooltipAlign = OverlayAlign;
	/**
	 * `label`: the text is the trigger's name (an icon button). `description`:
	 * the trigger has a name of its own and the text adds to it.
	 */
	export type TooltipType = "label" | "description";

	export type TooltipProps = WithElementRef<
		Omit<HTMLAttributes<HTMLSpanElement>, "children" | "id" | "hidden">
	> & {
		/** The tooltip's text: one short line, plain text, nothing a person needs to finish a task. */
		label: string;
		/**
		 * `label` names the trigger with the text (`aria-labelledby`), so an icon
		 * button needs no `aria-label`; `description` (default) describes it
		 * (`aria-describedby`). Either way the text is in the server HTML.
		 */
		type?: TooltipType;
		/** A key combination shown after the text and set as `aria-keyshortcuts` on the trigger. */
		shortcut?: KbdKey[];
		/** The side of the trigger; default `top`. */
		side?: TooltipSide;
		/** Where it lines up along that side; default `center`. */
		align?: TooltipAlign;
		/** No tooltip: the trigger still renders and keeps its name. */
		disabled?: boolean;
		/** Whether the bubble is shown. */
		open?: boolean;
		/** Called after the bubble opened or closed. */
		onOpenChange?: (open: boolean) => void;
		/** The trigger: spread `props` on one focusable element. */
		child: Snippet<[{ props: Record<string, unknown> }]>;
		/** Props of the bubble: class, an id, a test id. */
		contentProps?: Omit<HTMLAttributes<HTMLDivElement>, "children">;
	};
</script>

<script lang="ts">
	/**
	 * Tooltip: a short text beside a control, on hover and on keyboard focus.
	 * It never shows on touch and holds nothing a person needs: names and
	 * quiet hints only. The text is in the page from the server on, hidden, and
	 * the trigger points at it, so a screen reader has the name before the
	 * bubble ever opens. Esc closes it first, before the dialog it sits in.
	 */
	import { DEV } from "esm-env";
	import { Tooltip as Primitive } from "bits-ui";
	import { cn } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { TOOLTIP_OPEN_DELAY_MS, TOOLTIP_SKIP_DELAY_MS } from "../_shared/timing.js";
	import { OVERLAY_ANCHORED } from "../overlay-motion/index.js";
	import { useOverlayPortal } from "../overlay/index.js";
	import { Kbd } from "../kbd/index.js";
	import { hasTooltipProvider } from "./context.js";
	import { keyShortcuts } from "./keyshortcuts.js";
	// Here and not in index.ts: a build drops what a module only imports for
	// its effect when it takes nothing but re-exports from that module.
	import "../overlay/overlay.css";
	import "./tooltip.css";

	let {
		ref = $bindable(null),
		class: className,
		label,
		type = "description",
		shortcut,
		side = "top",
		align = "center",
		disabled = false,
		open = $bindable(false),
		onOpenChange,
		child: renderTrigger,
		contentProps,
		...rest
	}: TooltipProps = $props();

	const textId = $props.id();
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
	const provided = hasTooltipProvider();

	/** Logical sides become the physical ones the floating layer wants. */
	const PHYSICAL = {
		top: { ltr: "top", rtl: "top" },
		bottom: { ltr: "bottom", rtl: "bottom" },
		start: { ltr: "left", rtl: "right" },
		end: { ltr: "right", rtl: "left" },
	} as const;
	/** And back, to stamp the logical side. */
	const LOGICAL = {
		top: { ltr: "top", rtl: "top" },
		bottom: { ltr: "bottom", rtl: "bottom" },
		left: { ltr: "start", rtl: "end" },
		right: { ltr: "end", rtl: "start" },
	} as const;

	const physicalSide = $derived(PHYSICAL[side][aurora.dir]);
	const hasShortcut = $derived(!!shortcut?.length);
	const keyshortcuts = $derived(
		hasShortcut ? keyShortcuts(shortcut!, aurora.platform) : undefined,
	);

	/** The change goes through here, so a function binding on `open` can refuse it. */
	function setOpen(next: boolean) {
		const before = open;
		open = next;
		if (open !== before) onOpenChange?.(open);
	}

	/**
	 * What the caller's element gets: the bubble's open state, delay and its
	 * open-only description stay inside, so the caller's own `data-state`
	 * survives; the hidden text names or describes the trigger at all times.
	 */
	function triggerProps(props: Record<string, unknown>) {
		const {
			"data-state": _state,
			"data-delay-duration": _delay,
			"aria-describedby": _described,
			disabled: nativeDisabled,
			...kept
		} = props;
		return {
			...kept,
			...(nativeDisabled ? { disabled: true } : {}),
			[type === "label" ? "aria-labelledby" : "aria-describedby"]: textId,
			"aria-keyshortcuts": keyshortcuts,
		};
	}

	let triggerEl = $state<HTMLElement | null>(null);
	if (DEV) {
		$effect(() => {
			if (!triggerEl) return;
			if (type === "label" && triggerEl.hasAttribute("aria-label"))
				console.warn(
					'[Tooltip] type="label" names the trigger, and it already has an aria-label: drop the aria-label (the tooltip\'s text wins).',
				);
			if (triggerEl.matches(":disabled"))
				console.warn(
					"[Tooltip] the trigger is natively disabled, so it gets no pointer or focus events and the tooltip never shows. Use aria-disabled on the trigger instead.",
				);
		});
	}
</script>

<span
	bind:this={ref}
	id={textId}
	data-slot="tooltip"
	class={cn(className)}
	hidden
	{...rest}>{label}</span
>

{#snippet inner()}
	<Primitive.Root
		bind:open={() => open, setOpen}
		{disabled}
		ignoreNonKeyboardFocus
	>
		<Primitive.Trigger bind:ref={triggerEl}>
			{#snippet child({ props })}
				{@render renderTrigger({ props: triggerProps(props) })}
			{/snippet}
		</Primitive.Trigger>
		<Primitive.Portal to={resolvePortal() ?? undefined}>
			<!-- `customAnchor`: bits-ui picks its active trigger only once `open`
			     changes, so a tooltip open from the start had no anchor and stood
			     above the window. -->
			<Primitive.Content
				customAnchor={triggerEl}
				side={physicalSide}
				{align}
				sideOffset={6}
				collisionPadding={8}
			>
				{#snippet child({ wrapperProps, props, open: shown })}
					<div {...wrapperProps}>
						<div
							{...props}
							{...contentRest}
							aria-hidden="true"
							data-slot="tooltip-content"
							data-state={shown ? "open" : "closed"}
							data-motion={props["data-state"] === "instant-open" ? "instant" : undefined}
							data-side={LOGICAL[(props["data-side"] as keyof typeof LOGICAL) ?? physicalSide][aurora.dir]}
							class={cn(OVERLAY_ANCHORED, contentProps?.class)}
							style={joinStyle(props.style, contentProps?.style)}
						>
							{label}
							{#if hasShortcut}
								<span data-slot="tooltip-shortcut"
									><Kbd keys={shortcut} size="sm" variant="inverse" /></span
								>
							{/if}
						</div>
					</div>
				{/snippet}
			</Primitive.Content>
		</Primitive.Portal>
	</Primitive.Root>
{/snippet}

{#if provided}
	{@render inner()}
{:else}
	<Primitive.Provider
		delayDuration={TOOLTIP_OPEN_DELAY_MS}
		skipDelayDuration={TOOLTIP_SKIP_DELAY_MS}
	>
		{@render inner()}
	</Primitive.Provider>
{/if}
