<script lang="ts" module>
	import type { ListMessages } from "../list-query/messages.js";
	import { cn, type WithElementRef } from "../../../utils.js";
	import type { HTMLAttributes } from "svelte/elements";
	import type { Snippet } from "svelte";
	import { CARD_SURFACE } from "../card-class.js";
	import type * as Illustration from "../_shared/illustration.js";

	/**
	 * The pose keys of one application's illustration.
	 * @deprecated Use the `illustration` snippet; it draws whatever the application's picture needs.
	 */
	export type EmptyStatePose = Illustration.EmptyStatePose;
	/** The state an illustration draws: `pose`, `variant`, `size`. */
	export type EmptyIllustrationState = Illustration.EmptyIllustrationState;
	/** The picture of a first-use page: a snippet over the state. */
	export type EmptyIllustration = Illustration.EmptyIllustration;

	/**
	 * The two dignity levels of an empty state.
	 *
	 * `page` owns a whole screen and is allowed ceremony: the character, a
	 * title, one sentence about what goes here, and the primary action in the
	 * same place it sits when the screen is full. `inline` is a detail tab or a
	 * sub-list: words and an action, no picture, but never a bare <p> either.
	 */
	export type EmptyStateSize = "page" | "inline";

	/**
	 * Why the list is empty:
	 *  - `empty`: nothing exists yet (first use). One sentence of what goes
	 *    here and the primary action; on a page, the brand character.
	 *  - `no-results`: things exist, the filter or search hides them all.
	 *    „Nichts gefunden" and the way back („Filter zurücksetzen"); quiet,
	 *    because a dead end is not a moment to celebrate.
	 */
	export type EmptyStateVariant = "empty" | "no-results";

	/**
	 * `brand` was the first-use invitation, `neutral` the quiet answer;
	 * `neutral` still draws the quiet glyph.
	 * @deprecated Use `variant`.
	 */
	export type EmptyStateTone = "brand" | "neutral";

	/**
	 * The character of a first-use page:
	 *  - `words`: one warm sentence and the action, no picture;
	 *  - `illustration`: the application's illustration (the `illustration`
	 *    prop, else the Aurora context's `emptyIllustration`; with neither, no
	 *    picture);
	 *  - `tile`: the caller's icon on a dawn-wash tile.
	 */
	export type EmptyCharacter = "words" | "illustration" | "tile";

	/**
	 * The empty-state character, in ONE place. `illustration` ships; a pick is
	 * this one word.
	 */
	export const EMPTY_CHARACTER: EmptyCharacter = "illustration";

	/**
	 * Does no-results get the character too? Quiet
	 * (false) is the recommendation: the plain search glyph, no character.
	 */
	export const NO_RESULTS_CHARACTER: boolean = false;

	export type EmptyStateProps = WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** What is empty, in a few words; `no-results` falls back to “Nothing found”. */
		title?: string;
		/** One sentence: what goes here, or why nothing shows. */
		description?: string;
		/** `page` owns a whole screen (the character, the primary action); `inline` is a tab or a sub-list. */
		size?: EmptyStateSize;
		/** `empty`: nothing exists yet; `no-results`: the filter hides everything, with the way back. */
		variant?: EmptyStateVariant;
		/**
		 * The old switch between the first-use invitation and the quiet answer.
		 * @deprecated Use `variant`.
		 */
		tone?: EmptyStateTone;
		/**
		 * The glyph for the quiet states, and for the `tile` character. Pass the
		 * icon itself, not a circle around it.
		 */
		icon?: Snippet;
		/**
		 * A key handed to the illustration as `state.pose`. Default `start`.
		 * @deprecated Use the `illustration` snippet; pass the picture this state needs.
		 */
		pose?: EmptyStatePose;
		/**
		 * The picture of a first-use page: a snippet that receives the state it
		 * illustrates (`variant`, `size`). Pass it here for a picture that only
		 * this state shows; default: the Aurora context's `emptyIllustration`;
		 * with neither, no picture and no gap.
		 */
		illustration?: EmptyIllustration;
		/**
		 * Overrides {@link EMPTY_CHARACTER} for this instance (the specimens show both).
		 * @studio
		 */
		character?: EmptyCharacter;
		/** Overrides {@link NO_RESULTS_CHARACTER} for this instance. */
		noResultsCharacter?: boolean;
		/** The way forward: usually one Button (inline: `size="sm"` with `hit-area`, the reset's step). */
		action?: Snippet;
		/**
		 * The old name of `action`.
		 * @deprecated Use `action`.
		 */
		cta?: Snippet;
		/**
		 * `no-results` only: resets the filter. Renders the outline Button
		 * „Filter zurücksetzen" ({@link resetLabel}) when no `action` is passed.
		 */
		onReset?: () => void;
		/** The reset button's label; default: the list family's `resetFilters` ("Reset filters" in English). */
		resetLabel?: string;
		/**
		 * Heading level of the title, a choice every caller makes: 2 when the
		 * state sits directly under the page h1 (an empty list body), 3 under a
		 * section h2, 1 when the empty state IS the page (an error screen inside
		 * a shell). Left out, it still renders an h3 and warns in development;
		 * that fallback goes in 0.8.
		 */
		headingLevel: 1 | 2 | 3 | 4;
		/**
		 * Speak the state through the shared polite announcer when it mounts
		 * (hydration included) or its words change while `live` is on. Pass
		 * `live` only once the user's own search or filter produced the state;
		 * a list that is simply empty, or a page that loads already filtered,
		 * must not pass it. GateReason's `live` differs: it is its own region
		 * and defaults to true.
		 * Default false: the state is static content, no live region.
		 */
		live?: boolean;
		/**
		 * What the state sits on. `plain` (default) has no ground of its own:
		 * inside a card or panel it sits on the card's surface, and where it is
		 * the page's content it sits on the page. `card` is for a state that
		 * stands alone on the page ground (a member page on the dawn wash) and
		 * should read as a card there: the card surface with the resting
		 * elevation. `well` is deprecated and draws `plain`.
		 */
		surface?: EmptyStateSurface;
	};

	/** `well` is a deprecated alias of `plain` (the muted well is gone). */
	export type EmptyStateSurface = "plain" | "card" | "well";

	/**
	 * No well and no dashed box (owner decision, 02.11.2026). The muted well read as
	 * a grey hole: barely there against the card in Light (Lilac Mist on white)
	 * and ugly; the illustration and the sentence carry
	 * the state on the ground it already sits on. A dashed border is drop-zone
	 * semantics („put something here“), a different sentence from „there is
	 * nothing here yet“; drop zones keep their dashes.
	 */
	const SIZE: Record<EmptyStateSize, string> = {
		page: "gap-2 px-6 py-12",
		inline: "gap-1 px-4 py-6",
	};

	/**
	 * The `card` surface is the Karten-Kanon itself, so a state on the page
	 * ground matches every other card there. Forced colours drop box-shadows,
	 * so the outline keeps its edge.
	 */
	const ON_GROUND = `${CARD_SURFACE} forced-colors:outline forced-colors:outline-1`;
