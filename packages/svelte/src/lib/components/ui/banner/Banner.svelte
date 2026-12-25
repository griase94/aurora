<script lang="ts" module>
	import type { Component, Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { Tone } from "../_shared/tone.js";
	import type { BannerMessages } from "./messages.js";

	/** `tint` a pale ground in the tone, `edged` the same with a line on its inner side, `solid` the filled tone. */
	export type BannerVariant = "tint" | "edged" | "solid";
	/** `auto`: centred on one line of a wide band, else at the start edge. */
	export type BannerAlign = "auto" | "start" | "center";

	export type BannerProps = WithElementRef<
		Omit<HTMLAttributes<HTMLElement>, "title" | "role" | "children">
	> & {
		/** What kind of thing is true. Default `info`. For a stage or a mode, such as a test system, take the neutral one. */
		tone?: Tone;
		/** A semibold lead-in on the same line as the sentence. */
		title?: string;
		/** The sentence. It wraps and is never cut. */
		children?: Snippet;
		/** The glyph. Default: the tone's own, and none for `neutral`. */
		icon?: Component;
		/** `false` draws no glyph. Default `true`. */
		showIcon?: boolean;
		/** One link or Button that follows the words. Whatever its variant, it is drawn as a text act. */
		actions?: Snippet;
		/** Whether it shows. Default `true`: a banner stands where its state is true, so it needs no switch. Bind it to keep or reopen one that a person can close. */
		open?: boolean;
		/** Called after the person closed it, not when you set `open`. Passing it draws the close button. */
		onOpenChange?: (open: boolean) => void;
		/** The person closed it: remember it here. Passing it draws the close button. */
		onDismiss?: () => void;
		/** `tint` (default), `edged` with a line on the inner side, or `solid`, the loudest: for when nobody can go on. */
		variant?: BannerVariant;
		/** `auto` (default): centred on one line from 34rem of its own width on, else at the start edge. `start` and `center` hold at every width. */
		align?: BannerAlign;
		/** Whether it is announced. Default: once when it appears after the page has loaded. `true` also on load, `false` never. */
		live?: boolean;
		/** Overrides the component's own words. */
		messages?: Partial<BannerMessages>;
	};

	/** The filled ground and the ink on it. Neutral and open have no fill of their own: they are ink, in Dark a middle one, so a test system is not louder than a warning. */
	const SOLID: Record<Tone, readonly [ground: string, ink: string]> = {
		neutral: ["light-dark(var(--au-ink-1), var(--au-ink-3))", "var(--au-surface)"],
		open: ["light-dark(var(--au-ink-2), var(--au-ink-3))", "var(--au-surface)"],
		info: ["var(--au-info-fill)", "var(--au-info-on-fill)"],
		success: ["var(--au-success-fill)", "var(--au-success-on-fill)"],
		warn: ["var(--au-warn-fill)", "var(--au-warn-on-fill)"],
		critical: ["var(--au-critical-fill)", "var(--au-critical-on-fill)"],
		brand: ["var(--au-primary-fill)", "var(--au-primary-on)"],
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * Banner: a state of the whole app, told in one sentence across its top edge:
	 * the connection is gone, this is a test system. It has the look of the app's
	 * own bars, from edge to edge and flat. For a notice about one surface, use
	 * Callout.
	 */
	import { tick, untrack } from "svelte";
	import { announce } from "../../../a11y/announce.js";
	import { cn } from "../../../utils.js";
	import { cameWithPage } from "../_shared/arrival.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { HYPHENATE } from "../_shared/hyphenate.js";
	import { toneIcon, toneStyle } from "../_shared/tone.js";
	import { CloseButton } from "../close-button/index.js";
	import { returnFocus } from "../overlay/focus.js";
	import { bannerMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		style,
		tone = "info",
		title,
		children,
		icon,
		showIcon = true,
		actions,
		open = $bindable(true),
		onOpenChange,
		onDismiss,
		variant = "tint",
		align = "auto",
		live,
		messages,
		...rest
	}: BannerProps = $props();

	const uid = $props.id();
	const wordsId = `${uid}-words`;
	const t = useMessages(bannerMessages, () => messages);

	const Glyph = $derived(showIcon ? (icon ?? (tone === "neutral" ? undefined : toneIcon[tone])) : undefined);
	const kind = $derived(
		tone === "critical" ? t.bannerCritical : tone === "warn" ? t.bannerWarning : t.bannerNotice,
	);
	const dismissible = $derived(!!onDismiss || !!onOpenChange);
	const paint = $derived(
		variant === "solid"
			? `--_solid: ${SOLID[tone][0]}; --_on-solid: ${SOLID[tone][1]}`
			: toneStyle(tone),
	);

	// ── Said once, when it is news ──
	/** It appeared in a running page: the words fade in. One that came with the page stands still. */
	let arrived = $state(!cameWithPage(wordsId));
	let words = $state<HTMLElement | null>(null);
	let said = untrack(() => !arrived && live !== true);

	$effect(() => {
		if (!open) {
			// Whenever it opens from here on, it is news.
			said = false;
			arrived = true;
			return;
		}
		if (said) return;
		said = true;
		untrack(() => {
			const text = words?.textContent?.replace(/\s+/g, " ").trim();
			if (live === false || !text) return;
			// Without `from`: with a dialog open it is said inside that dialog, where it is heard.
			announce(t.bannerSays({ kind, words: text }), { politeness: tone === "critical" ? "assertive" : "polite" });
		});
	});

	// ── Its end keeps the person's place ──
	/** What had the focus before it came in here. */
	let origin: HTMLElement | null = null;
	/** The focus is in here. Once the banner has left the page, the page can no longer tell. */
	let inside = false;

	function enter(from: EventTarget | null) {
		// Coming back to the window: the focus never left.
		if (!inside) origin = from instanceof HTMLElement ? from : null;
		inside = true;
	}
	function leave(to: EventTarget | null) {
		if (to instanceof Node) {
			inside = !!ref?.contains(to);
			return;
		}
		// Towards nothing: a press beside it, the window left, or the banner being
		// removed right now. Only the first one means that the person has gone.
		queueMicrotask(() => {
			if (ref?.isConnected) inside = ref.contains(document.activeElement);
		});
	}
	/** However it ends: by the cross, by its act, or because the state is over. */
	async function handBack() {
		if (!inside) return;
		inside = false;
		await tick();
		// Somebody else may have moved the focus already.
		const now = document.activeElement;
		if (now && now !== document.body && now.isConnected) return;
		returnFocus(origin, { preventScroll: true });
	}
	$effect(() => {
		if (!open) void handBack();
	});
	$effect(() => () => void handBack());

	function dismiss() {
		open = false; // a function binding may refuse: read it back
		if (open) return;
		onOpenChange?.(false);
		onDismiss?.();
	}
</script>

{#if open}
	<section
		bind:this={ref}
		data-slot="banner"
		data-tone={tone}
		data-variant={variant}
		data-align={align}
		data-dismissible={dismissible ? "" : undefined}
		data-arrived={arrived ? "" : undefined}
		aria-label={title ? t.bannerSays({ kind, words: title }) : kind}
		class={cn("banner text-body", className)}
		style={[paint, style].filter(Boolean).join("; ")}
		{...rest}
		onfocusin={(e) => {
			rest.onfocusin?.(e);
			enter(e.relatedTarget);
		}}
		onfocusout={(e) => {
			rest.onfocusout?.(e);
			leave(e.relatedTarget);
		}}
	>
		<div class="banner-row">
			<div class="banner-body">
				{#if Glyph}
					<span data-slot="banner-icon" class="banner-icon" aria-hidden="true"><Glyph class="block size-4" /></span>
				{/if}
				<div data-slot="banner-text" class={cn("banner-text [overflow-wrap:anywhere]", HYPHENATE)}>
					<span bind:this={words} id={wordsId} data-slot="banner-words" class="banner-words"
						>{#if title}<b data-slot="banner-title" class="font-semibold">{title}</b>{/if} {@render children?.()}</span
					>
					{#if actions}
						<span data-slot="banner-actions" class="banner-actions">{@render actions()}</span>
					{/if}
				</div>
			</div>
			{#if dismissible}
				<span class="banner-close"><CloseButton aria-label={t.bannerDismiss} onclick={dismiss} /></span>
			{/if}
		</div>
	</section>
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.banner {
			--_fill: var(--tone-tint);
			--_ink: var(--au-ink-1);
			--_accent: var(--tone-on-tint);
			/* An act that is off: no tone and no underline. One that waits can say why, so it keeps a dotted line. */
			--_off: var(--au-ink-2);
			--_waits: var(--au-ink-2);
			/* Outside a shell it is the first band of the page. */
			--_notch: var(--au-banner-safe-top, env(safe-area-inset-top, 0px));
			container: banner / inline-size;
			/* In a parent that takes its width from its content. */
			contain-intrinsic-inline-size: 20rem;
			box-sizing: border-box;
			inline-size: 100%;
			padding-block-start: var(--_notch);
			background: var(--_fill);
			color: var(--_ink);
			text-align: start;
		}
		/* In a shell only the banner slot is at the screen's edge. */
		:global([data-slot="app-shell"]) .banner {
			--_notch: var(--au-banner-safe-top, 0px);
		}
		:global([data-slot="app-shell-banner"]) .banner {
			--_notch: var(--au-banner-safe-top, var(--au-app-shell-safe-top, 0px));
		}
		/* Inside its own height, so no variant is taller than another. */
		.banner[data-variant="edged"] {
			box-shadow: inset 0 -1px 0 var(--tone-edge);
		}
		.banner[data-variant="solid"] {
			--_fill: var(--_solid);
			--_ink: var(--_on-solid);
			--_accent: var(--_on-solid);
			--_off: color-mix(in oklab, var(--_on-solid) 75%, var(--_solid));
			--_waits: var(--_on-solid);
		}

		.banner-row {
			/* One line is as high as a row of controls: 40 px with a mouse, 44 with a finger. */
			--_pad: var(--au-banner-pad-block, max(0.25rem, calc((var(--au-control-h-row, 2.5rem) - 1lh) / 2)));
			--_inset: 1rem;
			/* A phone on its side has its notch at either end. */
			--_safe: max(env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px));
			display: flex;
			padding-block: var(--_pad);
			padding-inline: max(var(--_inset), var(--au-app-shell-safe-start, var(--_safe)))
				max(var(--_inset), var(--au-app-shell-safe-end, var(--_safe)));
		}
		.banner-body {
			display: flex;
			flex: 0 1 auto;
			gap: 0.5rem;
			min-inline-size: 0;
			max-inline-size: 90ch;
			margin-inline: 0 auto;
		}
		/* As high as the first line, so the glyph stands on it. */
		.banner-icon {
			display: grid;
			flex: none;
			place-items: center;
			block-size: 1lh;
			color: var(--_accent);
		}
		.banner-text {
			flex: 0 1 auto;
			min-inline-size: 0;
			text-wrap: pretty;
		}
		.banner-words :global(a) {
			color: inherit;
			text-decoration: underline;
			text-underline-offset: 0.2em;
		}
		/* On a phone the act has a line of its own, on the words' edge. */
		.banner-actions {
			display: flex;
			flex-wrap: wrap;
			column-gap: 1rem;
			margin-block-start: 0.25rem;
		}
		/* A snippet that shows its act only sometimes. */
		.banner .banner-actions:empty {
			display: none;
		}
		/* A finger gets the full height; the band's own room below is part of it. */
		@media (pointer: coarse) {
			.banner-actions {
				align-items: center;
				min-block-size: var(--au-hit-min, 2.75rem);
				margin-block: -0.375rem calc(-1 * var(--_pad));
			}
		}
		/* The cross on the first line, its glyph on the gutter: 2.25rem of the row. */
		.banner-close {
			display: grid;
			flex: none;
			/* The button is taller than the line and stands out of it evenly. */
			place-content: center;
			block-size: 1lh;
			inline-size: 2rem;
			margin-inline: 0.75rem -0.5rem;
		}

		.banner[data-align="center"] .banner-body {
			display: block;
			margin-inline: auto;
			text-align: center;
			text-wrap: balance;
		}
		/* The glyph leads the first line, wherever that begins. */
		.banner[data-align="center"] .banner-icon {
			display: inline-grid;
			margin-inline-end: 0.25rem;
			vertical-align: top;
		}
		.banner[data-align="center"] .banner-text {
			display: inline;
			text-wrap: inherit;
		}
		.banner[data-align="center"] .banner-actions {
			justify-content: center;
		}
		/* As wide as the cross at the other end, so the words are in the middle of the band. */
		.banner[data-align="center"][data-dismissible] .banner-row::before {
			flex: 0 0 2.25rem;
			content: "";
		}

		@container banner (min-width: 34rem) {
			.banner-row {
				--_inset: 1.5rem;
			}
			/* One line is only as wide as its words and stands in the middle; two lines fill
			   the row and so begin at its start edge. */
			.banner[data-align="auto"] .banner-body {
				margin-inline: auto;
			}
			/* The room opposite the cross gives way before the words do. */
			.banner[data-align="auto"][data-dismissible] .banner-row::before {
				flex: 0 99999 2.25rem;
				content: "";
			}
			.banner-actions {
				display: inline-flex;
				min-block-size: 0;
				max-inline-size: 100%;
				margin-block: 0;
			}
			/* Behind the words, not before the act: an act on the next line begins at the edge. */
			.banner-words:not(:last-child) {
				margin-inline-end: 0.5rem;
			}
		}
		@container banner (min-width: 64rem) {
			.banner-row {
				--_inset: 2rem;
			}
		}

		/* The ground is there at once, the words follow. Nothing moves. */
		.banner[data-arrived] .banner-row {
			animation: banner-words-in var(--dur-base) var(--ease-out);
		}
		@keyframes banner-words-in {
			from {
				opacity: 0;
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.banner[data-arrived] .banner-row {
				animation: none;
			}
		}
		/* The tint is gone there: a line parts the band from the page. */
		@media (forced-colors: active) {
			.banner {
				border-block-end: 1px solid CanvasText;
			}
			/* On every variant: the fill is gone as well. */
			.banner[data-variant] {
				--_off: GrayText;
				--_waits: GrayText;
			}
		}
		@media print {
			.banner {
				display: none;
			}
		}
	}

	/* The act and the cross are Buttons, whose own utilities these rules have to
	   beat, so they stand in the same layer with heavier selectors. */
	@layer utilities {
		/* A text act in the tone's ink, whatever variant it came as. */
		.banner .banner-actions :global(:is(a, button)) {
			/* A gated act gets its ground and ink from these, in a layer above this one. */
			--gate-ground: transparent;
			--gate-edge: transparent;
			--gate-ink: var(--_waits);
			/* A press tints a Button's ground, and a text act has none. */
			--button-press-mix: 0%;
			position: relative;
			max-inline-size: 100%;
			min-block-size: 0;
			block-size: auto;
			padding: 0;
			border: 0;
			background: none;
			box-shadow: none;
			/* A busy act keeps its ink: its spinner says that it runs. */
			color: var(--_accent);
			font-size: inherit;
			font-weight: 600;
			line-height: inherit;
			text-align: start;
			text-decoration: none;
			white-space: normal;
		}
		.banner .banner-actions :global(:is(a, button):is(:disabled, [aria-disabled="true"]):not([aria-busy="true"])) {
			color: var(--_off);
		}
		.banner .banner-actions :global(:is(a, button):not(:disabled, [aria-disabled="true"])) {
			text-decoration: underline;
			text-decoration-color: color-mix(in oklab, currentColor 50%, transparent);
			text-underline-offset: 0.2em;
		}
		.banner .banner-actions :global(:is(a, button):not(:disabled, [aria-disabled="true"]):hover) {
			text-decoration-color: currentColor;
		}
		/* 44 px for a finger without a taller line. */
		@media (any-pointer: coarse) {
			.banner .banner-actions :global(:is(a, button))::after {
				position: absolute;
				inset: min(0px, calc((100% - var(--au-hit-min, 2.75rem)) / 2));
				inline-size: auto;
				block-size: auto;
				content: "";
				translate: none;
			}
		}
		.banner .banner-close :global([data-slot="close-button"]) {
			color: color-mix(in oklab, currentColor 75%, transparent);
		}
		.banner .banner-close :global([data-slot="close-button"]:hover) {
			background-color: color-mix(in oklab, currentColor 10%, transparent);
			color: inherit;
		}
		/* The brand's ring has no contrast on a fill. */
		.banner[data-variant="solid"] :global(:is(a, button):focus-visible) {
			outline-color: currentColor;
		}
	}

	@layer aurora-states {
		/* A Button that waits loses every line in this layer; a text act keeps a dotted one. */
		.banner .banner-actions :global([data-button-size][data-gate][aria-disabled="true"]) {
			text-decoration: underline dotted;
			text-decoration-color: color-mix(in oklab, currentColor 70%, transparent);
			text-underline-offset: 0.2em;
		}
		/* A link that is off gets the ground of a disabled Button in this layer. */
		.banner .banner-actions :global(a[data-button-size][data-disabled]:not([data-gate], [data-charge])) {
			border-color: transparent;
			background-color: transparent;
			color: var(--_off);
		}
		/* A text act has no padding to take the spinner's room from: it follows the
		   words, over the free room behind them, so nothing moves. */
		.banner .banner-actions
			:global([data-button-size][aria-busy="true"]:not([data-wrapped]) [data-slot="button-label"]:not(:has(> [data-slot="button-spinner"] + svg)) > [data-slot="button-spinner"]) {
			order: 1;
			margin-inline: calc(var(--_mark-gap) - var(--_gap)) calc(-1 * (var(--_mark) + var(--_mark-gap)));
		}
		.banner .banner-actions
			:global([data-button-size][aria-busy="true"]:not([data-wrapped]) [data-slot="button-label"]:not(:has(> [data-slot="button-spinner"] + svg))::after) {
			content: none;
		}
		/* There a filled Button draws an edge in this layer; a text act has none. */
		@media (forced-colors: active) {
			.banner .banner-actions :global([data-button-size]) {
				border-width: 0;
			}
		}
	}
</style>
