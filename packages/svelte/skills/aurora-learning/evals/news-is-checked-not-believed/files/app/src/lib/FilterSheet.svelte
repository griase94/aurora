<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { DateField } from "@aurora/svelte/date-field";
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { Input } from "@aurora/svelte/input";
  import * as Sheet from "@aurora/svelte/sheet";
  import type { Filters } from "./orders";

  type Props = { open?: boolean; filters: Filters };
  let { open = $bindable(false), filters = $bindable() }: Props = $props();
</script>

<Sheet.Root bind:open>
  <Sheet.Content>
    <Sheet.Header><Sheet.Title>Filter orders</Sheet.Title></Sheet.Header>
    <form
      id="filter-form"
      onsubmit={(event) => {
        event.preventDefault();
        open = false;
      }}
    >
      <Sheet.Body class="form-rows">
        <FieldGroup label="Customer" for="filter-customer">
          <Input id="filter-customer" bind:value={filters.customer} />
        </FieldGroup>
        <FieldGroup label="From" for="filter-from">
          <DateField id="filter-from" bind:value={filters.from} />
        </FieldGroup>
      </Sheet.Body>
    </form>
    <Sheet.Footer>
      <Button type="submit" form="filter-form">Show the orders</Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>
