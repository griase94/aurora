<!-- The stage toolbar: View, Viewport, one Display menu (Density and
     Ground: settings, not views) and the three tools. One row from a tablet
     up; on a phone View and Display share the first row and the tools the
     second. Every control keeps its options on one line and wraps as a whole
     (a segmented control wrapping inside its fixed 44 px track hid Compact and Grid on 48 pages, and their radios still took focus). On a
     phone the viewport presets are gone (a 390 frame means nothing on a 390
     screen). -->
<script lang="ts">
  import { SegmentedControl } from "../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import ScanSearch from "@lucide/svelte/icons/scan-search";
  import SquareDashed from "@lucide/svelte/icons/square-dashed";
  import CircleDot from "@lucide/svelte/icons/circle-dot";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import * as Menu from "../../../../../../../packages/svelte/src/lib/components/ui/dropdown-menu/index.js";
  import ToolButton from "./ToolButton.svelte";
  import { t } from "../i18n/strings";
  import type { Snippet } from "svelte";

  let {
    view,
    vp,
    ground,
    density,
    inspect,
    xray,
    anatomy,
    hasAnatomy,
    frameOnly,
    zoom,
    zoomable,
    zoomFit,
    zoomCap,
    drawn,
    measuring,
    fits768,
    readout,
    set,
    lead,
  }: {
    view: string;
    vp: string;
    ground: string;
    density: string;
    inspect: boolean;
    xray: boolean;
    anatomy: boolean;
    hasAnatomy: boolean;
    frameOnly: boolean;
    /** The reader's zoom for an inline specimen (100, 150, 200); only offered while `zoomable`. */
    zoom: string;
    zoomable: boolean;
    /** How far the specimen can be drawn above true size on its ground (1: not at all). */
    zoomFit: number;
    /** The most this component is drawn at, as a factor of true size (its `stage.maxZoom`; 2 when it names none). */
    zoomCap: number;
    /** The zoom the specimen is drawn at, as a factor of true size (`drawnZoom`): the one figure the trigger names. */
    drawn: number;
    /** Inspect or X-ray is on: they measure at 100 %, so the zoom is off (and the menu says so) while one is. */
    measuring: boolean;
    /** A 768 frame shows at true size in this window (else the preset is offered greyed, with the reason). */
    fits768: boolean;
    /** "390 × 612 px · 100 %": what the frame in view measures, in words. */
    readout: string;
    set: (k: string, v: string | undefined) => void;
    /** Before the tools: the phone's Props button (WS-13 B), so the tools' row is never theirs alone. */
    lead?: Snippet;
  } = $props();
  // Coarse pointers: a 44 px track whose options are 34 px inside its 5 px
  // inset; showcase.css extends each option's hit area to the track's edge.
  const seg =
    "shrink-0 flex-nowrap max-w-none [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:[&_[role=radio]]:h-full";
  /** What the Display menu holds differs from its default: said on the trigger. */
  /** The drawn zoom in percent; the trigger says it next to what was asked, when the two differ. */
  const drawnPct = $derived(Math.round(drawn * 100));
  const zoomNote = $derived(Number(zoom) === drawnPct ? `${zoom}\u00a0%` : `${zoom}\u00a0% \u2192 ${drawnPct}\u00a0%`);
  /** The component's own cap in percent, when it is below the largest choice: the choices above it cannot be drawn. */
  const capPct = $derived(Math.round(zoomCap * 100));
  /** No room to zoom at all: the choices above 100 % cannot be drawn, so the menu does not offer them. */
  const noRoom = $derived(zoomFit < 1.05);
  const capped = $derived(capPct < 200 && !noRoom);
  /** Phones: the tools hide behind one button; how many are on is said on it. */
  let toolsOpen = $state(false);
  const toolsOn = $derived([inspect, xray, anatomy].filter(Boolean).length);
  const displayNote = $derived(
    [zoom !== "100" && zoomable && !measuring ? zoomNote : "", density === "compact" ? t("stage.density.compact") : "", ground !== "neutral" ? t(`stage.ground.${ground}` as "stage.ground.card" | "stage.ground.grid" | "stage.ground.wash") : ""].filter(Boolean).join(", "),
  );
