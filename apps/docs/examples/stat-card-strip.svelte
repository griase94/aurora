<script lang="ts">
  import { StatCard, StatCardStrip } from "@aurora/svelte/stat-card";
</script>

<StatCardStrip label="Beitrags-Kennzahlen">
  <StatCard label="Soll" value="1.242,00 €" format="money" sub="Buchungsjahr 2026" />
  <StatCard label="Eingegangen" value="1.035,00 €" format="money" sub="15 von 18" />
  <StatCard label="Offen" value="207,00 €" format="money" sub="3 Mitglieder" />
</StatCardStrip>
