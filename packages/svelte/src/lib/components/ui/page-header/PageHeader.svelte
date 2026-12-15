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
		/** The way back: `href` of the parent page and `label`, its name ("Jobs"). An empty label reads "Back". */
		back?: { href: string; label: string };
		/** The trail from the root to this page; shown from a 40rem header, below it as a back link to the parent. Wins over `back`. */
		breadcrumbs?: BreadcrumbItem[];
		/** Before the title: an avatar or an icon tile. */
		leading?: Snippet;
		/** After the title on its line: a status pill. */
		trailing?: Snippet;
		/** One line of facts under the title; it wraps and is never cut. */
		meta?: Snippet;
		/** The page's buttons: one primary, then secondary. Moving extra ones into a menu is the caller's. */
		actions?: Snippet;
		/** Below a 40rem header: `row` (default) stacks the actions full width under the title; `icon` keeps them on the title line, for one 44px icon button. */
		actionsLayout?: PageHeaderActionsLayout;
		/** Local tabs under the header, such as tabs made of links. */
		tabs?: Snippet;
		/** Hands the title to the shell's compact top bar while the heading is scrolled out of view. Default true; nothing happens outside a shell that takes it. */
		titleHandoff?: boolean;
		/** Overrides the header's own words. */
		messages?: Partial<PageHeaderMessages>;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * PageHeader: the top of a page. A back link or a breadcrumb trail, the
	 * title as the page's heading with optional leading and trailing content
	 * and the page's actions, a line of facts and local tabs. The title keeps
	 * a 14rem floor: the actions move below it rather than squeezing it.
	 */
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { pageTitleSink } from "../_shared/page-title.js";
	import Breadcrumbs from "../breadcrumbs/Breadcrumbs.svelte";
	import { pageHeaderMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		title,
		headingLevel = 1,
		back,
		breadcrumbs,
		leading,
		trailing,
		meta,
		actions,
		actionsLayout = "row",
		tabs,
		titleHandoff = true,
		messages,
		...rest
	}: PageHeaderProps = $props();

	const t = useMessages(pageHeaderMessages, () => messages);
	const sink = pageTitleSink();

	let heading = $state<HTMLElement | null>(null);

	$effect(() => {
		if (!sink || !titleHandoff || !heading || title === undefined) return;
		const text = title;
		const el = heading;
		let io: IntersectionObserver | null = null;
		let margin = Number.NaN;
		// The shell writes its inset after this effect runs and again when it
		// resizes: re-read it on every callback and resize, and watch anew
		// when it changed. Returns whether it did.
		const watch = (): boolean => {
			const inset = topInset();
			if (inset === margin) return false;
			margin = inset;
			io?.disconnect();
			io = new IntersectionObserver(
				([entry]) => {
					if (!entry || watch()) return;
					// Out of view above the viewport: scrolled under the top bar.
					const gone = !entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0) + 1;
					sink(gone ? text : null);
				},
				{ rootMargin: `${-inset}px 0px 0px 0px` },
			);
			io.observe(el);
			return true;
		};
		const onResize = () => void watch();
		watch();
		window.addEventListener("resize", onResize);
		return () => {
			window.removeEventListener("resize", onResize);
			io?.disconnect();
			sink(null);
		};
	});

	/** The shell's published top inset in px, so the heading counts as gone once it is under the bar. */
	function topInset(): number {
		const v = getComputedStyle(heading ?? document.documentElement).getPropertyValue("--au-app-shell-inset-top");
		const n = parseFloat(v);
		if (Number.isNaN(n)) return 0;
		return v.trim().endsWith("rem") ? n * parseFloat(getComputedStyle(document.documentElement).fontSize) : n;
	}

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
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller's href, base path included -->
		<a data-slot="page-header-back" class="back" href={back.href}>
			<ChevronLeft aria-hidden="true" class="back-chevron" />
			<span class="back-label">{back.label || t.back}</span>
		</a>
	{/if}
	{#if title !== undefined || leading || trailing || actions}
		<div data-slot="page-header-title-row" class="title-row">
			<div class="title-line">
				{#if leading}<div data-slot="page-header-leading" class="leading">{@render leading()}</div>{/if}
				{#if title !== undefined}
					<svelte:element this={`h${headingLevel}`} bind:this={heading} data-slot="page-header-title" class="title">{title}</svelte:element>
				{/if}
				{#if trailing}<div data-slot="page-header-trailing" class="trailing">{@render trailing()}</div>{/if}
			</div>
			{#if actions}
				<div data-slot="page-header-actions" class="actions">{@render actions()}</div>
			{/if}
		</div>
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

		.leading,
		.trailing {
			display: flex;
			flex: none;
			align-items: center;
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

		.actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem;
		}

		.meta {
			margin-block-start: 0.25rem;
			font-size: 0.875rem;
			line-height: 1.25rem;
			color: var(--au-ink-3);
		}

		.tabs {
			margin-block-start: 1rem;
			border-block-end: 1px solid var(--au-edge-hairline);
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
