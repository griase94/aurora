<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { Named, WithElementRef } from "../../../utils.js";
	import type { Density } from "../density/index.js";
	import type { TableWords } from "./context.js";
	import type {
		TableJustify,
		TableRowHover,
		TableRowUse,
		TableSort,
		TableVariant,
	} from "./types.js";

	type Root = Omit<
		HTMLAttributes<HTMLDivElement>,
		"children" | "aria-label" | "aria-labelledby"
	>;

	export type TableProps<C extends string = string> = WithElementRef<Root> & {
		/** On its own surface (the card), or on the surface around it; default `surface`. */
		variant?: TableVariant;
		/** The density of the table's rows; without it the nearest scope's. */
		density?: Density;
		/** The active sort, bindable: a column key and a direction, or `null`. */
		sort?: TableSort<C>;
		/** Fires after a head's sort button changed the sort, with the sort read back. */
		onSortChange?: (sort: TableSort<C>) => void;
		/**
		 * The column head stays in view while the rows scroll: under
		 * `--au-table-sticky-top` of the page, or at the top of the table's own
		 * height (`--au-table-max-height`).
		 */
		stickyHead?: boolean;
		/**
		 * Which rows take the hover band. `auto` (default): the rows a press does
		 * something on, by a link, an action, an `onclick` or a selection.
		 * `always`: every row, a reading aid in a long ledger of figures. A row
		 * that is one cell across the table never takes it.
		 */
		rowHover?: TableRowHover;
		/**
		 * What the rows are for, which sets their height under a coarse
		 * pointer. `read`: nothing in them can be pressed, they keep the
		 * density's height. `press`: they are 44 px targets. `auto` (default)
		 * looks at the rows the table starts with. One that starts without rows,
		 * or comes from the server, keeps 44 px, so nothing moves when they
		 * arrive: say `read` there.
		 * A row that can be pressed after all lifts a `read` table.
		 */
		rowUse?: TableRowUse;
		/**
		 * Where the table stands when `--au-table-max-width` caps it; default
		 * `center` for `surface`, `start` for `plain`, under its card's title.
		 */
		justify?: TableJustify;
		/** Work is in flight over the rows shown: `aria-busy` at once, a busy line after a short delay. */
		pending?: boolean;
		/** The rows failed to load: `true`, or a sentence that says why. */
		error?: string | true;
		/** Called by the failure's retry button; without it no button is shown. */
		onRetry?: () => void;
		/** Overrides the table's own words and the common ones it uses. */
		messages?: Partial<TableWords>;
		/** The caption, the column head, one or more bodies and the totals. */
		children?: Snippet;
	} & Named &
		// Read apart from the rest: the name goes on the `<table>`.
		{ "aria-label"?: string; "aria-labelledby"?: string };
</script>

