<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor } from "storybook/test";
	import * as Table from "@aurora/svelte/table";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { Button } from "@aurora/svelte/button";
	import { Checkbox } from "@aurora/svelte/checkbox";
	import { Switch } from "@aurora/svelte/switch";
	import { CONTROL_ROW_SCOPE } from "@aurora/svelte/density";
	import type { Density } from "@aurora/svelte/density";
	import type { TableBodyState, TableRowHover, TableRowTone, TableRowUse, TableSort, TableVariant } from "@aurora/svelte/table";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { INVOICES, LEDGER, QUARTERS, STAFF, clock, figure, type StaffRow } from "$kit/fixtures/table";

	const kit: KitParameters = {
		importLine: 'import * as Table from "@aurora/svelte/table";',
		status: "unverified",
		purpose:
			"A native table on the ledger look: figures on one ruler, one row height per table, hairlines from text inset to text inset, and a surface edge that survives every state.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/table/Table.svelte",
		anatomy: [
			{ n: 1, label: "Surface", selector: '[data-slot="table"]' },
			{ n: 2, label: "Caption", selector: '[data-slot="table-caption"]' },
			{ n: 3, label: "Column head", selector: '[data-slot="table-head"]' },
			{ n: 4, label: "Sort button", selector: '[data-slot="table-sort"]' },
			{ n: 5, label: "Row header", selector: '[data-slot="table-row-header"]' },
			{ n: 6, label: "Cell", selector: '[data-slot="table-cell"]' },
			{ n: 7, label: "Totals", selector: '[data-slot="table-footer"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Moves through the sort buttons, then each row's link or action, then the controls of the rows. A table wider than its box adds its scroll region as one stop.", provenBy: "Keyboard" },
			{ keys: "Enter / Space on a sort button", effect: "Sorts by the column; again, the other direction. The status announces the sort.", provenBy: "Keyboard" },
			{ keys: "Enter on a row's link or action", effect: "Opens the row. A click anywhere on the row does the same, unless it lands on a control of its own. A row with an href is a link in every cell: a middle click opens it in a new tab.", provenBy: "Keyboard" },
			{ keys: "← → ↑ ↓ in the scroll region", effect: "Scroll the table sideways and, with a height of its own, up and down.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "comfortable", classes: "rows 2.5rem, head 2.25rem; under a coarse pointer 2.75rem, but for the rows of a table that says it only reads and a head without a control; 0.5rem more than the control in rows that hold one (2rem with a mouse, so the row stays as high; 3.25rem under a coarse pointer)", guard: "table.test.ts" },
			{ size: "compact", classes: "rows 2rem, 2.5rem while the rows hold a control (2rem, 4px clear)", guard: "table.test.ts" },
			{ size: "touch", classes: "rows 3rem, 3.25rem while the rows hold a control", guard: "table.test.ts" },
			{ size: "kiosk", classes: "rows 4rem, body text 1.25rem", guard: "table.test.ts" },
		],
		tokens: [
			"--au-row-h",
			"--au-row-read-h",
			"--au-current-fill",
			"--au-state-hover",
			"--au-edge-hairline",
			"--au-table-sticky-top",
			"--au-table-sticky-bottom",
			"--au-table-max-height",
			"--au-table-max-width",
			"--au-table-control-h",
			"--au-table-control-gap",
			"--au-table-read-h",
			"--au-table-inset",
			"--au-table-pad",
			"--au-table-pad-block",
			"--au-table-pin-max",
		],
		related: ["Components/Data display/EntityList", "Components/Data display/FactsTable"],
		guards: ["packages/svelte/src/lib/components/ui/table/table.test.ts"],
		knownIssues: [],
		history: [],
	};

	const { Story } = defineMeta({
		title: "Components/Data display/Table",
		component: Table.Root,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			variant: { control: "inline-radio", options: ["surface", "plain"] },
			density: { control: "inline-radio", options: ["comfortable", "compact", "touch", "kiosk"] },
			stickyHead: { control: "boolean" },
			rowHover: { control: "inline-radio", options: ["auto", "always"] },
			rowUse: { control: "inline-radio", options: ["press", "read"] },
			pending: { control: "boolean" },
		},
		args: { rowHover: "auto", rowUse: "press", variant: "surface", density: "comfortable", stickyHead: false, pending: false },
	});

	type StaffOptions = {
		label?: string;
		rows?: StaffRow[];
		variant?: TableVariant;
		density?: Density;
		state?: TableBodyState;
		pending?: boolean;
		error?: string | true;
		stickyHead?: boolean;
		rowHover?: TableRowHover;
		rowUse?: TableRowUse;
		actions?: boolean;
		pin?: boolean;
		current?: string;
		disabled?: string;
		sort?: TableSort;
		onAction?: (row: StaffRow) => void;
		style?: string;
		class?: string;
		dir?: "rtl";
	};
</script>

<script lang="ts">
	let sort = $state<TableSort>({ key: "name", direction: "asc" });
	const byName = (a: StaffRow, b: StaffRow) => a.name.localeCompare(b.name);
	function sorted(rows: StaffRow[], s: TableSort): StaffRow[] {
		if (!s) return rows;
		const out = [...rows].sort(s.key === "minutes" ? (a, b) => a.minutes - b.minutes : byName);
		return s.direction === "desc" ? out.reverse() : out;
	}
	let opened = $state("");
</script>

<!-- The staff table every story draws, set by its options. Without an action it only reads, and says so. -->
{#snippet staff(o: StaffOptions)}
	<Table.Root
		aria-label={o.label ?? "Staff this week"}
		variant={o.variant}
		density={o.density}
		pending={o.pending}
		error={o.error}
		onRetry={o.error ? () => {} : undefined}
		stickyHead={o.stickyHead}
		rowHover={o.rowHover}
		rowUse={o.rowUse ?? (o.actions || o.onAction ? undefined : "read")}
		bind:sort
		style={o.style}
		class={o.class}
		dir={o.dir}
	>
		<Table.Header>
			<Table.Row>
				<Table.Head label="Name" column="name" sortable pin={o.pin ? "start" : undefined} />
				<Table.Head label="Role" column="role" />
				<Table.Head label="Area" column="area" />
				<Table.Head label="Status" column="status" />
				<Table.Head label="Hours" column="minutes" numeric sortable sortFirst="desc" />
				{#if o.actions}<Table.Head label="Actions" class={CONTROL_ROW_SCOPE.class} {...CONTROL_ROW_SCOPE.attrs} />{/if}
			</Table.Row>
		</Table.Header>
		<Table.Body state={o.state}>
			{#each sorted(o.rows ?? STAFF.slice(0, 5), o.sort === undefined ? sort : o.sort) as row (row.id)}
				<Table.Row current={row.id === o.current} disabled={row.id === o.disabled}>
					<Table.RowHeader column="name" onAction={o.onAction ? () => o.onAction?.(row) : undefined}>{row.name}</Table.RowHeader>
					<Table.Cell column="role">{row.role}</Table.Cell>
					<Table.Cell column="area">{row.area}</Table.Cell>
					<Table.Cell column="status"><StatusPill tone={row.status.tone} size="sm">{row.status.label}</StatusPill></Table.Cell>
					<Table.Cell column="minutes">{clock(row.minutes)}</Table.Cell>
					{#if o.actions}
						<Table.Cell class={CONTROL_ROW_SCOPE.class} {...CONTROL_ROW_SCOPE.attrs}>
							<Button variant="secondary">Edit</Button>
						</Table.Cell>
					{/if}
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

<!-- The ledger: month groups, a subtotal, the empty value and the total. -->
{#snippet ledger(o: { dir?: "rtl"; label?: string })}
	{@const months = ["March", "April"]}
	<Table.Root aria-label={o.label ?? "Ledger"} rowUse="read" dir={o.dir}>
		<Table.Caption>Ledger, spring</Table.Caption>
		<Table.Header>
			<Table.Row>
				<Table.Head label="Date" column="date" numeric align="start" />
				<Table.Head label="Entry" column="text" />
				<Table.Head label="Amount" column="cents" numeric />
			</Table.Row>
		</Table.Header>
		{#each months as month (month)}
			{@const rows = LEDGER.filter((r) => r.month === month)}
			<Table.Body label={month}>
				{#each rows as row (row.id)}
					<Table.Row>
						<Table.Cell column="date">{row.date}</Table.Cell>
						<Table.RowHeader column="text">{row.text}</Table.RowHeader>
						{#if row.cents === null}
							<Table.Cell column="cents" />
						{:else}
							<Table.Cell column="cents" class={row.cents === 0 ? "text-ink-500" : undefined}>{figure(row.cents, { locale: "en-US" })}</Table.Cell>
						{/if}
					</Table.Row>
				{/each}
				<Table.Row summary>
					<Table.Cell column="date" />
					<Table.RowHeader column="text">{month} subtotal</Table.RowHeader>
					<Table.Cell column="cents">{figure(rows.reduce((a, r) => a + (r.cents ?? 0), 0), { locale: "en-US" })}</Table.Cell>
				</Table.Row>
			</Table.Body>
		{/each}
		<Table.Footer>
			<Table.Row>
				<Table.Cell />
				<Table.RowHeader />
				<Table.Cell column="cents">{figure(LEDGER.reduce((a, r) => a + (r.cents ?? 0), 0), { locale: "en-US" })}</Table.Cell>
			</Table.Row>
		</Table.Footer>
	</Table.Root>
{/snippet}

<!-- A week of hours: a pinned name, more days than fit, and the totals. -->
{#snippet hours(o: { label: string; style?: string; dir?: "rtl" })}
	{@const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]}
	{@const rows = STAFF.slice(0, 6)}
	<Table.Root aria-label={o.label} rowUse="read" style={o.style} dir={o.dir}>
		<Table.Header>
			<Table.Row>
				<Table.Head label="Name" column="name" pin="start" wrap="nowrap" />
				{#each days as day (day)}<Table.Head label={day} column={day} numeric />{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as row (row.id)}
				<Table.Row>
					<Table.RowHeader column="name">{row.name.split(" ")[0]}</Table.RowHeader>
					{#each days as day, i (day)}<Table.Cell column={day}>{clock(Math.round(row.minutes / 6) + i * 5)}</Table.Cell>{/each}
				</Table.Row>
			{/each}
		</Table.Body>
		<Table.Footer>
			<Table.Row>
				<Table.RowHeader column="name" />
				{#each days as day, i (day)}<Table.Cell column={day}>{clock(rows.reduce((a, r) => a + Math.round(r.minutes / 6) + i * 5, 0))}</Table.Cell>{/each}
			</Table.Row>
		</Table.Footer>
	</Table.Root>
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		{@render staff({ variant: args.variant, density: args.density, stickyHead: args.stickyHead, rowHover: args.rowHover, rowUse: args.rowUse, pending: args.pending, actions: true })}
	{/snippet}
</Story>

<!-- The room a row gives its control, as three looks. Under a coarse pointer
     every control is 44 px and the row 52, `flush` 44. -->
<Story
	name="Row controls"
	exportName="RowControls"
	argTypes={{ controls: { control: "inline-radio", options: ["small", "clear", "flush"], description: "`small` (default): 32 px controls in 40 px rows. `clear`: 40 px controls in 48 px rows. `flush`: 40 px controls in 40 px rows." }, loading: { control: "boolean", description: "Skeleton rows, at the height the marked head reserves." } } as never}
	args={{ controls: "small", loading: false } as never}
>
	{#snippet template(args)}
		{@const knobs = args as unknown as { controls?: string; loading?: boolean }}
		{@const look = knobs.controls}
		<div class="w-full max-w-3xl">
			{@render staff({
				variant: args.variant,
				density: args.density,
				stickyHead: args.stickyHead,
				pending: args.pending,
				state: knobs.loading ? "loading" : undefined,
				actions: true,
				style: look === "clear" ? "--au-table-control-h: var(--au-control-h-row)" : look === "flush" ? "--au-table-control-h: var(--au-control-h-row); --au-table-control-gap: 0rem" : undefined,
			})}
		</div>
	{/snippet}
</Story>

<Story
	name="Keyboard"
	exportName="Keyboard"
	play={async ({ canvas, userEvent }) => {
		const name = canvas.getByRole("button", { name: "Name" });
		await userEvent.tab();
		await expect(name).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		await expect(name.closest("th")).toHaveAttribute("aria-sort", "descending");
		await userEvent.keyboard(" ");
		await expect(name.closest("th")).toHaveAttribute("aria-sort", "ascending");
		await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Sorted by Name, ascending"));
		await userEvent.tab();
		await userEvent.tab();
		await expect(canvas.getByRole("button", { name: "Ada Brook" })).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		await expect(canvas.getByTestId("opened")).toHaveTextContent("Ada Brook");
		await userEvent.click(canvas.getByText("Kitchen"));
		await expect(canvas.getByTestId("opened")).toHaveTextContent("Ben Ito");
	}}
>
	{#snippet template()}
		<div class="flex max-w-3xl flex-col gap-3">
			{@render staff({ rows: STAFF.slice(0, 3), onAction: (row) => (opened = row.name) })}
			<p class="m-0 text-meta text-ink-500">Opened: <span data-testid="opened">{opened}</span></p>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				{@render staff({ current: "s2", pin: true, style: "--au-table-max-width: 56rem" })}
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-full max-w-2xl">{@render ledger({})}</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Figures end-aligned on one ruler under an end-aligned head; the status as its pill."
			badWhy="Centred figures and a head that does not line up: no column can be compared at a glance."
		>
			{#snippet good()}
				{@render staff({ rows: STAFF.slice(0, 3) })}
			{/snippet}
			{#snippet bad()}
				<table class="w-full text-body text-ink-900">
					<thead><tr><th class="text-center">Name</th><th class="text-center">Hours</th></tr></thead>
					<tbody>
						{#each STAFF.slice(0, 3) as row (row.id)}
							<tr><td class="text-center">{row.name}</td><td class="text-center">{clock(row.minutes)}</td></tr>
						{/each}
					</tbody>
				</table>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-4xl flex-col gap-6">
			{@render staff({ label: "Surface", rows: STAFF.slice(0, 3) })}
			<div class="rounded-surface bg-card p-4 shadow-elev-1">
				{@render staff({ label: "Plain", variant: "plain", rows: STAFF.slice(0, 3) })}
			</div>
			{@render ledger({ label: "Ledger with totals" })}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-4xl flex-col gap-6">
			{@render staff({ label: "Current and disabled rows", rows: STAFF.slice(0, 4), current: "s2", disabled: "s4", onAction: () => {} })}
			{@render staff({ label: "Loading", state: "loading" })}
			{@render staff({ label: "Empty", state: "empty" })}
			{@render staff({ label: "Pending", rows: STAFF.slice(0, 2), pending: true })}
			{@render staff({ label: "Failed without rows", state: "loading", error: true })}
			{@render staff({ label: "Failed with rows", rows: STAFF.slice(0, 2), error: "The connection dropped; these are the rows that loaded." })}
		</div>
	{/snippet}
</Story>

<Story name="Densities" exportName="Densities" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-4xl flex-col gap-6">
			{@render staff({ label: "Comfortable", rows: STAFF.slice(0, 3), density: "comfortable" })}
			{@render staff({ label: "Compact", rows: STAFF.slice(0, 3), density: "compact" })}
			{@render staff({ label: "Compact with controls", rows: STAFF.slice(0, 3), density: "compact", actions: true })}
			{@render staff({ label: "Kiosk", rows: STAFF.slice(0, 3), density: "kiosk" })}
		</div>
	{/snippet}
</Story>

<Story name="Sticky head" exportName="StickyHead" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-4xl flex-col gap-6">
			<!-- A height of its own: the head stays at the table's top, the rows scroll under it. -->
			{@render staff({ label: "Own height", rows: STAFF, stickyHead: true, style: "--au-table-max-height: 14rem" })}
			<!-- Fits its box: the head sticks to the page, under what the page docks above it. -->
			{@render staff({ label: "Sticky to the page", rows: [...STAFF, ...STAFF.map((r) => ({ ...r, id: r.id + "b" }))], stickyHead: true })}
		</div>
	{/snippet}
</Story>

<Story
	name="Sticky head, stuck"
	exportName="StickyHeadStuck"
	play={async ({ canvasElement }) => {
		// Scroll until the page table's head is stuck over its rows.
		const table = canvasElement.querySelector<HTMLElement>('[aria-label="Sticky to the page"]')!.closest<HTMLElement>('[data-slot="table"]')!;
		window.scrollTo(0, table.getBoundingClientRect().top + window.scrollY + 160);
		await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		if (!table.hasAttribute("data-head-stuck")) throw new Error("the head did not report stuck");
	}}
>
	{#snippet template()}
		<!-- Stuck, the head is pinned chrome: square corners, no rule, and
		     the rows fade into its ground while they run beneath. -->
		<!-- The runway is an inline style, not a utility: Atlas scans story files, so a story-only utility would land in its CSS share. -->
		<div class="flex max-w-4xl flex-col gap-6" style="padding-block-end: 100vh">
			{@render staff({ label: "Sticky to the page", rows: [...STAFF, ...STAFF.map((r) => ({ ...r, id: r.id + "b" }))], stickyHead: true })}
		</div>
	{/snippet}
</Story>

<Story name="Overflow" exportName="Overflow" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-xl flex-col gap-6">
			{@render staff({ label: "Pinned name", rows: STAFF.slice(0, 4), pin: true, actions: true })}
			{@render staff({ label: "Without a pin", rows: STAFF.slice(0, 4), actions: true })}
		</div>
	{/snippet}
</Story>

<!-- Totals under a pinned name: the sum line runs through the pinned column's
     edge, and with a height of its own the pinned total stays above the
     figures that scroll beneath it. -->
<Story name="Pinned totals" exportName="PinnedTotals" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-sm flex-col gap-6">
			{@render hours({ label: "Hours by day" })}
			{@render hours({ label: "Hours by day, own height", style: "--au-table-max-height: 12rem" })}
			{@render hours({ label: "Hours by day, mirrored", dir: "rtl" })}
		</div>
	{/snippet}
</Story>

<!-- Rows that open a record: every cell is the link but the one of the controls.
     The second row leaves its controls' cell linked: the button stands above the link. -->
<Story name="Linked rows" exportName="LinkedRows" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-xl">
			<Table.Root aria-label="Linked staff">
				<Table.Header>
					<Table.Row>
						<Table.Head label="Name" column="name" pin="start" />
						<Table.Head label="Area" column="area" />
						<Table.Head label="Hours" column="minutes" numeric />
						<Table.Head label="Actions" />
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each STAFF.slice(0, 4) as row (row.id)}
						<Table.Row disabled={row.id === "s4"}>
							<Table.RowHeader column="name" href="#{row.id}"><span title="{row.name}, {row.role}">{row.name}</span></Table.RowHeader>
							<Table.Cell column="area"><span title="Works on {row.area}">{row.area}</span></Table.Cell>
							<Table.Cell column="minutes">{clock(row.minutes)}</Table.Cell>
							<Table.Cell opensRow={row.id === "s2"} class={CONTROL_ROW_SCOPE.class} {...CONTROL_ROW_SCOPE.attrs}>
								<Button variant="secondary" aria-label="Edit {row.name}">Edit</Button>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/snippet}
</Story>

<!-- The inset, set once on the card: the plain table's text stands on the card's own edge. -->
<Story name="Inset" exportName="Inset" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-2xl rounded-surface bg-card py-4 shadow-elev-1" style="--au-table-inset: var(--inset-card)">
			<h2 class="m-0 px-inset-card pb-2 text-lead font-semibold text-ink-900">Staff this week</h2>
			{@render staff({ label: "On the card's inset", variant: "plain", rows: STAFF.slice(0, 3) })}
		</div>
	{/snippet}
</Story>

<!-- A wide screen: in a page column that lines its content up at the start,
     the capped table still centres in the column. -->
<Story name="Wide" exportName="Wide" tags={["!dev"]}>
	{#snippet template()}
		<div data-testid="wide-page" class="flex w-full flex-col items-start gap-4 px-8 py-6">
			<h2 class="m-0 text-lead font-semibold text-ink-900">Staff this week</h2>
			{@render staff({ rows: STAFF, current: "s2", style: "--au-table-max-width: 64rem" })}
		</div>
	{/snippet}
</Story>

<!-- A caller's margins: an inset table stays inside its box, a plain one
     bleeds over its box's padding. -->
<Story name="Margins" exportName="Margins" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			<div data-testid="margin-box">
				{@render staff({ label: "Inset", rows: STAFF.slice(0, 3), class: "mx-4" })}
			</div>
			<div data-testid="bleed-box" class="px-4">
				{@render staff({ label: "Bleed", rows: STAFF.slice(0, 3), variant: "plain", class: "-mx-4" })}
			</div>
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-xl flex-col gap-6">
			{@render staff({ label: "Mirrored", rows: STAFF.slice(0, 3), pin: true, dir: "rtl" })}
			{@render ledger({ dir: "rtl", label: "Mirrored ledger" })}
		</div>
	{/snippet}
</Story>

<Story name="Narrow" exportName="Narrow" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-[320px] max-w-full" style="container-type: inline-size">
			{@render staff({ rows: STAFF.slice(0, 4), pin: true })}
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="max-w-3xl">
			<Table.Root aria-label="Notes" rowUse="read">
				<Table.Header>
					<Table.Row>
						<Table.Head label="Name" column="name" />
						<Table.Head label="Eligible for overtime" column="overtime" />
						<Table.Head label="Note" column="note" />
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each STAFF as row (row.id)}
						<Table.Row>
							<Table.RowHeader column="name" wrap="truncate">{row.name}</Table.RowHeader>
							<Table.Cell column="overtime">{row.overtime ? "Yes" : "No"}</Table.Cell>
							{#if row.note}<Table.Cell column="note">{row.note}</Table.Cell>{:else}<Table.Cell column="note" />{/if}
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{@render staff({ label: "Staff, pinned", rows: STAFF.slice(0, 4), pin: true })}
			{@render ledger({})}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			<div style="container-type: inline-size; inline-size: 20rem; max-inline-size: 100%">
				{@render staff({ label: "In 20rem", rows: STAFF.slice(0, 3), pin: true })}
			</div>
			<div style="container-type: inline-size; inline-size: 40rem; max-inline-size: 100%">
				{@render staff({ label: "In 40rem", rows: STAFF.slice(0, 3), actions: true })}
			</div>
		</div>
	{/snippet}
</Story>

<!-- Invoices with a second line in a cell, long names and an exception per
     tone; the status says in words what the tint repeats. -->
{#snippet invoices(o: { label: string; pin?: boolean; toned?: boolean; linked?: boolean; padBlock?: string; variant?: TableVariant })}
	<Table.Root aria-label={o.label} rowUse={o.linked ? undefined : "read"} variant={o.variant} style={o.padBlock ? `--au-table-pad-block: ${o.padBlock}` : undefined}>
		<Table.Header>
			<Table.Row>
				<Table.Head label="Customer" column="customer" pin={o.pin ? "start" : undefined} />
				<Table.Head label="Invoice" column="number" wrap="truncate-middle" />
				<Table.Head label="Status" column="status" wrap="nowrap" />
				<Table.Head label="Amount" column="cents" numeric />
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each INVOICES as row (row.id)}
				<Table.Row tone={o.toned ? (row.tone as TableRowTone | undefined) : undefined} current={o.toned && row.id === "i7"} data-testid={row.id}>
					<Table.RowHeader column="customer" href={o.linked ? `#${row.id}` : undefined}>{row.customer}</Table.RowHeader>
					<Table.Cell column="number">{row.number}</Table.Cell>
					<Table.Cell column="status">{row.status}<br /><span class="text-meta text-ink-500">{row.detail}</span></Table.Cell>
					<Table.Cell column="cents">{figure(row.cents, { locale: "de-DE" })}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

<Story name="Row tones" exportName="RowTones" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{@render invoices({ label: "Invoices by state", toned: true, linked: true, pin: true })}
			<div class="rounded-surface bg-card p-4 shadow-elev-1">
				{@render invoices({ label: "Invoices on a card", toned: true, variant: "plain" })}
			</div>
		</div>
	{/snippet}
</Story>

<!-- The band answers the pointer where a press does something. -->
<Story name="Row hover" exportName="RowHover" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-4xl flex-col gap-6">
			{@render staff({ label: "Rows that lead somewhere", rows: STAFF.slice(0, 3), onAction: () => {} })}
			{@render staff({ label: "Rows to read", rows: STAFF.slice(0, 3) })}
			{@render staff({ label: "Always", rows: STAFF.slice(0, 3), rowHover: "always" })}
			<Table.Root aria-label="A row that holds a form" rowHover="always">
				<Table.Header>
					<Table.Row><Table.Head label="Name" /><Table.Head label="Role" /></Table.Row>
				</Table.Header>
				<Table.Body>
					<Table.Row><Table.RowHeader>Ada Brook</Table.RowHeader><Table.Cell>Manager</Table.Cell></Table.Row>
					<Table.Row data-testid="form-row">
						<Table.Cell colspan={2}><label class="flex items-center gap-2">Role <input class="min-w-0 flex-1 rounded-control border border-hairline px-3 min-h-11" value="Cook" /></label></Table.Cell>
					</Table.Row>
				</Table.Body>
			</Table.Root>
			<Table.Root aria-label="Rows to select">
				<Table.Header>
					<Table.Row><Table.Head label="Select" /><Table.Head label="Name" /></Table.Row>
				</Table.Header>
				<Table.Body>
					{#each STAFF.slice(0, 2) as row (row.id)}
						<Table.Row data-testid="select-row">
							<Table.Cell class={CONTROL_ROW_SCOPE.class} {...CONTROL_ROW_SCOPE.attrs}><Checkbox aria-label="Select {row.name}" /></Table.Cell>
							<Table.RowHeader>{row.name}</Table.RowHeader>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
			<Table.Root aria-label="Rows with a switch">
				<Table.Header>
					<Table.Row><Table.Head label="Name" /><Table.Head label="Active" /></Table.Row>
				</Table.Header>
				<Table.Body>
					<Table.Row data-testid="switch-row">
						<Table.RowHeader>Ada Brook</Table.RowHeader>
						<Table.Cell class={CONTROL_ROW_SCOPE.class} {...CONTROL_ROW_SCOPE.attrs}><Switch aria-label="Ada Brook is active" checked /></Table.Cell>
					</Table.Row>
				</Table.Body>
			</Table.Root>
		</div>
	{/snippet}
</Story>

<Story name="Two lines in a cell" exportName="TwoLines" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-4xl flex-col gap-6">
			{@render invoices({ label: "With air" })}
			{@render invoices({ label: "Without air", padBlock: "0rem" })}
		</div>
	{/snippet}
</Story>

<!-- Rows that only read, and say so: twelve months with a total, and amounts in groups.
     Under a coarse pointer they stay as low as at a desk. -->
<Story name="Rows to read" exportName="RowsToRead" tags={["!dev"]}>
	{#snippet template()}
		{@const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((name, i) => ({ name, in: 182_000 + ((i * 37) % 11) * 9_350, out: -(121_500 + ((i * 53) % 7) * 14_200) }))}
		{@const groups = [
			{ name: "Rooms", rows: [["Rent", 148_000], ["Power", 21_350], ["Cleaning", 18_900], ["Repairs", 7_240]] },
			{ name: "Kitchen", rows: [["Produce", 96_410], ["Dry goods", 41_080], ["Drinks", 37_660]] },
			{ name: "Office", rows: [["Post", 2_115], ["Software", 12_900], ["Insurance", 28_430]] },
		] as { name: string; rows: [string, number][] }[]}
		{@const sum = (all: number[]) => figure(all.reduce((a, b) => a + b, 0), { locale: "en-US" })}
		<div class="flex max-w-xl flex-col gap-6">
			<Table.Root aria-label="Twelve months" rowUse="read">
				<Table.Header>
					<Table.Row>
						<Table.Head label="Month" column="month" />
						<Table.Head label="In" column="in" numeric />
						<Table.Head label="Out" column="out" numeric />
						<Table.Head label="Net" column="net" numeric />
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each months as m (m.name)}
						<Table.Row>
							<Table.RowHeader column="month">{m.name}</Table.RowHeader>
							<Table.Cell column="in">{sum([m.in])}</Table.Cell>
							<Table.Cell column="out">{sum([m.out])}</Table.Cell>
							<Table.Cell column="net">{sum([m.in, m.out])}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
				<Table.Footer>
					<Table.Row>
						<Table.RowHeader column="month" />
						<Table.Cell column="in">{sum(months.map((m) => m.in))}</Table.Cell>
						<Table.Cell column="out">{sum(months.map((m) => m.out))}</Table.Cell>
						<Table.Cell column="net">{sum(months.flatMap((m) => [m.in, m.out]))}</Table.Cell>
					</Table.Row>
				</Table.Footer>
			</Table.Root>
			<Table.Root aria-label="Spending by category" rowUse="read">
				<Table.Header>
					<Table.Row>
						<Table.Head label="Category" column="category" />
						<Table.Head label="Amount" column="cents" numeric />
					</Table.Row>
				</Table.Header>
				{#each groups as group (group.name)}
					<Table.Body label={group.name}>
						{#each group.rows as [name, cents] (name)}
							<Table.Row>
								<Table.RowHeader column="category">{name}</Table.RowHeader>
								<Table.Cell column="cents">{sum([cents])}</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				{/each}
				<Table.Footer>
					<Table.Row>
						<Table.RowHeader column="category" />
						<Table.Cell column="cents">{sum(groups.flatMap((g) => g.rows.map(([, cents]) => cents)))}</Table.Cell>
					</Table.Row>
				</Table.Footer>
			</Table.Root>
		</div>
	{/snippet}
</Story>

<!-- The same table while it loads, empty and filled: no height changes when
     the rows arrive, because the reading one says what its rows are for. -->
<Story name="Loading and filled" exportName="LoadingAndFilled" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex max-w-4xl flex-col gap-6">
			{#each ["loading", "empty", "ready"] as const as state (state)}
				{@render staff({ label: `To read, ${state}`, state })}
			{/each}
			{#each ["loading", "empty", "ready"] as const as state (state)}
				{@render staff({ label: `To open, ${state}`, state, onAction: () => {} })}
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Three amounts beside a short name: the gutter follows the table's width. -->
{#snippet quarters(label: string)}
	<Table.Root aria-label={label} rowUse="read" variant="plain">
		<Table.Header>
			<Table.Row>
				<Table.Head label="Month" column="month" />
				<Table.Head label="In" column="in" numeric />
				<Table.Head label="Out" column="out" numeric />
				<Table.Head label="Net" column="net" numeric />
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each QUARTERS as row (row.month)}
				<Table.Row>
					<Table.RowHeader column="month">{row.month}</Table.RowHeader>
					<Table.Cell column="in">{figure(row.in, { locale: "de-DE" })}</Table.Cell>
					<Table.Cell column="out">{figure(row.out, { locale: "de-DE" })}</Table.Cell>
					<Table.Cell column="net">{figure(row.in + row.out, { locale: "de-DE" })}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

<Story name="Figures on a phone" exportName="FiguresOnAPhone" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each [["Wide", "40rem"], ["Phone", "358px"], ["Small phone", "288px"]] as [label, width] (label)}
				<div data-testid="figures" class="max-w-full rounded-surface bg-card shadow-elev-1" style="inline-size: {width}">
					{@render quarters(label ?? "")}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Pinned, long names" exportName="PinnedLongNames" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{@render invoices({ label: "Long names, pinned", pin: true })}
			<Table.Root aria-label="Imports by key" rowUse="read">
				<Table.Header>
					<Table.Row>
						<Table.Head label="Key" column="key" pin="start" wrap="truncate-middle" />
						<Table.Head label="Customer" column="customer" wrap="nowrap" />
						<Table.Head label="Amount" column="cents" numeric />
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each INVOICES.slice(0, 3) as row (row.id)}
						<Table.Row>
							<Table.RowHeader column="key"><code>import_export_2026_{row.number}</code></Table.RowHeader>
							<Table.Cell column="customer">{row.customer}</Table.Cell>
							<Table.Cell column="cents">{figure(row.cents, { locale: "de-DE" })}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/snippet}
</Story>

<!-- A few columns on a wide card: capped at their content, under the title. -->
<Story name="Few columns in a wide card" exportName="FewColumns" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each [undefined, "center"] as const as justify (justify ?? "start")}
				<div data-testid="wide-card" class="rounded-surface bg-card py-4 shadow-elev-1">
					<h2 class="m-0 px-4 pb-2 text-lead font-semibold text-ink-900">Hours by area</h2>
					<Table.Root aria-label="Hours by area, {justify ?? 'start'}" rowUse="read" variant="plain" {justify} style="--au-table-max-width: max-content">
						<Table.Header>
							<Table.Row><Table.Head label="Area" column="area" /><Table.Head label="Lead" column="lead" /><Table.Head label="Hours" column="hours" numeric /></Table.Row>
						</Table.Header>
						<Table.Body>
							{#each STAFF.slice(0, 5) as row (row.id)}
								<Table.Row>
									<Table.RowHeader column="area">{row.area}</Table.RowHeader>
									<Table.Cell column="lead">{row.name}</Table.Cell>
									<Table.Cell column="hours">{clock(row.minutes)}</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>
