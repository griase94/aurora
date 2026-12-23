<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { BreadcrumbItem } from "../../../nav/index.js";
	import type { BreadcrumbsMessages } from "./messages.js";

	export type BreadcrumbsProps = WithElementRef<Omit<HTMLAttributes<HTMLElement>, "children">> & {
		/** The trail from the root to the current page. A last item without `href` is the current page; with one it is a link, for a page below it. An empty trail renders nothing. */
		items: BreadcrumbItem[];
		/** How many items show before the middle of the trail collapses into a menu; default 4, at least 2. */
		maxVisible?: number;
		/** Whether the menu of collapsed items is open. */
		overflowOpen?: boolean;
		/** Called with the new state when the user opens or closes the menu of collapsed items. */
		onOverflowOpenChange?: (open: boolean) => void;
		/** Overrides the trail's own words. */
		messages?: Partial<BreadcrumbsMessages>;
	};

	/** A label this long (in characters) may be cut at 16rem: it carries its full text as a title. */
	const LONG_LABEL = 28;

	/** The parts of a trail: the items before the collapsed middle, the middle, and the items after it. */
	export function splitTrail(items: BreadcrumbItem[], maxVisible: number) {
		const max = Math.max(2, Math.floor(maxVisible));
		if (items.length <= max) return { head: items, hidden: [] as BreadcrumbItem[], tail: [] as BreadcrumbItem[] };
		return {
			head: items.slice(0, 1),
			hidden: items.slice(1, items.length - (max - 1)),
			tail: items.slice(items.length - (max - 1)),
		};
	}

	/** The last item that links somewhere, where the back link leads. The current page has no `href`; a linked last item is the parent. */
	export function trailParent(items: BreadcrumbItem[]): BreadcrumbItem | undefined {
		return items.findLast((item) => item.href !== undefined);
	}
</script>

<script lang="ts">
	/**
	 * @component
	 * Breadcrumbs: the trail from the root to the current page, as a
	 * navigation landmark with an ordered list of links. A last item without
	 * `href` is the current page (`aria-current="page"`). Over `maxVisible`
	 * items the middle collapses into a menu; below a 40rem container the
	 * trail becomes one back link to the parent.
	 */
	import { untrack } from "svelte";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import Ellipsis from "@lucide/svelte/icons/ellipsis";
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import * as DropdownMenu from "../dropdown-menu/index.js";
	import { breadcrumbsMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		items,
		maxVisible = 4,
		overflowOpen = $bindable(false),
		onOverflowOpenChange,
		messages,
		...rest
	}: BreadcrumbsProps = $props();

	const t = useMessages(breadcrumbsMessages, () => messages);

	const parts = $derived(splitTrail(items, maxVisible));
	const parent = $derived(trailParent(items));
	const label = $derived(rest["aria-label"] ?? (rest["aria-labelledby"] ? undefined : t.label));
	let backEl = $state<HTMLElement | null>(null);
	const lastIndex = $derived(items.length - 1);

	function setOverflow(next: boolean) {
		const prev = overflowOpen;
		overflowOpen = next;
		if (overflowOpen !== prev) onOverflowOpenChange?.(overflowOpen);
	}

	/** The menu's button is on screen: the trail has a hidden middle and is not the narrow back link. */
	const triggerShown = () =>
		(ref?.querySelector('[data-slot="breadcrumbs-overflow-trigger"]')?.getClientRects().length ?? 0) > 0;

	// The menu closes with its button: when the trail gets short enough to
	// show whole, or the container so narrow that the back link takes over.
	$effect(() => {
		if (!overflowOpen) return;
		if (parts.hidden.length === 0) {
			untrack(() => setOverflow(false));
			return;
		}
		if (!ref || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => {
			if (!triggerShown()) setOverflow(false);
		});
		ro.observe(ref);
		return () => ro.disconnect();
	});

	/** Focus returns to the button; without it to the back link that took its place, or to the last link of a trail that shows whole. */
	function returnFocus(e: Event) {
		if (triggerShown()) return;
		e.preventDefault();
		const links = ref?.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]') ?? [];
		(backEl?.getClientRects().length ? backEl : links[links.length - 1])?.focus();
	}
</script>