<script lang="ts" generics="C extends string = string">
	/**
	 * Table: a native table on the kit's ledger look. Figures stand on one
	 * ruler, rows share one height, hairlines run from text inset to text
	 * inset, and the surface's edge stays whole over every state. The root
	 * owns the sort, the column registry, the one status node, the scroll
	 * region and the sticky head; the parts render the markup.
	 */
	import { tick, untrack } from "svelte";
	import { SvelteMap } from "svelte/reactivity";
	import { cn } from "../../../utils.js";
	import { BUSY_DELAY_MS } from "../_shared/timing.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { CONTROL_ROW_SCOPE } from "../_shared/control-size.js";
	import { densityAttrs, useDensity } from "../density/index.js";
	import TableFailure from "./TableFailure.svelte";
	import {
		setBodyContext,
		setTableContext,
		type TableRootContext,
	} from "./context.js";
	import { tableMessages } from "./messages.js";
	import { watchRows } from "./row-use.js";
	import type { TableBodyState, TableColumnFacts } from "./types.js";

	let {
		ref = $bindable(null),
		class: className,
		variant = "surface",
		density,
		sort = $bindable(null),
		onSortChange,
		stickyHead = false,
		rowHover = "auto",
		rowUse = "auto",
		justify,
		pending = false,
		error,
		onRetry,
		messages,
		children,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
		...rest
	}: TableProps<C> = $props();

	const own = useMessages(tableMessages, () => messages);
	const common = useMessages(commonMessages, () => messages);
	const d = useDensity(() => density);

	type ColumnEntry = {
		read: () => TableColumnFacts;
		element: () => HTMLElement | null;
	};
	const columnReads = new SvelteMap<string, ColumnEntry>();
	const bodyReads = new SvelteMap<symbol, () => TableBodyState>();
	let status = $state("");

	const bodyStates = $derived([...bodyReads.values()].map((read) => read()));
	const hasRows = $derived(bodyStates.includes("ready"));
	const loading = $derived(bodyStates.includes("loading"));

	const ctx: TableRootContext = {
		get rowHover() {
			return rowHover;
		},
		get sort() {
			return sort as TableSort;
		},
		requestSort(column, label, first) {
			const prev = sort;
			const next =
				prev?.key === column
					? { key: column, direction: prev.direction === "asc" ? "desc" : "asc" }
					: { key: column, direction: first };
			sort = next as TableSort<C>;
			// A function binding may refuse: read it back, fire only on a change.
			const now = sort;
			if (now?.key === prev?.key && now?.direction === prev?.direction) return;
			onSortChange?.(now);
			if (now)
				announce(
					now.direction === "asc"
						? own.sortedAscending({ column: label })
						: own.sortedDescending({ column: label }),
				);
		},
		registerColumn(key, read, element) {
			untrack(() => columnReads.set(key, { read, element }));
			return () => columnReads.delete(key);
		},
		facts(column) {
			return column === undefined
				? undefined
				: columnReads.get(column)?.read();
		},
		get columns() {
			// The heads' document order; mount order until they are mounted.
			return [...columnReads.values()]
				.map((c) => ({ c, el: c.element() }))
				.sort((a, b) =>
					a.el && b.el && a.el !== b.el
						? a.el.compareDocumentPosition(b.el) &
							Node.DOCUMENT_POSITION_FOLLOWING
							? -1
							: 1
						: 0,
				)
				.map(({ c }) => c.read());
		},
		registerBody(read) {
			const key = Symbol("body");
			untrack(() => bodyReads.set(key, read));
			return { key, unregister: () => bodyReads.delete(key) };
		},
		get failedBody() {
			if (!error || hasRows) return undefined;
			return bodyReads.keys().next().value;
		},
		get error() {
			return error;
		},
		get onRetry() {
			return onRetry;
		},
		words: {
			get sortedAscending() {
				return own.sortedAscending;
			},
			get sortedDescending() {
				return own.sortedDescending;
			},
			get total() {
				return own.total;
			},
			get pageTotal() {
				return own.pageTotal;
			},
			get empty() {
				return own.empty;
			},
			get error() {
				return own.error;
			},
			get loading() {
				return common.loading;
			},
			get retry() {
				return common.retry;
			},
			get noValue() {
				return common.noValue;
			},
		},
	};
	setTableContext(ctx);
	// A nested table's rows count toward its own bodies, not the outer one.
	setBodyContext(undefined);

	// Cleared, then set a frame later: the same sentence twice is announced twice.
	let announceFrame = 0;
	function announce(text: string) {
		status = "";
		cancelAnimationFrame(announceFrame);
		announceFrame = requestAnimationFrame(() => (status = text));
	}
	$effect(() => () => cancelAnimationFrame(announceFrame));

	// The busy line waits, so a fast answer never flashes one.
	let busy = $state(false);
	$effect(() => {
		if (!pending) {
			busy = false;
			return;
		}
		const id = setTimeout(() => (busy = true), BUSY_DELAY_MS);
		return () => clearTimeout(id);
	});

	const uid = $props.id();
	/** The server drew this table: while hydrating, the id is one the page has already. */
	const shown =
		typeof document !== "undefined" && document.getElementById(uid) !== null;
	let seen = $state<"read" | "press">();
	/** Derived, so props passed anew with the same value do not start the look again. */
	const use = $derived(rowUse);
	/** A press found once stays. Untracked: the attachment that calls it must not run again for it. */
	const found = (next: "read" | "press" | undefined) =>
		untrack(() => {
			if (seen !== "press") seen = next;
		});
	/** The rows only read, all of them: one press anywhere holds every row at 44 px. */
	const reads = $derived(
		seen !== "press" &&
			(rowUse === "read" || (rowUse === "auto" && seen === "read")),
	);

	/**
	 * How the scroller holds the table, measured after mount:
	 *  - `fit`: it fits; nothing scrolls, so a sticky head sticks to the page;
	 *  - `own`: `--au-table-max-height` gives it a height of its own;
	 *  - `viewport`: a sticky table wider than its box, at most the screen tall;
	 *  - `sideways`: wider than its box and scrolled sideways only.
	 */
	let scroll = $state<"fit" | "own" | "viewport" | "sideways">();
	let region = $state(false);
	/** The table's own width, for the share a pinned column may take. */
	let box = $state<number>();
	/** The step of the gutter between columns, by that width: 12, 8 or 6 px. */
	let gutter = $state<"narrow" | "tight">();
	let overflowStart = $state(false);
	let overflowEnd = $state(false);
	/**
	 * The sticky head is over rows: its cells have left their place in the
	 * flow (the head's top sits below the thead's own). Read once per frame
	 * on scroll in any scroller (capture), on resize and when the table's own
	 * size changes (rows loading), and only for a head that can stick
	 * (`stickyHead` or `own` scroll); it turns the head into pinned
	 * chrome (square corners, no rule, the fade below).
	 */
	let headStuck = $state(false);

	function measure(scroller: HTMLDivElement) {
		const track = scroller.firstElementChild as HTMLElement;
		const [start, end] = track.querySelectorAll<HTMLElement>(
			'[data-slot="table-sentinel"]',
		);
		const sticky = stickyHead;
		// Only a head that can stick is read: `stickyHead`, or a scroller of
		// its own. Every other table skips the layout reads.
		let mode: "fit" | "own" | "viewport" | "sideways" = "fit";
		let frame = 0;
		// A local beside the state: reading the state here would rebuild the observers.
		let step = untrack(() => gutter);
		let alive = true;
		const readStuck = () => {
			const th = sticky || mode === "own" ? track.querySelector<HTMLElement>("thead th") : null;
			const head = th?.closest("thead");
			if (!th || !head || getComputedStyle(th).position !== "sticky") {
				headStuck = false;
				return;
			}
			headStuck = th.getBoundingClientRect().top - head.getBoundingClientRect().top > 0.5;
		};
		const onScroll = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(readStuck);
		};
		const read = () => {
			// The box is read without the pinned cap, so the cap never feeds on
			// its own effect; the probe keeps the place the reader scrolled to.
			const { scrollLeft, scrollTop } = scroller;
			scroller.removeAttribute("data-pin-cap");
			// The outer width: a scrollbar that comes or goes never moves the step.
			const width = scroller.offsetWidth;
			if (width > 0) {
				const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
				box = width;
				const now = width < 22 * rem ? "tight" : width < 30 * rem ? "narrow" : undefined;
				if (now !== step) {
					gutter = step = now;
					void tick().then(() => alive && read());
				}
				if (
					track.querySelector("tbody [data-pin]") &&
					track.offsetWidth > scroller.clientWidth + 1
				)
					scroller.setAttribute("data-pin-cap", "");
				if (scroller.scrollLeft !== scrollLeft) scroller.scrollLeft = scrollLeft;
				if (scroller.scrollTop !== scrollTop) scroller.scrollTop = scrollTop;
			}
			const height = getComputedStyle(scroller)
				.getPropertyValue("--au-table-max-height")
				.trim();
			const ownHeight = height !== "" && height !== "none";
			const fits = track.offsetWidth <= scroller.clientWidth + 1;
			// A local, not `scroll`: reading the state here would rebuild the observers.
			mode = ownHeight
				? "own"
				: fits
					? "fit"
					: sticky && height !== "none"
						? "viewport"
						: "sideways";
			scroll = mode;
			region =
				!fits ||
				(mode !== "fit" && scroller.scrollHeight > scroller.clientHeight + 1);
			// Rows loading or leaving move the head without a scroll.
			onScroll();
		};
		const ro = new ResizeObserver(read);
		ro.observe(scroller);
		ro.observe(track);
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries) {
					if (e.target === start) overflowStart = !e.isIntersecting;
					else if (e.target === end) overflowEnd = !e.isIntersecting;
				}
			},
			{ root: scroller },
		);
		if (start) io.observe(start);
		if (end) io.observe(end);
		read();
		window.addEventListener("scroll", onScroll, { passive: true, capture: true });
		window.addEventListener("resize", onScroll);
		return () => {
			alive = false;
			ro.disconnect();
			io.disconnect();
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", onScroll, { capture: true });
			window.removeEventListener("resize", onScroll);
		};
	}
