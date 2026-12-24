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
		 * At the end of the title's line: one quiet action or one figure. It goes
		 * under the text where the title would keep less than 12rem beside it.
		 * Without a title it stands on the first line of the content.
		 */
		aside?: Snippet;
		/** The buttons at the card's foot. They start at the content's edge and wrap. */
		actions?: Snippet;
		/**
		 * `regular` (default): 24px, 16px on a phone. `compact`: 16px everywhere.
		 * `none`: a list or a table runs to the card's edge, the lines between its
		 * rows from the inset to that edge; the head and the foot keep their inset.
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
					 * Makes the whole card one link, named by the title, with a quiet chevron
					 * after its last word. Buttons, links and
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
	import { ChevronSlide } from "../chevron-slide/index.js";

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
	/** An aside with no words in the head: it stands on the content's first line. */
	const untitled = $derived(!!(aside && children && !title && !description && inset !== "none"));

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
	data-untitled={untitled ? "" : undefined}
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
								<a {...linkProps} {href} data-slot="card-link" class={cn("link", linkProps?.class)}>{@render words()}<span class="opens"><ChevronSlide /></span></a>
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
			/* A table's own head keeps the rest of the distance to a title, not to a control or a figure under it. */
			--_card-under: 0.5rem;
			--_card-foot-gap: 1rem;
		}
		/* The caps label role and its knobs, at the size and ink of a field's label: it heads them. */
		.au-card[data-heading="caps"] {
			--_card-size: var(--caps-label-size, var(--text-body));
			--_card-leading: var(--caps-label-leading, 1.35);
		}
		.au-card[data-heading="caps"][data-inset="none"] {
			--_card-head-gap: 0px;
			--_card-under: 0px;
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
		/* The words take all that the aside leaves. What decides whether the aside
		   stays beside them is the automatic minimum of a flex item: the lesser of
		   its width, 12rem, and its narrowest content, which is the title unwrapped.
		   So a short title shares its line on a phone, and one that would be
		   squeezed below 12rem gets the line for itself. */
		.text {
			inline-size: min(12rem, calc(100% - 3.5rem));
			flex: 1e9 1 0px;
		}
		.title {
			inline-size: max-content;
			max-inline-size: 100%;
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
			inline-size: max-content;
			max-inline-size: min(100%, 65ch);
			margin: 0;
			font-size: var(--text-body);
			line-height: var(--text-body--line-height);
			color: var(--au-ink-3);
			text-wrap: pretty;
			overflow-wrap: break-word;
		}
		/* Under a title it wraps to the room there is and asks for none. */
		.title + .description {
			inline-size: auto;
			contain: inline-size;
			margin-block-start: 0.25rem;
		}

		/* A figure shares the title's baseline. Its line is lower than the title's
		   and its margins take back the rest, so the head stays as tall as its text. */
		.aside {
			--_card-back: 0.25rem;
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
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
			padding-block-end: min(400%, var(--_card-back) + var(--_card-under, 0px));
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
		/* Its ground under a pointer stays 12px from the title. */
		.head:has(
				> .aside > .aside-parts > :global(:is([data-look^="ghost"], [data-look^="link"])[data-slot="button"]:first-child)
			) {
			column-gap: 1.5rem;
		}
		/* Alone in the head there is no line to keep to. */
		.aside:first-child {
			--_card-back: 0px;
			--_card-under: 0px;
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
		/* An aside without a title: a column beside the content, on its first line.
		   A figure has the line of the text there, a control is centred on it. */
		.au-card[data-untitled] {
			--_card-size: var(--text-lead);
			--_card-leading: var(--text-lead--line-height);
			display: grid;
			grid-template: 1fr auto / minmax(0, 1fr) fit-content(50%);
			column-gap: 0.75rem;
		}
		.au-card[data-untitled] > .head {
			grid-area: 1 / 2;
			align-self: start;
			padding: 0;
			border: 0;
		}
		.au-card[data-untitled] > .content {
			grid-area: 1 / 1;
			margin-block-start: 0;
		}
		.au-card[data-untitled] > .actions {
			grid-column: 1 / -1;
		}
		.au-card[data-untitled] > .head > .aside {
			line-height: var(--_card-line);
		}
		.au-card[data-untitled]
			> .head
			> .aside:has(:global(:is(button, [data-slot="button"], [data-slot="icon-button"], [data-slot="switch"]))) {
			margin-block: calc(-1 * var(--_card-over));
		}
		.au-card[data-untitled] > .head > .aside::after {
			content: none;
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
		/* One rule for the lines between rows, a table's like a list's: from the
		   text to the edge. */
		.au-card[data-inset="none"]
			> .content
			:global(.au-table[data-variant="plain"] :is(tbody, thead) :is(th, td):last-child::after),
		.au-card[data-inset="none"]
			> .content
			:global(.au-table[data-variant="plain"] tfoot tr:first-child > :is(th, td):last-child::before) {
			inset-inline-end: 0;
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
		/* It says at rest that the card opens. After the last word, so the place is
		   the same with a figure, a button or nothing at the end of the line. The
		   link's padding holds its room: it cannot wrap away from that word. */
		.link {
			padding-inline-end: 1.25rem;
		}
		.opens {
			position: absolute;
			display: inline-flex;
			margin-block-start: calc((var(--_card-line) - 1rem) / 2);
			margin-inline-start: 0.25rem;
			color: var(--au-ink-3);
		}
		.link::after {
			content: "";
			position: absolute;
			z-index: 1;
			inset: 0;
			border-radius: var(--au-radius-surface);
		}
		/* Its chevron moves while a press would follow the card: not over a control in it.
		   Set on the chevron alone, or it would move every chevron in the content too. */
		@media (hover: hover) {
			.link:hover {
				color: var(--au-primary-text);
			}
			.link:hover .opens {
				--chevron-nudge: 2px;
			}
		}
		.link:focus-visible .opens {
			--chevron-nudge: 2px;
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
			.opens {
				color: inherit;
			}
			.link:focus-visible::after {
				outline-color: CanvasText;
			}
		}

		@media print {
			/* Blocks, not a column: a long card breaks between its parts. An aside
			   without a title keeps its column beside the content. */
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
			.actions,
			.opens {
				display: none;
			}
			.link {
				padding-inline-end: 0;
			}
		}
	}

	/* Over the utilities of what a card hosts: the padding of a button in the aside,
	   and a list's surface. A list in a card has no surface of its own, also through a plain wrapper; one
	   on another surface inside keeps it. */
	@layer utilities {
		/* A button without an edge of its own is read by its words: they end where a
		   figure ends, and start where the title starts once it stands under it.
		   Its padding is 12px here, so its ground stays inside the narrowest inset. */
		.aside-parts > :global(:is([data-look^="ghost"], [data-look^="link"])[data-slot="button"]) {
			--_out-start: 0px;
			--_out-end: 0px;
			margin-inline: calc(-1 * var(--_out-start)) calc(-1 * var(--_out-end));
			/* What the margins take from the row's width the button may still fill:
			   it is at most as wide as the row, and wrapped its one word otherwise. */
			max-inline-size: calc(100% + var(--_out-start) + var(--_out-end));
			padding-inline: 0.75rem;
		}
		.aside-parts > :global(:is([data-look^="ghost"], [data-look^="link"])[data-slot="button"]:first-child) {
			--_out-start: calc(0.75rem + 1px);
		}
		.aside-parts > :global(:is([data-look^="ghost"], [data-look^="link"])[data-slot="button"]:last-child) {
			--_out-end: calc(0.75rem + 1px);
		}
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
