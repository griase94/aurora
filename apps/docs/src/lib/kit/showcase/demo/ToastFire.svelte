<!-- Fires one toast when it appears (so a frame shows one at rest), and
     again on every press. The Toaster itself is mounted once, with an
     explicit theme — never through ModeWatcher. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { toast } from "@aurora/svelte/toast";
  import { Button } from "../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  let { kind = "success", message, description = "", label, fireOnMount = true }: { kind?: string; message: string; description?: string; label: string; fireOnMount?: boolean } = $props();
  function fire() {
    const fn = kind === "neutral" ? toast : ((toast as unknown as Record<string, (m: string, o?: object) => void>)[kind] ?? toast.success);
    fn(message, description ? { description } : undefined);
  }
  onMount(() => {
    if (!fireOnMount) return;
    const id = setTimeout(fire, 250);
    return () => clearTimeout(id);
  });
</script>

<Button onclick={fire}>{label}</Button>
