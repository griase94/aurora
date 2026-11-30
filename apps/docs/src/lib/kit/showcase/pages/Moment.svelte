<!-- One signature moment alone, for a frame (#frame=/m/<name>?…): the
     evidence of a design option, above the fold at 390 and
     1280. The option comes in through the `ws` query (ws.ts); a few more
     query keys put the moment in the state its decision is about.

       /m/hero   the dusk line (approved=1, fresh=1 hold the payoff; seam=<0..100> lets go of a drag there; tap=<0..100> taps there, the tap option)
       /m/duo    the duo loupe
       /m/money  the money ruler and the gap table
       /m/nav    the index's Foundations list, and the Tour where its option builds it
       /m/shift  the duo's rest | hover pairs alone
       /m/home   the index's opening screen (the line above the H1)
       /m/wall   #/all, scrolled to the 24th tile (what a phone meets there)
       /m/wide   the wall laid out at 2560 px and shown scaled
       /m/naming the top bar and the dusk line, where the theme names live
       /m/controls Button's page, at the moment someone changes a prop
       /m/ground the Foundations doors and the first wall tiles, on the tile ground -->
<script lang="ts">
  import { ui } from "../route.svelte";
  import DuskLine from "../instruments/DuskLine.svelte";
  import HeroScene from "../instruments/HeroScene.svelte";
  import DuoLoupe from "../instruments/DuoLoupe.svelte";
  import { scene } from "../instruments/scene.svelte";
  import TypeMoney from "./foundations/TypeMoney.svelte";
  import Sidebar from "../shell/Sidebar.svelte";
  import { ws } from "../ws";
  import { PAGES } from "./lazy";
  import DuoShift from "../instruments/DuoShift.svelte";
  import Home from "./Home.svelte";
  import FoundationDoors from "./foundations/FoundationDoors.svelte";
  import TopBar from "../shell/TopBar.svelte";
  import Wall from "../wall/Wall.svelte";
  import { LIVE } from "../meta";
  import { onMount } from "svelte";
  import { entryFor } from "../registry";
  import { t } from "../i18n/strings";

  let { name }: { name: string } = $props();

  // Read once: a reloads for every option.
  scene.approved = ui.query["approved"] === "1";
  scene.fresh = ui.query["fresh"] === "1";
  const seam = ui.query["seam"] === undefined ? undefined : Number(ui.query["seam"]);
  const tap = ui.query["tap"] === undefined ? undefined : Number(ui.query["tap"]);

  // /m/wall: the place the wall's option is about is where the 24th tile ends.
  onMount(() => {
    if (name !== "wall") return;
    let tries = 0;
    const go = () => {
      const cells = document.querySelectorAll("[data-wall-cell]");
      if (cells.length < 24 && tries++ < 40) return void setTimeout(go, 150);
      cells[21]?.scrollIntoView({ block: "start" });
    };
    go();
  });
  // /m/controls: where the controls options differ, the moment a phone reaches the props:
  // A and C scroll to the panel, B opens the dock from its button. That
  // scripted click leaves focus where it is (Stage's openDock), so a page
  // framing the moment keeps its keyboard.
  onMount(() => {
    if (name !== "controls") return;
    let tries = 0;
    const go = () => {
      const panel = document.querySelector<HTMLElement>("[data-stage-panel]");
      if (!panel && tries++ < 40) return void setTimeout(go, 150);
      const open = document.querySelector<HTMLButtonElement>("[data-dock-open]");
      if (ws("WS-13") === "B" && open) {
        document.querySelector("[data-section=stage]")?.scrollIntoView({ block: "start" });
        // Open, never toggle: the moment's setup can run twice while the
        // frame settles its route, and a second click closed the dock again
        // and put focus on its button.
        setTimeout(() => {
          if (open.isConnected && open.getAttribute("aria-expanded") !== "true") open.click();
        }, 300);
      } else {
        const y = (panel?.getBoundingClientRect().top ?? 0) + scrollY - 120;
        scrollTo({ top: y });
      }
    };
    setTimeout(go, 400);
  });
  /** /m/wide: a 2560 px wall, scaled into the frame's width. */
  const WIDE = 2560;
  let frameW = $state(0);
  let wideH = $state(0);
  const k = $derived(frameW ? Math.min(1, frameW / WIDE) : 0.5);
</script>

<div class="sc-field min-h-dvh overflow-x-clip px-4 py-6 sm:px-8 sm:py-8" data-moment={name}>
  {#if name === "hero"}
    <DuskLine demoRelease={Number.isFinite(seam) ? seam : undefined} demoTap={Number.isFinite(tap) ? tap : undefined}>
      {#snippet scene(compact, twin)}<HeroScene {compact} {twin} />{/snippet}
    </DuskLine>
    <!-- The plate's caption, as Home sets it: the tap options differ in what
         it tells a reader, so the frame shows it too. -->
    {@const single = ws("WS-9")}
    <p class="mt-3 max-w-3xl text-body text-ink-500" data-moment-caption>
      {single === "A" ? t("home.try.move") : t(`home.try.move.${single as "B" | "C" | "D" | "E"}`, { night: t("scene.night"), day: t("scene.day") })}
    </p>
  {:else if name === "duo"}
    <DuoLoupe />
  {:else if name === "money"}
    <TypeMoney />
  {:else if name === "shift"}
    <DuoShift only />
  {:else if name === "home"}
    <Home />
  {:else if name === "wall"}
    {#await PAGES.all() then AllPage}<AllPage />{/await}
  {:else if name === "wide"}
    <div bind:clientWidth={frameW} class="w-full overflow-hidden" style:height="{Math.ceil(wideH * k)}px">
      <div bind:clientHeight={wideH} class="origin-top-left" style:width="{WIDE}px" style:transform="scale({k})">
        <Wall items={LIVE} onopen={() => {}} pattern={false} stubs={false} />
      </div>
    </div>
  {:else if name === "ground"}
    <div class="flex flex-col gap-6">
      <FoundationDoors />
      <Wall items={LIVE.slice(0, 9)} onopen={() => {}} pattern={false} stubs={false} flat />
    </div>
  {:else if name === "naming"}
    <div class="flex flex-col gap-6">
      <div class="overflow-hidden rounded-2xl border border-(--sc-chrome-edge)"><TopBar openPalette={() => {}} /></div>
      <DuskLine>
        {#snippet scene(compact, twin)}<HeroScene {compact} {twin} />{/snippet}
      </DuskLine>
    </div>
  {:else if name === "controls"}
    {#await Promise.all([PAGES.component(), entryFor("button")]) then [ComponentPage, e]}<ComponentPage entry={e} />{/await}
  {:else if name === "nav"}
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <div class="self-start rounded-2xl border border-(--sc-chrome-edge) bg-(--sc-chrome-bg)">
        <Sidebar only="pages-foundations" />
      </div>
      {#if ws("WS-5") === "B"}
        <div class="min-w-0">{#await PAGES.tour() then Tour}<Tour />{/await}</div>
      {/if}
    </div>
  {/if}
</div>
