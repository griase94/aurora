<script lang="ts">
  import { RadioGroup } from "@aurora/svelte/radio-group";

  const plans = [
    { value: "monthly", label: "Monthly", description: "Billed on the first of each month." },
    { value: "yearly", label: "Yearly", description: "One payment, two months free." },
    { value: "lifetime", label: "Lifetime", disabled: "Not offered this year" },
  ];
  let plan = $state<string | null>("yearly");
</script>

<RadioGroup label="Membership plan" layout="cards" name="plan" required items={plans} bind:value={plan} />
