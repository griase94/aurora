<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";
	import type { BreadcrumbItem } from "../../../nav/index.js";
	import type { PageHeaderMessages } from "./messages.js";

	/** Where the actions go below a 40rem header: stacked full width under the title, or one icon button on the title line. */
	export type PageHeaderActionsLayout = "row" | "icon";

	export type PageHeaderProps = WithElementRef<Omit<HTMLAttributes<HTMLElement>, "title" | "children">> & {
		/** The page's name in the heading; omit it when a hero further down owns the heading. */
		title?: string;
		/** The level of the title's heading: 1 for a page, 2 for a pane's header inside a split layout. Default 1. */
		headingLevel?: HeadingLevel;
		/** One or two sentences under the title: what the page is for. */
		description?: string;
		/** The way back: `href` of the parent page and `label`, its name ("Jobs"), spoken as "Back to Jobs". An empty label reads "Back". */
		back?: { href: string; label: string };
		/** The trail from the root to this page; shown from a 40rem header, below it as a back link to the parent. Wins over `back`. */
		breadcrumbs?: BreadcrumbItem[];
		/** Before the title: an avatar or an icon tile. */
		leading?: Snippet;
		/** After the title, a status pill; it moves under a title too long to share the line. */
		trailing?: Snippet;
		/** The record's one number (an amount, a balance), at the end of the title line in the title's size and on its baseline; it moves under a title it cannot share the line with. Say what it is for people who cannot see the page. */
		figure?: Snippet;
		/** One line of facts under the title and its description; it wraps and is never cut. */
		meta?: Snippet;
		/** The page's buttons: one primary, then secondary. Moving extra ones into a menu is the caller's. */
		actions?: Snippet;
		/** Below a 40rem header: `row` (default) stacks the actions full width under the title; `icon` keeps them on the title line, for one 44px icon button. */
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
	 * title as the page's heading with optional leading and trailing content,
	 * the record's figure and the page's actions, a description, a line of
	 * facts and local tabs.
	 * The title line keeps a 14rem floor: the actions move below it rather
	 * than squeezing it.
	 */
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import Breadcrumbs from "../breadcrumbs/Breadcrumbs.svelte";
	import { pageHeaderMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		title,
		headingLevel = 1,
		description,
		back,
		breadcrumbs,
		leading,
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
</script>

<header
	bind:this={ref}
	data-slot="page-header"
	data-actions-layout={actionsLayout}
	class={cn("page-header", className)}
	{...rest}
>
	{#if hasCrumbs}
		<Breadcrumbs items={breadcrumbs!} class="page-header-trail" />
	{:else if back}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
		<a
			data-slot="page-header-back"
			class="back"
			href={back.href}
			aria-label={back.label ? t.backTo({ label: back.label }) : undefined}
			title={back.label.length >= LONG_LABEL ? back.label : undefined}
		>
			<ChevronLeft aria-hidden="true" class="back-chevron" />
			<span class="back-label">{back.label || t.back}</span>
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
	{#if title !== undefined || leading || trailing || figure || actions}
		<div data-slot="page-header-title-row" class="title-row">
			{#if title !== undefined || leading || trailing || figure}
				<div class="title-line" class:with-figure={!!figure}>
					{#if leading}<div data-slot="page-header-leading" class="leading">{@render leading()}</div>{/if}
					<div class="title-group">
						{#if title !== undefined}
							<svelte:element this={`h${headingLevel}`} data-slot="page-header-title" class="title">{title}</svelte:element>
						{/if}
						{#if trailing}<div data-slot="page-header-trailing" class="trailing">{@render trailing()}</div>{/if}
					</div>
					{#if figure}<div data-slot="page-header-figure" class="figure">{@render figure()}</div>{/if}
				</div>
			{/if}
			{#if actions}
				<div data-slot="page-header-actions" class="actions">{@render actions()}</div>
			{/if}
		</div>
	{/if}
	{#if description}
		<p data-slot="page-header-description" class="description">{description}</p>
	{/if}
	{#if meta}
		<div data-slot="page-header-meta" class="meta">{@render meta()}</div>
	{/if}
	{#if tabs}
		<div data-slot="page-header-tabs" class="tabs">{@render tabs()}</div>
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
			margin-block-end: 1.5rem;
			container: page-header / inline-size;
		}

		.back {
			display: inline-flex;
			align-items: center;
			align-self: flex-start;
			gap: 0.25rem;
			min-block-size: 2.5rem;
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
			align-items: center;
			gap: 0.75rem 1rem;
		}

		.title-line {
			display: flex;
			flex: 1 1 14rem;
			align-items: center;
			gap: 0.75rem;
			min-inline-size: min(14rem, 100%);
		}

		/* Wraps, so a pill moves under a long title instead of squeezing it. */
		.title-group {
			display: flex;
			flex: 1 1 0;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.25rem 0.75rem;
			min-inline-size: 0;
		}

		/* A figure shares the title's baseline. The line asks for more room, so
		   the actions move down before the figure does; the title keeps 14rem,
		   and below that the figure stands under it, at the start. */
		.title-line.with-figure {
			flex-basis: 24rem;
			flex-wrap: wrap;
			align-items: baseline;
			row-gap: 0.25rem;
		}

		.with-figure > .title-group {
			flex-basis: min(14rem, 100%);
		}

		.with-figure > .leading {
			align-self: center;
		}

		.leading,
		.trailing {
			display: flex;
			flex: none;
			align-items: center;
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

		@media (pointer: coarse) {
			.back {
				min-block-size: var(--au-hit-min);
			}
		}

		@container page-header (width < 40rem) {
			[data-actions-layout="row"] .actions {
				flex: 1 1 100%;
			}

			[data-actions-layout="row"] .actions > :global(*) {
				flex: 1 1 auto;
			}

			[data-actions-layout="icon"] .title-row {
				flex-wrap: nowrap;
			}

			[data-actions-layout="icon"] .title-line {
				flex-basis: 0;
				min-inline-size: 0;
			}
		}
	}
</style>
