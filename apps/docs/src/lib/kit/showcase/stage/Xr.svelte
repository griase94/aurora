<!-- An X-ray marker around one live component: `display: contents`, so it
     changes no layout. The X-ray layer reads the union of its children. The
     kit itself is never instrumented; only entries, patterns and the hero wrap.
     `standIn` marks a docs-local stand-in (apps/docs/src/lib/kit/stand-ins):
     its tag says so, so no one takes it for an Aurora component. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  let { name, standIn = false, children }: { name: string; standIn?: boolean; children: Snippet } = $props();
</script>

<div data-xr={name} data-xr-stand-in={standIn ? "" : undefined} style="display: contents">{@render children()}</div>