</script>

<script lang="ts">
	import { DEV } from "esm-env";
	import { listMessages } from "../list-query/messages.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { handOffFocus } from "../_shared/hand-off-focus.js";
	import { announce } from "../../../a11y/announce.js";
	/**
	 * EmptyState — what a list or a screen says when it has nothing to show.
	 *
	 * Two questions decide the drawing: is this a page or an inline sub-list,
	 * and is it empty (first use) or filtered to nothing? Only a first-use page
	 * wears the brand character; no-results and inline states stay quiet, so
	 * the charm lands where nothing else competes for attention.
	 */
	import SearchX from "@lucide/svelte/icons/search-x";
	import Sparkles from "@lucide/svelte/icons/sparkles";
	import { Button } from "../button/index.js";
	import { BUTTON_FIT_ANY_SIZE } from "../button/fit-any-size.js";

	let {
		ref = $bindable(null),
		class: className,
		title,
		description,
		size = "page",
		variant = "empty",
		tone = "brand",
		icon,
		pose = "start",
		illustration,
		character = EMPTY_CHARACTER,
		noResultsCharacter = NO_RESULTS_CHARACTER,
		action,
		cta,
		onReset,
		resetLabel: resetLabelProp,
		headingLevel: headingLevelProp,
		live = false,
		surface: surfaceProp = "plain",
		messages: ownMessages,
		...restProps
	}: EmptyStateProps = $props();
	const t = useMessages(listMessages, () => ownMessages);
	const aurora = useAurora();
	const drawn = $derived(illustration ?? aurora.emptyIllustration);
	const resetLabel = $derived(resetLabelProp ?? t.resetFilters);

	/** Left out, the title stays an h3 until a cleanup release, and development says so. */
	const headingLevel = $derived(headingLevelProp ?? 3);
	$effect(() => {
		if (DEV && headingLevelProp === undefined)
			console.warn(
				"EmptyState: pass `headingLevel` (2 under the page h1, 3 under a section h2). Without it the title renders an h3 until a cleanup release.",
			);
	});

	const surface = $derived<"plain" | "card">(surfaceProp === "card" ? "card" : "plain");

	const noResults = $derived(variant === "no-results");
	/** A no-results page asks for the searching pose, whatever `pose` says. */
	const drawnPose = $derived<EmptyStatePose>(noResults ? "suche" : pose);
	const heading = $derived(title ?? (noResults ? t.nothingFound : ""));
	const actionSnippet = $derived(action ?? cta);

	/**
	 * `live`: the state is spoken through the shared polite region, outside
	 * this element, when it appears and whenever its words change. A region
	 * inserted already filled is announced unreliably, and static content
	 * should not be announced at all, so the root itself is no live region.
	 */
	$effect(() => {
		if (!live || !heading) return;
		announce(description ? `${heading}. ${description}` : heading, { from: ref });
	});
	/**
	 * Which picture, if any. A first-use page shows the character; a quiet
	 * page (no-results, or the deprecated neutral tone) shows its plain glyph;
	 * inline shows none.
	 */
	const picture = $derived.by<"character" | "glyph" | "none">(() => {
		if (size === "inline") return "none";
		const drawsNone = character === "words" || (character === "illustration" && !drawn);
		if (noResults) return noResultsCharacter && !drawsNone ? "character" : "glyph";
		if (tone === "neutral") return icon ? "glyph" : "none";
		return drawsNone ? "none" : "character";
	});
