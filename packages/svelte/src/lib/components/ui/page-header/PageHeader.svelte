<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAnchorAttributes, HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";
	import type { BreadcrumbItem } from "../../../nav/index.js";
	import type { PageHeaderMessages } from "./messages.js";

	/** Where the actions go in a narrow header: under the title and its facts, or one icon button on the title line. */
	export type PageHeaderActionsLayout = "row" | "icon";

	/** What the leading part stands beside: the middle of the title and all that wraps under it, or the title's first line. */
	export type PageHeaderLeadingAlign = "center" | "first-line";

	/** Where the page's title stands: on the page, or in the top bar of the AppShell around it only. */
	export type PageHeaderTitlePlacement = "page" | "bar";

	export type PageHeaderProps = WithElementRef<Omit<HTMLAttributes<HTMLElement>, "title" | "children">> & {
		/** The page's name in the heading; omit it when a hero further down owns the heading. */
		title?: string;
		/** The level of the title's heading: 1 for a page, 2 for a pane's header inside a split layout. Default 1. */
		headingLevel?: HeadingLevel;
		/** Where the title of a page (`headingLevel` 1) stands: `page` (default) in the header, or `bar` in the top bar of the AppShell around it only, at rest too. The heading stays in the page for screen readers and the rest of the header stays in sight. Where no bar takes a title (no shell, `titleInBar="never"`, `navigation="top"`) it is drawn as with `page`; also in a `sidebar` shell below 30rem with a `scope`, once the shell has measured itself. */
		titlePlacement?: PageHeaderTitlePlacement;
		/** One or two sentences under the title: what the page is for. */
		description?: string;
		/** The way back: `href` of the parent page and `label`, its name ("Jobs"), spoken as "Back to Jobs". An empty label reads "Back". */
		back?: { href: string; label: string };
		/** Attributes and handlers for the back link of `back`: an `onclick` that returns to the list as it was, a test id. */
		backProps?: Omit<HTMLAnchorAttributes, "href" | "children">;
		/** The trail from the root to this page; shown from a 40rem header, below it as a back link to the parent. Wins over `back`. */
		breadcrumbs?: BreadcrumbItem[];
		/** Before the title: an avatar or an icon tile. The description and the facts start under the title, beside it. */
		leading?: Snippet;
		/** Where the leading part stands: `center` (default) in the middle of the title and its pill, and at the top beside a description or facts; `first-line` on the title's first line, however many lines follow. */
		leadingAlign?: PageHeaderLeadingAlign;
		/** After the title, a status pill; it moves under a title too long to share the line. */
		trailing?: Snippet;
		/** The record's one number (an amount, a balance), at the end of the title line in the title's size and on its baseline; it moves under a title it cannot share the line with. Say what it is for people who cannot see the page. */
		figure?: Snippet;
		/** One line of facts under the title and its description; it wraps and is never cut. */
		meta?: Snippet;
		/** The page's buttons: one primary, then secondary. Moving extra ones into a menu is the caller's. */
		actions?: Snippet;
		/** Below a 30rem header: `row` (default) stacks the actions full width under the title and its facts; `icon` keeps them on the title line, for one 44px icon button. */
		actionsLayout?: PageHeaderActionsLayout;
		/** Local tabs under the header, such as tabs made of links. */
		tabs?: Snippet;
		/** Overrides the header's own words. */
		messages?: Partial<PageHeaderMessages>;
	};

	/** A back label this long (in characters) may be cut: it carries its full text as a title. */
	const LONG_LABEL = 28;
</script>

