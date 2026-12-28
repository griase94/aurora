<script lang="ts" module>
	import type { Component, Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";
	import type { Tone } from "../_shared/tone.js";

	/** The scale of mark, title and space: `sm` a 40 px mark, `md` 56, `lg` 72. */
	export type ResultSize = "sm" | "md" | "lg";
	/** `tint`: the sign on a pale round. `edged`: with a line round it. `solid`: on a full round. `plain`: the sign alone, larger. */
	export type ResultMark = "tint" | "edged" | "solid" | "plain";
	/** `center`: a page or a dialog of its own. `start`: in a card, or under a bar. */
	export type ResultAlign = "center" | "start";
	/** `auto`: once, when a success follows something the person did. `play`: once per mount, also on a page load. `none`: never. */
	export type ResultMoment = "auto" | "play" | "none";

	export type ResultProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "title" | "children">,
		HTMLDivElement
	> & {
		/** How it ended, in a few words. */
		title: string;
		/** The level of the title: 1 when the result is the page, 2 or 3 inside one. */
		headingLevel: HeadingLevel;
		/** How it ended, as a tone: `success` (default), `critical`, `warn`, `info`, `open` (somebody else is next), `neutral`, `brand`. It picks the sign and its colour. */
		tone?: Tone;
		/** One or two sentences: what happens now. */
		children?: Snippet;
		/** What the person keeps or checks, between the words and the actions: a reference number, a few facts. It reads from the start, also when the result is centred. */
		details?: Snippet;
		/** The way on: one primary Button, then at most one quiet one. They stand side by side from 26rem of its own width, from 24rem at the start edge, and as two equal halves under `details`; narrower they fill the width under each other. */
		actions?: Snippet;
		/** The scale: `sm` (40 px mark) in a card or a dialog, `md` (56, default), `lg` (72) for a page of its own. `--au-result-mark` sets another mark. */
		size?: ResultSize;
		/** How the sign is drawn: `tint` (default), `edged`, `solid` or `plain`. */
		mark?: ResultMark;
		/** The subject's own icon in place of the tone's sign, for example an inbox. */
		icon?: Component;
		/** `center` (default), or `start`: everything begins at the start edge. */
		align?: ResultAlign;
		/** The completion moment of a success: the check draws itself, the mark swells and blooms once. It plays once per mount: `auto` (default) when the success follows something the person did, or when another tone turns into one, never on a page load and never with an `icon`; `play` always; `none` never. */
		moment?: ResultMoment;
		/** Puts the focus on the title when the result appears, once. For a result that replaces what the person just used: its focus is gone with it. Not on a page load. Default `false`. */
		focusTitle?: boolean;
		/** Speaks title and words through the shared polite region when the result appears or its title changes, without moving the focus. Where `focusTitle` takes the focus, that reads the result out and only later titles are spoken. Nothing on a page load. Default `false`. */
		live?: boolean;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * Result: the end of a task that takes the place of the task. The mark and
	 * the title say how it ended, the words what happens now, and the one
	 * primary button is the next step. It has no ground of its own: the page
	 * puts it on the page, in a Card or in a Dialog.
	 */
	import CircleCheck from "@lucide/svelte/icons/circle-check";
	import CircleMinus from "@lucide/svelte/icons/circle-minus";
	import CircleX from "@lucide/svelte/icons/circle-x";
	import { onMount, untrack } from "svelte";
	import { announce } from "../../../a11y/announce.js";
	import { cn } from "../../../utils.js";
	import { cameWithPage, followsAnAct } from "../_shared/arrival.js";
	import { HYPHENATE } from "../_shared/hyphenate.js";
	import { toneGlyph, toneIcon, toneVar, type ToneGlyph } from "../_shared/tone.js";
	import { BUTTON_FIT_ANY_SIZE } from "../button/fit-any-size.js";

	let {
		ref = $bindable(null),
		class: className,
		title,
		headingLevel,
		tone = "success",
		children,
		details,
		actions,
		size = "md",
		mark = "tint",
		icon,
		align = "center",
		moment = "auto",
		focusTitle = false,
		live = false,
		...rest
	}: ResultProps = $props();

	const uid = $props.id();
	const markId = `${uid}-mark`;
	const wordsId = `${uid}-words`;

	/** Without the round the sign brings its own: a bare check or dash would float. */
	const LONE: Record<Tone, ToneGlyph> = {
		...toneGlyph,
		success: CircleCheck,
		info: toneIcon.info,
		critical: CircleX,
		neutral: CircleMinus,
	};
	/** The full round and the sign on it. Neutral and open have no fill role: the quiet ink stands in. */
	const SOLID: Record<Tone, [ground: string, sign: string]> = {
		success: ["var(--au-success-fill)", "var(--au-success-on-fill)"],
		critical: ["var(--au-critical-fill)", "var(--au-critical-on-fill)"],
		warn: ["var(--au-warn-fill)", "var(--au-warn-on-fill)"],
		info: ["var(--au-info-fill)", "var(--au-info-on-fill)"],
		brand: ["var(--au-primary-fill)", "var(--au-primary-on)"],
		neutral: ["var(--au-ink-3)", "var(--au-surface-raised)"],
		open: ["var(--au-ink-3)", "var(--au-surface-raised)"],
	};
	const TITLE: Record<ResultSize, string> = {
		sm: "text-title-s",
		md: "text-title",
		lg: "text-display",
	};

	/** Strokes without an outline of their own: at one share they look smaller than a clock or a triangle. */
	const BARE = new Set<Tone>(["success", "info", "critical", "neutral"]);
	const bare = $derived(!icon && mark !== "plain" && BARE.has(tone));
	const Sign = $derived((mark === "plain" ? LONE : toneGlyph)[tone]);
	/** In Dark the tint lies over what is below it: an opaque one is darker than a dialog and reads as a hole. */
	const ground = $derived(
		mark === "solid"
			? SOLID[tone][0]
			: `light-dark(${toneVar(tone, "tint")}, color-mix(in oklab, var(--_hue) 22%, transparent))`,
	);
	const ink = $derived(mark === "solid" ? SOLID[tone][1] : toneVar(tone, "dot"));

	const came = cameWithPage(markId);
	const answers = followsAnAct(markId);

	let sign = $state<HTMLElement | null>(null);
	let heading = $state<HTMLElement | null>(null);
	let words = $state<HTMLElement | null>(null);

	/** The moment runs now. It plays once per mount, and the attribute goes with it: CSS would start it again each time the mark is hidden and shown. */
	let playing = $state(
		untrack(() => tone === "success" && (moment === "play" || (moment === "auto" && !icon && answers))),
	);
	let played = untrack(() => playing);
	let before = untrack(() => tone);
	$effect.pre(() => {
		const now = tone;
		if (now === before) return;
		before = now;
		// What becomes a success in front of the person is news, however it arrived.
		playing = now === "success" && !played && untrack(() => moment === "play" || (moment === "auto" && !icon));
		played ||= untrack(() => playing);
	});
	$effect(() => {
		if (!playing || !sign) return;
		let mine = true;
		const running = sign.getAnimations?.({ subtree: true }) ?? [];
		// Ended or cancelled by hiding: over either way, and at once where nothing moves.
		void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
			if (mine) playing = false;
		});
		return () => (mine = false);
	});

	const takesFocus = untrack(() => focusTitle) && answers;
	onMount(() => {
		if (takesFocus) heading?.focus();
	});

	/** Nothing to say about the mount: it came with the page, or the focus reads it out. */
	let silent = came || takesFocus;
	$effect(() => {
		const name = title;
		if (live && !silent)
			untrack(() => {
				const more = words?.textContent?.replace(/\s+/g, " ").trim();
				announce(more ? `${name}. ${more}` : name, { from: ref });
			});
		silent = false;
	});
