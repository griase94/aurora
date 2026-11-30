<!-- The stage, the hero of a component page: toolbar, canvas (single, Day |
     Night split, or real viewport frames), and the side panel with Props,
     Tokens and A11y. Every piece of its state lives in the hash. This file
     decides the layout (where the panel sits, whether the frames fit at true
     size) and the phone dock; the canvas and the panel are their own parts
     (StageCanvas, StagePanel), and a frame is told apart from the page by the
     message protocol in frame/channel.ts.

     On a phone the panel sits under a tall stage, so a prop change scrolled
     the specimen away (F16). How the controls meet the specimen there is
     WS-13: below the stage as on a tablet (A), a Controls button that docks
     the panel over the bottom of the screen with the stage in view above it
     (B), or the stage pinned under the top bar while the panel scrolls
     beneath it (C). From md up all three are the same page. -->
<script lang="ts">
  import type { Args, ShowcaseEntry } from "../contract";
  import Toolbar from "./Toolbar.svelte";
  import Strip from "./Strip.svelte";
  import StageCanvas from "./StageCanvas.svelte";
  import StagePanel from "./StagePanel.svelte";
  import Inline from "../shell/Inline.svelte";
  import { ui, setQuery, q } from "../route.svelte";
  import { t, L } from "../i18n/strings";
  import { ws } from "../ws";
  import { onMount, tick as nextTick } from "svelte";
  import PanelBottomOpen from "@lucide/svelte/icons/panel-bottom-open";
  import { cellWidth, deviceFor, drawnZoom, frameHeight, frameKind, frameScale, scalePercent } from "./frame-size";
  import { effectiveVp, gridClass, stageInnerWidth, tabletFits, twoUp } from "./layout";

  let {
    entry,
    args,
    setArg,
    resetArgs,
  }: { entry: ShowcaseEntry; args: Args; setArg: (k: string, v: string | number | boolean) => void; resetArgs: () => void } = $props();

  const frameOnly = $derived(entry.stage?.mode === "frame");
  const view = $derived(q.get("view", "single"));
  // A wide frame entry opens at 768 where the screen has room for it; a
  // phone always opens on the 390 frame (a 768 frame would shrink to a stamp).
  let innerWidth = $state(typeof window !== "undefined" ? window.innerWidth : 0);
  const roomy = $derived(innerWidth >= 900);
  const vpAsked = $derived(q.get("vp", frameOnly ? (entry.stage?.vp === "768" && roomy ? "768" : "390") : "fluid"));
  const ground = $derived(q.get("ground", "neutral"));
  const density = $derived(q.get("density", "comfortable") === "compact" ? "compact" : "comfortable");
  const inspect = $derived(q.on("inspect"));
  const xray = $derived(q.on("xray"));
  const anatomy = $derived(q.on("anatomy"));
  /** The reader's zoom: an explicit choice, 100 % until made. A measuring tool turns it off (visibly) while it is on. */
  const zoomKey = $derived(["150", "200"].includes(q.get("zoom")) ? q.get("zoom") : "100");
  /** The anatomy pins drawn, by the inline layer or reported by the frame; null until measured. */
  let drawn = $state<number[] | null>(null);
  /** How far the inline specimen can be zoomed on its ground (the Specimen reports it); 2 until measured. */
  let zoomFit = $state(2);
  /** The most this component is drawn at (its own cap; 2 when it names none). */
  const zoomCap = $derived(entry.stage?.maxZoom ?? 2);
  /** The inline specimen's height at a phone's content width, by entry: the first frame is as tall as this until the frame reports its own. */
  let inline = $state({ id: "", h: 0 });
  const measured = $derived(drawn !== null);

  let panel = $state<"props" | "tokens" | "a11y">("props");
  let canvas: HTMLDivElement | undefined = $state();
  let hit = $state("");
  let canvasW = $state(0);
  /**
   * What frames reported about their specimen, by entry, preset and frame
   * width: a toggle back (390 to 768 to 390) draws the known height at once
   * instead of falling to the minimum for a frame or two. Until a new key is
   * reported, the last height of the same entry stands in for it.
   */
  let reportedH = $state<Record<string, number>>({});
  let lastReported = $state({ id: "", h: 0 });

  // ── Layout: the frames show at true size whenever the room allows (layout.ts).
  let gridW = $state(0);
  /** A 768 frame shows at true size, or at a labelled scale of at least MIN_SCALE, in this window; else 390 stands in for it, said in the readout. */
  const fits768 = $derived(tabletFits(gridW));
  const vp = $derived(effectiveVp(vpAsked, gridW));
  const fellBack = $derived(vp !== vpAsked);
  const frames = $derived(frameOnly || vp !== "fluid");
  const device = $derived(deviceFor(vp === "768" ? "768" : "390"));
  const split = $derived(view === "split");
  const columns = $derived(gridClass(frames, device));

  // ── The frame's size and scale, one model (frame-size.ts): the stage knows
  // the room, so it says the scale and the readout; the frame only draws.
  /**
   * The stage card's inside, from the layout decision (layout.ts) and not from
   * the measured canvas: the measurement lags a frame behind a layout change,
   * and the scale drawn from it was wrong for that frame.
   */
  const stageW = $derived(frames ? stageInnerWidth(device, gridW) || canvasW : canvasW);
  /** On a phone a frame is laid out at the width the stage has, at 100 %: a 390 frame scaled to 81 % set its text at 9 px. */
  const phone = $derived(!!stageW && stageW < 480);
  const frameW = $derived(vp === "768" ? 768 : phone ? Math.max(320, Math.min(390, stageW)) : 390);
  const frameDevice = $derived(phone ? ("none" as const) : device);
  const sizeKey = $derived(`${entry.id}|${vp}|${frameW}`);
  /** The frame's own padding round a specimen (FrameView's 81 px) on the inline specimen's phone height: a first guess, before the frame measures itself. A 768 frame has more width than the probe, so it keeps the minimum. */
  const seeded = $derived(frameKind(entry) === "fit" && vp === "390" && inline.id === entry.id && inline.h > 0 ? inline.h + 81 : 0);
  const reported = $derived(reportedH[sizeKey] ?? (lastReported.id === entry.id ? lastReported.h : seeded));
  const frameH = $derived(frameHeight(frameKind(entry), entry.stage?.height, reported, device));
  /** The air around the frames: p-5 under sm, p-8 from it, none for a phone's edge-to-edge frame. */
  const air = $derived(phone ? 0 : innerWidth >= 640 ? 64 : 40);
  /**
   * Dev only, for the owner's open ruling on Light | Dark at 1280 to 1440 (app#864
   * follow-up): `?ld=beside` draws the two frames side by side at whatever
   * labelled scale fits, so both options can be rendered from one build. A
   * production build has no such query.
   */
  const ldBeside = $derived(import.meta.env.DEV && q.get("ld", "") === "beside");
  const cols = $derived(split && (ldBeside || twoUp(device, 2, gridW)) ? 2 : 1);
  const scale = $derived(frames && stageW ? frameScale(frameW, frameDevice, cellWidth(stageW, air, cols)) : 1);
  const readout = $derived(
    frames ? t("stage.vp.readout", { w: frameW, h: frameH, p: scalePercent(scale) }) + (fellBack ? " · " + t("stage.vp.fellback", { w: frameW }) : "") : "",
  );
  /** Measuring tools see the component at 100 %: the zoom is off while one is on, and the Display menu says so. */
  const measuring = $derived(inspect || xray);
  /** The one zoom the inline specimen is drawn at: the trigger, the note and the transform all name it. */
  const drawnNow = $derived(measuring ? 1 : drawnZoom(Number(zoomKey) / 100, zoomCap, zoomFit));

  /** WS-13 (phones only, below md). */
  const phoneControls = $derived(ws("WS-13"));
  let stageEl: HTMLElement | undefined = $state();
  let panelEl: HTMLElement | undefined = $state();
  /** B: the Props button sits in the toolbar's second row; the floating one only once that row has scrolled away. */
  let inlineLauncher: HTMLButtonElement | undefined = $state();
  let floatLauncher: HTMLButtonElement | undefined = $state();
  let dockOpen = $state(false);
  let stageInView = $state(false);
  let inlineInView = $state(true);
  /**
   * The top bar's real bottom edge, safe-area inset included: both observers
   * read it the same way (one hard-coded 56 px, the other
   * read --chrome-bar-h without the notch, so in a standalone view the
   * Props button could hide under the bar while counted as in view).
   */
  function barBottom(): number {
    const bar = document.querySelector<HTMLElement>("[data-top-bar]");
    const r = bar?.getBoundingClientRect();
    if (r && r.height) return Math.max(0, Math.round(r.bottom));
    const v = getComputedStyle(document.documentElement).getPropertyValue("--chrome-bar-h").trim() || "3.5rem";
    return Math.round(parseFloat(v) * (v.endsWith("rem") ? 16 : 1));
  }
  onMount(() => {
    if (!stageEl) return;
    const io = new IntersectionObserver((xs) => (stageInView = xs.some((x) => x.isIntersecting)), { rootMargin: `-${barBottom()}px 0px -30% 0px` });
    io.observe(stageEl);
    return () => io.disconnect();
  });
  $effect(() => {
    const b = inlineLauncher;
    if (!b) return;
    const io = new IntersectionObserver((xs) => (inlineInView = xs.some((x) => x.isIntersecting)), { rootMargin: `-${barBottom()}px 0px 0px 0px` });
    io.observe(b);
    return () => io.disconnect();
  });
  /** What the dock opens on: Props, or Tokens when the specimen has no live props. */
  const hasControls = $derived(Object.keys(entry.controls ?? {}).length > 0);
  /**
   * `focus`: a reader's press puts focus on the dock's first control. The
   * controls moment opens it by script (pages/Moment.svelte) as a picture
   * other pages frame, and there focus would pull the keyboard into the
   * frame: a key pressed on the framing page would land in it.
   */
  async function openDock(focus = true) {
    if (!hasControls) panel = "tokens";
    dockOpen = true;
    // The stage in view above the dock: what the controls change stays on screen.
    canvas?.scrollIntoView({ block: "start", behavior: ui.reduced ? "auto" : "smooth" });
    await nextTick();
    if (!focus) return;
    (panelEl?.querySelector<HTMLElement>("[role=radio][tabindex='0']") ?? panelEl?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
  }
  function closeDock(refocus = true) {
    dockOpen = false;
    if (refocus) void nextTick().then(() => (inlineInView ? inlineLauncher : (floatLauncher ?? inlineLauncher))?.focus({ preventScroll: true }));
  }
  const docked = $derived(phoneControls === "B");
  const pinned = $derived(phoneControls === "C");
  /** On a phone the dock is a non-modal panel: focus that leaves it closes it, so Tab never lands on something it covers (2.4.11). */
  function onPanelFocusOut(e: FocusEvent) {
    if (!docked || !dockOpen || !panelEl) return;
    const to = e.relatedTarget as Node | null;
    if (to && panelEl.contains(to)) return;
    if (!to) return; // a click on nothing focusable: the dock stays
    // A launcher toggles the dock itself (its click follows this focus);
    // the specimen sits above the dock (openDock scrolled it there), so
    // trying it with the dock open keeps the dock (a tap on the live
    // button once closed it).
    if (to === inlineLauncher || to === floatLauncher) return;
    if (canvas?.contains(to)) return;
    closeDock(false);
  }
  /** A scripted click (`isTrusted` false) opens without moving focus; a press, mouse or key, moves it. */
  function toggleDock(e: MouseEvent) {
    if (dockOpen) closeDock();
    else void openDock(e.isTrusted);
  }


  function set(k: string, v: string | undefined) {
    setQuery({ [k]: v });
  }

  // The strip: one control's values, side by side under the stage.
  const strip = $derived.by(() => {
    if (entry.strip === false || frameOnly) return null;
    // Large specimens (wide stages, or ones that never magnify) are their own
    // composition: a strip of them would be a second page, not a strip.
    if (!entry.strip && (entry.stage?.width === "wide" || entry.stage?.maxZoom === 1)) return null;
    const ctl = entry.controls ?? {};
    const prop =
      entry.strip?.prop ??
      Object.entries(ctl).find(([, c]) => c.type === "select" && c.fromTv && c.options.length > 1)?.[0] ??
      Object.entries(ctl).find(([, c]) => c.type === "select" && c.options.length > 1 && c.options.length <= 8)?.[0];
    if (!prop) return null;
    const c = ctl[prop];
    const values = entry.strip?.values ?? (c?.type === "select" ? c.options : c?.type === "boolean" ? [false, true] : []);
    return values.length > 1 ? { prop, values } : null;
  });
</script>

<svelte:window bind:innerWidth />

<section bind:this={stageEl} aria-labelledby="sec-stage" data-section="stage" class="scroll-mt-20" data-phone-controls={phoneControls}>
  <h2 id="sec-stage" class="sc-sr">{t("cp.stage")}</h2>
  <div class="@container" bind:clientWidth={gridW}>
  <div class="grid grid-cols-1 gap-4 {columns}">
    <div
      class="flex min-w-0 flex-col overflow-hidden rounded-(--radius-stage) border border-(--sc-chrome-edge) bg-card shadow-(--elev-1-drop) {pinned
        ? 'max-md:sticky max-md:top-[calc(var(--chrome-bar-h)+env(safe-area-inset-top,0px)+0.5rem)] max-md:z-[5] max-md:max-h-[62svh]'
        : ''}"
      data-stage-card
    >
      <div class="border-b border-(--sc-chrome-edge)">
        <Toolbar
          {view}
          {vp}
          {ground}
          {density}
          {inspect}
          {xray}
          {anatomy}
          hasAnatomy={!!entry.anatomy?.length}
          {frameOnly}
          zoom={zoomKey}
          zoomable={!frames && zoomCap > 1}
          {zoomFit}
          {zoomCap}
          drawn={drawnNow}
          {measuring}
          {fits768}
          {readout}
          {set}
        >
          {#snippet lead()}
            {#if docked}
              <button
                bind:this={inlineLauncher}
                type="button"
                class="relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-ink-900 px-4 text-body font-semibold text-background hover:bg-ink-700 md:hidden"
                aria-expanded={dockOpen}
                aria-controls="sc-stage-panel"
                onclick={toggleDock}
                data-dock-open><PanelBottomOpen class="size-4" aria-hidden="true" />{hasControls ? t("stage.dock.open") : t("stage.tab.tokens")}</button
              >
            {/if}
          {/snippet}
        </Toolbar>
      </div>
      {#if density === "compact"}
        <p class="border-b border-(--sc-chrome-edge) bg-(--sc-chrome-sunk) px-4 py-2 text-meta leading-5 text-ink-700" data-chrome data-density-note>{t("stage.density.note")}</p>
      {/if}
      <StageCanvas
        {entry}
        {args}
        {view}
        {vp}
        {ground}
        {density}
        {inspect}
        {xray}
        {anatomy}
        zoom={Number(zoomKey) / 100}
        beside={ldBeside}
        {frameOnly}
        {pinned}
        {phone}
        {frameW}
        {frameH}
        {frameDevice}
        {scale}
        {fellBack}
        bind:canvas
        bind:canvasW
        bind:hit
        onsize={(h) => {
          reportedH[sizeKey] = h;
          lastReported = { id: entry.id, h };
        }}
        ondrawn={(d) => (drawn = d)}
        onfit={(f, h) => {
          zoomFit = f;
          inline = { id: entry.id, h };
        }}
      />
      {#if strip}
        <div class={pinned ? "max-md:hidden" : ""}><Strip {entry} {args} prop={strip.prop} values={strip.values} onpick={(v) => setArg(strip.prop, v)} /></div>
      {/if}
      {#if anatomy && entry.anatomy?.length}
        <ol class="flex flex-wrap gap-x-6 gap-y-2 border-t border-(--sc-chrome-edge) px-5 py-3 text-body text-ink-700" data-chrome>
          {#each entry.anatomy as p (p.n)}
            <!-- A part this state does not show (the open list, the error) is
                 said, not promised: its number is hollow and the row muted. -->
            {@const absent = measured && !drawn!.includes(p.n)}
            <li class="flex items-center gap-2 {absent ? 'text-ink-500' : ''}" data-anatomy-row={p.n} data-absent={absent ? "" : undefined}>
              <span class="sc-num grid size-5 place-items-center rounded-full text-micro font-bold {absent ? 'ring-1 ring-ink-300 text-ink-500' : 'bg-ink-900 text-background'}">{p.n}</span><span><Inline text={L(p.label)} /></span>{#if absent}<span class="text-meta">({t("stage.anatomy.absent")})</span>{/if}
            </li>
          {/each}
        </ol>
      {/if}
    </div>

    {#if docked}
      <!-- Only once the toolbar's Props button has scrolled away, and at the
           bottom right: centred over the stage it covered the specimen on
           the first screen of every page. -->
      <button
        bind:this={floatLauncher}
        type="button"
        class="fixed right-[calc(1rem+env(safe-area-inset-right,0px))] bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-[44] inline-flex min-h-11 items-center gap-2 rounded-full bg-ink-900 px-4 text-body font-semibold text-background shadow-(--elev-3-drop) md:hidden"
        hidden={!stageInView || inlineInView || dockOpen}
        aria-expanded={dockOpen}
        aria-controls="sc-stage-panel"
        onclick={toggleDock}
        data-chrome
        data-dock-float><PanelBottomOpen class="size-4" aria-hidden="true" />{hasControls ? t("stage.dock.open") : t("stage.tab.tokens")}</button
      >
    {/if}
    <StagePanel {entry} {args} {setArg} {resetArgs} bind:panel bind:panelEl {canvas} {hit} {docked} {dockOpen} onclose={() => closeDock()} onfocusout={onPanelFocusOut} />
  </div>
  </div>
</section>
