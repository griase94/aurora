<script lang="ts">
  import { SelectionBar } from "@aurora/svelte/selection-bar";

  let selected = $state(2);
</script>

<SelectionBar
  count={selected}
  commitLabel="2 als erstattet markieren"
  commitVariant="success"
  escape={false}
  oncommit={() => {}}
  onexit={() => (selected = 0)}
  selectAll={{ checked: false, indeterminate: true, label: "Alle", onchange: () => {} }}
/>
