<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAnchorAttributes, HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";

	/** `title` a section title, `caps` a label in capitals on a hairline. */
	export type CardHeading = "title" | "caps";
	/** The room between the card's edge and its content. */
	export type CardInset = "regular" | "compact" | "none";

	export type CardProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children" | "title">> & {
		/** The level of the title's heading. Default 2. */
		headingLevel?: HeadingLevel;
		/**
		 * How the title looks. `title` (default): a section title. `caps`: a label in
		 * capitals on a hairline, for a card that is one part of a record.
		 */
		heading?: CardHeading;
		/** One quiet line under the title; a snippet for marked-up text. */
		description?: string | Snippet;
		/**
		 * At the end of the title's line: one quiet action or one figure. It moves
		 * under the title where the two do not fit side by side.
		 */
		aside?: Snippet;
		/** The buttons at the card's foot. They start at the content's edge and wrap. */
		actions?: Snippet;
		/**
		 * `regular` (default): 24px, 16px on a phone. `compact`: 16px everywhere.
		 * `none`: a list or a table runs to the card's edge, and the head and the
		 * foot keep their inset.
		 */
		inset?: CardInset;
		/** Attributes of the link in the title, such as `target`; only with `href`. */
		linkProps?: Omit<HTMLAnchorAttributes, "href" | "children">;
		/** The content. */
		children?: Snippet;
	} & (
			| {
					/** What the card is about, as its heading; a snippet for marked-up text. */
					title: string | Snippet;
					/**
					 * Makes the whole card one link, named by the title. Buttons, links and
					 * fields inside the card keep working; everything beside them follows
					 * the link. Needs a title.
					 */
					href?: string;
			  }
			| { title?: undefined; href?: undefined }
		);

	const warned: Record<string, true> = {};
	function warnOnce(message: string) {
		if (warned[message]) return;
		warned[message] = true;
		console.warn(message);
	}
</script>

<script lang="ts">
	/**
	 * @component
	 * Card: the surface of one thing you could point at, with a head, its content
	 * and a foot on the same lines in every card. With `href` the whole card is
	 * one link. Inside a card a second surface is a well, never another card.
	 */
	import { DEV } from "esm-env";
	import { cn } from "../../../utils.js";
	import { CONTROL_ROW_SCOPE } from "../_shared/control-size.js";
	import { CARD_SURFACE } from "../card-class.js";

	let {
		ref = $bindable(null),
		class: className,
		title,
		headingLevel = 2,
		heading,
		description,
		aside,
		actions,
		inset = "regular",
		href,
		linkProps,
		children,
		...rest
	}: CardProps = $props();

	const look = $derived<CardHeading>(heading ?? "title");
	/** The title is the link: an empty one leaves nothing to press or to name. */
	const linked = $derived(!!(title && href));

	// Read from the page, not from a context: a dialog opened from a card is
	// its child in the code and stands beside it in the page.
	$effect(() => {
		if (!DEV || !ref?.parentElement?.closest('[data-slot="card"]')) return;
		warnOnce(
			"Aurora: a Card inside a Card draws a frame in a frame. Use a well inside: WELL_SURFACE from @aurora/svelte/classes.",
		);
	});
	$effect(() => {
		if (DEV && href && !linked)
			warnOnce("Aurora: a Card with `href` and an empty `title` is no link. Give it a title: it is the link and its name.");
	});
</script>

