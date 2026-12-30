<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { DateField } from "@aurora/svelte/date-field";

  let day = $state("");
</script>

<form method="POST" class="mx-auto grid max-w-md gap-4 p-6">
  <DateField name="day" label="Day it came back" bind:value={day} />
  <Button type="submit">Save</Button>
</form>
