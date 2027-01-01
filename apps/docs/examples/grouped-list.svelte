<script lang="ts">
  import { EntityRow } from "@aurora/svelte/entity-row";
  import { GroupedList, ListGroup } from "@aurora/svelte/grouped-list";

  const months = [
    { key: "2026-09", title: "September 2026", net: "+€199.00", jobs: ["Frame repair", "Brake pads"] },
    { key: "2026-08", title: "August 2026", net: "−€54.00", jobs: ["Tyres for the rental fleet"] },
  ];
</script>

<GroupedList label="Bookings">
  {#each months as month (month.key)}
    <ListGroup title={month.title} figure={month.net} figureLabel="Net">
      {#each month.jobs as job (job)}
        <EntityRow role="listitem" title={job} />
      {/each}
    </ListGroup>
  {/each}
</GroupedList>
