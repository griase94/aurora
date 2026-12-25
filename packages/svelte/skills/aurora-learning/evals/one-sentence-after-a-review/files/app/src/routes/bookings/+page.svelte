<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import * as Table from "@aurora/svelte/table";
  import { Tooltip } from "@aurora/svelte/tooltip";
  import { total, type Booking } from "../../lib/totals";

  let { data }: { data: { bookings: Booking[]; month: string; today: string } } =
    $props();

  const sum = $derived(total(data.bookings, data.month));
  const euros = new Intl.NumberFormat("en", { style: "currency", currency: "EUR" });
  const isDue = (b: Booking) => b.arrival <= data.today;
</script>

<main class="mx-auto max-w-3xl p-6">
  <h1 class="text-title">Bookings</h1>
  <p>{euros.format(sum / 100)} this month</p>

  <Table.Root aria-label="Bookings" class="mt-6">
    <Table.Header>
      <Table.Row>
        <Table.Head>Guest</Table.Head>
        <Table.Head>Arrival</Table.Head>
        <Table.Head>Status</Table.Head>
        <Table.Head><span class="sr-only">Check in</span></Table.Head>
      </Table.Row>
    </Table.Header>
    <Table.Body>
      {#each data.bookings as booking (booking.id)}
        <Table.Row>
          <Table.RowHeader>{booking.guest}</Table.RowHeader>
          <Table.Cell>{booking.arrival}</Table.Cell>
          <Table.Cell>{booking.status}</Table.Cell>
          <Table.Cell>
            {#if isDue(booking)}
              <Button type="submit" form="check-in-{booking.id}">Check in</Button>
            {:else}
              <Tooltip label="Check-in opens on the day of arrival">
                {#snippet child({ props })}
                  <Button {...props} aria-disabled="true">Check in</Button>
                {/snippet}
              </Tooltip>
            {/if}
          </Table.Cell>
        </Table.Row>
      {/each}
    </Table.Body>
  </Table.Root>

  {#each data.bookings.filter(isDue) as booking (booking.id)}
    <form id="check-in-{booking.id}" method="POST" action="?/checkIn">
      <input type="hidden" name="id" value={booking.id} />
    </form>
  {/each}
</main>