<script lang="ts">
	/**
	 * @component
	 * PageHeader: the top of a page. A back link or a breadcrumb trail, the
	 * title as the page's heading with optional leading and trailing content
	 * and the record's figure, a description and a line of facts, the page's
	 * actions and local tabs.
	 * What is said about the page stays together: the actions stand beside it
	 * and move below all of it rather than squeeze it under 14rem.
	 */
	import { untrack } from "svelte";
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { handPageTitle, type PageBack, type PageTitleClaim } from "../_shared/page-title.js";
	import Breadcrumbs, { trailParent } from "../breadcrumbs/Breadcrumbs.svelte";
	import { pageHeaderMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		title,
		headingLevel = 1,
		titlePlacement = "page",
		description,
		back,
		backProps,
		breadcrumbs,
		leading,
		leadingAlign = "center",
		trailing,
		figure,
		meta,
		actions,
		actionsLayout = "row",
		tabs,
		messages,
		...rest
	}: PageHeaderProps = $props();

	const t = useMessages(pageHeaderMessages, () => messages);
	const hasCrumbs = $derived((breadcrumbs?.length ?? 0) > 0);
	const hasTitleLine = $derived(title !== undefined || !!leading || !!trailing || !!figure);
	const hasText = $derived(hasTitleLine || !!description || !!meta);

	/* The page's own title, not a pane's, goes to the bar of the app shell around it, and its way back with it. */
	const handTitle = handPageTitle();
	/** The bar alone shows the title. Asked of the shell, so no page is left without a name in sight. */
	const barOnly = $derived(titlePlacement === "bar" && headingLevel === 1 && title !== undefined && !!handTitle?.takesTitle());
	/** The largest box that holds nothing but the heading then: it takes no room, nor a gap around it. */
	const away = $derived.by(() => {
		if (!barOnly) return undefined;
		if (trailing) return "title";
		if (leading || figure) return "group";
		if (description || meta) return "line";
		if (actions) return "text";
		return hasCrumbs || back || tabs ? "row" : "header";
	});
	let heading = $state<HTMLElement | null>(null);
	let backLink = $state<HTMLElement | null>(null);
	let trail = $state<HTMLElement | null>(null);
	/** A trail has one way back only while it is narrow: its link is in the page all the time, and drawn then. */
	const wayBack = $derived.by((): PageBack | undefined => {
		const href = hasCrumbs ? trailParent(breadcrumbs!)?.href : back?.href;
		const el = hasCrumbs ? trail?.querySelector<HTMLElement>('[data-slot="breadcrumbs-back"]') : backLink;
		return el && href !== undefined ? { el, href } : undefined;
	});
	/** What the shell watches: the heading, or without one the link back. */
	const watched = $derived(heading ?? wayBack?.el ?? null);
	let claim: PageTitleClaim | undefined;
	$effect(() => {
		if (!handTitle || !watched || headingLevel !== 1) return;
		claim = handTitle(watched, ...untrack(() => [title ?? "", wayBack, barOnly] as const));
		return () => {
			claim?.leave();
			claim = undefined;
		};
	});
	$effect(() => {
		const words = title ?? "";
		const way = wayBack;
		const only = barOnly;
		claim?.rename(words, way, only);
	});
</script>

