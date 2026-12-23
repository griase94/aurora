<script lang="ts">
  import * as Table from "@aurora/svelte/table";
  import type { TableSort } from "@aurora/svelte/table";
  import { Button } from "@aurora/svelte/button";
  import { CONTROL_ROW_SCOPE } from "@aurora/svelte/density";

  type Key = "name" | "hours";
  const staff = [
    { id: "a", name: "Ada Brook", area: "Floor", minutes: 2430 },
    { id: "b", name: "Ben Ito", area: "Kitchen", minutes: 2280 },
    { id: "c", name: "Cleo Marsh", area: "Floor", minutes: 1215 },
  ];
  const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

  let sort = $state<TableSort<Key>>({ key: "name", direction: "asc" });
  const rows = $derived.by(() => {
    const out = [...staff].sort((a, b) =>
      sort?.key === "hours" ? a.minutes - b.minutes : a.name.localeCompare(b.name),
    );
    return sort?.direction === "desc" ? out.reverse() : out;
  });
</script>

<Table.Root aria-label="Staff this week" bind:sort stickyHead>
  <Table.Header>
    <Table.Row>
      <Table.Head label="Name" column="name" sortable />
      <Table.Head label="Area" column="area" />
      <Table.Head label="Hours" column="hours" numeric sortable sortFirst="desc" />
      <Table.Head label="Actions" />
    </Table.Row>
  </Table.Header>
  <Table.Body>
    {#each rows as row (row.id)}
      <Table.Row>
        <Table.RowHeader column="name" href="/staff/{row.id}">{row.name}</Table.RowHeader>
        <Table.Cell column="area">{row.area}</Table.Cell>
        <Table.Cell column="hours">{clock(row.minutes)}</Table.Cell>
        <Table.Cell opensRow={false} class={CONTROL_ROW_SCOPE.class} {...CONTROL_ROW_SCOPE.attrs}>
          <Button variant="secondary" aria-label="Edit {row.name}">Edit</Button>
        </Table.Cell>
      </Table.Row>
    {/each}
  </Table.Body>
  <Table.Footer>
    <Table.Row>
      <Table.RowHeader />
      <Table.Cell />
      <Table.Cell column="hours">{clock(staff.reduce((a, r) => a + r.minutes, 0))}</Table.Cell>
      <Table.Cell />
    </Table.Row>
  </Table.Footer>
</Table.Root>
