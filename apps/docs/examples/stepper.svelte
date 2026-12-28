<script lang="ts">
  import { Stepper } from "@aurora/svelte/stepper";

  const steps = [
    { value: "check", label: "Check receipts" },
    { value: "confirm", label: "Confirm balances" },
    { value: "close", label: "Close the month" },
  ];
  const missing = 2;
</script>

<Stepper
  aria-label="Closing March"
  items={steps}
  value="confirm"
  getState={(step) => (step.value === "confirm" && missing > 0 ? "blocked" : undefined)}
  getStateLabel={(step) => (step.value === "confirm" && missing > 0 ? `${missing} receipts missing` : undefined)}
/>
