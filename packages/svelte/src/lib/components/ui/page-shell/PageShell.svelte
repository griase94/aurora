<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { PageShellMessages } from "./messages.js";

	/** The column cap: `form` 640, `list` 1200, `wide` 1680, `full` 2400 (px). */
	export type PageWidth = "form" | "list" | "wide" | "full";

	/** The column caps in px, gutter included. */
	export const PAGE_WIDTH_PX: Readonly<Record<PageWidth, number>> = { form: 640, list: 1200, wide: 1680, full: 2400 };

	export type PageShellProps = WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		/** The column cap: `form` 640, `list` 1200 (default), `wide` 1680, `full` 2400 px, gutter included. */
		width?: PageWidth;
		/** From a 140rem (2240px) container a `list` column widens to 1680px, room for a docked rail beside the list. */
		rail?: boolean;
		/** A local navigation, such as a SideNav: a 14rem start column from a 56rem container, below it a disclosure above the content. */
		nav?: Snippet;
		/** The disclosure's text below 56rem: the current section, such as "Settings: Billing". Default: the message `navToggle`. */
		navLabel?: string;
		/** Whether the local-nav disclosure is open below 56rem. It closes when a link in it is followed. */
		navOpen?: boolean;
		/** Called with the new state when the user opens or closes the local-nav disclosure. */
		onNavOpenChange?: (open: boolean) => void;
		/** A secondary pane: a 20rem end column from a 72rem container, after the content below it. Name it with an `aside` element of your own if it is a landmark. */
		aside?: Snippet;
		/** Overrides the shell's own words. */
		messages?: Partial<PageShellMessages>;
		children: Snippet;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * PageShell: a page's column. It caps the content at one of four widths,
	 * centres it in its container and owns the content gutter (16, 24 or
	 * 32px by its own container width). A local navigation and a secondary
	 * pane become columns beside the content when there is room, and stack
	 * with it when there is not. It publishes `--page-max` and `--page-pad`
	 * to its content.
	 */
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { pageShellMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		width = "list",
		rail = false,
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

	function setNavOpen(next: boolean) {
		const prev = navOpen;
		navOpen = next;
		if (navOpen !== prev) onNavOpenChange?.(navOpen);
	}

	function followed(e: MouseEvent) {
		if (!navOpen || e.defaultPrevented) return;
		const a = (e.target as Element | null)?.closest("a[href]");
		if (!a) return;
		// Hiding the disclosure would drop focus to the body: hand it to the toggle first.
		const area = e.currentTarget as HTMLElement;
		if (area.contains(document.activeElement)) toggleEl?.focus();
		setNavOpen(false);
	}
</script>

<div
	bind:this={ref}
	data-slot="page-shell"
	data-page-shell=""
	data-width={width}
	data-rail={rail ? "" : undefined}
	data-nav={nav ? "" : undefined}
	data-aside={aside ? "" : undefined}
	data-nav-open={nav && navOpen ? "" : undefined}
	class={cn("page-shell", className)}
	{...rest}
>
	<div data-slot="page-shell-column" class="column">
		{#if nav}
			<div class="nav-area">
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
				<div id={navId} data-slot="page-shell-nav" class="nav" onclick={followed}>
					{@render nav()}
				</div>
			</div>
		{/if}
		<div data-slot="page-shell-content" class="content">
			{@render children()}
		</div>
		{#if aside}
			<div data-slot="page-shell-aside" class="aside">
				{@render aside()}
			</div>
		{/if}
	</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.page-shell {
			--page-max: 1200px;
			display: block;
			min-inline-size: 0;
			container: page-shell / inline-size;
		}

		.page-shell[data-width="form"] {
			--page-max: 640px;
		}

		.page-shell[data-width="wide"] {
			--page-max: 1680px;
		}

		.page-shell[data-width="full"] {
			--page-max: 2400px;
		}

		/* The gutter: 16px, 24px from a 40rem container, 32px from 64rem. */
		.column {
			--page-pad: 1rem;
			--_pad-top: 1.5rem;
			--_pad-bottom: 1.5rem;
			box-sizing: border-box;
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			align-items: start;
			gap: 1.5rem 2rem;
			inline-size: 100%;
			max-inline-size: var(--page-max);
			margin-inline: auto;
			padding-inline: var(--page-pad);
			padding-block: var(--_pad-top) var(--_pad-bottom);
		}

		.content,
		.aside,
		.nav-area {
			min-inline-size: 0;
		}

		.nav-toggle {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.5rem;
			inline-size: 100%;
			min-block-size: var(--au-hit-min);
			padding-inline: 0.75rem;
			border: 1px solid var(--au-edge);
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

		.nav-toggle-label {
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.nav-toggle :global(.nav-toggle-chevron) {
			flex: none;
			inline-size: 1rem;
			block-size: 1rem;
			transition: transform var(--dur-fast) ease;
		}

		[data-nav-open] .nav-toggle :global(.nav-toggle-chevron) {
			transform: rotate(180deg);
		}

		.nav {
			display: none;
			margin-block-start: 0.5rem;
		}

		[data-nav-open] .nav {
			display: block;
		}

		@media (prefers-reduced-motion: reduce) {
			.nav-toggle :global(.nav-toggle-chevron) {
				transition: none;
			}
		}

		@container page-shell (min-width: 40rem) {
			.column {
				--page-pad: 1.5rem;
			}
		}

		@container page-shell (min-width: 48rem) {
			.column {
				--_pad-top: 2rem;
				--_pad-bottom: 3rem;
			}
		}

		@container page-shell (min-width: 56rem) {
			[data-nav] > .column {
				grid-template-columns: 14rem minmax(0, 1fr);
			}

			.nav-toggle {
				display: none;
			}

			.nav,
			[data-nav-open] .nav {
				display: block;
				margin-block-start: 0;
			}

			.nav-area {
				position: sticky;
				inset-block-start: calc(var(--au-app-shell-inset-top, 0px) + 1rem);
			}
		}

		@container page-shell (min-width: 64rem) {
			.column {
				--page-pad: 2rem;
			}
		}

		@container page-shell (min-width: 72rem) {
			[data-aside] > .column {
				grid-template-columns: minmax(0, 1fr) 20rem;
			}

			[data-nav][data-aside] > .column {
				grid-template-columns: 14rem minmax(0, 1fr) 20rem;
			}
		}

		@container page-shell (min-width: 140rem) {
			[data-rail][data-width="list"] > .column {
				--page-max: 1680px;
			}
		}
	}
</style>
