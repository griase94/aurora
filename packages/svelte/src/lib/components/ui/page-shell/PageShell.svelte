<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { PageShellMessages } from "./messages.js";

	/** The named column caps: `form` 40rem, `list` 75rem, `wide` 105rem, `full` 150rem, gutter included. */
	export type PageWidth = "form" | "list" | "wide" | "full";

	const PAGE_WIDTHS: readonly string[] = ["form", "list", "wide", "full"] satisfies PageWidth[];

	export type PageShellProps = WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		/** The content's cap, gutter included: `form` 40rem, `list` 75rem (default), `wide` 105rem, `full` 150rem, or any CSS length ("60rem"). Side columns add to it. */
		width?: PageWidth | (string & {});
		/** A local navigation, such as a SideNav: a 14rem start column from a 56rem container, below it a disclosure above the content. */
		nav?: Snippet;
		/** The disclosure's text below 56rem: the current section, such as "Settings: Billing". Default: the message `navToggle`. */
		navLabel?: string;
		/** Whether the local-nav disclosure is open below 56rem. It closes when a link in it is followed or the page changes. */
		navOpen?: boolean;
		/** Called with the new state when the user opens or closes the local-nav disclosure. */
		onNavOpenChange?: (open: boolean) => void;
		/** A secondary pane: a 20rem end column from a 72rem container, under the content below it. Name it with an `aside` element of your own if it is a landmark. */
		aside?: Snippet;
		/** Overrides the shell's own words. */
		messages?: Partial<PageShellMessages>;
		children: Snippet;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * PageShell: a page's column. It caps the content at a named or a custom
	 * width, centres it in its container (or starts it on the one edge of all
	 * pages, as the shell around it says) and owns the content gutter. A local navigation and a secondary
	 * pane become columns beside the content when there is room, and stack
	 * with it when there is not. It publishes `--au-page-max`,
	 * `--au-page-pad` and the free room beside the column
	 * (`--au-page-room-start`, `--au-page-room-end`) to its content; an
	 * AppShell's bars follow the same rules (_shared/page-column.css).
	 */
	import { DEV } from "esm-env";
	import { untrack } from "svelte";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { pageColumn } from "../_shared/page-column.js";
	import { provideInsidePage } from "../_shared/page-nav.js";
	import { pageShellMessages } from "./messages.js";
	import "../_shared/page-column.css";

	let {
		ref = $bindable(null),
		class: className,
		width = "list",
		nav,
		navLabel,
		navOpen = $bindable(false),
		onNavOpenChange,
		aside,
		messages,
		children,
		...rest
	}: PageShellProps = $props();

	const uid = $props.id();
	const t = useMessages(pageShellMessages, () => messages);
	const navId = `${uid}-nav`;
	let toggleEl = $state<HTMLButtonElement | null>(null);
	let navEl = $state<HTMLDivElement | null>(null);
	const aurora = useAurora();
	provideInsidePage();

	/** A width that is not one of the names is the cap itself. */
	const customWidth = $derived(width && !PAGE_WIDTHS.includes(width) ? width : undefined);
	const claimWidth = pageColumn();
	$effect(() => (customWidth ? claimWidth?.(customWidth) : undefined));
	$effect(() => {
		if (!DEV) return;
		if (width === "") console.warn('PageShell: width="" is no width; the page keeps the list width.');
		else if (customWidth && typeof CSS !== "undefined" && CSS.supports?.("width", "1px") && !CSS.supports("width", customWidth))
			console.warn(`PageShell: width="${customWidth}" is neither a named width nor a CSS length, so the page has no cap.`);
	});

	function setNavOpen(next: boolean) {
		const prev = navOpen;
		navOpen = next;
		if (navOpen !== prev) onNavOpenChange?.(navOpen);
	}

	/** Hiding the disclosure would drop focus to the body: hand it to the toggle first. */
	function closeNav() {
		if (!navOpen) return;
		if (navEl?.contains(document.activeElement)) toggleEl?.focus();
		setNavOpen(false);
	}

	function followed(e: MouseEvent) {
		if (e.defaultPrevented) return;
		if ((e.target as Element | null)?.closest("a[href]")) closeNav();
	}

	// A page change closes the disclosure, also when no link in it was followed.
	let lastHref: string | null = null;
	$effect(() => {
		const href = aurora.router.url.href;
		if (lastHref !== null && lastHref !== href) untrack(closeNav);
		lastHref = href;
	});
</script>

<div
	bind:this={ref}
	data-slot="page-shell"
	data-page-shell=""
	data-width={customWidth ? "custom" : width || "list"}
	data-nav={nav ? "" : undefined}
	data-aside={aside ? "" : undefined}
	data-nav-open={nav && navOpen ? "" : undefined}
	class={cn("page-shell", className)}
	{...rest}
	style:--au-page-width-custom={customWidth}
>
	<div data-slot="page-shell-column" class="page-shell-column">
		{#if nav}
			<div data-slot="page-shell-nav-area">
				<button
					bind:this={toggleEl}
					type="button"
					data-slot="page-shell-nav-toggle"
					class="nav-toggle"
					aria-expanded={navOpen}
					aria-controls={navId}
					onclick={() => setNavOpen(!navOpen)}
				>
					<span class="nav-toggle-label">{navLabel || t.navToggle}</span>
					<ChevronDown aria-hidden="true" class="nav-toggle-chevron" />
				</button>
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div bind:this={navEl} id={navId} data-slot="page-shell-nav" onclick={followed}>
					{@render nav()}
				</div>
			</div>
		{/if}
		<div data-slot="page-shell-content">
			{@render children()}
		</div>
		{#if aside}
			<div data-slot="page-shell-aside">
				{@render aside()}
			</div>
		{/if}
	</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* The column, its widths and its thresholds: _shared/page-column.css. */
		.page-shell {
			display: block;
			/* A size container has no width of its own: in a flex row it would collapse. */
			inline-size: 100%;
			min-inline-size: 0;
			container: page-shell page-frame / inline-size;
		}

		.nav-toggle {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.5rem;
			inline-size: 100%;
			min-block-size: var(--au-hit-min);
			padding-block: 0.5rem;
			padding-inline: 0.75rem;
			border: 1px solid var(--au-pill-edge);
			border-radius: var(--au-radius-control);
			background: var(--au-surface-raised);
			color: var(--au-ink-1);
			font: inherit;
			font-size: 0.875rem;
			font-weight: 500;
			text-align: start;
			cursor: pointer;
		}

		.nav-toggle:hover {
			background: var(--au-surface-hover);
		}

		.nav-toggle:focus-visible {
			outline: 2px solid var(--au-focus-ring);
			outline-offset: 2px;
		}

		/* A long name takes a second line: a finger has no way to read a cut one. */
		.nav-toggle-label {
			min-inline-size: 0;
			overflow-wrap: break-word;
			hyphens: auto;
			line-height: 1.25rem;
		}

		.nav-toggle :global(.nav-toggle-chevron) {
			flex: none;
			inline-size: 1rem;
			block-size: 1rem;
			transition: transform var(--dur-fast) ease;
		}

		.nav-toggle[aria-expanded="true"] :global(.nav-toggle-chevron) {
			transform: rotate(180deg);
		}

		@media (prefers-reduced-motion: reduce) {
			.nav-toggle :global(.nav-toggle-chevron) {
				transition: none;
			}
		}
	}
</style>
