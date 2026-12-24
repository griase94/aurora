<script lang="ts">
  import { Sparkline } from "@aurora/svelte/sparkline";

  const months = [
    { name: "Jan", balance: 3100 },
    { name: "Feb", balance: 2980 },
    { name: "Mar", balance: null }, // not recorded: a gap, not a zero
    { name: "Apr", balance: 3290 },
    { name: "May", balance: 3720 },
    { name: "Jun", balance: 4120 },
  ];
  const euro = new Intl.NumberFormat("en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
</script>

<Sparkline
  label="Balance, January to June"
  items={months}
  getLabel={(month) => month.name}
  getValue={(month) => month.balance}
  format={(value) => euro.format(value)}
/>
