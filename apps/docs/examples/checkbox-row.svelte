<script lang="ts">
  import { CheckboxRow } from "@aurora/svelte/checkbox";

  let digest = $state(true);
  let news = $state(false);
</script>

<div class="flex w-full max-w-sm flex-col">
  <CheckboxRow bind:checked={digest} label="Weekly digest" />
  <CheckboxRow
    bind:checked={news}
    label="Product news"
    description="Release notes, at most once a month."
  />
  <CheckboxRow disabled label="Security alerts (managed by your admin)" />
</div>