{#snippet crumb(item: BreadcrumbItem, current: boolean, sep: boolean)}
	{@const long = item.label.length >= LONG_LABEL}
	<li data-slot="breadcrumbs-item">
		{#if sep}{@render separator()}{/if}
		{#if item.href === undefined}
			<span
				data-slot={current ? "breadcrumbs-current" : "breadcrumbs-text"}
				class="crumb"
				aria-current={current ? "page" : undefined}
				title={long ? item.label : undefined}
			><span class="crumb-label">{item.label}</span></span>
		{:else}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller's href, base path included -->
			<a data-slot="breadcrumbs-link" class="crumb" href={item.href} title={long ? item.label : undefined}>
				<span class="crumb-label">{item.label}</span>
			</a>
		{/if}
	</li>
{/snippet}

{#snippet hiddenItems()}
	<!-- The menu shows only from a 40rem container: below it the trail is one back link, so this menu never needs a phone sheet. -->
	{#each parts.hidden as item, i (i)}
		{#if item.href !== undefined}
			<DropdownMenu.Item data-slot="breadcrumbs-overflow-item">
				{#snippet child({ props })}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller's href, base path included -->
					<a {...props} href={item.href}>{item.label}</a>
				{/snippet}
			</DropdownMenu.Item>
		{:else}
			<DropdownMenu.Item data-slot="breadcrumbs-overflow-item" disabled>{item.label}</DropdownMenu.Item>
		{/if}
	{/each}
{/snippet}

<!-- Inside the item, so the list holds one item per crumb. -->
{#snippet separator()}
	<span data-slot="breadcrumbs-separator" class="sep" aria-hidden="true"><ChevronRight /></span>
{/snippet}

{#if items.length > 0}
	<nav
		bind:this={ref}
		data-slot="breadcrumbs"
		class={cn("breadcrumbs", className)}
		{...rest}
		aria-label={label}
	>
		<ol data-slot="breadcrumbs-list" class="list">
			{#each parts.head as item, i (i)}
				{@render crumb(item, parts.hidden.length === 0 && i === lastIndex, i > 0)}
			{/each}
			{#if parts.hidden.length > 0}
				<li data-slot="breadcrumbs-overflow">
					{@render separator()}
					<DropdownMenu.Root bind:open={() => overflowOpen, setOverflow}>
						<DropdownMenu.Trigger
							data-slot="breadcrumbs-overflow-trigger"
							class="overflow-trigger"
							aria-label={t.showHidden({ count: parts.hidden.length })}
						>
							<Ellipsis aria-hidden="true" />
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="start" data-slot="breadcrumbs-overflow-content" onCloseAutoFocus={returnFocus}>
							{@render hiddenItems()}
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</li>
				{#each parts.tail as item, i (i)}
					{@render crumb(item, i === parts.tail.length - 1, true)}
				{/each}
			{/if}
		</ol>
		{#if parent}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
			<a
				bind:this={backEl}
				data-slot="breadcrumbs-back"
				class="back"
				href={parent.href}
				aria-label={t.backTo({ label: parent.label })}
				title={parent.label.length >= LONG_LABEL ? parent.label : undefined}
			>
				<ChevronLeft aria-hidden="true" class="back-chevron" />
				<span class="crumb-label">{parent.label}</span>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	</nav>
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.breadcrumbs {
			display: block;
			/* A size container has no width of its own: in a row it would collapse. */
			inline-size: 100%;
			min-inline-size: 0;
			container: breadcrumbs / inline-size;
			font-size: 0.8125rem;
			font-weight: 500;
			line-height: 1.25rem;
			color: var(--au-ink-3);
		}

		.list {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0 0.25rem;
			margin: 0;
			padding: 0;
			list-style: none;
		}

		.list > li {
			display: flex;
			align-items: center;
			gap: 0.25rem;
			min-inline-size: 0;
		}

		.crumb,
		.back {
			position: relative;
			display: inline-flex;
			align-items: center;
			gap: 0.25rem;
			min-block-size: 2rem;
			max-inline-size: 16rem;
			min-inline-size: 0;
			border-radius: var(--au-radius-inner);
			color: inherit;
			text-decoration: none;
		}

		a.crumb:hover,
		.back:hover {
			color: var(--au-ink-1);
			text-decoration: underline;
			text-underline-offset: 0.2em;
		}

		a.crumb:focus-visible,
		.back:focus-visible,
		.breadcrumbs :global(.overflow-trigger:focus-visible) {
			outline: 2px solid var(--au-focus-ring);
			outline-offset: 2px;
		}

		[data-slot="breadcrumbs-current"] {
			color: var(--au-ink-1);
		}

		.crumb-label {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.sep {
			display: inline-flex;
			flex: none;
			color: var(--au-ink-3);
		}

		.sep :global(svg) {
			inline-size: 0.75rem;
			block-size: 0.75rem;
		}

		/* [dir] rather than :dir(): the build lowers :dir() to a list of :lang() selectors. */
		:global([dir="rtl"]) .sep :global(svg),
		:global([dir="rtl"]) .back :global(.back-chevron) {
			transform: scaleX(-1);
		}

		.breadcrumbs :global(.overflow-trigger) {
			display: inline-grid;
			place-items: center;
			inline-size: 2rem;
			block-size: 2rem;
			border: 0;
			border-radius: var(--au-radius-inner);
			background: transparent;
			color: inherit;
			cursor: pointer;
		}

		.breadcrumbs :global(.overflow-trigger:hover) {
			background: var(--au-state-hover);
			color: var(--au-ink-1);
		}

		.breadcrumbs :global(.overflow-trigger svg) {
			inline-size: 1rem;
			block-size: 1rem;
		}

		.back {
			display: none;
		}

		.back :global(.back-chevron) {
			flex: none;
			inline-size: 1rem;
			block-size: 1rem;
			/* The icon's box is empty at its side: the drawn line stands on the title's edge. */
			margin-inline-start: -0.3125rem;
		}

		@media (pointer: coarse) {
			a.crumb::after,
			.breadcrumbs :global(.overflow-trigger)::after {
				content: "";
				position: absolute;
				inset: 50% auto auto 50%;
				inline-size: max(100%, var(--au-hit-min));
				block-size: var(--au-hit-min);
				transform: translate(-50%, -50%);
			}

			.breadcrumbs :global(.overflow-trigger) {
				position: relative;
			}

			/* The target grows into the space around it, not the space itself. */
			.back {
				min-block-size: var(--au-hit-min);
				margin-block: calc((2rem - var(--au-hit-min)) / 2);
			}
		}

		@container breadcrumbs (width < 40rem) {
			.list:has(+ .back) {
				display: none;
			}

			.back {
				display: inline-flex;
			}
		}

		@media (forced-colors: active) {
			[data-slot="breadcrumbs-current"] {
				color: CanvasText;
			}
		}
	}
</style>
