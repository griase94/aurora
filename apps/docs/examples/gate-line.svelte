<script lang="ts">
  import { GateLine } from "@aurora/svelte/gate-line";

  const options = [
    { value: "beleg", label: "Beleg" },
    { value: "begruendung", label: "Begründung" },
  ];
  let value = $state("beleg");
</script>

<GateLine
  label="Nachweis"
  required
  pending="Pflicht"
  {value}
  {options}
  onValueChange={(next) => (value = next)}
  status={{ ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
/>