</script>

<!-- A size container: under 42rem the tools drop their key letters (still in
     their title and the keys sheet) and the bar tightens its gaps, so 1280's
     40rem stage card keeps one row (11 px short, the three tools wrapped
     alone), also beside the 15 px classic scrollbar of Windows and Linux. -->
<div class="@container">
<div role="toolbar" aria-label={t("stage.toolbar")} data-chrome class="flex flex-wrap items-center gap-2 px-3 py-2.5 @max-[42rem]:gap-1.5 @max-[42rem]:px-2.5">
  <SegmentedControl
    size="row"
    class={seg}
    aria-label={t("stage.view")}
    value={view}
    onValueChange={(v) => set("view", v === "single" ? undefined : v)}
    options={[
      { value: "single", label: t("stage.view.single") },
      { value: "split", label: t("stage.view.split") },
    ]}
  />
  <div class="hidden shrink-0 sm:block" title={!fits768 ? t("stage.vp.nofit") : undefined}>
    <!-- The reason 768 is greyed out, for keyboard, touch and screen readers: a title reaches none of them. -->
    {#if !fits768}<span id="sc-vp-nofit" class="sc-sr">{t("stage.vp.nofit")}</span>{/if}
    <SegmentedControl
      size="row"
      class={seg}
      aria-describedby={!fits768 ? "sc-vp-nofit" : undefined}
      aria-label={t("stage.vp")}
      value={vp}
      onValueChange={(v) => set("vp", v === "fluid" ? undefined : v)}
      options={[
        { value: "fluid", label: t("stage.vp.fluid"), disabled: frameOnly },
        { value: "390", label: "390" },
        { value: "768", label: "768", disabled: !fits768 && vp !== "768" },
      ]}
    />
  </div>
  <Menu.Root>
    <Menu.Trigger
      class="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-(--sc-chrome-edge) px-2.5 text-body font-medium whitespace-nowrap text-ink-700 hover:bg-secondary hover:text-ink-900 data-[state=open]:bg-secondary [@media(pointer:coarse)]:h-11"
      data-display-menu
    >
      <SlidersHorizontal class="size-4" aria-hidden="true" />{t("stage.display")}{#if displayNote}<span class="font-normal text-ink-500">· {displayNote}</span>{/if}<ChevronDown class="size-4 text-ink-500" aria-hidden="true" />
    </Menu.Trigger>
    <Menu.Content data-chrome align="start" collisionPadding={12} class="min-w-[13rem]">
      {#if zoomable}
        <Menu.Label class="text-meta font-semibold text-ink-500">{t("stage.zoom.label")}</Menu.Label>
        <Menu.RadioGroup value={measuring ? "100" : zoom} onValueChange={(v) => set("zoom", v === "100" ? undefined : v)}>
          <Menu.RadioItem value="100">100&nbsp;%</Menu.RadioItem>
          <Menu.RadioItem value="150" disabled={measuring || noRoom || capPct < 150}>150&nbsp;%</Menu.RadioItem>
          <Menu.RadioItem value="200" disabled={measuring || noRoom || capPct < 200}>200&nbsp;%</Menu.RadioItem>
        </Menu.RadioGroup>
        {#if noRoom && !measuring}<p class="px-2 pb-1.5 text-micro text-ink-500" data-zoom-none>{t("stage.zoom.none")}</p>{/if}
        {#if capped && !measuring}<p class="px-2 pb-1.5 text-micro text-ink-500" data-zoom-cap>{t("stage.zoom.cap", { p: capPct })}</p>{/if}
        {#if measuring}<p class="px-2 pb-1.5 text-micro text-ink-500" data-zoom-off>{t("stage.zoom.off")}</p>{/if}
        <Menu.Separator />
      {/if}
      <Menu.Label class="text-meta font-semibold text-ink-500">{t("stage.density")}</Menu.Label>
      <Menu.RadioGroup value={density} onValueChange={(v) => set("density", v === "comfortable" ? undefined : v)}>
        <Menu.RadioItem value="comfortable">{t("stage.density.comfortable")}</Menu.RadioItem>
        <Menu.RadioItem value="compact">{t("stage.density.compact")}</Menu.RadioItem>
      </Menu.RadioGroup>
      <Menu.Separator />
      <Menu.Label class="text-meta font-semibold text-ink-500">{t("stage.ground")}</Menu.Label>
      <!-- Neutral is the default ground: the specimen is judged on the
           quiet shade the wall uses; the brand wash is an opt-in. -->
      <Menu.RadioGroup value={ground} onValueChange={(v) => set("ground", v === "neutral" ? undefined : v)}>
        <Menu.RadioItem value="neutral">{t("stage.ground.neutral")}</Menu.RadioItem>
        <Menu.RadioItem value="wash">{t("stage.ground.wash")}</Menu.RadioItem>
        <Menu.RadioItem value="card">{t("stage.ground.card")}</Menu.RadioItem>
        <Menu.RadioItem value="grid">{t("stage.ground.grid")}</Menu.RadioItem>
      </Menu.RadioGroup>
    </Menu.Content>
  </Menu.Root>
  {@render lead?.()}
  <!-- From a tablet the three tools sit in the bar, each with its label. On a
       phone they are behind one labelled button, so the bar never shows bare
       glyphs: the button says "Tools" and how many are on. -->
  <button
    type="button"
    class="ml-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-body font-medium whitespace-nowrap transition-colors duration-(--sc-dur-quick) @min-[46rem]:hidden [@media(pointer:coarse)]:h-11 {toolsOn ? 'border-ink-900 bg-ink-900 text-background' : 'border-(--sc-chrome-edge) text-ink-700 hover:bg-secondary hover:text-ink-900'}"
    aria-expanded={toolsOpen}
    aria-controls="sc-tools"
    onclick={() => (toolsOpen = !toolsOpen)}
    data-tools-toggle
  >
    <ScanSearch class="size-4" aria-hidden="true" />{t("stage.tools")}{#if toolsOn}<span class="sc-num font-normal">· {toolsOn}</span>{/if}<ChevronDown class="size-4 transition-transform {toolsOpen ? 'rotate-180' : ''}" aria-hidden="true" />
  </button>
  <div id="sc-tools" class="items-center gap-1 {toolsOpen ? 'flex basis-full flex-wrap' : 'hidden'} @min-[46rem]:ml-auto @min-[46rem]:flex @min-[46rem]:basis-auto @min-[46rem]:shrink-0" role="group" aria-label={t("stage.tools")}>
    <ToolButton pressed={inspect} label={t("stage.inspect")} kbd="I" onclick={() => set("inspect", inspect ? undefined : "1")}
      ><ScanSearch class="size-4" /></ToolButton
    >
    <ToolButton pressed={xray} label={t("stage.xray")} kbd="X" onclick={() => set("xray", xray ? undefined : "1")}
      ><SquareDashed class="size-4" /></ToolButton
    >
    {#if hasAnatomy}
      <ToolButton pressed={anatomy} label={t("stage.anatomy")} kbd="A" onclick={() => set("anatomy", anatomy ? undefined : "1")}
        ><CircleDot class="size-4" /></ToolButton
      >
    {/if}
  </div>
  <!-- The frame's size in words, on a line of its own: beside the tools it took
       their labels (at 1440 with a 390 frame all three fell back to glyphs). -->
  {#if readout}<p class="sc-num hidden basis-full px-0.5 text-meta text-ink-500 @min-[48rem]:block" data-frame-readout>{readout}</p>{/if}
</div>
</div>