{#snippet titleGroup()}
	<div class="title-group" class:away={away === "group"}>
		{#if title !== undefined}
			<svelte:element this={`h${headingLevel}`} bind:this={heading} data-slot="page-header-title" class="title" class:away={away === "title"}>{title}</svelte:element>
		{/if}
		{#if trailing}<div data-slot="page-header-trailing" class="trailing">{@render trailing()}</div>{/if}
	</div>
{/snippet}

<header
	bind:this={ref}
	data-slot="page-header"
	data-actions-layout={actionsLayout}
	data-leading-align={leading ? leadingAlign : undefined}
	data-heading-level={headingLevel}
	class={cn("page-header", away === "header" && "away", away === "text" && "actions-only", className)}
	{...rest}
>
	{#if hasCrumbs}
		<Breadcrumbs bind:ref={trail} items={breadcrumbs!} class="page-header-trail" />
	{:else if back}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
		<a
			bind:this={backLink}
			aria-label={back.label ? t.backTo({ label: back.label }) : undefined}
			title={back.label.length >= LONG_LABEL ? back.label : undefined}
			{...backProps}
			data-slot="page-header-back"
			class={cn("back", backProps?.class)}
			href={back.href}
		>
			<ChevronLeft aria-hidden="true" class="back-chevron" />
			<span class="back-label">{back.label || t.back}</span>
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
	{#if hasText || actions}
		<div data-slot="page-header-title-row" class="title-row" class:away={away === "row"} class:on-line={!!actions && title !== undefined && !leading && !away}>
			{#if hasText}
				<div data-slot="page-header-text" class="text" class:away={away === "text"} class:with-figure={!!figure} class:with-leading={!!leading && (!!description || !!meta)}>
					{#if hasTitleLine}
						<div class="title-line" class:away={away === "line"}>
							{#if leading}<div data-slot="page-header-leading" class="leading">{@render leading()}</div>{/if}
							{#if figure}
								<div class="figure-line">
									{#if title !== undefined || trailing}{@render titleGroup()}{/if}
									<div data-slot="page-header-figure" class="figure">{@render figure()}</div>
								</div>
							{:else if title !== undefined || trailing}
								{@render titleGroup()}
							{/if}
						</div>
					{/if}
					{#if description}
						<p data-slot="page-header-description" class="description">{description}</p>
					{/if}
					{#if meta}
						<div data-slot="page-header-meta" class="meta">{@render meta()}</div>
					{/if}
				</div>
			{/if}
			{#if actions}
				<div data-slot="page-header-actions" class="actions">{@render actions()}</div>
			{/if}
		</div>
	{/if}
	{#if tabs}
		<div data-slot="page-header-tabs" class="tabs" class:first={away === "row" && !back && !hasCrumbs}>{@render tabs()}</div>
	{/if}
</header>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.page-header {
			display: flex;
			flex-direction: column;
			/* A size container has no width of its own: in a flex row it would collapse. */
			inline-size: 100%;
			min-inline-size: 0;
			margin-block-end: var(--au-page-header-gap, 1.5rem);
			container: page-header / inline-size;
		}

		/* The page's rhythm: a wider page (PageShell, or the app shell's column) leaves more air under its header. A pane's header keeps the smaller gap. */
		@container page-frame (min-width: 48rem) {
			.page-header[data-heading-level="1"] {
				margin-block-end: var(--au-page-header-gap, 2rem);
			}
		}

		.back {
			display: inline-flex;
			align-items: center;
			align-self: flex-start;
			gap: 0.25rem;
			/* As tall as a trail, so the title stands at one height under either. */
			min-block-size: 2rem;
			max-inline-size: 100%;
			border-radius: var(--au-radius-inner);
			font-size: 0.8125rem;
			font-weight: 500;
			line-height: 1.25rem;
			color: var(--au-ink-3);
			text-decoration: none;
		}

		.back:hover {
			color: var(--au-ink-1);
		}

		.back:focus-visible {
			outline: 2px solid var(--au-focus-ring);
			outline-offset: 2px;
		}

		.back :global(.back-chevron) {
			flex: none;
			inline-size: 1rem;
			block-size: 1rem;
			/* The icon's box is empty at its side: the drawn line stands on the title's edge. */
			margin-inline-start: -0.3125rem;
		}

		/* [dir] rather than :dir(): the build lowers :dir() to a list of :lang() selectors. */
		:global([dir="rtl"]) .back :global(.back-chevron) {
			transform: scaleX(-1);
		}

		.back-label {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.page-header > :global(.page-header-trail) {
			margin-block-end: 0.25rem;
		}

		.back + .title-row {
			margin-block-start: 0.25rem;
		}

		.title-row {
			display: flex;
			flex-wrap: wrap;
			align-items: flex-start;
			gap: 0.75rem 1rem;
		}

		.text {
			flex: 1 1 14rem;
			min-inline-size: min(14rem, 100%);
		}

		.title-line {
			display: flex;
			align-items: center;
			gap: 0.75rem;
		}

		/* One band as tall as a button: the title and the actions beside it share its centre line. From 30rem a title
		   without a leading part keeps its own line instead (below). */
		.title-row:has(> .actions) {
			--_band: var(--au-control-h-md, 2.75rem);
		}

		.title-line {
			min-block-size: var(--_band, 0px);
		}

		.actions {
			min-block-size: var(--au-control-h-md, 2.75rem);
		}

		/* Wraps, so a pill moves under a long title instead of squeezing it. */
		.title-group {
			display: flex;
			flex: 1 1 0;
			flex-wrap: wrap;
			align-items: center;
			gap: var(--au-page-header-pill-gap, 0.25rem) 0.75rem;
			min-inline-size: 0;
		}

		/* With a figure the block asks for room for a title, a pill and the
		   number, so a row of actions moves down before the title is squeezed.
		   One icon button stays on the title line. */
		[data-actions-layout="row"] .text.with-figure {
			flex-basis: 28rem;
		}

		/* A number is not a part of the button beside it. */
		.title-row:has(> .with-figure) {
			column-gap: 1.5rem;
		}

		/* Title and figure share a baseline in a line of their own, so the leading
		   part stays beside both. The title keeps 14rem; below that the figure
		   stands under it, at the start. */
		.figure-line {
			display: flex;
			flex: 1 1 0;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0.25rem 0.75rem;
			min-inline-size: 0;
		}

		.figure-line > .title-group {
			flex-basis: min(14rem, 100%);
		}

		.leading,
		.trailing {
			display: flex;
			flex: none;
			align-items: center;
		}

		/* On the title's first line, however many lines the title has and however tall the part is: an unseen piece of
		   title text in the part's middle lends it that line's baseline. */
		[data-leading-align="first-line"] .title-line {
			align-items: baseline;
		}

		[data-leading-align="first-line"] .leading {
			min-block-size: var(--_band, 0px);
		}

		[data-leading-align="first-line"] .leading::before {
			content: "\200b";
			inline-size: 0;
			font-size: 1.5rem;
			font-weight: 600;
			line-height: 1.25;
		}

		/* Longer than its line, a pill gives way instead of running under the actions. */
		.trailing {
			flex: 0 1 auto;
			min-inline-size: 0;
		}

		.title {
			min-inline-size: 0;
			margin: 0;
			font-size: 1.5rem;
			font-weight: 600;
			line-height: 1.25;
			letter-spacing: -0.015em;
			color: var(--au-ink-1);
			text-wrap: balance;
			overflow-wrap: break-word;
			hyphens: auto;
			hyphenate-limit-chars: 10 4 4;
		}

		.figure {
			flex: 0 1 auto;
			min-inline-size: 0;
			font-size: 1.5rem;
			font-weight: 600;
			font-variant-numeric: tabular-nums;
			line-height: 1.25;
			letter-spacing: -0.015em;
			color: var(--au-ink-1);
			overflow-wrap: break-word;
		}

		.actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem;
		}

		.description {
			max-inline-size: 65ch;
			margin: 0.25rem 0 0;
			font-size: 0.9375rem;
			line-height: 1.5;
			color: var(--au-ink-2);
			text-wrap: pretty;
			overflow-wrap: break-word;
		}

		.meta {
			margin-block-start: 0.25rem;
			font-size: 0.875rem;
			line-height: 1.25rem;
			color: var(--au-ink-3);
		}

		.tabs {
			margin-block-start: 1rem;
		}

		/* The title stands in the shell's bar only: its heading is there for screen readers and a search on the page.
		   Out of the flow, so a column around it has no gap for it either. Paper has no bar, and without script the bar
		   never gets the words: there the title is drawn. */
		@media screen and (scripting: enabled) {
			.away {
				position: absolute;
				inline-size: 1px;
				block-size: 1px;
				min-inline-size: 0;
				min-block-size: 0;
				overflow: hidden;
				clip-path: inset(50%);
				white-space: nowrap;
			}

			/* What comes first now starts where the title would have. */
			.title-line.away + .description,
			.title-line.away + .meta,
			.tabs.first {
				margin-block-start: 0;
			}

			/* Only a way back and the actions are left: one line for both, the actions at its end, where they stand beside
			   a drawn title too. Where the two do not fit, the actions take a line of their own. */
			.page-header.actions-only {
				flex-flow: row wrap;
				align-items: center;
				gap: 0.25rem 1rem;
			}

			/* As wide as its words, so it shares the line only where they stay whole. */
			.actions-only > .back {
				flex: 0 1 auto;
				align-self: center;
				min-inline-size: 0;
			}

			/* A trail has no width of its own to ask for: it takes what the actions leave, and they take a line of their
			   own only where that is less than one link back needs. */
			.actions-only > :global(.page-header-trail) {
				flex: 1 1 16rem;
				min-inline-size: 0;
				margin-block-end: 0;
			}

			.actions-only > .title-row {
				flex: 0 1 auto;
				margin-block-start: 0;
				margin-inline-start: auto;
			}

			.actions-only > .tabs {
				flex: 1 1 100%;
				min-inline-size: 0;
				margin-block-start: 0.75rem;
			}

			/* A trail folds into its link back below 40rem of its own width. Beside the actions it is the header that is
			   40rem wide: the trail keeps its steps on the one line down to 24rem. Columns share what is missing among the long
			   names, which end in dots; a short one stays whole. */
			@container page-header (width >= 40rem) {
				@container breadcrumbs (width >= 24rem) {
					.actions-only > :global(.page-header-trail > .list:has(+ .back)) {
						display: grid;
						grid-auto-flow: column;
						grid-auto-columns: minmax(0, max-content);
						justify-content: start;
					}

					.actions-only > :global(.page-header-trail > .list + .back) {
						display: none;
					}
				}
			}
		}

		@media (pointer: coarse) {
			/* The target grows into the space around it, not the space itself. */
			.back {
				min-block-size: var(--au-hit-min);
				margin-block: calc((2rem - var(--au-hit-min)) / 2);
			}
		}

		/* A leading part stands beside all of the text: the description starts
		   under the title, not under the picture. In a very narrow header, or
		   with very large text, the words keep the whole width. */
		@container page-header (width >= 18rem) {
			.with-leading {
				display: grid;
				grid-template-columns: auto minmax(0, 1fr);
				/* A picture taller than the words leaves its room below them. */
				grid-template-rows: auto auto 1fr;
				column-gap: 0.75rem;
			}

			.with-leading > .title-line {
				display: contents;
			}

			/* A small mark stands on the title's centre line. */
			.with-leading > .title-line > .leading {
				grid-row: 1 / span 3;
				align-self: start;
				min-block-size: max(var(--_band, 0px), 1.875rem);
			}

			.with-leading > .title-line > .title-group,
			.with-leading > .title-line > .figure-line {
				grid-column: 2;
				align-content: center;
				min-block-size: var(--_band, 0px);
			}

			.with-leading > .description,
			.with-leading > .meta {
				grid-column: 2;
			}

			[data-leading-align="first-line"] .with-leading > .title-line > .leading,
			[data-leading-align="first-line"] .with-leading > .title-line > .title-group,
			[data-leading-align="first-line"] .with-leading > .title-line > .figure-line {
				align-self: baseline;
			}

			[data-leading-align="first-line"] .with-leading > .title-line > .leading {
				min-block-size: var(--_band, 0px);
			}
		}

		/* The title stands where it does without actions: they are centred on its first line and stand out above it,
		   as far as there is room (--_air). Where there is less the band stays, so nothing touches or is cut. Below
		   them the row holds their whole height: they may stand under the title. */
		@container page-header (width >= 30rem) {
			.title-row.on-line {
				--_rise: min(var(--_air, 0px), (var(--au-control-h-md, 2.75rem) - 1.875rem) / 2);
				--_band: calc(var(--au-control-h-md, 2.75rem) - 2 * var(--_rise));
				row-gap: calc(0.75rem + var(--_rise));
			}

			.on-line > .actions {
				margin-block-start: calc(-1 * var(--_rise));
			}
		}

		/* At the top of a PageShell the room is the page's own; anywhere else it is not known, so there is none. */
		:global([data-slot="page-shell-content"]) > .page-header:first-child {
			--_air: var(--_page-air, 0px);
		}

		/* Under a way back it is the room below that line's words. */
		.back + .title-row,
		:global(.page-header-trail) + .title-row {
			--_air: 0.5rem;
		}

		/* A control in `trailing` is as tall as the actions: the whole line is centred on it, as before. */
		.on-line:has(.trailing :global(:is(button, a, input))) {
			--_air: 0px;
		}

		@container page-header (width < 30rem) {
			.actions-only[data-actions-layout="row"] > .title-row {
				flex-basis: 100%;
			}

			[data-actions-layout="row"] .actions {
				flex: 1 1 100%;
			}

			/* No button beside it, so no band. */
			[data-actions-layout="row"] .title-row:has(> .actions) {
				--_band: 0px;
			}

			[data-actions-layout="row"] .actions > :global(*) {
				flex: 1 1 auto;
			}

			[data-actions-layout="icon"] .title-row {
				flex-wrap: nowrap;
			}

			[data-actions-layout="icon"] .text {
				flex-basis: 0;
				min-inline-size: 0;
			}
		}
	}
</style>
