<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import EditDialog from "../../lib/EditDialog.svelte";
  import FilterSheet from "../../lib/FilterSheet.svelte";
  import { matching, type Order } from "../../lib/orders";

  let { data } = $props();
  let changed = $state<Record<number, Order>>({});
  let filters = $state({ customer: "", from: "" });
  let filtering = $state(false);
  let editing = $state(false);
  let index = $state(0);

  const orders = $derived<Order[]>(
    data.orders.map((order: Order, i: number) => changed[i] ?? order),
  );
  const shown = $derived(matching(orders, filters));
</script>

<h1 class="text-title">Orders</h1>
<Button variant="secondary" onclick={() => (filtering = true)}>Filter</Button>

<ul>
  {#each shown as order (order)}
    <li>
      {order.day} {order.customer}
      <Button
        variant="ghost"
        onclick={() => {
          index = orders.indexOf(order);
          editing = true;
        }}>Edit</Button
      >
    </li>
  {/each}
</ul>

<FilterSheet bind:open={filtering} bind:filters />
{#if orders[index]}
  <EditDialog
    bind:open={editing}
    order={orders[index]}
    onsave={(order) => (changed[index] = order)}
  />
{/if}
