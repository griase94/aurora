<!-- One template screen with the props of one state. `demo.go` moves it to
     another state in place, the way a form action's answer would; the move
     ends with this component, which the frame remounts for the next state the
     reader picks. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { LoadedTemplate } from "./registry";

  let { template, initial }: { template: LoadedTemplate; initial: string } = $props();

  let current = $state(untrack(() => initial));
  const Screen = $derived(template.Screen);
  const states = $derived(template.states({ go: (id) => (current = id) }));
  const shown = $derived(current in states ? current : initial);
</script>

<div class="contents" data-template-state={shown}>
  <Screen {...states[shown]} />
</div>
