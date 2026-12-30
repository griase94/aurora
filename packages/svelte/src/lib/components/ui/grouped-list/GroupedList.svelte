<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";
	import type { EntityRowPhoneLayout } from "../entity-row/phone-layout.js";
	import type { StatusMessages } from "../skeleton/messages.js";
	import type { GroupedListHead } from "./grouped-list-looks.js";

	/** `card` a surface of its own, `bare` the rows stand on what is there. */
	export type GroupedListVariant = "card" | "bare";

	export type GroupedListProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">> & {
		/** What the whole list holds, for screen readers ("Bookings"). */
		label: string;
		/** The level of the groups' headings. Default 2. */
		headingLevel?: HeadingLevel;
		/** A group's head stays in sight while its rows scroll. Default true. */
		sticky?: boolean;
		/**
		 * `card` (default): the list has a surface of its own. `bare`: it has none,
		 * for a list that runs to the edges of a phone. Inside a Card, a sheet, a
		 * dialog or a popover it is always bare.
		 */
		variant?: GroupedListVariant;
		/** Where the rows put status and amount on a phone, as in EntityList. */
		phoneLayout?: EntityRowPhoneLayout;
		/** The rows are not there yet: one group of skeleton rows. */
		loading?: boolean;
		/** How many skeleton rows `loading` shows. Default 7. */
		loadingRows?: number;
		/** Overrides of this instance's words. */
		messages?: Partial<StatusMessages>;
		/** The groups: one `ListGroup` each. */
		children?: Snippet;
		/**
		 * Overrides {@link GROUPED_LIST_HEAD} (the specimens show every option).
		 * @studio
		 * @internal
		 */
		head?: GroupedListHead;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * GroupedList: one long list in groups by month, letter or place. The head of
	 * the group one is reading stays under whatever is pinned above it, until the
	 * next group's head pushes it off.
	 */
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	// The cap where no page column gives one: --au-list-max-width.
	import "../_shared/list-measure.css";
	import { scrollParent } from "../_shared/sticky-line.js";
	import { setEntityListVariant } from "../entity-row/list-variant.js";
	import { setListPhoneLayout } from "../entity-row/phone-layout.js";
	import { Skeleton } from "../skeleton/index.js";
	import { statusMessages } from "../skeleton/messages.js";
	import { setGroupedList } from "./context.js";
	import { GROUPED_LIST_HEAD } from "./grouped-list-looks.js";

	let {
		ref = $bindable(null),
		class: className,
		label,
		headingLevel = 2,
		sticky = true,
		variant = "card",
		phoneLayout,
		loading = false,
		loadingRows = 7,
		messages,
		children,
		head = GROUPED_LIST_HEAD,
		...rest
	}: GroupedListProps = $props();
	const status = useMessages(statusMessages, () => messages);

	setEntityListVariant(() => "ledger");
	setListPhoneLayout(() => phoneLayout);

	let line = $state<number>();
	/** The list scrolls in a box of its own: what the page pins is not above it. */
	let ownBox = $state(false);
	setGroupedList({
		get headingLevel() {
			return headingLevel;
		},
		get sticky() {
			return sticky;
		},
		get line() {
			return line;
		},
	});

	// A ListHead publishes its height once it has measured its bar, and an app
	// shell its own on the root element: the line is read again when they do.
	$effect(() => {
		if (!sticky || !ref) return;
		const el = ref;
		const scope = el.closest('[data-testid="list-head-scope"]');
		const read = () => {
			const box = scrollParent(el);
			const own = !!box && !!scope?.contains(box) && box !== scope;
			if (own !== ownBox) {
				ownBox = own;
				// Now, not with the next update: the margin is read below.
				el.toggleAttribute("data-own-box", own);
			}
			const pad = box ? parseFloat(getComputedStyle(box).paddingTop) || 0 : 0;
			// The root's scroll margin is the line, so CSS does the sum.
			line = pad + (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
		};
		const frame = requestAnimationFrame(read);
		window.addEventListener("resize", read);
		const watch = typeof MutationObserver === "undefined" ? null : new MutationObserver(read);
		watch?.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
		if (scope) watch?.observe(scope, { attributes: true, attributeFilter: ["style", "class"] });
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", read);
			watch?.disconnect();
		};
	});
</script>

<div
	bind:this={ref}
	role="group"
	aria-label={label}
	data-slot="grouped-list"
	data-variant={variant}
	data-head={head}
	data-own-box={ownBox ? "" : undefined}
	data-list-measure=""
	data-row-fit-host=""
	aria-busy={loading ? "true" : undefined}
	class={cn("grouped-list", className)}
	{...rest}
>
	{#if loading}
		<div class="waiting"><Skeleton shape="row" count={loadingRows} label={status.loadingList(label)} /></div>
	{:else}
		{@render children?.()}
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* Hook (R-THEME-1):
		     --au-grouped-list-gap  the page's ground over a pinned head (4px) */
		.grouped-list {
			/* What the page paints around the list. A pinned head shows it beside its round corners. */
			--_page: var(--au-pinned-fill, var(--au-pinned-ground, var(--au-page-ground, var(--au-surface))));
			/* What the rows stand on, and what a pinned head paints behind itself. */
			--_card: var(--au-surface-raised);
			--_ground: var(--_card);
			--_lift: 0 0 transparent;
			--_edge: var(--au-elev-1);
			--_pill: var(--au-surface-raised);
			--_radius: var(--au-radius-surface);
			/* A pinned head cuts round corners out of the list's surface. */
			--_cut: block;
			--_rim: 1px;
			--_over: var(--au-grouped-list-gap, 0.25rem);
			--_pin: calc(var(--list-head-h, 0px) + var(--_over));
			position: relative;
			isolation: isolate;
			min-inline-size: 0;
			border-radius: var(--_radius);
			scroll-margin-block-start: var(--_pin);
		}
		/* No surface of its own: the rows stand on the page, or on what holds the list. */
		.grouped-list[data-variant="bare"],
		:global(:is([data-slot="card"], [data-slot="sheet-content"], [data-slot="dialog-content"], [data-slot="popover-content"]))
			.grouped-list[data-variant] {
			--_card: transparent;
			--_ground: var(--_page);
			--_lift: var(--au-pinned-lift, 0 0 transparent);
			--_edge: 0 0 transparent;
			--_pill: var(--au-surface-sunken);
			--_cut: none;
			--_rim: 0px;
		}
		:global([data-slot="card"]) .grouped-list[data-variant] {
			--_page: var(--au-surface-raised);
			--_lift: 0 0 transparent;
		}
		.grouped-list[data-own-box] {
			--list-head-h: 0px;
		}
		/* One surface for all groups; the other heads give each group its own. */
		.grouped-list:is([data-head="caps"], [data-head="tint"]),
		.waiting {
			background: var(--_card);
			box-shadow: var(--_edge);
		}
		.waiting {
			border-radius: var(--_radius);
			overflow: clip;
		}
		.grouped-list:is([data-head="caps"], [data-head="tint"]) > .waiting {
			background: none;
			box-shadow: none;
		}
		.grouped-list:is([data-head="card"], [data-head="pill"]) {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			gap: 1rem;
		}
		/* So that a pill's ground does not cut the shadow of the card before it. */
		.grouped-list[data-head="pill"] {
			gap: 1.5rem;
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.grouped-list[data-variant="card"] {
				border: 1px solid CanvasText;
			}
		}
	}
</style>
