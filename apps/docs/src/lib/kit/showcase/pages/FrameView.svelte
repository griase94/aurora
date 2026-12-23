<!-- What a frame renders: only the stage for its route. The parent drives
     it by postMessage (route, theme, language), so a control change never
     reloads the frame. -->
<script lang="ts">
  import { ui } from "../route.svelte";
  import { entryFor, META_BY_ID } from "../registry";
  import { argsFromQuery } from "../args";
  import Specimen from "../stage/Specimen.svelte";
  import FrameBackdrop from "../stage/FrameBackdrop.svelte";
  import Shown from "../frame/Shown.svelte";
  import { sendToParent } from "../frame/channel";
  import { templateView } from "../templates/frame";

  const segs = $derived(ui.path.split("/").filter(Boolean));
  const entryId = $derived(segs[0] === "c" && META_BY_ID.has(segs[1] ?? "") ? segs[1]! : undefined);
  /** A template's frame. A string of its own: a new state or density must not load the template again. */
  const templateId = $derived(segs[0] === "t" ? segs[1] : undefined);
  /** An overlay's frame: its layers are drawn above the portalled overlay. */
  const overlayFrame = $derived(!!entryId && META_BY_ID.get(entryId)?.group === "overlays");
  let root: HTMLElement | undefined = $state();
  /** How much of the covered page an overlay frame keeps above its surface. */
  const OVERLAY_PAGE = 140;
  const CONTROL = "button, a[href], input, select, textarea, [role=radio], [role=tab], [tabindex='0']";
  const tick = $derived(JSON.stringify(ui.query) + ui.theme);
  // A frame is a document of its own: a reader who enters it gets one main
  // landmark named after the specimen, unless the specimen brings its own (a
  // page shell does). No h1 is added: the specimen is not a page, and the page
  // around the frame has one.
  let ownMain = $state(true);
  const label = $derived(entryId ? (META_BY_ID.get(entryId)?.title ?? "") : segs[0] === "p" ? "Compose" : templateId ? "Template" : "");

  // What this frame reports about itself, driven by the DOM and never by a
  // clock: the specimen's own height, so the page sizes the frame to it
  // instead of a fixed slab, and whether it brings its own <main>. The
  // specimen loads on demand and an overlay opens after it, into <body>, so
  // one observer on the body notices both arriving; a ResizeObserver on the
  // measured box notices it growing. The observers live as long as the frame
  // (they depend on the root and the entry only); a change of args or theme
  // asks for another measurement through `remeasure`, below.
  let remeasure: (() => void) | undefined;
  $effect(() => {
    if (window.parent === window || !root) return;
    const overlay = !!entryId && META_BY_ID.get(entryId)?.group === "overlays";
    // An overlay frame sizes to its open surface plus a strip of the page it
    // covers; the surface is portalled into <body>, so it is looked up there.
    // A menu or popover (no dialog role) keeps its fixed frame.
    const find = () =>
      !entryId
        ? null
        : overlay
          ? document.querySelector<HTMLElement>("[role=dialog], [role=alertdialog]")
          : (root?.querySelector<HTMLElement>("[data-specimen] > div") ?? null);
    let last = 0;
    let lastHit = "";
    let raf = 0;
    let observed: HTMLElement | null = null;
    const ro = new ResizeObserver(() => schedule());
    // The hit area of the first control, for the stage's Accessibility tab. The
    // frame is a still picture, so its inert state does not count here.
    function measureHit() {
      if (!entryId) return;
      const el = document.querySelector<HTMLElement>(`[role="dialog"] :is(${CONTROL}), [role="menu"] :is(${CONTROL}), [data-frame-root] :is(${CONTROL})`);
      const r = el?.getBoundingClientRect();
      const key = r ? `${Math.round(r.width)}x${Math.round(r.height)}` : "";
      if (key === lastHit) return;
      lastHit = key;
      sendToParent({ type: "sc:hit", size: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null });
    }
    function measure() {
      measureHit();
      // A template still loading has no <main> yet: decided once it is there, so its screen is not mounted twice.
      if (!templateId || root?.querySelector("[data-template]")) ownMain = !!root?.querySelector("main, [role=main]:not([data-frame-root])");
      const box = find();
      if (box !== observed) {
        ro.disconnect();
        observed = box;
        if (box) ro.observe(box);
      }
      // Found: the ResizeObserver keeps the size. The body-wide observer only
      // waits for the specimen to arrive (it loads on demand); kept for the
      // whole life of the frame it forced a layout per mutation of any
      // specimen that animates or ticks. An overlay is portalled straight into
      // <body>, so only body's own children are watched, for it.
      if (box && !overlay) mo.disconnect();
      if (!box?.isConnected) return;
      // 81: the specimen's 2.5rem of air on each side, and one pixel for a
      // fractional height (a 1 px scroll at 390).
      const h = overlay ? Math.ceil(box.offsetHeight) + OVERLAY_PAGE : Math.ceil(box.getBoundingClientRect().height) + 81;
      if (Math.abs(h - last) < 2) return;
      last = h;
      sendToParent({ type: "sc:size", h });
    }
    // Posted on the next frame, so the parent's resize of the iframe never
    // lands inside this observer's own loop (WebKit logs "ResizeObserver loop
    // completed with undelivered notifications").
    function schedule() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    }
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: !overlay });
    schedule();
    remeasure = schedule;
    return () => {
      remeasure = undefined;
      cancelAnimationFrame(raf);
      mo.disconnect();
      ro.disconnect();
    };
  });
  // The box is the same element, resized or restyled in place when the args or
  // the theme change: measure again, with the observers kept.
  let measuredFor = "";
  $effect(() => {
    const key = tick;
    if (key === measuredFor) return;
    measuredFor = key;
    remeasure?.();
  });
