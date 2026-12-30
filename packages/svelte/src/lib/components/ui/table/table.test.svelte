<script lang="ts">
	/**
	 * Test host of the Table family: a staff table with a sortable name and
	 * hours column, rows with a link or an action, and a totals footer.
	 */
	import * as Table from "./index.js";
	import type { Density } from "../density/index.js";
	import type { TableRowHeaderProps } from "./index.js";
	import type {
		TableBodyState,
		TableFooterScope,
		TableJustify,
		TableRowHover,
		TableRowTone,
		TableRowUse,
		TableSort,
		TableVariant,
		TableWrap,
	} from "./types.js";

	type Key = "name" | "hours";

	let {
		sort = $bindable(null),
		onSortChange,
		refuse = false,
		density,
		pending = false,
		error,
		onRetry,
		state = "ready",
		rows = [
			{ id: "a", name: "Ada Brook", hours: "12:30" },
			{ id: "b", name: "Ben Ito", hours: "7:15" },
		],
		href,
		linkProps,
		onAction,
		disabled = false,
		scope,
		cellAlign,
		opensRow,
		customHead = false,
		variant,
		justify,
		rowHover,
		rowUse,
		innerControl = true,
		onCellClick,
		moreRows,
		tone,
		onRowClick,
		nameWrap,
	}: {
		variant?: TableVariant;
		justify?: TableJustify;
		rowHover?: TableRowHover;
		rowUse?: TableRowUse;
		innerControl?: boolean;
		onCellClick?: () => void;
		/** The state of a second body. */
		moreRows?: "loading" | "ready";
		tone?: TableRowTone;
		onRowClick?: () => void;
		nameWrap?: TableWrap;
		sort?: TableSort<Key>;
		onSortChange?: (sort: TableSort<Key>) => void;
		refuse?: boolean;
		density?: Density;
		pending?: boolean;
		error?: string | true;
		onRetry?: () => void;
		state?: TableBodyState;
		rows?: { id: string; name: string; hours: string | null }[];
		href?: string;
		linkProps?: TableRowHeaderProps["linkProps"];
		onAction?: () => void;
		disabled?: boolean;
		scope?: TableFooterScope;
		cellAlign?: "start" | "center" | "end";
		opensRow?: boolean;
		customHead?: boolean;
	} = $props();
</script>

{#snippet parts()}
	<Table.Caption>Staff this week</Table.Caption>
	<Table.Header>
		<Table.Row>
			{#if customHead}
				<Table.Head label="Name" column="name" sortable pin="start"
					><span aria-hidden="true">N</span></Table.Head
				>
			{:else}
				<Table.Head label="Name" column="name" sortable pin="start" />
			{/if}
			<Table.Head label="Hours" column="hours" numeric sortable sortFirst="desc" />
			<Table.Head label="Actions" />
		</Table.Row>
	</Table.Header>
	<Table.Body {state}>
		{#each rows as row (row.id)}
			<Table.Row {disabled} {tone} onclick={onRowClick} data-testid="row-{row.id}">
				<Table.RowHeader column="name" wrap={nameWrap} {href} {linkProps} {onAction}>{row.name}</Table.RowHeader>
				{#if row.hours !== null}
					<Table.Cell column="hours" align={cellAlign} data-testid="hours-{row.id}"
						>{row.hours}</Table.Cell
					>
				{:else}
					<Table.Cell column="hours" align={cellAlign} data-testid="hours-{row.id}" />
				{/if}
				<Table.Cell {opensRow} onclick={onCellClick} data-testid="actions-{row.id}">
					{#if innerControl}<button type="button" data-testid="inner-{row.id}">Edit</button>{/if}
				</Table.Cell>
			</Table.Row>
		{/each}
	</Table.Body>
	{#if moreRows}
		<Table.Body state={moreRows}>
			<Table.Row><Table.RowHeader>More</Table.RowHeader></Table.Row>
		</Table.Body>
	{/if}
	{#if scope}
		<Table.Footer {scope}>
			<Table.Row>
				<Table.RowHeader />
				<Table.Cell column="hours">19:45</Table.Cell>
				<Table.Cell />
			</Table.Row>
		</Table.Footer>
	{/if}
{/snippet}

{#if refuse}
	<Table.Root
		aria-label="Staff"
		bind:sort={() => sort, () => {}}
		{onSortChange}
		{density}
		{variant}
		{justify}
		{rowHover}
		{rowUse}
		{pending}
		{error}
		{onRetry}
		data-testid="table">{@render parts()}</Table.Root
	>
{:else}
	<Table.Root
		aria-label="Staff"
		bind:sort
		{onSortChange}
		{density}
		{variant}
		{justify}
		{rowHover}
		{rowUse}
		{pending}
		{error}
		{onRetry}
		data-testid="table">{@render parts()}</Table.Root
	>
{/if}
