<!-- The stage's canvas: the specimen alone (single, or Day | Night side by side)
     or the same specimen in real viewport frames, plus the measuring layers
     (Inspect, X-ray, Anatomy). It owns what the frames need and nothing of
     the panel: the overlay's "Try it here", which page element had focus, the
     frame's size, and the measured hit area.

     Frames stay mounted while the view changes: Single to Light | Dark keeps
     the first frame and adds the second (one keyed list). -->
<script lang="ts">
  import { onMount, tick as nextTick } from "svelte";
  import type { Args, ShowcaseEntry } from "../contract";
  import Specimen from "./Specimen.svelte";
  import Frame from "./Frame.svelte";
  import XrayLayer from "./XrayLayer.svelte";
  import AnatomyLayer from "./AnatomyLayer.svelte";
  import Inspector from "./Inspector.svelte";
  import { ui } from "../route.svelte";
  import { t } from "../i18n/strings";
  import { deviceFor } from "./frame-size";
  import { specimenLabels } from "./specimen-labels";
  import { twoUpClass } from "./layout";

  let {
    entry,
    args,
    view,
    vp,
    ground,
    beside = false,
    density,
    inspect,
    xray,
    anatomy,
    zoom,
    frameOnly,
    pinned,
    canvas = $bindable(),
    canvasW = $bindable(0),
    // eslint-disable-next-line no-useless-assignment -- bindable output: written here, read by the parent
    hit = $bindable(""),
    phone,
    frameW,
    frameH,
    frameDevice,
    scale,
    fellBack = false,
    onsize,
    ondrawn,
    onfit,
  }: {
    entry: ShowcaseEntry;
    args: Args;
    view: string;
    vp: string;
    ground: string;
    /** Dev only: two frames side by side whatever the width (Stage's `?ld=beside`). */
    beside?: boolean;
    density: string;
    inspect: boolean;
    xray: boolean;
    anatomy: boolean;
    /** The reader's zoom for an inline specimen: 1, 1.5 or 2. */
    zoom: number;
    frameOnly: boolean;
    /** WS-13 C: the stage is pinned under the top bar on a phone and scrolls inside. */
    pinned: boolean;
    canvas?: HTMLDivElement | undefined;
    canvasW?: number;
    /** The first control's hit area, as text ("44 × 44 px"), or "" when nothing can be pressed. */
    hit?: string;
    /** A frame is laid out at the stage's own width, edge to edge (a phone). */
    phone: boolean;
    /** The frame's screen, in CSS px, and the device edge it is drawn in: the stage's model (frame-size.ts). */
    frameW: number;
    frameH: number;
    frameDevice: "phone" | "tablet" | "none";
    /** The scale the frames are shown at, computed by the stage from the room. */
    scale: number;
    /** 768 was asked for and 390 is drawn: the frame says so under itself where the toolbar's readout is hidden. */
    fellBack?: boolean;
    /** The specimen's own height, reported by a frame. */
    onsize: (h: number) => void;
    /** The anatomy pins drawn, by the inline layer or reported by a frame. */
    ondrawn: (parts: number[] | null) => void;
    /** The most the inline specimen's ground leaves room to zoom (1: none). */
    onfit: (fit: number, height: number) => void;
  } = $props();

  const frames = $derived(frameOnly || vp !== "fluid");
  const device = $derived(deviceFor(vp === "768" ? "768" : "390"));
  const split = $derived(view === "split");
  const labels = $derived(specimenLabels(entry));
  /** Measuring tools see the component at 100 %; Anatomy keeps the zoom, so a small part's pins have room. */
  const measuring = $derived(inspect || xray);
  const zoomed = $derived(measuring ? 1 : Math.min(zoom, entry.stage?.maxZoom ?? 2));
  /** What the reader asked for: the note names it next to what is drawn ("200 % does not fit here, shown at 120 %"). */
  const asked = $derived(measuring ? 1 : zoom);

  // ── The frame's route: the entry, its non-default args, and the ground.
  /** Bumped when a live overlay closed: the frame remounts its picture open. */
  let nonce = $state(0);
  const frameRoute = $derived.by(() => {
    const qs: [string, string][] = [];
    for (const [k, v] of Object.entries(args)) {
      if (v === undefined || v === "") continue;
      // false is written as 0: dropped, the frame fell back to a default-true
      // control's default and showed PageHeader's back link after it was off.
      qs.push([k, v === true ? "1" : v === false ? "0" : String(v)]);
    }
    qs.push(["ground", ground]);
    if (density === "compact") qs.push(["density", "compact"]);
    if (inspect) qs.push(["inspect", "1"]);
    if (xray) qs.push(["xray", "1"]);
    // The frame draws its own pins (FrameView): the layer cannot reach into an iframe.
    if (anatomy) qs.push(["anatomy", "1"]);
    if (nonce) qs.push(["n", String(nonce)]);
    return `/c/${entry.id}?${qs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&")}`;
  });

  // ── Overlay pages: the frame is a picture until "Try it here" (its dialog took focus on load and held Tab).
  const overlayFrame = $derived(frameOnly && entry.group === "overlays");
  let frameLive = $state(false);
  let tryBtn: HTMLButtonElement | undefined = $state();
  function frameEscape() {
    frameLive = false;
    void nextTick().then(() => tryBtn?.focus({ preventScroll: true }));
  }
  function frameClosed() {
    nonce += 1;
    frameEscape();
  }
  /** The last element the reader had focus on in the page itself, outside every frame. */
  let pageFocus: HTMLElement | null = null;
  onMount(() => {
    const track = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el.tagName !== "IFRAME") pageFocus = el;
    };
    document.addEventListener("focusin", track);
    return () => document.removeEventListener("focusin", track);
  });
  /**
   * A quiet overlay frame whose dialog took focus on mount hands it back
   * (sc:steal); the page then puts it back where the reader was, or on the
   * route's heading for a reader who just arrived, unless it already sits
   * elsewhere in the page. After Esc that is "Try it here": the picture
   * remounts open, and under load its dialog's grab came after the page had
   * focused Try, which then sent focus to the heading.
   */
  function keepPageFocus() {
    if (document.activeElement?.tagName !== "IFRAME") return;
    const back = pageFocus?.isConnected ? pageFocus : document.querySelector<HTMLElement>("main#main h1");
    back?.focus({ preventScroll: true });
  }

  // ── The hit area of the live specimen's first control. A frame measures its
  // own and reports it (sc:hit); an inline specimen is measured here, once per
  // change of what it shows.
  const CONTROL = "button, a[href], input, select, textarea, [role=radio], [role=tab], [tabindex='0']";
  const fmt = (r: { width: number; height: number }) => `${Math.round(r.width)} × ${Math.round(r.height)} px`;
  $effect(() => {
    if (frames) return;
    // Measured once the inputs settle; a measurement of inputs that changed since is dropped.
    const stamp = tick;
    const id = requestAnimationFrame(() => {
      if (stamp !== tick) return;
      const el = canvas?.querySelector<HTMLElement>(`[data-specimen]:not([inert] *) :is(${CONTROL})`);
      hit = el ? fmt(el.getBoundingClientRect()) : "";
    });
    return () => cancelAnimationFrame(id);
  });
  $effect(() => {
    if (frames && entry.id) hit = "";
  });
  const onframehit = (size: { w: number; h: number } | null) => (hit = size ? fmt({ width: size.w, height: size.h }) : "");

  /** Layers re-measure when what they measure changes. */
  const tick = $derived(JSON.stringify(args) + view + vp + ground + density + zoomed);
  const slots = $derived(split ? [{ key: "a", th: "day" as const }, { key: "b", th: "night" as const }] : [{ key: "a", th: ui.theme }]);
  /** A page shell: edge to edge in its frame. */
  /** The frames' label row takes the top air, so a frame stands where it stood before every frame was named. */
  const pad = $derived(phone ? "p-0" : "px-5 pt-0.5 pb-5 sm:px-8 sm:pt-0.5 sm:pb-8");
