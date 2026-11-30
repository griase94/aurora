<!-- A true viewport: a same-origin iframe of frame.html (the frame's own
     entry: no shell, only the specimen), drawn in a device edge. It shows at
     100 % whenever the room allows and otherwise at a labelled scale; the
     page around it (Stage) decides the layout so that scale stays honest.
     Where the single file has no frame.html, the frame is the same page in a
     #frame= hash, or a srcdoc built from this document.

     Until the frame says how tall its specimen is (sc:size) the screen shows
     a skeleton, then fades the picture in: no blank phone.

     `quiet`: the frame is a picture until the page around it says otherwise
     (the quick look's and an overlay page's "Try it here"). An open dialog
     inside it moves focus on mount; a quiet frame hands that focus straight
     back (`onsteal`), so the page keeps its own. `live` lets it take focus,
     and puts it on the open overlay's first control. An Esc that nothing
     inside used comes back as `onescape`; without one it is replayed on the
     page around the frame. A hotkey pressed inside is replayed on the page
     too (sc:key), so the page runs it and the frame never does. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { t } from "../i18n/strings";
  import { ui, type Brand, type Lang, type Theme } from "../route.svelte";
  import { onFromFrame, sendToFrame } from "../frame/channel";
  import { DEVICE, frameScale, scalePercent } from "./frame-size";

  let {
    route,
    theme,
    lang,
    width,
    height,
    title,
    maxScale = 1,
    device = "phone",
    inert = false,
    quiet = false,
    live = false,
    onsteal,
    onescape,
    onclosed,
    onsize,
    onanatomy,
    onhit,
    scale: given,
    caption = true,
    note = "",
    label = "",
    bleed = false,
  }: {
    route: string;
    theme: Theme;
    lang: Lang;
    /** The screen's width in CSS px (the frame's own viewport). */
    width: number;
    /** The screen's height in CSS px. */
    height: number;
    title: string;
    maxScale?: number;
    /** The device edge: a phone, a tablet, or none (a pattern's own screen). */
    device?: "phone" | "tablet" | "none";
    inert?: boolean;
    quiet?: boolean;
    live?: boolean;
    onsteal?: () => void;
    onescape?: () => void;
    /** A live frame's overlay closed (its Esc, its close button): the page takes the reader back. */
    onclosed?: () => void;
    /** The specimen's own height, reported by a non-overlay frame. */
    onsize?: (h: number) => void;
    /** The anatomy pins the frame drew (null: not measured). */
    onanatomy?: (parts: number[] | null) => void;
    /** The first control's hit area in the frame, in the frame's px (null: nothing to press). */
    onhit?: (size: { w: number; h: number } | null) => void;
    /**
     * The scale the page around computed (Stage knows the room and says it in
     * its readout). Without one the frame measures its own box (frameScale).
     */
    scale?: number;
    /** Say "shown at 80 %" under the frame; the stage turns it off where its toolbar says it. */
    caption?: boolean;
    /** A sentence under the frame where the toolbar's readout is hidden (768 fell back to 390). */
    note?: string;
    /** A name set in a slim row above the frame's left edge (Light | Dark). */
    label?: string;
    /** The frame runs edge to edge in its card (a phone): the label row has its own inset, or the name touches the card's border. */
    bleed?: boolean;
  } = $props();

  let box: HTMLDivElement | undefined = $state();
  let cw = $state(0);
  let iframe: HTMLIFrameElement | undefined = $state();
  let ready = $state(false);
  /** The specimen has been measured: the skeleton gives way to it. */
  let shown = $state(false);
  let srcdoc = $state<string | null>(null);
  const edge = $derived(DEVICE[device].bezel);
  const outerW = $derived(width + 2 * edge);
  const outerH = $derived(height + 2 * edge);
  const scale = $derived(given ?? (cw ? Math.min(maxScale, frameScale(width, device, cw)) : maxScale));
  /** Held at the floor, the frame is wider than its box and the box scrolls. */
  const overflows = $derived(!!cw && outerW * scale > cw + 1);

  const withState = (r: string, th: string, lg: string) => `${r}${r.includes("?") ? "&" : "?"}theme=${th}&lang=${lg}&brand=${ui.brand}${quiet ? "&quiet=1" : ""}`;
  /** The multi-file site boots frame.html beside this page; the single file has one document. */
  const frameDoc = untrack(() => (__SC_SINGLE__ ? `${location.pathname}${location.search}` : new URL("./frame.html", location.href).pathname));
  const initialSrc = untrack(() => `${frameDoc}#frame=${withState(route, theme, lang)}`);

  function post(r: string, th: Theme, lg: Lang, brand: Brand, singleKeys: boolean) {
    sendToFrame(iframe?.contentWindow, { type: "sc:frame", route: quiet ? `${r}${r.includes("?") ? "&" : "?"}quiet=1` : r, theme: th, lang: lg, brand, singleKeys }, !!srcdoc);
  }
  // What the frame shows follows the page: every input is read here, so a
  // change of any of them is the cue to post again.
  $effect(() => {
    if (ready) post(route, theme, lang, ui.brand, ui.singleKeys);
  });
  // Live or still: the frame lets focus in, and puts it on the open overlay.
  $effect(() => {
    const on = live;
    if (!ready || !quiet) return;
    sendToFrame(iframe?.contentWindow, { type: on ? "sc:live" : "sc:still" }, !!srcdoc);
  });

  function buildSrcdoc(): string {
    const cfg = JSON.stringify({ route, theme, lang, brand: ui.brand });
    const base = location.href.split("#")[0]!;
    // `<\/script>`: a literal closing tag would end this component's own script block.
    const html = document.documentElement.outerHTML.replace(
      /<head([^>]*)>/,
      // eslint-disable-next-line no-useless-escape
      `<head$1><base href="${base}"><script>window.__SC_FRAME__=${cfg.replace(/</g, "\\u003c")}<\/script>`,
    );
    return "<!doctype html>" + html;
  }

  /** A hotkey from the frame runs on the page, as if pressed on the frame's element. */
  function replayKey(key: string, code: string, meta: boolean, ctrl: boolean) {
    iframe?.dispatchEvent(new KeyboardEvent("keydown", { key, code, metaKey: meta, ctrlKey: ctrl, bubbles: true, cancelable: true }));
  }

  onMount(() => {
    const off = onFromFrame(
      () => iframe?.contentWindow,
      (m) => {
        if (m.type === "sc:steal") onsteal?.();
        else if (m.type === "sc:escape") {
          // The frame's unused Esc: the page's handler, or replayed on the page around it.
          if (onescape) onescape();
          else iframe?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
        } else if (m.type === "sc:closed") onclosed?.();
        else if (m.type === "sc:shown") shown = true;
        else if (m.type === "sc:size") {
          if (m.h > 0) {
            shown = true;
            onsize?.(m.h);
          }
        } else if (m.type === "sc:anatomy") onanatomy?.(m.parts);
        else if (m.type === "sc:hit") onhit?.(m.size);
        else if (m.type === "sc:key") replayKey(m.key, m.code, m.meta, m.ctrl);
        else if (m.type === "sc:ready") {
          ready = true;
          post(route, theme, lang, ui.brand, ui.singleKeys);
        }
      },
    );
    // The single file with no document of its own to load: ?srcdoc on the page
    // URL forces the fallback so it can be proven, and a page opened from
    // file:// (origin "null") never gets an answer from a same-URL frame.
    if (__SC_SINGLE__ && (/[?&]srcdoc\b/.test(location.search) || location.origin === "null")) srcdoc = buildSrcdoc();
    const ro = new ResizeObserver(() => (cw = box?.clientWidth ?? 0));
    if (box) ro.observe(box);
    cw = box?.clientWidth ?? 0;
    return () => {
      off();
      ro.disconnect();
    };
  });

  // The single file's fallback: a frame that did not answer within a moment
  // *of its own load event* (a host that refuses a same-URL nested frame)
  // gets a srcdoc. A slow load never starts the clock.
  let fallback: ReturnType<typeof setTimeout> | undefined;
  function frameLoaded() {
    if (!__SC_SINGLE__ || ready || srcdoc) return;
    clearTimeout(fallback);
    fallback = setTimeout(() => {
      if (!ready) srcdoc = buildSrcdoc();
    }, 2500);
  }
  $effect(() => () => clearTimeout(fallback));
