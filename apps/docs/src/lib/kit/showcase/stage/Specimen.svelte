<!-- One live specimen on its ground. With `theme` set it becomes a twin that
     carries data-theme + .dark + data-kit-theme on ONE element (aurora.css
     applies Night only where both sit together). A `twin` is for looking:
     aria-hidden and inert, so it adds no second tab stop.

     A specimen is shown at its true size. `zoom` is the reader's explicit
     choice (the Display menu's Zoom, 100 % by default), a transform that never
     changes by itself: no tool, no resize and no measurement alters it, and
     only a specimen too wide for its ground is held back to what fits, said
     out loud. Inspect, X-ray and Anatomy measure at 100 %. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Args, ShowcaseEntry } from "../contract";
  import Xr from "./Xr.svelte";

  let {
    entry,
    args,
    ground = "neutral",
    density = "comfortable",
    theme = null,
    twin = false,
    label = "",
    minH = 300,
    zoom: wanted = 1,
    asked = undefined,
    edge = false,
    ariaLabel = undefined,
    zoomNote = undefined,
    onfit = undefined,
  }: {
    entry: ShowcaseEntry;
    args: Args;
    ground?: string;
    /** Sets data-aurora-density on the specimen: the core density axis. */
    density?: string;
    theme?: "day" | "night" | null;
    twin?: boolean;
    label?: string;
    minH?: number;
    /** The reader's explicit zoom (1 = true size). */
    zoom?: number;
    /** What the reader asked for, where the component's own cap held `zoom` back: the note names it (default: `zoom`). */
    asked?: number;
    /** A page shell in a frame: edge to edge, no air round it. */
    edge?: boolean;
    /** The group's name; the entry's title where the page has none (a frame), see specimen-labels.ts. */
    ariaLabel?: string;
    /** The zoom note's text for the drawn percent and the percent asked for; none, no note. */
    zoomNote?: (percent: number, asked: number, cause: "room" | "cap") => string;
    /**
     * What the stage needs of the specimen it shows inline: the most this
     * ground leaves room for, as a factor of true size (1: none), so the
     * Display menu offers only what can be drawn; and the specimen's height
     * as it lays out at the 390 phone's content width, which seeds a
     * frame's first height (no jump when a reader switches to a viewport).
     */
    onfit?: (fit: number, phoneHeight: number) => void;
  } = $props();

  // "none": the frame paints the ground itself, under a backdrop page.
  const groundClass = $derived(ground === "none" ? "" : ground === "card" ? "sc-ground-card" : ground === "grid" ? "sc-ground-grid" : ground === "wash" ? "sc-ground-wash" : "sc-ground-neutral");
  const widthClass = $derived(entry.stage?.width === "wide" ? "w-full max-w-3xl" : entry.stage?.width === "narrow" ? "w-full max-w-sm" : "");

  let area: HTMLDivElement | undefined = $state();
  let box: HTMLDivElement | undefined = $state();
  /** The room the ground leaves: 1 = none, 2 = the specimen could be drawn twice as large; 0 until measured, so the first measure is always reported. */
  let fit = $state(0);
  /** The box's own (unscaled) height, as last measured. */
  let boxH = $state(0);
  let height = 0;
  /**
   * The drawn zoom: what was asked, held back to what the ground leaves.
   * Derived, so a new zoom asked for needs no re-measure and no effect that
   * reads the asked zoom only to re-run (the F10 follow-up).
   */
  const zoom = $derived(Math.max(1, Math.min(wanted, fit || 1)));
  /** Room for the zoomed height: a transform does not grow its box. */
  const room = $derived(zoom > 1 ? Math.ceil(((zoom - 1) * boxH) / 2) : 0);

  /** Held back only where the zoomed specimen would be wider than its ground. */
  function measure() {
    if (!area || !box) return;
    const cs = getComputedStyle(area);
    const aw = area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const w = box.offsetWidth;
    if (!w || aw <= 0) return;
    const room_ = Math.max(1, Math.floor((aw / w) * 20) / 20);
    // The specimen at a phone's content width (390 less the frame's 2 × 20 px of
    // air), measured and restored in one go: nothing paints, and the box's own
    // observer sees no change.
    let h = height;
    if (!twin && !edge && onfit) {
      const was = box.style.width;
      box.style.width = "350px";
      h = box.offsetHeight;
      box.style.width = was;
    }
    if (room_ !== fit || h !== height) {
      fit = room_;
      height = h;
      if (!twin) onfit?.(fit, h);
    }
    boxH = box.offsetHeight;
  }

  // The ground's room is always watched: the Display menu offers a zoom only
  // where one can be drawn, and says so where it cannot.
  // Its dependencies are the two elements; what measure() reads and writes
  // (fit, the box height) is untracked, so a measure never re-runs it.
  $effect(() => {
    const ro = new ResizeObserver(measure);
    if (area) ro.observe(area);
    if (box) ro.observe(box);
    untrack(measure);
    return () => ro.disconnect();
  });
</script>

<div
  class="relative h-full min-w-0 {theme === 'night' ? 'dark' : ''} {theme ? 'text-foreground' : ''}"
  data-theme={theme ? "aurora" : undefined}
  data-kit-theme={theme ?? undefined}
  aria-hidden={twin ? "true" : undefined}
  inert={twin}
>
  {#if label}
    <span class="sc-twin-label absolute top-3 left-3 z-[1] rounded-full bg-card/90 px-2.5 py-1 text-micro font-semibold tracking-wide text-ink-700 shadow-(--elev-1-drop)"
      >{label}</span
    >
  {/if}
  <div
    bind:this={area}
    data-specimen={entry.id}
    data-aurora-density={density}
    data-zoom={zoom}
    aria-label={twin ? undefined : (ariaLabel ?? entry.title)}
    role={twin ? undefined : "group"}
    class="relative flex h-full justify-center overflow-hidden {edge ? 'items-stretch' : 'px-5 sm:px-10'} {groundClass} {edge ? '' : ground === 'none' ? 'items-end pt-10 pb-16' : 'items-center py-10'}"
    style:min-height={minH ? `${minH}px` : undefined}
  >
    <div
      bind:this={box}
      class="flex min-w-0 origin-center justify-center transition-transform duration-(--sc-dur-base) ease-(--sc-ease-stage) motion-reduce:transition-none {edge ? 'w-full' : widthClass}"
      style:transform={zoom !== 1 ? `scale(${zoom})` : undefined}
      style:margin-block={room ? `${room}px` : undefined}
      lang="de"
    >
      <Xr name={entry.title}>{@render entry.playground(args)}</Xr>
    </div>
    {#if (asked ?? wanted) > 1 && !twin && zoomNote}
      <span class="sc-num pointer-events-none absolute right-3 bottom-2.5 text-micro text-ink-500" data-chrome data-zoom-note
        >{zoomNote(Math.round(zoom * 100), Math.round((asked ?? wanted) * 100), zoom < wanted ? "room" : "cap")}</span
      >
    {/if}
  </div>
</div>