</script>

<div
	bind:this={ref}
	data-slot="result"
	data-tone={tone}
	data-size={size}
	data-mark={mark}
	data-align={align}
	class={cn("result", className)}
	{...rest}
>
	<div
		bind:this={sign}
		id={markId}
		data-slot="result-mark"
		data-moment={playing && moment !== "none" ? (icon ? "bloom" : "draw") : undefined}
		data-sign={bare ? "bare" : undefined}
		class="result-mark"
		style:--_ground={ground}
		style:--_ink={ink}
		style:--_edge={toneVar(tone, "edge")}
		style:--_hue={toneVar(tone, "dot")}
		aria-hidden="true"
	>
		{#if icon}
			{@const Own = icon}
			<Own />
		{:else}
			<Sign />
		{/if}
	</div>
	<svelte:element
		this={`h${headingLevel}`}
		bind:this={heading}
		data-slot="result-title"
		tabindex={focusTitle ? -1 : undefined}
		aria-describedby={focusTitle && children ? wordsId : undefined}
		class={cn(
			"result-title font-semibold [overflow-wrap:anywhere] text-ink-900",
			TITLE[size],
			HYPHENATE,
			// It takes the focus so that it is read out, and is no control: no ring.
			"focus-visible:outline-hidden",
		)}
	>
		{title}
	</svelte:element>
	{#if children}
		<div
			bind:this={words}
			id={wordsId}
			data-slot="result-words"
			class={cn(
				"result-words [overflow-wrap:anywhere] text-ink-700",
				size === "sm" ? "text-body" : "text-lead",
				HYPHENATE,
			)}
		>
			{@render children()}
		</div>
	{/if}
	{#if details}
		<div data-slot="result-details" class="result-details">{@render details()}</div>
	{/if}
	{#if actions}
		<div data-slot="result-actions" class={cn("result-actions", BUTTON_FIT_ANY_SIZE)}>{@render actions()}</div>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.result {
			--_size: var(--au-result-mark, 3.5rem);
			/* Whole pixels at the named sizes, so the sign sits exactly in the middle. */
			--_share: 0.428571;
			--_lone: 0.714286;
			--_stroke: 2.125;
			--_below-mark: 1.25rem;
			--_below-title: var(--space-stack-tight);
			--_apart: var(--space-stack-loose);
			container: result / inline-size;
			/* A container asks for no width by its content, so a parent as wide as its content would
			   close on it. Pixels: large text must not make this wider than a phone. */
			contain-intrinsic-inline-size: 256px;
			display: flex;
			flex-direction: column;
			align-items: center;
			box-sizing: border-box;
			inline-size: 100%;
			min-inline-size: 0;
			max-inline-size: var(--au-result-width, 28rem);
			margin-inline: auto;
			text-align: center;
			text-wrap: balance;
		}
		.result[data-size="sm"] {
			--_size: var(--au-result-mark, 2.5rem);
			--_share: 0.45;
			--_lone: 0.7;
			--_stroke: 2.25;
			--_below-mark: 0.75rem;
			--_below-title: 0.25rem;
			--_apart: var(--space-stack);
		}
		.result[data-size="lg"] {
			--_size: var(--au-result-mark, 4.5rem);
			--_share: 0.444444;
			--_lone: 0.722222;
			--_stroke: 1.875;
			--_below-mark: var(--space-stack-loose);
			--_apart: 2rem;
		}
		.result[data-align="start"] {
			align-items: flex-start;
			margin-inline: 0;
			text-align: start;
			text-wrap: pretty;
		}

		.result-mark {
			position: relative;
			display: grid;
			place-items: center;
			flex: none;
			box-sizing: border-box;
			inline-size: var(--_size);
			block-size: var(--_size);
			border-radius: 50%;
			background-color: var(--_ground);
			color: var(--_ink);
			/* Printers drop grounds, and a light sign would go with them. */
			print-color-adjust: exact;
		}
		.result-mark > :global(svg) {
			display: block;
			inline-size: calc(var(--_size) * var(--_share));
			block-size: calc(var(--_size) * var(--_share));
			stroke-width: var(--_stroke);
		}
		/* A bare check or cross fills less of its box: drawn larger, with the line as strong as before. */
		.result-mark[data-sign="bare"] {
			--_share: 0.5;
			--_stroke: 1.8;
		}
		.result[data-size="sm"] > .result-mark[data-sign="bare"] {
			--_stroke: 2;
		}
		.result[data-size="lg"] > .result-mark[data-sign="bare"] {
			--_stroke: 1.65;
		}
		/* The line stands a hair outside the ground and inside the mark's own box, so the start edge holds. */
		.result[data-mark="edged"] > .result-mark {
			border: 1px solid var(--_edge);
			padding: 3px;
			background-clip: content-box;
		}
		.result[data-mark="plain"] {
			--_stroke: 1.5;
		}
		.result[data-mark="plain"] > .result-mark {
			inline-size: calc(var(--_size) * var(--_lone));
			block-size: calc(var(--_size) * var(--_lone));
			background: none;
		}
		.result[data-mark="plain"] > .result-mark > :global(svg) {
			inline-size: 100%;
			block-size: 100%;
		}

		.result-title {
			max-inline-size: 100%;
			margin-block: var(--_below-mark) 0;
			/* A focus that scrolls brings the mark along. */
			scroll-margin-block: calc(var(--_size) + var(--_below-mark) + 1rem) 1rem;
		}
		.result-words {
			max-inline-size: min(44ch, 100%);
			margin-block-start: var(--_below-title);
		}
		.result-details,
		.result-actions {
			inline-size: 100%;
			min-inline-size: 0;
			margin-block-start: var(--_apart);
			text-wrap: wrap;
		}
		.result-details {
			text-align: start;
		}
		.result-actions {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: 0.75rem;
		}
		/* Wider than a phone's column: side by side, each at its own size. */
		@container result (inline-size >= 26rem) {
			.result-actions {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				justify-content: center;
			}
			/* Under a table of details they take its width, so the column has one edge. */
			.result:not([data-align="start"]) > .result-details + .result-actions {
				display: grid;
				grid-template-columns: none;
				grid-auto-flow: column;
				grid-auto-columns: minmax(0, 1fr);
			}
		}
		/* From the start edge a full-width button would be the only thing that is centred, so they part earlier: in a card of 28rem. */
		@container result (inline-size >= 24rem) {
			.result[data-align="start"] > .result-actions {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				justify-content: flex-start;
			}
		}

		/* ── The completion moment: the same knobs a Button's `done` plays (motion.css) ── */
		.result-mark[data-moment] {
			--bloom-shadow:
				0 2px 4px color-mix(in oklab, var(--_hue) 32%, transparent),
				0 12px 26px -8px color-mix(in oklab, var(--_hue) 46%, transparent);
			animation-name: var(--done-moment, none);
			animation-duration: var(--done-moment-dur, var(--dur-slow));
			animation-timing-function: var(--ease-out-expo);
		}
		.result-mark[data-moment]::before {
			content: "";
			position: absolute;
			inset: 0;
			border-radius: inherit;
			opacity: 0;
			pointer-events: none;
			animation-name: var(--done-moment-mark, none);
			animation-duration: var(--done-moment-mark-dur, var(--dur-slow));
			animation-timing-function: var(--ease-exit);
		}
		/* No ground, so nothing that could throw the light. */
		.result[data-mark="plain"] > .result-mark::before {
			content: none;
		}
		/* The dash lives in the keyframes only: before and after, the sign is a plain drawing. */
		.result-mark[data-moment="draw"] > :global(svg > *) {
			animation: result-draw var(--dur-base) var(--ease-out-expo) var(--stagger-step) backwards;
		}
		/* The icon's path runs from the tip down. An offset that grows to one whole period draws it
		   from its other end, the way a hand writes a check. */
		@keyframes result-draw {
			from {
				stroke-dasharray: 24px 100px;
				stroke-dashoffset: 99px;
			}
			to {
				stroke-dasharray: 24px 100px;
				stroke-dashoffset: 124px;
			}
		}
		/* Round and check of the lone sign: both run from their start. */
		.result[data-mark="plain"] > .result-mark[data-moment="draw"] > :global(svg > *) {
			animation-name: result-draw-lone;
		}
		.result[data-mark="plain"] > .result-mark[data-moment="draw"] > :global(svg > circle) {
			--_line: 64px;
		}
		@keyframes result-draw-lone {
			from {
				stroke-dasharray: var(--_line, 10px) 200px;
				stroke-dashoffset: calc(var(--_line, 10px) + 1px);
			}
			to {
				stroke-dasharray: var(--_line, 10px) 200px;
				stroke-dashoffset: 0px;
			}
		}

		/* The light only: nothing swells and the check is simply there. */
		@media (prefers-reduced-motion: reduce) {
			.result-mark[data-moment] {
				animation-name: var(--done-moment-reduced, none);
				animation-duration: var(--dur-fast);
			}
			.result-mark[data-moment]::before {
				animation-name: var(--done-moment-mark-reduced, none);
				animation-duration: var(--dur-fast);
			}
			.result-mark[data-moment="draw"] > :global(svg > *),
			.result[data-mark="plain"] > .result-mark[data-moment="draw"] > :global(svg > *) {
				animation: none;
			}
		}

		/* The ground is gone there: a line keeps the round. */
		@media (forced-colors: active) {
			.result:not([data-mark="plain"]) > .result-mark {
				border: 1px solid CanvasText;
			}
		}
	}
</style>
