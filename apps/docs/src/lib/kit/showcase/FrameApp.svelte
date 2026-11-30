<!-- The frame's own app: a stage frame boots this and nothing of the page's
     shell (no top bar, sidebar, home, palette or keys list). The page drives
     it by message (frame/channel.ts); what a frame does for its page lives in
     frame/host.ts. Two entries mount it: frame.html (the multi-file site) and
     main.ts in a #frame= hash (the single file, which has one document). -->
<script lang="ts">
  import { onMount } from "svelte";
  import FrameView from "./pages/FrameView.svelte";
  import { ui, startRouter } from "./route.svelte";
  import { startFrameHost } from "./frame/host";
  import { watchToastSpecimen } from "./frame/toast-watch";

  startRouter();
  onMount(() => startFrameHost());

  // The toast region loads once the frame is idle (13 KB gzip it would add to
  // the first paint of a frame that shows no toast); a toast fired before that
  // is a rare race a frame, which is a still picture, does not have.
  let Toaster = $state<(typeof import("../../../../../../packages/svelte/src/lib/components/ui/sonner/index.js"))["Toaster"] | undefined>();
  onMount(() => {
    const load = () => void import("../../../../../../packages/svelte/src/lib/components/ui/sonner/index.js").then((m) => (Toaster = m.Toaster));
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(load, { timeout: 1500 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(load, 300);
    return () => clearTimeout(id);
  });

  // Whether a ToastSpecimen (which draws its own Toaster) is in this frame.
  let toastSpecimen = $state(false);
  onMount(() => watchToastSpecimen((on) => (toastSpecimen = on)));
  // A link inside a specimen that would leave the showcase is stopped: a
  // specimen never navigates away.
  function onClickCapture(e: MouseEvent) {
    const a = (e.target as Element | null)?.closest?.("a[href]");
    if (!a || !a.closest("[data-specimen]")) return;
    const href = a.getAttribute("href") ?? "";
    if (!href.startsWith("#/")) e.preventDefault();
  }
</script>

<svelte:document onclickcapture={onClickCapture} />

<FrameView />
<!-- Unmounted, not hidden, while a ToastSpecimen is on the page (see App.svelte).
     The region gets its own name: the page around the frame has its Toaster
     too, and two regions with one name are one landmark twice. -->
{#if Toaster && !toastSpecimen}<Toaster theme={ui.theme === "night" ? "dark" : "light"} position="bottom-right" containerAriaLabel="Benachrichtigungen im Beispiel, anhalten mit" />{/if}