</script>

<div
	bind:this={ref}
	data-slot="table"
	data-variant={variant}
	data-justify={justify ?? (variant === "plain" ? undefined : "center")}
	data-scroll={scroll}
	data-gutter={gutter}
	data-row-use={reads ? "read" : undefined}
	data-sticky-head={stickyHead ? "" : undefined}
	data-head-stuck={headStuck ? "" : undefined}
	data-overflow-start={overflowStart ? "" : undefined}
	data-overflow-end={overflowEnd ? "" : undefined}
	data-pending={pending ? "" : undefined}
	data-kiosk={d.current === "kiosk" ? "" : undefined}
	class={cn("au-table", className)}
	{...densityAttrs(density)}
	{...rest}
>
	{#if error && hasRows}
		<div
			data-slot="table-notice"
			class={CONTROL_ROW_SCOPE.class}
			{...CONTROL_ROW_SCOPE.attrs}
		>
			<TableFailure {error} {onRetry} words={ctx.words} />
		</div>
	{/if}
	<div data-slot="table-frame">
		<!-- A scroller is a tab stop only while it scrolls, so a keyboard can move it. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			{@attach measure}
			data-slot="table-scroll"
			class="table-scroll"
			style:--au-table-box={box === undefined ? undefined : `${box}px`}
			role={region ? "region" : undefined}
			tabindex={region ? 0 : undefined}
			aria-label={region ? ariaLabel : undefined}
			aria-labelledby={region ? ariaLabelledby : undefined}
		>
			<div data-slot="table-track">
				<span id={uid} data-slot="table-sentinel" data-edge="start" aria-hidden="true"></span>
				<table
					{@attach watchRows(use, shown, found)}
					aria-label={ariaLabel}
					aria-labelledby={ariaLabelledby}
					aria-busy={pending || loading ? "true" : undefined}
				>
					{@render children?.()}
				</table>
				<span data-slot="table-sentinel" data-edge="end" aria-hidden="true"></span>
			</div>
		</div>
		{#if busy}
			<span data-slot="table-busy" aria-hidden="true"><span></span></span>
		{/if}
	</div>
	<div data-slot="table-status" role="status" class="sr-only">{status}</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.au-table {
			/* Knobs a caller may set: */
			/*   --au-table-sticky-top / --au-table-sticky-bottom: what the page docks above and below */
			/*   --au-table-max-height: a height of its own (`none`: never the screen's) */
			/*   --au-table-max-width: a cap (`justify` says where the table then stands);
			     `max-content`: columns as wide as their content and one even gutter */
			/*   --au-table-control-h: the height of a row's controls
			     (`--au-control-h-sm`, the small step; `--au-control-h-row` for the full one);
			     on `.au-table`, one or all, never on a cell */
			/*   --au-table-control-gap: the air above and below a row's control
			     (0.25rem); a length, so zero is `0rem` */
			/*   --au-table-read-h: under a coarse pointer, the height of what only reads: the
			     rows of a table nothing can be pressed in, and a head without a control.
			     Unset it is `--au-row-read-h`; `var(--au-table-press-height)` gives every row, and the
			     head, the touch height. On `.au-table`, one or all */
			/*   --au-table-inset: the edge to the first and last column's content; read from
			     any ancestor, so an app or a card sets it once (`var(--inset-card)`) */
			--au-table-edge: var(--au-table-inset, 1rem);
			/*   --au-table-pad: the padding at the sides of a cell, half the gutter, at
			     every width; unset it follows the table's width (0.75, 0.5, 0.375rem) */
			/*   --au-table-pad-block: the least air above and below a cell's content;
			     `0rem` lets two lines touch the row's rules */
			/*   --au-table-pin-max: the most a pinned column of a table that scrolls takes, a length (45% of
			     the table's box); `100vw`: as wide as its longest name */
			--au-table-gutter: var(--au-table-pad, 0.75rem);
			/* What one line, a small status pill included, leaves of the row's height. */
			--au-table-press-air: var(--au-table-pad-block, min(0.5rem, calc((var(--au-row-h) - 1.5rem) / 2)));
			--au-table-air: var(--au-table-press-air);
			/* Reset on every root: a table in a tinted row's cell is not tinted. */
			--au-table-row-tint: initial;
			--au-table-row-hover: initial;
			--au-table-ground: var(--card);
			/* Reset on every root, so a table inside another's cell keeps its own.
			   Unset means the table's ground, read at the head cell. */
			--au-table-head-ground: initial;
			/* Whole pixels at any text size, so no hairline blurs. */
			--au-table-press-height: round(var(--au-row-h), 1px);
			/* A row's own height; under a coarse pointer those that only read are lower. */
			--au-table-row-height: var(--au-table-press-height);
			--au-table-head-height: round(max(2rem, calc(var(--au-row-h) - 0.25rem)), 1px);
			--au-table-rule: var(--au-edge-hairline);
			--au-table-sum-rule: var(--au-ink-4);
			position: relative;
			/* Fills its box less a caller's margins, also as a flex or grid item
			   that would shrink it to its content; under a cap an auto margin
			   takes the room left. `100%` is the fallback where `stretch` is unknown. */
			inline-size: 100%;
			inline-size: -webkit-fill-available;
			inline-size: -moz-available;
			inline-size: stretch;
			max-inline-size: var(--au-table-max-width, none);
			margin-inline: 0 auto;
			min-inline-size: 0;
			color: var(--ink-900);
			font-size: var(--text-body);
			line-height: 1.25rem;
		}
		.au-table[data-justify="center"] {
			margin-inline: auto;
		}
		.au-table[data-gutter="narrow"] {
			--au-table-gutter: var(--au-table-pad, 0.5rem);
		}
		.au-table[data-gutter="tight"] {
			--au-table-gutter: var(--au-table-pad, 0.375rem);
		}
		/* A row stands clear of the control in it: at one height the buttons of
		   neighbouring rows touched each other and the hairline between them.
		   A marked head reserves the height while the rows load. Child
		   combinators, so a nested table's controls raise only its own rows;
		   kiosk rows keep their own height. */
		:global(.au-table:not([data-kiosk]):has(
			> [data-slot="table-frame"] > [data-slot="table-scroll"] > * > table > thead > tr > th[data-control-scope="row"],
			> [data-slot="table-frame"] > [data-slot="table-scroll"] > * > table > tbody > tr > [data-control-scope="row"],
			> [data-slot="table-frame"] > [data-slot="table-scroll"] > * > table > tbody > tr > * > [data-control-scope="row"],
			> [data-slot="table-frame"] > [data-slot="table-scroll"] > * > table > tbody > tr > * > :not([data-slot="table"], table) > [data-control-scope="row"]
		)) {
			--au-table-press-height: round(max(var(--au-row-h), calc(var(--au-table-control-h, var(--au-control-h-sm)) + 2 * var(--au-table-control-gap, 0.25rem))), 1px);
		}
		/* A marked control takes the table's height for it, at the depths above, so
		   a row with a button is as high as one without. A default button gives up
		   padding for it, down to the small button's; at 2.5rem and up it has its
		   own. A failure's retry keeps its size. `:where`, so any rule of an app wins. */
		:global(:where(
			.au-table:not([data-kiosk]) > [data-slot="table-frame"] > [data-slot="table-scroll"] > * > table > :is(tbody, tfoot) > tr:not([data-slot="table-error-row"]) > [data-control-scope="row"],
			.au-table:not([data-kiosk]) > [data-slot="table-frame"] > [data-slot="table-scroll"] > * > table > :is(tbody, tfoot) > tr:not([data-slot="table-error-row"]) > * > [data-control-scope="row"],
			.au-table:not([data-kiosk]) > [data-slot="table-frame"] > [data-slot="table-scroll"] > * > table > :is(tbody, tfoot) > tr:not([data-slot="table-error-row"]) > * > :not([data-slot="table"], table) > [data-control-scope="row"]
		)) {
			--au-control-h-row: var(--au-table-control-h, var(--au-control-h-sm));
			--au-button-pad-block: clamp(0.25rem, calc((var(--au-control-h-row) - 1.25rem - 2px) / 2), 0.5rem);
			--au-button-pad-inline: clamp(0.75rem, calc((var(--au-control-h-row) - 0.5rem) / 2), 1rem);
		}
		.au-table[data-kiosk] {
			--au-table-press-height: 4rem;
			--au-table-row-height: 4rem;
			font-size: 1.25rem;
			line-height: 1.75rem;
		}
		.au-table[data-variant="surface"] {
			border-radius: var(--radius-surface);
			background: var(--au-table-ground);
			box-shadow: var(--au-elev-1-surface), var(--au-elev-1-drop);
		}
		/* The ring: over the cells, so no band, pin or stuck head breaks it. */
		.au-table[data-variant="surface"]::after {
			content: "";
			position: absolute;
			z-index: 4;
			inset: 0;
			border-radius: inherit;
			box-shadow:
				var(--au-elev-1-lip),
				inset 0 0 0 1px var(--au-edge-hairline);
			pointer-events: none;
		}
		[data-slot="table-frame"] {
			position: relative;
			border-radius: inherit;
		}
		[data-slot="table-scroll"] {
			/* Before the first measure too (and on the server): a capped table
			   never renders at full height first. */
			max-block-size: var(--au-table-max-height, none);
			overflow-x: auto;
			border-radius: inherit;
			overscroll-behavior-inline: contain;
		}
		[data-scroll="fit"] [data-slot="table-scroll"] {
			overflow: clip;
		}
		[data-scroll="own"] [data-slot="table-scroll"] {
			overflow: auto;
			max-block-size: var(--au-table-max-height);
		}
		[data-scroll="viewport"] [data-slot="table-scroll"] {
			overflow: auto;
			max-block-size: calc(
				100dvh - var(--au-table-sticky-top, 0px) - var(--au-table-sticky-bottom, 0px)
			);
		}
		/* On a layer of the frame above the cells: the scroller's fade mask
		   would fade a ring of its own, and pinned cells and the head would
		   paint over one drawn by the frame itself. */
		[data-slot="table-frame"]:has(> [data-slot="table-scroll"]:focus-visible)::after {
			content: "";
			position: absolute;
			z-index: 4;
			inset: 0;
			border-radius: inherit;
			outline: 2px solid var(--ring);
			outline-offset: -2px;
			pointer-events: none;
		}
		[data-slot="table-track"] {
			position: relative;
			inline-size: fit-content;
			min-inline-size: 100%;
		}
		[data-slot="table-sentinel"] {
			position: absolute;
			inset-block: 0;
			inline-size: 1px;
			pointer-events: none;
		}
		[data-slot="table-sentinel"][data-edge="start"] {
			inset-inline-start: 0;
		}
		[data-slot="table-sentinel"][data-edge="end"] {
			inset-inline-end: 0;
		}
		table {
			inline-size: 100%;
			border-collapse: separate;
			border-spacing: 0;
		}

		/* Cells: one inset, one height per table, a hairline from text inset to text inset. */
		.au-table :global(:is(th, td)) {
			position: relative;
			padding-block: 0;
			padding-inline: var(--au-table-gutter);
			text-align: start;
			font-weight: 400;
			vertical-align: middle;
			/* Whole words: a name never breaks mid-word (`wrap="wrap"` allows it). */
			overflow-wrap: normal;
		}
		.au-table :global(:is(tbody, tfoot) > tr > :is(th, td)) {
			padding-block: var(--au-table-air);
		}
		/* These bring their own height: a control has its air from the row, a
		   name that leads somewhere fills the cell and carries the padding. */
		.au-table :global(:is(tbody, tfoot) > tr > :is([data-control-scope="row"], [data-leads])),
		.au-table :global(:is(tbody, tfoot) > tr > :is(th, td):has(> [data-control-scope="row"], > :not([data-slot="table"], table) > [data-control-scope="row"])) {
			padding-block: 0;
		}
		.au-table :global(:is(th, td):first-child) {
			padding-inline-start: var(--au-table-edge);
		}
		.au-table :global(:is(th, td):last-child) {
			padding-inline-end: var(--au-table-edge);
		}
		.au-table :global(:is(tbody, thead) :is(th, td)::after) {
			content: "";
			position: absolute;
			inset-inline: 0;
			inset-block-end: 0;
			block-size: 1px;
			background: var(--au-table-rule);
			pointer-events: none;
		}
		.au-table :global(:is(tbody, thead) :is(th, td):first-child::after) {
			inset-inline-start: var(--au-table-edge);
		}
		.au-table :global(:is(tbody, thead) :is(th, td):last-child::after) {
			inset-inline-end: var(--au-table-edge);
		}
		.au-table :global(tbody:last-of-type > tr:last-child > :is(th, td)::after) {
			display: none;
		}
		.au-table :global(tbody tr),
		.au-table :global(tfoot tr) {
			block-size: var(--au-table-row-height);
		}
		.au-table :global([data-align="end"]) {
			text-align: end;
		}
		.au-table :global([data-align="center"]) {
			text-align: center;
		}
		.au-table :global([data-numeric]) {
			font-variant-numeric: tabular-nums;
		}
		.au-table :global(:is(td, th)[data-wrap="nowrap"]),
		.au-table :global(:is(td, th)[data-numeric]:not([data-wrap])) {
			white-space: nowrap;
		}
		.au-table :global(:is(td, th)[data-wrap="wrap"]) {
			overflow-wrap: break-word;
		}
		.au-table :global([data-slot="table-cell-text"]) {
			display: block;
			max-inline-size: var(--au-table-truncate-width, 16rem);
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		/* Cut in the middle: the text gives way, its end stays behind the
		   ellipsis. A code reads from left to right in every script; inline, so
		   the column's alignment holds. The tail is drawn, not read out. */
		.au-table :global([data-slot="table-cell-text"][data-cut="middle"]) {
			display: inline-flex;
			direction: ltr;
			unicode-bidi: isolate;
			vertical-align: bottom;
		}
		.au-table :global([data-cut="middle"] > span) {
			flex: 0 1 auto;
			min-inline-size: 0;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.au-table :global([data-cut="middle"][data-tail]::after) {
			content: attr(data-tail);
			content: attr(data-tail) / "";
			flex: none;
			font-family: var(--au-table-tail-family, inherit);
			font-size: var(--au-table-tail-size, inherit);
			font-style: var(--au-table-tail-style, inherit);
			font-weight: var(--au-table-tail-weight, inherit);
			white-space: pre;
		}
		/* A pinned name is plain text until the table would scroll: then its
		   column takes a share of the box at most, paddings and edge included,
		   and past it a second line, then an ellipsis. */
		.au-table :global([data-slot="table-pin-text"]) {
			display: contents;
		}
		[data-slot="table-scroll"] {
			--au-table-pin-text: calc(var(--au-table-pin-max, var(--au-table-box, 100vw) * 0.45) - var(--au-table-edge) - var(--au-table-gutter) - 1px);
		}
		.au-table :global([data-pin-cap] > * > table > * > tr > [data-pin] [data-slot="table-pin-text"]) {
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
			line-clamp: 2;
			inline-size: max-content;
			max-inline-size: var(--au-table-pin-text);
			/* What the column asks for is capped; the room it gets is used. */
			min-inline-size: 100%;
			overflow: hidden;
			overflow-wrap: break-word;
			white-space: normal;
		}
		.au-table :global([data-pin-cap] > * > table > * > tr > [data-pin][data-wrap="wrap"] [data-slot="table-pin-text"]) {
			display: block;
			overflow: visible;
		}
		.au-table :global([data-pin-cap] > * > table > * > tr > [data-pin][data-wrap="nowrap"] [data-slot="table-pin-text"]) {
			display: block;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		.au-table :global([data-pin-cap] > * > table > * > tr > [data-pin] [data-slot="table-cell-text"]) {
			max-inline-size: min(var(--au-table-truncate-width, 16rem), var(--au-table-pin-text));
		}
		.au-table :global([data-slot="table-empty-value"]) {
			color: var(--au-ink-4);
		}

		/* The column head: sentence case, 12 px at 600, one line. */
		.au-table :global(thead th) {
			block-size: var(--au-table-head-height);
			background: var(--au-table-head-ground, var(--au-table-ground));
			color: var(--ink-500);
			font-size: var(--text-meta);
			font-weight: 600;
			line-height: 1rem;
			white-space: nowrap;
		}
		/* On a card's own surface a head that never sticks hides nothing, and an
		   opaque one would cover the ring at the card's edge. A pinned head has
		   cells under it and keeps the opaque ground of every pin (below), and
		   so does the head of a table inside a sticky one: it sticks with it. */
		.au-table[data-variant="plain"]:not([data-sticky-head], [data-scroll="own"]):global(:not(.au-table:is([data-sticky-head], [data-scroll="own"]) *)) {
			--au-table-head-ground: transparent;
		}
		.au-table[data-variant="surface"] :global(thead tr:first-child > th:first-child) {
			border-start-start-radius: var(--radius-surface);
		}
		.au-table[data-variant="surface"] :global(thead tr:first-child > th:last-child) {
			border-start-end-radius: var(--radius-surface);
		}
		.au-table :global(thead th[aria-sort]) {
			color: var(--ink-900);
		}
		/* The caps treatment, for the head-type comparison (`data-head-type`). */
		.au-table:global([data-head-type="caps"]) :global(thead th) {
			font-size: 0.6875rem;
			letter-spacing: 0.04em;
			text-transform: uppercase;
		}
		.au-table :global([data-slot="table-head-trailing"]) {
			display: inline-flex;
			margin-inline-start: 0.25rem;
			vertical-align: middle;
		}
		.au-table :global([data-slot="table-sort"]) {
			position: relative;
			display: inline-flex;
			align-items: center;
			gap: 0.25rem;
			block-size: var(--au-table-head-height);
			margin-inline: -0.375rem;
			padding-inline: 0.375rem;
			border-radius: var(--radius-inner);
			color: inherit;
			font: inherit;
			text-align: inherit;
		}
		.au-table :global([data-slot="table-sort"]::after) {
			content: "";
			position: absolute;
			inset: -0.125rem 0;
		}
		/* An end-aligned column carries its arrow before the label, so the
		   label keeps the digits' edge in every sort state. */
		.au-table :global([data-align="end"] [data-slot="table-sort"]) {
			flex-direction: row-reverse;
		}
		.au-table :global([data-slot="table-sort-icon"]) {
			display: inline-grid;
			flex: none;
			inline-size: 0.875rem;
			opacity: 0;
		}
		.au-table :global([data-slot="table-sort-icon"] svg) {
			inline-size: 0.875rem;
			block-size: 0.875rem;
		}
		.au-table :global([data-slot="table-sort"][data-sorted] [data-slot="table-sort-icon"]) {
			opacity: 1;
		}
		.au-table :global([data-slot="table-sort"]:focus-visible) {
			outline: 2px solid var(--ring);
			outline-offset: -2px;
		}
		.au-table :global([data-slot="table-sort"]:focus-visible [data-slot="table-sort-icon"]) {
			opacity: 0.55;
		}
		.au-table :global([data-slot="table-sort"][data-sorted]:focus-visible [data-slot="table-sort-icon"]) {
			opacity: 1;
		}

		/* The row header: the row's name, and its link or action. */
		.au-table :global(tbody th[scope="row"]) {
			color: var(--ink-900);
			font-weight: 500;
		}
		.au-table :global([data-slot="table-row-action"]) {
			display: flex;
			align-items: center;
			min-block-size: var(--au-table-row-height);
			margin-inline: calc(-1 * var(--au-table-gutter));
			padding-block: var(--au-table-air);
			padding-inline: var(--au-table-gutter);
			color: inherit;
			font: inherit;
			text-align: start;
			text-decoration: none;
			outline: none;
		}
		/* A button is as wide as its text unless told; it fills the cell like a link. */
		.au-table :global(button[data-slot="table-row-action"]) {
			inline-size: calc(100% + 2 * var(--au-table-gutter));
		}
		.au-table :global(th:first-child > button[data-slot="table-row-action"]) {
			inline-size: calc(100% + var(--au-table-edge) + var(--au-table-gutter));
		}
		.au-table :global(th:first-child > [data-slot="table-row-action"]) {
			margin-inline-start: calc(-1 * var(--au-table-edge));
			padding-inline-start: var(--au-table-edge);
		}
		.au-table :global(tbody tr:has([data-slot="table-row-action"]):not([aria-disabled])) {
			cursor: pointer;
		}
		/* The row's link fills every cell of a linked row (a cell is the
		   containing block, so a pinned one keeps its own). In the header it
		   lies behind the name, whose own content keeps the pointer. */
		.au-table :global([data-slot="table-cell-link"]),
		.au-table :global(a[data-slot="table-row-action"]::before) {
			position: absolute;
			inset: 0;
			outline: none;
		}
		.au-table :global(a[data-slot="table-row-action"]) {
			isolation: isolate;
		}
		.au-table :global(a[data-slot="table-row-action"]::before) {
			content: "";
			z-index: -1;
		}
		.au-table :global(tbody tr > td[data-keeps-click]) {
			cursor: auto;
		}
		/* A cell's own controls stand above the link by their place in the
		   markup, with no layer of their own that could rise over a pinned
		   column. No specificity: a control positioned otherwise stays so. */
		:global(:where(.table-cell-link ~ *, .table-cell-link ~ * *):where(a[href], button, input, select, textarea, label, summary, [title], [tabindex], [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role^="radio"], [contenteditable="true"])) {
			position: relative;
		}
		/* Keyboard focus rings the whole row, not the link. Painted by the cells
		   (an outline on a row does not paint in WebKit): top and bottom on
		   each, the sides on the first and the last. The row says so in a
		   variable, and its cells draw nothing while it is unset: a cell as the
		   target behind the row's `:has()` makes the browser restyle the cells of
		   every row when one row comes or goes. */
		.au-table :global(tr) {
			--_row-ring: initial;
			--_row-band: initial;
		}
		.au-table :global(tbody tr:has([data-slot="table-row-action"]:focus-visible)) {
			--_row-ring: var(--ring);
		}
		.au-table :global(tbody tr > [data-row-cell]) {
			--au-table-focus-start: 0 0;
			--au-table-focus-end: 0 0;
			background-image: var(--_row-band);
			box-shadow:
				inset 0 2px var(--_row-ring),
				inset 0 -2px var(--_row-ring),
				inset var(--au-table-focus-start) var(--_row-ring),
				inset var(--au-table-focus-end) var(--_row-ring);
		}
		.au-table :global(tbody tr > [data-row-cell]:first-child) {
			--au-table-focus-start: 2px 0;
		}
		.au-table :global(tbody tr > [data-row-cell]:last-child) {
			--au-table-focus-end: -2px 0;
		}
		:global([dir="rtl"]) .au-table :global(tbody tr > [data-row-cell]:first-child),
		.au-table:global([dir="rtl"]) :global(tbody tr > [data-row-cell]:first-child) {
			--au-table-focus-start: -2px 0;
		}
		:global([dir="rtl"]) .au-table :global(tbody tr > [data-row-cell]:last-child),
		.au-table:global([dir="rtl"]) :global(tbody tr > [data-row-cell]:last-child) {
			--au-table-focus-end: 2px 0;
		}

		/* Row states. Grounds are opaque, so a pinned cell hides what scrolls under it. */
		.au-table :global([data-pin]) {
			position: sticky;
			z-index: 1;
			background-color: var(--au-table-ground);
		}
		.au-table :global([data-pin="start"]) {
			inset-inline-start: 0;
			border-inline-end: 1px solid transparent;
		}
		.au-table :global([data-pin="end"]) {
			inset-inline-end: 0;
			border-inline-start: 1px solid transparent;
		}
		/* The rules, the sum line and the head's fade run on across that edge:
		   a pseudo-element ends at the padding box, one pixel short of it.
		   The attribute twice: it has to outweigh the fade's own insets. */
		.au-table :global([data-pin][data-pin="start"]:not(:last-child)::before),
		.au-table :global([data-pin][data-pin="start"]:not(:last-child)::after) {
			inset-inline-end: -1px;
		}
		.au-table :global([data-pin][data-pin="end"]:not(:first-child)::before),
		.au-table :global([data-pin][data-pin="end"]:not(:first-child)::after) {
			inset-inline-start: -1px;
		}
		.au-table[data-overflow-start] :global([data-pin="start"]) {
			border-inline-end-color: var(--au-table-sum-rule);
		}
		.au-table[data-overflow-end] :global([data-pin="end"]) {
			border-inline-start-color: var(--au-table-sum-rule);
		}
		/* A tone's tint lies over the cell's ground, so a pinned cell stays
		   opaque under it and the row reads as one band. */
		.au-table :global(tr[data-tone]:not([data-current])) {
			--au-table-row-tint: var(--au-neutral-tint);
		}
		.au-table :global(tr[data-tone="success"]:not([data-current])) {
			--au-table-row-tint: var(--au-success-tint);
		}
		.au-table :global(tr[data-tone="warn"]:not([data-current])) {
			--au-table-row-tint: var(--au-warn-tint);
		}
		.au-table :global(tr[data-tone="critical"]:not([data-current])) {
			--au-table-row-tint: var(--au-critical-tint);
			/* In Dark the band over this tint takes a critical label to 4.3:1; the tint's own hover ground holds it. */
			--au-table-row-hover: light-dark(var(--au-state-hover), var(--au-critical-tint-hover));
		}
		.au-table :global(tr[data-tone="info"]:not([data-current])) {
			--au-table-row-tint: var(--au-info-tint);
		}
		.au-table :global(tr[data-tone]:not([data-current]) > :is(th, td)) {
			background-image: linear-gradient(var(--au-table-row-tint), var(--au-table-row-tint));
		}
		.au-table :global(tr[data-tone]:not([data-current]) > [data-row-cell]) {
			background-image: var(--_row-band, linear-gradient(var(--au-table-row-tint), var(--au-table-row-tint)));
		}
		.au-table :global(tbody tr[data-current] > :is(th, td)) {
			background-color: var(--au-current-fill);
		}
		.au-table :global(tbody tr[aria-disabled] > :is(th, td)) {
			color: var(--ink-500);
		}
		.au-table :global(tbody tr[data-summary] > :is(th, td)) {
			color: var(--ink-900);
			font-weight: 600;
		}
		@media (hover: hover) and (pointer: fine) {
			/* The band promises that a press does something (`rowHover` asks for it
			   on every row); a row that is one cell across, a form say, has none.
			   The row hands the band to its cells in a variable, like the ring above. */
			.au-table :global(tbody tr:where([data-slot="table-row"]):where([data-hover], :has(> [data-leads], > * > :is([type="checkbox"]:not([role="switch"]), [type="radio"], [role="checkbox"], [role^="radio"]), > * > :not([data-slot="table"], table) > :is([type="checkbox"]:not([role="switch"]), [type="radio"], [role="checkbox"], [role^="radio"]), > * > :not([data-slot="table"], table) > :not([data-slot="table"], table) > :is([type="checkbox"]:not([role="switch"]), [type="radio"], [role="checkbox"], [role^="radio"]))):where(:not(:has(> [colspan]:only-child))):not([aria-disabled]):hover) {
				--_row-band:
					linear-gradient(var(--au-table-row-hover, var(--au-state-hover)), var(--au-table-row-hover, var(--au-state-hover))),
					linear-gradient(var(--au-table-row-tint, transparent), var(--au-table-row-tint, transparent));
			}
			.au-table :global(tbody tr[data-current]:not([aria-disabled]):hover > :is(th, td)) {
				background-color: var(--au-current-fill);
			}
			.au-table :global([data-slot="table-sort"]:hover) {
				color: var(--ink-900);
			}
			.au-table :global([data-slot="table-sort"]:not([data-sorted]):hover [data-slot="table-sort-icon"]) {
				opacity: 0.55;
			}
		}
		@media (pointer: coarse) {
			/* The touch height belongs to what can be pressed. A row token above the
			   touch height, an app's own say, holds for what only reads too. */
			.au-table {
				--au-table-read-own: min(var(--au-row-h), max(var(--au-row-read-h, var(--au-row-h)), calc((var(--au-row-h) - var(--au-hit-min)) * 99)));
				--au-table-head-height: round(max(2rem, min(var(--au-row-h), var(--au-table-read-h, calc(var(--au-table-read-own) - 0.25rem)))), 1px);
			}
			/* The table says it, never the rows one by one (`row-use.ts`): a `:has()`
			   over the rows would be asked again with every change in them. */
			.au-table[data-row-use="read"]:not([data-kiosk]) {
				--au-table-row-height: round(var(--au-table-read-h, var(--au-table-read-own)), 1px);
				--au-table-air: var(--au-table-pad-block, min(0.5rem, calc((var(--au-table-read-h, var(--au-table-read-own)) - 1.5rem) / 2)));
			}
			/* A head that sorts, or holds a control, is as tall as a row in each of
			   its lines, so its buttons are 44 px targets. */
			.au-table :global(thead:has(a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="combobox"], [data-press])) {
				--au-table-head-height: round(var(--au-row-h), 1px);
			}
			.au-table :global([data-slot="table-sort"]) {
				min-inline-size: var(--au-hit-min);
			}
			.au-table :global([data-slot="table-sort"]::after) {
				inset: -0.25rem 0;
			}
			/* Nothing can be hovered: every sortable head shows a faint arrow. */
			.au-table :global([data-slot="table-sort"]:not([data-sorted]) [data-slot="table-sort-icon"]) {
				opacity: 0.4;
			}
			.au-table :global([data-slot="table-row-action"]) {
				min-inline-size: var(--au-hit-min);
			}
		}

		/* Group heading row, totals footer and its sum line. */
		.au-table :global([data-slot="table-group"] > th) {
			color: var(--ink-700);
			font-size: var(--text-meta);
			font-weight: 600;
		}
		.au-table :global(tfoot :is(th, td)) {
			color: var(--ink-900);
			font-weight: 600;
		}
		.au-table :global(tfoot tr:first-child > :is(th, td)::before) {
			content: "";
			position: absolute;
			inset-inline: 0;
			inset-block-start: 0;
			block-size: 1px;
			background: var(--au-table-sum-rule);
		}
		.au-table :global(tfoot tr:first-child > :is(th, td):first-child::before) {
			inset-inline-start: var(--au-table-edge);
		}
		.au-table :global(tfoot tr:first-child > :is(th, td):last-child::before) {
			inset-inline-end: var(--au-table-edge);
		}

		/* The caption: what the table is, or a note under it. */
		.au-table :global(caption) {
			padding-block: 0.75rem 0.5rem;
			padding-inline: var(--au-table-edge);
			font-size: var(--text-lead);
			font-weight: 600;
			text-align: start;
		}
		.au-table :global(caption[data-side="bottom"]) {
			caption-side: bottom;
			padding-block: 0.5rem 0.75rem;
			color: var(--ink-500);
			font-size: var(--text-meta);
			font-weight: 400;
		}

		/* Sticky head: to the page while the table fits, else to the table's own top. */
		.au-table:is([data-sticky-head], [data-scroll="own"]) :global(thead th) {
			position: sticky;
			z-index: 2;
			inset-block-start: var(--au-table-sticky-top, 0px);
		}
		.au-table:is([data-scroll="own"], [data-scroll="viewport"]) :global(thead th) {
			inset-block-start: 0;
		}
		.au-table:is([data-scroll="own"], [data-scroll="viewport"]) :global(tfoot :is(th, td)) {
			position: sticky;
			z-index: 2;
			inset-block-end: 0;
			background: var(--au-table-ground);
		}
		/* Over the other cells of its own sticky row, which scroll beneath it. */
		.au-table :global(thead th[data-pin]),
		.au-table:is([data-scroll="own"], [data-scroll="viewport"]) :global(tfoot [data-pin]) {
			z-index: 3;
		}
		/* Stuck, the head is pinned chrome: opaque ground, square corners (the
		   surface's rounded head would open two notches the rows show
		   through), no rule, and the rows fade into the ground over
		   --au-pinned-fade (the pinned-fade ramp) while they run beneath. */
		.au-table[data-head-stuck][data-variant] :global(thead tr:first-child > th:is(:first-child, :last-child)) {
			border-start-start-radius: 0;
			border-start-end-radius: 0;
		}
		.au-table[data-head-stuck] :global(thead th::after) {
			background: transparent;
		}
		.au-table:is([data-sticky-head], [data-scroll="own"]) :global(thead tr:last-child > th::before) {
			content: "";
			position: absolute;
			inset-inline: 0;
			inset-block-start: 100%;
			/* `data-aurora-pinned="line"`: no fade, and the line is the one row that is left. */
			block-size: max(1px, var(--au-pinned-fade, 24px));
			pointer-events: none;
			opacity: 0;
			background: linear-gradient(var(--au-pinned-edge, transparent) 0 0) top / 100% max(0px, 1px - var(--au-pinned-fade, 24px) * 99) no-repeat, linear-gradient(
				to bottom,
				var(--au-table-ground) 0%,
				color-mix(in oklab, var(--au-table-ground) 82%, transparent) 22%,
				color-mix(in oklab, var(--au-table-ground) 55%, transparent) 46%,
				color-mix(in oklab, var(--au-table-ground) 24%, transparent) 72%,
				transparent 100%
			);
			transition: opacity var(--dur-base) var(--ease-out);
		}
		.au-table[data-head-stuck] :global(thead tr:last-child > th::before) {
			opacity: 1;
		}

		/* Skeleton rows, empty row, failure row. */
		.au-table :global([data-slot="table-skeleton-bar"]) {
			display: inline-block;
			block-size: 0.625rem;
			border-radius: 999px;
			background: var(--skeleton);
			vertical-align: middle;
		}
		.au-table :global([data-slot="table-empty"] > td) {
			block-size: calc(var(--au-table-row-height) * 3);
			color: var(--ink-500);
			text-align: center;
		}
		.au-table :global([data-slot="table-error-row"] > td) {
			padding-block: 0.75rem;
		}
		[data-slot="table-notice"] {
			padding: 0.75rem var(--au-table-edge) 0.25rem;
		}

		/* The scroll fade, on a side that holds no pinned column: a mask on the
		   scroller, so the rows fade with their own grounds (a current row's
		   tint, the hover band) instead of under a band of the table's ground. */
		.au-table[data-overflow-start]:not(:has(:global([data-pin="start"]))) .table-scroll {
			--au-table-fade-start: 1.5rem;
		}
		.au-table[data-overflow-end]:not(:has(:global([data-pin="end"]))) .table-scroll {
			--au-table-fade-end: 1.5rem;
		}
		.au-table:is([data-overflow-start], [data-overflow-end]) [data-slot="table-scroll"] {
			mask-image: linear-gradient(
				to var(--au-table-fade-to, right),
				transparent,
				#000 var(--au-table-fade-start, 0px),
				#000 calc(100% - var(--au-table-fade-end, 0px)),
				transparent
			);
		}
		:global([dir="rtl"]) [data-slot="table-scroll"] {
			--au-table-fade-to: left;
		}

		/* The busy line of `pending`: still under reduced motion. */
		[data-slot="table-busy"] {
			position: absolute;
			z-index: 3;
			inset-block-start: 0;
			inset-inline: var(--radius-surface);
			block-size: 2px;
			overflow: clip;
			/* Ink, not the brand: it says the rows are busy, not which is current. */
			background: color-mix(in oklab, var(--ink-500) 20%, transparent);
		}
		[data-slot="table-busy"] > span {
			display: block;
			inline-size: 40%;
			block-size: 100%;
			background: var(--ink-500);
		}
		@media (prefers-reduced-motion: no-preference) {
			[data-slot="table-busy"] > span {
				animation: au-table-busy calc(var(--dur-overlay) * 4) linear infinite;
			}
			/* Its own sweep: from the start edge, now on the right, across the whole width. */
			:global([dir="rtl"]) [data-slot="table-busy"] > span {
				animation-name: au-table-busy-rtl;
			}
		}
		@keyframes au-table-busy {
			from {
				translate: -100% 0;
			}
			to {
				translate: 250% 0;
			}
		}
		@keyframes au-table-busy-rtl {
			from {
				translate: 100% 0;
			}
			to {
				translate: -250% 0;
			}
		}
	}

	@layer aurora-states {
		@media (forced-colors: active) {
			/* No fade on system colours: the stuck head has an edge. */
			.au-table[data-head-stuck] :global(thead tr:last-child > th::before) {
				background: none;
				border-block-start: 1px solid CanvasText;
			}
			.au-table :global([data-slot="table-row-action"]:focus-visible) {
				outline: 2px solid CanvasText;
				outline-offset: -2px;
			}
			.au-table :global(tbody tr[data-current] > :is(th, td)) {
				forced-color-adjust: none;
				background-color: Highlight;
				color: HighlightText;
			}
		}
	}
</style>
