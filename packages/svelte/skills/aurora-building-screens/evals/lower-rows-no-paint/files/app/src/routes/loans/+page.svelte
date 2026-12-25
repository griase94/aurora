<script lang="ts">
  import * as Table from "@aurora/svelte/table";

  let { data } = $props();
</script>

<main class="p-6">
  <h1 class="text-title">Tools on loan</h1>
  <Table.Root>
    <Table.Header>
      <Table.Row>
        <Table.Head>Tool</Table.Head>
        <Table.Head>Borrowed by</Table.Head>
        <Table.Head>Due back</Table.Head>
      </Table.Row>
    </Table.Header>
    <Table.Body>
      {#each data.loans as loan (loan.id)}
        <Table.Row>
          <Table.Cell>{loan.tool}</Table.Cell>
          <Table.Cell>{loan.borrower}</Table.Cell>
          <Table.Cell>{loan.due}</Table.Cell>
        </Table.Row>
      {/each}
    </Table.Body>
  </Table.Root>
</main>
