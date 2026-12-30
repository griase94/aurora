<script lang="ts">
  import { DateRangeField } from "@aurora/svelte/date-range-field";

  let stay = $state({ from: "", to: "" });
</script>

<DateRangeField
  bind:value={stay}
  fromName="arrival"
  toName="departure"
  label="Stay"
  labels={{ from: "Arrival", to: "Departure" }}
  required
/>
