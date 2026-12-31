<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";
	import type { EntityRowPhoneLayout } from "../entity-row/phone-layout.js";
	import type { StatusMessages } from "../skeleton/messages.js";
	import type { GroupedListHead } from "./grouped-list-looks.js";

	/** `card` the list brings its surface, `bare` the rows stand on what is there. */
	export type GroupedListVariant = "card" | "bare";

	export type GroupedListProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children">> & {
		/** What the whole list holds, for screen readers ("Bookings"). */
		label: string;
		/** The level of the groups' headings. Default 2. */
		headingLevel?: HeadingLevel;
		/** A group's head stays in sight while its rows scroll. Default true. */
		sticky?: boolean;
		/**
		 * `card` (default): the list brings its surface, a card for each group.
		 * `bare`: it has none, for a list that runs to the edges of a phone. Inside a Card, a sheet, a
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
	import { scrollParent, stickyLine } from "../_shared/sticky-line.js";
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
	/** Where a pinned head stands in the window, px: a gradient of the page's goes on behind it. */
	let at = $state({ x: 0, y: 0 });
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

	// Whatever is pinned above says how high it is in --list-head-h, on any
	// element around the list: the line is read again when one of them changes.
	$effect(() => {
		if (!sticky || !ref) return;
		const el = ref;
		const above = (up: Element | null) => (up ? getComputedStyle(up).getPropertyValue("--list-head-h").trim() : "");
		const read = () => {
			const box = scrollParent(el);
			// Said outside the box, the height is that of a bar outside it.
			const own = !!box && above(el.parentElement) === above(box.parentElement);
			if (own !== ownBox) {
				ownBox = own;
				// Now, not with the next update: the line is read below.
				el.toggleAttribute("data-own-box", own);
			}
			const head = el.querySelector('[data-slot="list-group-head"]');
			if (!head) return;
			line = stickyLine(head, "top", box);
			at = {
				x: el.getBoundingClientRect().left,
				y: line + (box ? box.getBoundingClientRect().top + box.clientTop : 0),
			};
		};
		let frame = 0;
		const later = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(read);
		};
		later();
		window.addEventListener("resize", later);
		const watch = typeof MutationObserver === "undefined" ? null : new MutationObserver(later);
		// The groups may come after the list.
		watch?.observe(el, { childList: true });
		for (let up = el.parentElement; up; up = up.parentElement)
			watch?.observe(up, { attributes: true, attributeFilter: ["style", "class"] });
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", later);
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
	style:--_at-x="{at.x}px"
	style:--_at-y="{at.y}px"
	{...rest}
>
	{#if loading}
		<div class="waiting" data-ledger="" data-loading="" data-row-act="">
			<div class="waiting-head" aria-hidden="true"><Skeleton label={null} /></div>
			<Skeleton shape="row" count={loadingRows} label={status.loadingList(label)} />
		</div>
	{:else}
		{@render children?.()}
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* Hook (R-THEME-1):
		     --au-grouped-list-gap  the page's ground over a pinned head (8px) */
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
			--_over: var(--au-grouped-list-gap, 0.5rem);
			/* What is pinned above: a ListHead or a bar of the app's, else the shell's own bar. */
			--_pin: calc(var(--list-head-h, var(--au-app-shell-inset-top, 0px)) + var(--_over));
			/* The same without the shell's bar, which the page's scroll padding keeps free already. */
			--_clear: max(0px, var(--_pin) - var(--list-head-top, var(--au-app-shell-inset-top, 0px)));
			--_frame: 1px;
			position: relative;
			isolation: isolate;
			min-inline-size: 0;
			border-radius: var(--_radius);
			scroll-margin-block-start: var(--_clear);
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
			--_frame: 0px;
			/* No corner is cut, so the base itself covers the strip above a pinned head. */
			--_base-top: calc(-1 * var(--_over));
			/* A round plate does not touch the edges of what holds the list. */
			--_plate-in: 0.25rem;
			--_over: max(0px, var(--au-grouped-list-gap, 0.5rem) - 0.25rem);
			--_base-round: 0px;
		}
		:global([data-slot="card"]) .grouped-list[data-variant] {
			--_page: var(--au-surface-raised);
			--_lift: 0 0 transparent;
		}
		/* There the list often starts at the very top: its first head rests on its line, not above it. */
		:global(:is([data-slot="sheet-content"], [data-slot="dialog-content"], [data-slot="popover-content"])) .grouped-list {
			padding-block-start: var(--_over);
		}
		.grouped-list[data-own-box] {
			--list-head-h: 0px;
			--list-head-top: 0px;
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
		.waiting-head {
			display: flex;
			align-items: center;
			box-sizing: border-box;
			min-block-size: 3.25rem;
			max-inline-size: 12rem;
			padding-inline: var(--card-pad);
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
			/* Shadows and tints are not painted: each surface gets its line, and the rows keep theirs. */
			.grouped-list:is([data-head="caps"], [data-head="tint"]),
			.grouped-list[data-head="card"] > :global(.list-group),
			.grouped-list[data-head="pill"] > :global(.list-group > .rows),
			.waiting {
				border: var(--_frame) solid CanvasText;
			}
			.grouped-list:is([data-head="caps"], [data-head="tint"]) > .waiting {
				border: 0;
			}
			.grouped-list > :global(.list-group > .rows [data-slot="entity-row-title"]::before) {
				forced-color-adjust: none;
				background: CanvasText;
			}
		}
	}
</style>