</script>

<!-- A real <main>, not a div with the role: HTML exempts a <header> only
     inside a main element, so a specimen's own header stayed a banner inside
     the page's main (landmark-banner-is-top-level on 80 frames). -->
<svelte:element this={ownMain ? "div" : "main"} bind:this={root} class="relative min-h-dvh text-foreground" data-frame-root aria-label={ownMain ? undefined : label || undefined}>
  {#if entryId}
    {#await entryFor(entryId) then entry}
      {@const overlay = entry.group === "overlays"}
      <div class="relative min-h-dvh [&>div]:min-h-dvh [&_[data-specimen]]:min-h-dvh {overlay ? `sc-ground-${ui.query['ground'] ?? 'neutral'}` : ''}">
        {#if overlay}<FrameBackdrop />{/if}
        {#key ui.query["n"]}<Specimen {entry} args={argsFromQuery(entry, ui.query)} ground={overlay ? "none" : (ui.query["ground"] ?? "neutral")} density={ui.query["density"] === "compact" ? "compact" : "comfortable"} minH={0} edge={entry.group === "frames"} />{/key}
      </div>
      <!-- The stage's Anatomy cannot reach into this frame: the pins are drawn here. -->
      <!-- Portals included (a dialog's parts live in <body>); what it drew
           goes to the page around the frame, so its legend can mark the rest
           absent. -->
      <!-- In an overlay frame the pins and the X-ray tags are drawn above
           the portalled overlay and its scrim (z 50): a fixed layer at the
           top of the stack, so nothing they name is drawn over them (blurred grey dots under the scrim). -->
      <div class={overlay ? "pointer-events-none fixed inset-0 z-[2147483000]" : "contents"} data-frame-layers={overlay ? "top" : undefined}>
      <!-- The measuring layers load only when their flag is on: a plain
           specimen frame does not carry them. -->
      {#if ui.query["anatomy"] === "1"}
        {#await import("../stage/AnatomyLayer.svelte") then { default: AnatomyLayer }}
          <AnatomyLayer {root} on pins={entry.anatomy ?? []} {tick} portals ondrawn={(parts) => sendToParent({ type: "sc:anatomy", parts })} />
        {/await}
      {/if}
      {#if overlay && ui.query["xray"] === "1"}
        {#await import("../stage/XrayLayer.svelte") then { default: XrayLayer }}<XrayLayer {root} on {tick} portals />{/await}
      {/if}
      </div>
      <Shown />
    {/await}
  {:else if segs[0] === "m" && segs[1]}
    <!-- The moment frames only: loaded on demand, never in the first load. -->
    {#await import("./Moment.svelte") then { default: Moment }}<Moment name={segs[1]} /><Shown />{/await}
  {:else if segs[0] === "p" && segs[1] === "compose-kasse"}
    <!-- Its parts (rows, stat card, filters, callout) load for this page only. -->
    {#await import("./patterns/ComposeScreen.svelte") then { default: ComposeScreen }}
      <ComposeScreen parts={(ui.query["parts"] ?? "header,stats,callout,filters,rows,bar").split(",")} exploded={ui.query["xray"] === "1"} />
      <Shown />
    {/await}
  {:else if templateId}
    <!-- A screen template: a page, so its frame keeps the device's height (no entry, so nothing above posts sc:size). -->
    {#await templateView(templateId) then { Frame: TemplateFrame, template }}
      <TemplateFrame {template} state={ui.query["state"]} density={ui.query["density"]} edges={ui.query["edges"]} depth={ui.query["depth"]} />
      <Shown />
    {:catch}
      <!-- An id no template has (the Atlas shows its "not found" page for it; only a typed frame address gets here): an empty frame that still reports itself shown. -->
      <Shown />
    {/await}
  {/if}
  {#if !overlayFrame && ui.query["xray"] === "1"}
    {#await import("../stage/XrayLayer.svelte") then { default: XrayLayer }}<XrayLayer {root} on {tick} />{/await}
  {/if}
  {#if ui.query["inspect"] === "1"}
    {#await import("../stage/Inspector.svelte") then { default: Inspector }}<Inspector {root} on />{/await}
  {/if}
</svelte:element>
