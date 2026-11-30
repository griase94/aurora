<!-- Says "the route's content is on screen" once it has painted: the page then
     takes its skeleton away. Rendered after the content, so it mounts after it. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { sendToParent } from "./channel";

  onMount(() => {
    const id = requestAnimationFrame(() => sendToParent({ type: "sc:shown" }));
    return () => cancelAnimationFrame(id);
  });
</script>