</script>

<div bind:this={canvas} bind:clientWidth={canvasW} class="relative flex flex-1 flex-col [&>*:first-child]:flex-1 {pinned ? 'max-md:min-h-0 max-md:overflow-hidden' : ''}" data-stage-canvas data-view={view} data-vp={vp}>
  {#if frames}
    <!-- Every frame is named, in Single too: the label row is there in both
         views, so the kept first frame stays put when Light | Dark adds the
         second (app#864 follow-up: it moved 28 px down). Not on a phone's
         edge-to-edge frame in Single: the stage pins under the bar there, and
         a label row would push an overlay's heading below the first screen. -->
    <div class="grid grid-cols-1 gap-6 {pad} {split ? (beside ? 'grid-cols-2' : twoUpClass(device, 2)) : ''} sc-ground-{ground}" data-frames>
      {#each slots as slot, i (slot.key)}
        <figure class="m-0 flex min-w-0 flex-col items-center gap-2">
          <Frame
            route={frameRoute}
            theme={slot.th}
            lang={ui.lang}
            width={frameW}
            height={frameH}
            device={frameDevice}
            {scale}
            caption={(canvasW ?? 0) < 768 && i === 0}
            note={fellBack && i === 0 ? t("stage.vp.fellback", { w: frameW }) : ""}
            bleed={phone}
            label={split || !phone ? t(slot.th === "day" ? "theme.day" : "theme.night") : ""}
            title={t("stage.frame", { name: entry.title, w: frameW }) + (split ? " · " + t(slot.th === "day" ? "theme.day" : "theme.night") : "")}
            quiet={overlayFrame}
            inert={overlayFrame && !(frameLive && i === 0)}
            live={frameLive && i === 0}
            onsteal={keepPageFocus}
            onescape={overlayFrame ? frameEscape : undefined}
            onclosed={overlayFrame ? frameClosed : undefined}
            {onsize}
            onanatomy={i === 0 ? ondrawn : undefined}
            onhit={i === 0 ? onframehit : undefined}
          />
        </figure>
      {/each}
      {#if overlayFrame}
        <!-- The frame is a picture until asked: Tab and the page's keys stay
             on the page, and Esc inside it comes back here. -->
        <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center {phone ? 'px-4 pb-4' : ''} {split ? 'col-span-full' : ''}" data-chrome data-frame-try>
          <p class="sc-balance text-meta text-ink-500">{frameLive ? t("stage.frame.live") : t("stage.frame.overlay")}</p>
          {#if !frameLive}
            <button bind:this={tryBtn} type="button" class="inline-flex min-h-11 items-center rounded-full bg-card px-4 text-body font-semibold text-ink-900 shadow-(--elev-1-drop) ring-1 ring-(--sc-chrome-edge) hover:bg-secondary" onclick={() => (frameLive = true)} data-frame-try-btn>{t("ql.try")}</button>
          {/if}
        </div>
      {/if}
    </div>
  {:else if split}
    <div class="grid grid-cols-1 md:grid-cols-2">
      <Specimen {entry} {args} {ground} {density} theme="day" label={t("theme.day")} zoom={zoomed} {asked} {onfit} {...labels} />
      <Specimen {entry} {args} {ground} {density} theme="night" twin label={t("theme.night")} zoom={zoomed} {asked} {...labels} />
    </div>
  {:else}
    <Specimen {entry} {args} {ground} {density} minH={ui.coarse ? 240 : 320} zoom={zoomed} {asked} {onfit} {...labels} />
  {/if}
  {#if inspect && !frames}
    <!-- Inspect measures at 100 %: the caption slot says so and what to do. -->
    <p class="sc-balance pointer-events-none absolute right-3 bottom-2.5 left-3 text-right text-micro text-ink-500" data-chrome data-inspect-hint>{t("insp.hint")}</p>
  {/if}
  <XrayLayer root={canvas} on={xray} {tick} />
  <!-- In frame mode the frame draws and reports its own pins (sc:anatomy):
       the inline layer has nothing to measure and must not say "none". -->
  {#if !frames}<AnatomyLayer root={canvas} on={anatomy} pins={entry.anatomy ?? []} {tick} {ondrawn} />{/if}
</div>
<Inspector root={canvas} on={inspect && !frames} />