</script>

<div bind:this={box} class="w-full {overflows ? 'overflow-x-auto' : ''}" data-frame-box>
  <div class="mx-auto" style:width="{outerW * scale}px">
    {#if label}
      <!-- A slim row above the frame, flush with its left edge: the name never sits on the screen, whatever the specimen draws in its corner. -->
      <div class="mb-1.5 flex {bleed ? 'px-3 pt-2' : ''}" data-frame-label-row>
        <span class="sc-twin-label pointer-events-none rounded-full bg-card/90 px-2.5 py-1 text-micro font-semibold tracking-wide text-ink-700 shadow-(--elev-1-drop)" data-frame-label aria-hidden="true">{label}</span>
      </div>
    {/if}
  <div class="relative" style:height="{outerH * scale}px">
    <div
      class="absolute top-0 left-0 origin-top-left overflow-hidden {device === 'none' ? 'ring-1 ring-(--sc-chrome-edge)' : 'bg-(--sc-device-bezel) shadow-(--elev-2-drop) ring-1 ring-(--sc-device-edge)'}"
      style:width="{outerW}px"
      style:height="{outerH}px"
      style:padding="{edge}px"
      style:border-radius="{DEVICE[device].radius}px"
      style:transform="scale({scale})"
      data-device={device}
    >
      <!-- The mask makes the rounded corner a real clip: a backdrop-filter inside the frame (a sticky header) paints past an overflow clip's radius, which showed as grey wedges on the bezel. -->
      <div class="relative h-full w-full overflow-hidden bg-background" style:border-radius="{DEVICE[device].radius - edge}px" style:mask-image="radial-gradient(white, black)">
        <iframe
          bind:this={iframe}
          {title}
          src={srcdoc ? undefined : initialSrc}
          srcdoc={srcdoc ?? undefined}
          data-frame-mode={srcdoc ? "srcdoc" : "src"}
          data-frame-ready={shown ? "" : undefined}
          class="absolute inset-0 h-full w-full border-0 bg-background transition-opacity duration-(--sc-dur-base) motion-reduce:transition-none {shown ? 'opacity-100' : 'opacity-0'}"
          onload={frameLoaded}
          {inert}
        ></iframe>
        {#if !shown}
          <!-- Quiet bars where the specimen will be: a frame that is booting is told apart from a broken one. -->
          <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 p-6" aria-hidden="true" data-frame-skeleton>
            <span class="sc-skel h-3 w-2/5 rounded-full bg-secondary"></span>
            <span class="sc-skel h-10 w-3/5 rounded-xl bg-secondary"></span>
            <span class="sc-skel h-3 w-1/3 rounded-full bg-secondary"></span>
          </div>
        {/if}
      </div>
    </div>
  </div>
  </div>
  {#if caption}
    <!-- Where the toolbar's readout is hidden the frame says its size here, scaled or not. -->
    <p class="sc-num mt-2 text-center text-micro text-ink-700" data-frame-caption>{scale < 0.995 ? t("stage.frame.scaled", { w: width, p: scalePercent(scale) }) : t("stage.vp.readout", { w: width, h: height, p: scalePercent(scale) })}{note ? " · " + note : ""}</p>
  {/if}
</div>
