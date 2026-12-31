<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	export type ListGroupProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, "children" | "title">> & {
		/** What the rows have in common ("September 2026"): the group's heading. */
		title: string;
		/** Quiet words after the title, such as a count ("8 bookings"). */
		description?: string;
		/** What the group comes to, at the end of the head; a snippet for a `Money`. */
		figure?: string | Snippet;
		/** What the figure is ("Net"). In a narrow list only screen readers get it. */
		figureLabel?: string;
		/** One quiet action for the whole group, at the very end. */
		actions?: Snippet;
		/**
		 * About how many rows the group draws. With it the browser lays the rows
		 * out only once they come near, which a feed of a thousand rows needs.
		 */
		estimatedRows?: number;
		/** The rows: `EntityRow` with `role="listitem"`, or list items of your own. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * ListGroup: one group of a GroupedList, a head over its rows.
	 */
	import { stuck } from "../../../actions/stuck.js";
	import { cn } from "../../../utils.js";
	import { CONTROL_ROW_SCOPE } from "../_shared/control-size.js";
	import { HYPHENATE } from "../_shared/hyphenate.js";
	import { useGroupedList } from "./context.js";

	let {
		ref = $bindable(null),
		class: className,
		title,
		description,
		figure,
		figureLabel,
		actions,
		estimatedRows,
		children,
		...rest
	}: ListGroupProps = $props();

	const uid = $props.id();
	const titleId = `${uid}-title`;
	const list = useGroupedList();
	const level = $derived(list?.headingLevel ?? 2);
	const sticky = $derived(list?.sticky ?? false);

	let head = $state<HTMLElement>();
	/** The head's height, px: a row that gets focus stays clear of it. */
	let height = $state(0);
	$effect(() => {
		if (!sticky || !head) return;
		const pinned = stuck(head, { offset: list?.line });
		return () => pinned.destroy();
	});
</script>

<div
	bind:this={ref}
	data-slot="list-group"
	data-month-group={estimatedRows === undefined ? undefined : ""}
	class={cn("list-group", className)}
	style:--_head-h={height ? `${height}px` : undefined}
	{...rest}
>
	<div
		bind:this={head}
		bind:offsetHeight={height}
		data-slot="list-group-head"
		data-pinned-under={sticky ? "" : undefined}
		class={cn("head", sticky && "pinned-fade-below")}
	>
		{#if sticky}
			<span class="base chrome-pinned" aria-hidden="true"></span>
			<span class="ground chrome-pinned" aria-hidden="true"></span>
			<span class="sheet chrome-pinned" aria-hidden="true"></span>
		{/if}
		<div data-slot="list-group-plate" class="plate">
			<div class="words">
				<svelte:element this={`h${level}`} id={titleId} data-slot="list-group-title" class="{HYPHENATE} title">{title}</svelte:element>
				{#if description}<p data-slot="list-group-description" class="description">{description}</p>{/if}
			</div>
			{#if figure || actions}
				<div class="end" class:alone={!actions}>
					{#if figure}
						<p data-slot="list-group-figure" class="figure"
							>{#if figureLabel}<span class="figure-label">{figureLabel}<span class="sr-only">:&nbsp;</span></span>{/if}<bdi class="amount"
								>{#if typeof figure === "string"}{figure}{:else}{@render figure()}{/if}</bdi
							></p
						>
					{/if}
					{#if actions}
						<div data-slot="list-group-actions" class={cn("actions", CONTROL_ROW_SCOPE.class)} {...CONTROL_ROW_SCOPE.attrs}>
							{@render actions()}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</div>
	<div
		role="list"
		aria-labelledby={titleId}
		data-slot="list-group-rows"
		data-ledger=""
		data-estimated={estimatedRows === undefined ? undefined : ""}
		style:--_rows={estimatedRows}
		class="rows"
	>
		{@render children?.()}
	</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.list-group {
			/* From the list's edge to the plate, and from there to the text: together the rows' inset. */
			--_inset: 0.375rem;
			--_round: calc(var(--_radius) - var(--_inset));
			position: relative;
			min-inline-size: 0;
			/* A head on its way out, its fade with it, ends where its group does. Beside
			   the group the ground of a pinned head covers the surface's side lines. */
			overflow: visible clip;
		}
		.head {
			position: relative;
			container: list-group-head / inline-size;
			padding: var(--_inset);
			--au-pinned-fill: initial;
			--au-pinned-ground: var(--_ground, var(--au-surface-raised));
			--au-pinned-lift: var(--_lift, 0 0 transparent);
			--au-pinned-offset: var(--_at-y, 0px);
			--au-pinned-offset-x: var(--_at-x, 0px);
		}
		.head[data-pinned-under] {
			position: sticky;
			inset-block-start: var(--_pin, 0px);
			z-index: 5;
			isolation: isolate;
		}
		/* Behind the plate, from the back: the base is the list's own surface, up to the bar
		   above, and always there, so nothing is read through the head whatever the script
		   knows. Where each group has round corners it ends at the head, and the ground
		   covers the strip above. While it is pinned the page's ground lies on that, and on it the surface
		   once more, with round corners: the list seems to begin here. */
		.base,
		.ground,
		.sheet {
			position: absolute;
			inset: 0;
			z-index: -2;
			pointer-events: none;
		}
		.base,
		.sheet {
			box-sizing: border-box;
			/* The surface's own line, which it draws under what lies on it. */
			border: solid var(--au-edge-hairline);
			border-width: 0 var(--_rim, 0px);
		}
		.base,
		.ground {
			--au-pinned-offset: calc(var(--_at-y, 0px) - var(--_over, 0px));
		}
		.base {
			inset-block-start: calc(-1 * var(--_over, 0px));
		}
		/* The head at the very top has the surface's corners. */
		.list-group:first-child .base {
			inset-block-start: var(--_base-top, 0px);
			border-block-start-width: var(--_rim, 0px);
			border-start-start-radius: var(--_base-round, var(--_radius));
			border-start-end-radius: var(--_base-round, var(--_radius));
		}
		.ground {
			--au-pinned-fill: var(--_page);
			--au-pinned-offset-x: calc(var(--_at-x, 0px) - 2px);
			/* 2px over the surface's own line beside it. */
			inset: calc(-1 * var(--_over, 0px)) -2px 50%;
		}
		.sheet {
			border-block-start-width: var(--_rim, 0px);
			border-start-start-radius: var(--_radius);
			border-start-end-radius: var(--_radius);
		}
		/* The fade ends inside that line. A utility's rule, hence the mark. */
		.head::after {
			inset-inline: var(--_rim, 0px) !important;
		}
		/* Without a surface there is no corner to cut. */
		.ground,
		.sheet {
			display: none;
		}
		.head[data-pinned-under]:global([data-stuck]) :is(.ground, .sheet) {
			display: var(--_cut, none);
		}

		.plate {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.125rem 1rem;
			box-sizing: border-box;
			min-block-size: 2.25rem;
			padding: 0.375rem calc(var(--card-pad) - var(--_inset));
			border-radius: var(--_round);
			transition: var(--dur-fast) var(--ease-out);
			transition-property: background-color, box-shadow;
		}
		.words {
			display: flex;
			flex: 1 1 9rem;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0 0.5rem;
			min-inline-size: 0;
		}
		.title {
			min-inline-size: 0;
			margin: 0;
			overflow-wrap: anywhere;
			font-size: var(--text-body);
			line-height: var(--text-body--line-height);
			font-weight: 600;
			color: var(--au-ink-1);
		}
		.description,
		.figure-label {
			margin: 0;
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
			color: var(--au-ink-3);
		}
		.end {
			display: flex;
			/* Large text in a narrow list: the action goes under the figure, not out of sight. */
			flex-wrap: wrap;
			align-items: center;
			justify-content: end;
			gap: 0.125rem 0.5rem;
			min-inline-size: 0;
			margin-inline-start: auto;
		}
		.figure {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			justify-content: end;
			gap: 0 0.5rem;
			margin: 0;
			text-align: end;
		}
		.amount {
			font-size: var(--text-body);
			line-height: var(--text-body--line-height);
			font-weight: 600;
			font-variant-numeric: tabular-nums;
			white-space: nowrap;
			color: var(--au-ink-1);
		}
		.actions {
			display: flex;
			margin-inline-end: -0.375rem;
		}
		/* The figure ends where the rows' amounts end: before the column of their
		   chevrons or menus, which the list reserves in the same steps. */
		@container list-group-head (20rem <= inline-size < 30rem) {
			.alone {
				margin-inline-end: var(--_row-act, 0px);
			}
		}
		@container list-group-head (inline-size >= 30rem) {
			.alone {
				margin-inline-end: var(--_row-act-col, 0px);
			}
		}
		@container list-group-head (inline-size < 30rem) {
			.figure-label {
				position: absolute;
				inline-size: 1px;
				block-size: 1px;
				overflow: hidden;
				clip-path: inset(50%);
				white-space: nowrap;
			}
		}

		/* The group's round lower corners, for the fill of a row. */
		.rows {
			border-end-start-radius: inherit;
			border-end-end-radius: inherit;
			overflow: clip;
		}
		.rows[data-estimated] {
			content-visibility: auto;
			contain-intrinsic-block-size: auto calc(var(--_rows) * 3.75rem);
		}
		/* A row reached with Tab is not left under the pinned head. */
		.rows :global(:is(a, button, input, select, textarea, summary, [tabindex])) {
			scroll-margin-block-start: calc(var(--_clear, 0px) + var(--_head-h, 3rem));
		}
	}

	/* The heads' looks, side by side (grouped-list-looks.ts). */
	@layer aurora.components {
		:global([data-head="caps"]) > .list-group > .head > .plate > .words > .title {
			font-size: var(--text-meta);
			line-height: var(--text-meta--line-height);
			letter-spacing: var(--caps-label-tracking, 0.06em);
			text-transform: uppercase;
		}
		/* Without a surface of its own the head needs room to begin a group. */
		:global([data-head="caps"]) > .list-group:not(:last-child) > .rows {
			padding-block-end: 0.75rem;
		}
		:global([data-head="caps"]) > .list-group > .head:global([data-stuck]) > .plate {
			box-shadow: inset 0 0 0 1px var(--au-edge-input);
		}
		:global([data-head="tint"]) > .list-group > .head > .plate {
			/* A step past the sunken fill, which is lost on a white list. */
			background: color-mix(in oklab, var(--au-surface-sunken), var(--au-ink-2) 5%);
		}
		:global([data-head="tint"]) > .list-group > .head :is(.description, .figure-label) {
			color: var(--au-ink-2);
		}
		:global([data-head="card"]) > .list-group {
			--_inset: 0px;
			border-radius: var(--_radius);
			background: var(--_card);
			box-shadow: var(--_edge);
		}
		:global([data-head="card"]) > .list-group > .head > .base {
			inset-block-start: var(--_base-top, 0px);
			border-block-start-width: var(--_rim, 0px);
			border-start-start-radius: var(--_base-round, var(--_radius));
			border-start-end-radius: var(--_base-round, var(--_radius));
		}
		:global([data-head="card"]) > .list-group > .head > .plate {
			min-block-size: 3.25rem;
			padding-block: 0.75rem;
		}
		:global([data-head="card"]) > .list-group > .head:global([data-stuck]) > .plate {
			box-shadow: inset 0 0 0 1px var(--au-edge-input);
		}
		:global([data-head="card"]) > .list-group > .head :is(.title, .amount) {
			font-size: var(--text-title-s);
			line-height: var(--text-title-s--line-height);
			letter-spacing: var(--text-title-s--letter-spacing);
		}
		/* On a phone every head is the title over its description: which month's
		   name is short enough for one line would make the heads differ. */
		@container list-group-head (inline-size < 24rem) {
			:global([data-head="card"]) > .list-group > .head > .plate {
				padding-block: 0.5rem;
			}
			:global([data-head="card"]) > .list-group > .head > .plate > .words {
				flex-flow: column;
				align-items: flex-start;
			}
		}
		:global([data-head="pill"]) > .list-group {
			--_ground: var(--_page);
			--_cut: none;
			--_rim: 0px;
			--_inset: 0px;
			overflow: visible;
		}
		:global([data-head="pill"]) > .list-group > .head {
			padding-block: 0.25rem 0.5rem;
		}
		:global([data-head="pill"]) > .list-group > .head > .base {
			inset-block-start: calc(-1 * var(--_over, 0px));
			border-radius: 0;
			outline: 0.75rem solid var(--_page);
			/* 1px above it too: a clip on part of a pixel lets a row's edge through. */
			clip-path: inset(-1px -0.75rem 0);
		}
		:global([data-head="pill"]) > .list-group > .head > .plate {
			padding: 0;
			padding-inline-end: var(--card-pad);
		}
		:global([data-head="pill"]) > .list-group > .head > .plate > .words {
			flex: 0 1 auto;
			padding: 0.375rem 0.875rem;
			border-radius: 1.125rem;
			background: var(--_pill);
			box-shadow: var(--_edge);
		}
		:global([data-head="pill"]) > .list-group > .head:global([data-stuck]) > .plate > .words {
			box-shadow: var(--au-elev-2);
		}
		:global([data-head="pill"]) > .list-group > .rows {
			border-radius: var(--_radius);
			background: var(--_card);
			box-shadow: var(--_edge);
			overflow: clip;
		}
		.list-group:last-child {
			border-end-start-radius: var(--_radius);
			border-end-end-radius: var(--_radius);
		}
		.list-group:first-child {
			border-start-start-radius: var(--_radius);
			border-start-end-radius: var(--_radius);
		}
	}

	@layer aurora.components {
		@media (prefers-reduced-motion: reduce) {
			.plate {
				transition: none;
			}
			.head::after {
				transition: none !important;
			}
		}
		@media print {
			.head[data-pinned-under] {
				position: relative;
				inset-block-start: 0;
				break-after: avoid;
			}
			.plate {
				print-color-adjust: exact;
			}
			/* Printed from the middle of the list, a head is still marked as pinned. */
			.head :is(.ground, .sheet),
			.head::after {
				display: none !important;
			}
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			.head:global([data-stuck]) .plate {
				outline: 1px solid CanvasText;
				outline-offset: -1px;
			}
		}
	}
</style>