{#snippet words()}
	{#if typeof title === "string"}{title}{:else}{@render title?.()}{/if}
{/snippet}

<div
	bind:this={ref}
	data-slot="card"
	data-heading={look}
	data-inset={inset}
	data-link={linked ? "" : undefined}
	class={cn(
		"au-card",
		CARD_SURFACE,
		// CARD_SURFACE_LIFT, written out: Tailwind finds only whole class names.
		linked && "transition-shadow duration-(--dur-fast) ease-(--ease-out) hover:shadow-elev-2",
		"print:shadow-none",
		className,
	)}
	{...rest}
>
	{#if title || description || aside}
		<div data-slot="card-head" class="head">
			{#if title || description}
				<div data-slot="card-text" class="text">
					{#if title}
						<svelte:element this={`h${headingLevel}`} data-slot="card-title" class="title">
							{#if linked}
								<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
								<a {...linkProps} {href} data-slot="card-link" class={cn("link", linkProps?.class)}>{@render words()}</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{:else}
								{@render words()}
							{/if}
						</svelte:element>
					{/if}
					{#if typeof description === "string" && description}
						<p data-slot="card-description" class="description">{description}</p>
					{:else if typeof description === "function"}
						<div data-slot="card-description" class="description">{@render description()}</div>
					{/if}
				</div>
			{/if}
			{#if aside}
				<div data-slot="card-aside" class={cn("aside", CONTROL_ROW_SCOPE.class)} {...CONTROL_ROW_SCOPE.attrs}>
					<div class="aside-parts">{@render aside()}</div>
				</div>
			{/if}
		</div>
	{/if}
	{#if children}
		<div data-slot="card-content" class="content">{@render children()}</div>
	{/if}
	{#if actions}
		<div data-slot="card-actions" class={cn("actions", CONTROL_ROW_SCOPE.class)} {...CONTROL_ROW_SCOPE.attrs}>
			{@render actions()}
		</div>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* Hooks (R-THEME-1):
		     --au-card-title-size  the size of a `title` heading (18px)
		     --au-card-head-gap    from the head to the content (16px; with
		                           inset="none" 8px, or 0 under a caps line) */
		.au-card {
			--_card-pad: var(--card-pad);
			--_card-head-gap: 1rem;
			--_card-foot-gap: 1.5rem;
			--_card-size: var(--au-card-title-size, var(--text-title-s));
			--_card-leading: var(--text-title-s--line-height, 1.3);
			--_card-line: calc(var(--_card-size) * var(--_card-leading));
			/* How far a control on the title's line reaches past it, on each side. */
			--_card-over: max(0px, calc((var(--au-control-h-row) - var(--_card-line)) / 2));
			position: relative;
			/* A column, so in a row of cards of one height the feet stand on one line. */
			display: flex;
			flex-direction: column;
			min-inline-size: 0;
			padding: var(--_card-pad);
		}
		.au-card[data-inset="compact"] {
			--card-pad: 1rem;
			--_card-foot-gap: 1rem;
		}
		.au-card[data-inset="none"] {
			--_card-pad: 0px;
			--_card-head-gap: 0.5rem;
			--_card-foot-gap: 1rem;
		}
		/* The caps label role and its knobs, at the size and ink of a field's label: it heads them. */
		.au-card[data-heading="caps"] {
			--_card-size: var(--caps-label-size, var(--text-body));
			--_card-leading: var(--caps-label-leading, 1.35);
		}
		.au-card[data-heading="caps"][data-inset="none"] {
			--_card-head-gap: 0px;
		}

		/* ── Head ── */
		.head {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			/* Seen only once the aside stands under the text: 14px to a control,
			   which reaches up by its overhang, and 8px to a figure. */
			gap: calc(var(--_card-over) + 0.875rem) 0.75rem;
		}
		.au-card[data-inset="none"] > .head {
			padding: var(--card-pad) var(--card-pad) 0;
		}
		/* The line stands below the reach of a control, so it is at one height with and without one. */
		.au-card[data-heading="caps"] > .head {
			padding-block-end: max(0.5rem, var(--_card-over));
			border-block-end: 1px solid var(--au-edge-hairline);
		}
		/* No wider than its words and never asked to be under 10rem: a short title
		   shares its line on a phone, a long one wraps before the aside moves. */
		.text {
			flex: 1e9 1 min(10rem, calc(100% - 3.5rem));
			min-inline-size: 0;
			max-inline-size: max-content;
		}
		/* The room between the two. It takes all that the words leave, so on the
		   title's line the aside is as wide as what it holds. Alone on a line of its
		   own, under the text, the aside takes the whole line: that tells it apart. */
		.head::before {
			content: "";
			order: 1;
			flex: 1e5 1 0px;
			margin-inline-start: -0.75rem;
		}
		.title {
			margin: 0;
			font-size: var(--_card-size);
			font-weight: 600;
			line-height: var(--_card-leading);
			letter-spacing: var(--text-title-s--letter-spacing, -0.01em);
			color: var(--au-ink-1);
			text-wrap: balance;
			overflow-wrap: anywhere;
			hyphens: auto;
			hyphenate-limit-chars: 10 4 4;
		}
		.au-card[data-heading="caps"] > .head > .text > .title {
			font-weight: var(--caps-label-weight, 600);
			letter-spacing: var(--caps-label-tracking, 0.06em);
			text-transform: uppercase;
			font-feature-settings: "case" 1;
			color: var(--caps-label-ink, var(--au-ink-2));
		}
		.description {
			max-inline-size: 65ch;
			margin: 0;
			font-size: var(--text-body);
			line-height: var(--text-body--line-height);
			color: var(--au-ink-3);
			text-wrap: pretty;
			overflow-wrap: break-word;
		}
		.title + .description {
			margin-block-start: 0.25rem;
		}

		/* A figure shares the title's baseline. Its line is lower than the title's
		   and its margins take back the rest, so the head stays as tall as its text. */
		.aside {
			--_card-back: 0.25rem;
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			order: 2;
			flex: 1 1 auto;
			min-inline-size: 0;
			max-inline-size: 100%;
			margin-block: calc(-1 * (var(--_card-over) + 0.375rem)) calc(-1 * var(--_card-back));
			font-size: var(--text-lead);
			font-weight: 600;
			font-variant-numeric: tabular-nums;
			line-height: calc(var(--_card-line) - 0.25rem);
			color: var(--au-ink-1);
		}
		/* Under the text nothing may be taken back below. The second column has a
		   width only there, and the percentage reads that width: 0 on the title's
		   line, all of the margin under the text. */
		.aside::after {
			content: "";
			grid-area: 2 / 2;
			padding-block-end: min(400%, var(--_card-back));
		}
		.aside-parts {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0.25rem 0.5rem;
			min-inline-size: 0;
		}
		/* A control is centred on the title's first line and takes no height of its
		   own; a smaller one stands in the middle of the row's height. */
		.aside:has(:global(:is(button, [data-slot="button"], [data-slot="icon-button"], [data-slot="switch"]))) {
			--_card-back: var(--_card-over);
			align-self: flex-start;
			margin-block-start: calc(-1 * var(--_card-over));
		}
		.aside-parts:has(:global(:is(button, [data-slot="button"], [data-slot="icon-button"], [data-slot="switch"]))) {
			align-items: center;
			min-block-size: var(--au-control-h-row);
		}
		/* A bare glyph ends on the content's edge, not its empty square. */
		.aside-parts:has(> :global(:is([data-slot="icon-button"][data-look="ghost"], [data-slot="row-actions-trigger"]):last-child)) {
			margin-inline-end: -0.5rem;
		}
		/* Alone in the head there is no line to keep to. */
		.aside:first-child {
			--_card-back: 0px;
			margin-block-start: 0;
		}

		/* ── Content ── */
		.content {
			flex: 1 1 auto;
			min-inline-size: 0;
			font-size: var(--text-lead);
			line-height: var(--text-lead--line-height);
			color: var(--au-ink-2);
		}
		.head + .content {
			margin-block-start: var(--au-card-head-gap, var(--_card-head-gap));
		}
		/* To the edge: clipped just inside the ring, so nothing paints over it.
		   A clip path, because an overflow of its own could hold a sticky head. */
		.au-card[data-inset="none"] > .content {
			--au-table-inset: var(--card-pad);
			--_card-round: calc(var(--au-radius-surface) - 1px);
			--_card-start: 0px;
			--_card-end: 0px;
			--_card-round-start: 0px;
			--_card-round-end: 0px;
			clip-path: inset(
				var(--_card-start) 1px var(--_card-end) round var(--_card-round-start) var(--_card-round-start)
					var(--_card-round-end) var(--_card-round-end)
			);
		}
		.au-card[data-inset="none"] > .content:first-child {
			--_card-start: 1px;
			--_card-round-start: var(--_card-round);
		}
		.au-card[data-inset="none"] > .content:last-child {
			--_card-end: 1px;
			--_card-round-end: var(--_card-round);
		}

		/* ── Foot ── */
		.actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem;
			margin-block-start: auto;
		}
		:is(.head, .content) + .actions {
			padding-block-start: var(--_card-foot-gap);
		}
		.au-card[data-inset="none"] > .actions {
			padding-inline: var(--card-pad);
			padding-block-end: var(--card-pad);
		}

		/* ── One link ──
		   The title's link lies over the whole card. The other parts lie above it
		   and let a press through; the controls in them take theirs. */
		.au-card[data-link] {
			isolation: isolate;
		}
		.link {
			color: inherit;
			text-decoration: none;
			outline: none;
			transition: color var(--dur-fast) var(--ease-out);
			-webkit-tap-highlight-color: transparent;
		}
		.link::after {
			content: "";
			position: absolute;
			z-index: 1;
			inset: 0;
			border-radius: var(--au-radius-surface);
		}
		@media (hover: hover) {
			.link:hover {
				color: var(--au-primary-text);
			}
		}
		.link:active::after {
			background: color-mix(in oklab, var(--au-ink-1) 4%, transparent);
		}
		.link:focus-visible::after {
			outline: 2px solid var(--au-focus-ring);
			outline-offset: 2px;
		}
		.au-card[data-link] > .head > .aside,
		.au-card[data-link] > .head > .text > .description,
		.au-card[data-link] > :is(.content, .actions) {
			position: relative;
			z-index: 2;
			pointer-events: none;
		}
		.au-card[data-link]
			> :is(.head, .content, .actions)
			:global(
				:is(
					a[href],
					button,
					input,
					select,
					textarea,
					label,
					summary,
					[tabindex]:not([tabindex="-1"]),
					[role="button"],
					[role="link"],
					[role="checkbox"],
					[role="switch"],
					[role^="radio"],
					[contenteditable="true"]
				)
			) {
			pointer-events: auto;
		}

		@media (forced-colors: active) {
			.au-card {
				outline: 1px solid CanvasText;
				outline-offset: -1px;
			}
			/* The base layer outlines every focused element there, whatever a part
			   says: the title would get a box inside the card's. Out of the forcing
			   that outline can be clear, and the link takes its colours by hand. */
			.link,
			.link:hover {
				--focus-forced: transparent;
				forced-color-adjust: none;
				color: LinkText;
			}
			.link:focus-visible::after {
				outline-color: CanvasText;
			}
		}

		@media print {
			/* Blocks, not a column: a long card breaks between its parts. */
			.au-card {
				display: block;
				break-inside: avoid;
				outline: 1px solid var(--au-edge-hairline);
				outline-offset: -1px;
			}
			.head {
				break-after: avoid;
			}
			.au-card[data-inset="none"] > .content {
				clip-path: none;
			}
			.actions {
				display: none;
			}
		}
	}

	/* A list in a card has no surface of its own, also through a plain wrapper; one
	   on another surface inside keeps it. Over the list's own utilities. */
	@layer utilities {
		.au-card[data-inset="none"]
			> .content
			:global(
				[data-slot="entity-list"][data-variant="ledger"]:not(
						[data-slot="card-content"]
							:is(
								[class*="shadow-elev-"],
								.bg-muted,
								[data-slot="dialog-content"],
								[data-slot="sheet-content"],
								[data-slot="popover-content"]
							)
							*
					)
			) {
			border-radius: 0;
			background: none;
			box-shadow: none;
		}
	}

	@layer aurora-states {
		/* A disabled button lets a press through (a utility of its own): it would follow the card's link. */
		.au-card[data-link] > :is(.head, .content, .actions) :global(:is(:disabled, [aria-disabled="true"])) {
			pointer-events: auto;
		}
		/* It feels the pointer again, and must not answer: only the looks without a ground have no off state for it. */
		.au-card[data-link]
			> :is(.head, .content, .actions)
			:global(:is([data-look^="ghost"], [data-look^="link"]):disabled:hover) {
			background-color: transparent;
			text-decoration: none;
		}
		@media (forced-colors: active) {
			.au-card[data-inset="none"]
				> .content
				:global(
					[data-slot="entity-list"][data-variant="ledger"]:not(
							[data-slot="card-content"]
								:is(
									[class*="shadow-elev-"],
									.bg-muted,
									[data-slot="dialog-content"],
									[data-slot="sheet-content"],
									[data-slot="popover-content"]
								)
								*
						)
				) {
				border: 0;
			}
		}
	}
</style>