</script>

<div
	bind:this={ref}
	data-slot="empty-state"
	data-size={size}
	data-surface={surface}
	data-variant={variant}
	data-character={picture === "character" ? character : undefined}
	class={cn(
		"flex flex-col items-center justify-center text-center",
		SIZE[size],
		surface === "card" && ON_GROUND,
		className,
	)}
	{...restProps}
>
	{#if picture === "character" && character === "illustration" && drawn}
		<div
			data-testid="empty-state-icon"
			data-slot="empty-state-icon"
			data-illustration
			class="mb-2 text-ink-500"
			aria-hidden="true"
		>
			{@render drawn({ pose: drawnPose, variant, size })}
		</div>
	{:else if picture === "character" && character === "tile"}
		<div
			data-testid="empty-state-icon"
			data-slot="empty-state-icon"
			class="empty-tile mb-2 grid h-16 w-22 place-items-center rounded-surface text-primary-text [&_svg]:size-7"
			aria-hidden="true"
		>
			{#if icon}{@render icon()}{:else}<Sparkles strokeWidth={1.75} />{/if}
		</div>
	{:else if picture === "glyph"}
		<div
			data-testid="empty-state-icon"
			data-slot="empty-state-icon"
			class="mb-1 grid place-items-center text-ink-500 [&_svg]:size-6"
			aria-hidden="true"
		>
			{#if icon}{@render icon()}{:else}<SearchX strokeWidth={1.5} />{/if}
		</div>
	{/if}
	{#if heading}
		<svelte:element
			this={`h${headingLevel}`}
			data-slot="empty-state-title"
			class={cn(
				"max-w-full text-balance [overflow-wrap:anywhere] text-ink-900",
				size === "page" ? "text-title-s font-semibold" : "text-body font-medium",
			)}
		>
			{heading}
		</svelte:element>
	{/if}
	{#if description}
		<p
			data-slot="empty-state-description"
			class={cn(
				// No hyphens-auto: short centred copy broke „wer-den". text-pretty
				// keeps the last line from being one word. A centred child is as
				// wide as its longest word, so the column caps it, and a compound
				// or a search term longer than the column breaks.
				"max-w-[min(52ch,100%)] text-pretty [overflow-wrap:anywhere] text-ink-500",
				size === "page" ? "text-body" : "text-meta",
			)}
		>
			{description}
		</p>
	{/if}
	{#if actionSnippet || (noResults && onReset)}
		<div
			data-testid="empty-state-cta"
			data-slot="empty-state-cta"
			{@attach handOffFocus()}
			class={cn("flex max-w-full flex-wrap items-center justify-center gap-2", BUTTON_FIT_ANY_SIZE, size === "page" ? "mt-3" : "mt-2")}
		>
			{#if actionSnippet}
				{@render actionSnippet()}
			{:else}
				<!-- Inline, the reset sits beside 13px copy: the sm step, not a row control;
				     hit-area lends it the 44px target on a coarse pointer. -->
				{#if size === "inline"}
					<Button variant="outline" size="sm" class="hit-area" onclick={onReset}>{resetLabel}</Button>
				{:else}
					<Button variant="outline" size="row" onclick={onReset}>{resetLabel}</Button>
				{/if}
			{/if}
		</div>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* C, the dawn-wash tile: the soft brand gradient lit from the top left,
		   a hairline in the brand and a soft offset shadow. A colour with hardly any
		   hue casts black: a pale grey would cast a white haze in Dark (the share of
		   hue is `hueShare` of createBrand). A browser without relative colours
		   keeps the brand's own. */
		.empty-tile {
			--_cast: var(--primary);
			@supports (color: oklch(from light-dark(red, red) l c h)) {
				--_cast: oklch(from var(--primary) calc(l * clamp(0, (c - 0.02) / 0.04, 1)) c h);
			}
			background:
				radial-gradient(
					120% 100% at 22% 0%,
					color-mix(in oklab, var(--primary) 16%, transparent),
					transparent 62%
				),
				var(--gradient-brand-soft);
			box-shadow:
				inset 0 0 0 1px color-mix(in oklab, var(--primary) 14%, transparent),
				0 6px 18px -10px color-mix(in oklab, var(--_cast) 45%, transparent);
		}
	}
</style>
