<!-- Compose a Kasse screen: switch parts on and off. Desk renders inline;
     390 is a real iframe (#frame=/p/compose-kasse), so breakpoints and the
     fixed action bar are real. X-ray is on by default from a laptop width;
     on a phone it starts off (its exploded gaps pushed every row below the
     frame's fold), and the frame comes first, a phone screen tall. -->
<script lang="ts">
  import { SegmentedControl } from "../../../../../../../../packages/svelte/src/lib/components/ui/segmented-control/index.js";
  import InkSwitch from "../../shell/InkSwitch.svelte";
  import Check from "@lucide/svelte/icons/check";
  import Frame from "../../stage/Frame.svelte";
  import XrayLayer from "../../stage/XrayLayer.svelte";
  import ComposeScreen from "./ComposeScreen.svelte";
  import { ui, setQuery, q } from "../../route.svelte";
  import { t } from "../../i18n/strings";

  const PARTS = [
    ["header", "PageHeader"],
    ["stats", "StatCardStrip"],
    ["callout", "Callout"],
    ["filters", "FilterChips"],
    ["rows", "EntityRow"],
    ["bar", "StickyActionBar"],
  ] as const;
  const ALL = PARTS.map((p) => p[0]).join(",");
  const parts = $derived((q.get("parts", ALL) || "").split(",").filter(Boolean));
  const view = $derived(q.get("vp", "390"));
  const XRAY_DEFAULT = typeof window !== "undefined" && window.innerWidth >= 1024 ? "1" : "0";
  const xray = $derived(q.get("xray", XRAY_DEFAULT) === "1");
  function toggle(p: string, v: boolean) {
    const next = PARTS.map((x) => x[0]).filter((x) => (x === p ? v : parts.includes(x)));
    const s = next.join(",");
    setQuery({ parts: s === ALL ? undefined : s || "none" });
    if (v) reveal(p);
  }
  let desk: HTMLDivElement | undefined = $state();
  // The desk composition is the screen's picture inside this page: its
  // PageHeader title is the page's h1 there, here a level-2 heading under
  // "Compose" (two h1 a reader hears at 2560, phone and desk side by side).
  $effect(() => {
    void parts.join();
    if (!desk) return;
    for (const h of desk.querySelectorAll("h1")) h.setAttribute("aria-level", "2");
  });
  let screen: HTMLDivElement | undefined = $state();
  let screenW = $state(0);
  /** 390, or the bled card's width on a phone narrower than that. */
  const phoneW = $derived(screenW > 0 && screenW < 390 ? Math.floor(screenW) : 390);
  /** The stage's device edge (a 6 px bezel) where the 402 px outer frame has room, else the bled card with a quiet ring. */
  const phoneDevice = $derived(screenW === 0 || screenW >= 402 ? ("phone" as const) : ("none" as const));
  /**
   * A part switched on is brought into view, in the frame and on the page:
   * TransactionRow and StickyActionBar sat below the frame's fold, so the
   * switch seemed to change nothing.
   */
  function reveal(p: string) {
    const name = PARTS.find((x) => x[0] === p)?.[1];
    if (!name) return;
    setTimeout(() => {
      screen?.scrollIntoView({ block: "nearest", behavior: ui.reduced ? "auto" : "smooth" });
      const doc = view === "desk" ? document : screen?.querySelector("iframe")?.contentDocument;
      const el = doc?.querySelector(`[data-xr="${name}"]`)?.firstElementChild;
      el?.scrollIntoView({ block: "nearest", behavior: ui.reduced ? "auto" : "smooth" });
    }, 250);
  }
  const route = $derived(`/p/compose-kasse?parts=${parts.join(",") || "none"}${xray ? "&xray=1" : ""}`);
  /**
   * From 136rem (about 2200 px) Phone and Desk stand side by side, so a part
   * switch changes both at once and 2560 and 3440 are not a 1,216 px island.
   * Below it the Width control picks one.
   */
  let both = $state(false);
  $effect(() => {
    const mq = matchMedia("(min-width: 136rem)");
    const on = () => (both = mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  });
</script>

<div class="flex flex-col gap-10" data-page="compose">
  <header class="flex max-w-3xl flex-col gap-3">
    <h1 class="sc-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink-900">{t("p.compose")}</h1>
    <p class="text-lead leading-7 text-pretty text-ink-700">{t("p.compose.lede")}</p>
  </header>

  <div class="grid grid-cols-1 gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
    <section class="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start" data-chrome aria-label={t("p.compose.parts")}>
      <div class="flex flex-col gap-2" hidden={both}>
        <span class="text-meta font-semibold text-ink-500">{t("p.compose.width")}</span>
        <SegmentedControl
          aria-label={t("p.compose.width")}
          value={view}
          onValueChange={(v) => setQuery({ vp: v === "390" ? undefined : v })}
          options={[
            { value: "390", label: t("p.compose.phone") },
            { value: "desk", label: t("p.compose.desk") },
          ]}
          class="w-full [&>button]:flex-1 [@media(pointer:coarse)]:h-[3.25rem] [@media(pointer:coarse)]:min-h-[3.25rem]"
        />
      </div>
      <div class="flex flex-col gap-1 max-lg:hidden">
        <span class="text-meta font-semibold text-ink-500">{t("p.compose.parts")}</span>
        {#each PARTS as [id, name] (id)}
          <InkSwitch checked={parts.includes(id)} label={name} mono onchange={(v) => toggle(id, v)} />
        {/each}
      </div>
      <InkSwitch checked={xray} label={t("stage.xray")} hint={t("p.compose.xray.hint")} onchange={(v) => setQuery({ xray: (v ? "1" : "0") === XRAY_DEFAULT ? undefined : v ? "1" : "0" })} />
    </section>

    <!-- On a phone the screen card bleeds to the screen's edges and the frame
         takes the width there is, at 100 % (a 390 frame at 83 % set its 11 px text at 9 px), like the component pages' frames. -->
    <div bind:this={screen} bind:clientWidth={screenW} class="order-first min-w-0 rounded-(--radius-stage) border border-(--sc-chrome-edge) bg-card p-4 sm:p-8 sc-ground-wash lg:order-none max-[30rem]:-mx-4 max-[30rem]:rounded-none max-[30rem]:border-x-0 max-[30rem]:px-0">
      <!-- Below lg the part switches ride directly above the screen they
           change, sticky under the top bar (they sat 700 px below it),
           inside the card's inset and rounded like it, fading at the edge
           while more chips are to the right (a square, cut band). From md
           there is room for them all in two rows, so none is cut. -->
      <div
        class="sc-scroll-x sticky top-[calc(var(--chrome-bar-h)+env(safe-area-inset-top,0px)+0.5rem)] z-[5] mb-4 flex gap-1.5 rounded-(--radius-surface) bg-(--sc-chrome-bg)/92 p-1.5 ring-1 ring-(--sc-chrome-edge) backdrop-blur-sm max-[30rem]:mx-4 md:flex-wrap lg:hidden"
        role="group"
        aria-label={t("p.compose.parts")}
        data-chrome
        data-compose-chips
      >
        {#each PARTS as [id, name] (id)}
          <button
            type="button"
            aria-pressed={parts.includes(id)}
            onclick={() => toggle(id, !parts.includes(id))}
            class="sc-mono inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-meta font-medium whitespace-nowrap {parts.includes(id) ? 'bg-card text-ink-900 ring-1 ring-ink-700' : 'bg-(--sc-chrome-sunk) text-ink-500'}"
            >{#if parts.includes(id)}<Check class="size-3.5" aria-hidden="true" />{/if}{name}</button
          >
        {/each}
      </div>
      <!-- Side by side, the desk gets at least 60rem, so it renders its
           md+ layout (a 374 px desk showed the phone's). -->
      <div class="{both ? 'grid grid-cols-[25.5rem_minmax(60rem,1fr)] items-start gap-8' : ''}" data-compose-views={both ? "both" : view}>
        {#if both || view !== "desk"}
          <figure class="m-0 flex flex-col items-center gap-2">
            {#if both}<figcaption class="sc-twin-label rounded-full bg-card px-2.5 py-0.5 text-micro font-semibold text-ink-700">{t("p.compose.phone")}</figcaption>{/if}
            <Frame {route} theme={ui.theme} lang={ui.lang} width={phoneW} height={844} device={phoneDevice} title={t("stage.frame", { name: t("p.compose"), w: phoneW })} maxScale={1} />
          </figure>
        {/if}
        {#if both || view === "desk"}
          <figure class="m-0 flex min-w-0 flex-col items-center gap-2">
            {#if both}<figcaption class="sc-twin-label rounded-full bg-card px-2.5 py-0.5 text-micro font-semibold text-ink-700">{t("p.compose.desk")}</figcaption>{/if}
            <!-- A containing block for the bar's position: fixed (on a phone the real StickyActionBar fixed itself to the Atlas page). -->
            <div bind:this={desk} class="relative w-full overflow-hidden rounded-2xl border border-(--sc-chrome-edge) bg-background shadow-(--elev-2-drop) [transform:translateZ(0)]" data-specimen="compose-desk">
              <ComposeScreen {parts} desk exploded={xray} />
              <XrayLayer root={desk} on={xray} tick={parts.join()} />
            </div>
          </figure>
        {/if}
      </div>
    </div>
  </div>
</div>
