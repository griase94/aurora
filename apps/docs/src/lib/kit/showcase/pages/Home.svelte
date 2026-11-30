<!-- Home: the dusk-line hero, the three layers (core, brand theme,
     product), the duo teaser, a curated wall, the foundations doors, and a
     way in: three steps to a first screen and the two patterns ("In use" repeated the hero's Auslage card).
     Budget: ≤ 6 viewport heights at 1440. The full wall and the register live
     on #/all. Aurora is presented as the system; the brand theme and the
     reference app are what the plate happens to wear. The
     hero is two columns only where its own box is wide enough (a size
     container, about 68rem): next to the sidebar the lede column was 315 px
     wide at 1280 and pushed Freigeben below the first viewport. -->
<script lang="ts">
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import DuskLine from "../instruments/DuskLine.svelte";
  import HeroScene from "../instruments/HeroScene.svelte";
  import DuoLoupe from "../instruments/DuoLoupe.svelte";
  import Tpl from "../shell/Tpl.svelte";
  import AuroraMark from "../shell/AuroraMark.svelte";
  import LayerBadge from "../shell/LayerBadge.svelte";
  import { peek, q, ui, HAS_BRANDS, setQuery } from "../route.svelte";
  import InkSwitch from "../shell/InkSwitch.svelte";
  import { t, brandName } from "../i18n/strings";
  import { INDEX_BY_ID, type IndexItem } from "../meta";
  import { formatMoney } from "../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { ws } from "../ws";
  import FoundationDoors from "./foundations/FoundationDoors.svelte";

  let { peekId }: { peekId?: string } = $props();
  // Loaded on the first quick look, then kept: it returns focus to the tile
  // when it closes, which it can only do while mounted.
  let peekSeen = $state(false);
  $effect(() => {
    if (peekId) peekSeen = true;
  });
  const xray = $derived(q.on("xray"));

  /** The Home wall: the pieces with the most to show, then a door to all of them.
   *  A flat wall (one row per tile): at three columns the four wide tiles
   *  (StatCardStrip, CopyField, EntityRow, SelectionBar) each span two cells
   *  beside one small one (Button, StatusPill, AmountField, DateField), four
   *  full rows. At two columns the small four pair up and a wide tile takes
   *  its row when its cell is too narrow for it: StatCardStrip and
   *  SelectionBar always, CopyField and EntityRow together below a 457 px
   *  cell, so no width leaves a lone small tile stretched across a row.
   *  Eight tiles, all Aurora's own (atlas-glossary-ids.test.ts). No tile is
   *  two rows tall around a short specimen (470 px around 160), and none
   *  is a tall specimen squeezed into one row (a calendar shrank to 38 %, its
   *  days under the 11 px floor). */
  const CURATED = [
    "stat-card-strip",
    "button",
    "status-pill",
    "amount-field",
    "copy-field",
    "date-field",
    "entity-row",
    "selection-bar",
  ];
  const curated = CURATED.map((id) => INDEX_BY_ID.get(id)).filter((i): i is IndexItem => !!i?.meta);
  const brand = $derived(brandName(ui.brand));
  /** Install, theme, compose: each a door to the page that does it. */
  const START = [
    { title: "home.start.install", text: "home.start.install.text", href: "#/adopt", go: "home.start.install.go" },
    { title: "home.start.theme", text: "home.start.theme.text", href: "#/adopt", go: "home.start.theme.go" },
    { title: "home.start.compose", text: "home.start.compose.text", href: "#/p/compose-kasse", go: "home.start.compose.go" },
  ] as const;
  const PATTERN_DOORS = [
    { href: "#/p/auslage-review", title: "p.review", lede: "home.start.review" },
    { href: "#/p/compose-kasse", title: "p.compose", lede: "home.start.composeDoor" },
  ] as const;
  const LAYERS = [
    { layer: "core", text: "home.layers.core", href: "#/f/type", go: "home.layers.go.core" },
    { layer: "brand", text: "home.layers.brand", href: "#/adopt", go: "home.layers.go.brand" },
    { layer: "product", text: "home.layers.product", href: "#/p/auslage-review", go: "home.layers.go.product" },
  ] as const;
  // One width for both doors side by side; below 26rem they stack full width,
  // so each label sits on one line and the two match (two-line halves).
  const cta = "sc-cta inline-flex min-h-12 min-w-[14rem] items-center justify-center gap-2 rounded-xl px-5 text-lead font-semibold whitespace-nowrap transition-colors max-[26rem]:w-full max-[26rem]:min-w-0";
  /** WS-8: the line above the H1 (A, the 29.09 plate) or none (B). */
  const heroLine = $derived(ws("WS-8") === "A");
  /** WS-9: how the caption says the seam moves without a drag. */
  const single = $derived(ws("WS-9"));
  const h2 = "sc-display text-balance text-[clamp(1.6rem,2.6vw,2.2rem)] leading-tight font-semibold tracking-[-0.025em] text-ink-900";
  const textLink = "inline-flex min-h-11 items-center gap-1.5 text-lead font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900";
</script>

<!-- One section rhythm: 64 px on a phone, 96 px from lg. -->
<div class="flex flex-col gap-16 lg:gap-24" data-page="home">
  <!-- 1 · Hero -->
  <section aria-labelledby="home-h1" class="sc-field @container flex flex-col gap-6 @[68rem]:gap-9" data-hero>
    <div class="grid grid-cols-1 gap-x-12 gap-y-5 @max-[68rem]:contents @[68rem]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] @[68rem]:items-start">
      <div class="flex flex-col gap-4 @max-[68rem]:contents">
        {#if heroLine}
          <p class="flex items-center gap-3 text-body font-medium text-ink-700 @max-[68rem]:order-1" data-hero-line>
            <span class="grid size-11 place-items-center rounded-2xl bg-card text-ink-900 shadow-(--elev-1-drop) ring-1 ring-(--sc-chrome-edge)"><AuroraMark size={28} /></span>
            <span>{t("home.eyebrow")}</span>
          </p>
        {/if}
        <h1
          id="home-h1"
          class="sc-display sc-balance text-[clamp(2rem,4.3vw,3.75rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-ink-900 @max-[68rem]:order-2 [@media(max-height:880px)_and_(min-width:64rem)]:text-[clamp(2rem,3.1vw,3rem)]"
        >
          {t("home.h1")}
        </h1>
      </div>
      <div class="flex flex-col gap-6 @max-[68rem]:contents">
        <p class="sc-prose text-lead leading-7 text-ink-700 @max-[68rem]:order-4">
          <Tpl text={t(HAS_BRANDS ? "home.lede" : "home.lede.one")} slots={{ btn: "Freigeben", amt: formatMoney(2380), brand }} />
        </p>
        <div class="flex flex-wrap items-center gap-3 max-[26rem]:flex-col max-[26rem]:items-stretch @max-[68rem]:order-5" data-hero-ctas>
          <a href="#/all" class="{cta} bg-ink-900 text-background shadow-(--elev-1-drop) hover:bg-ink-700">{t("home.browse")}<ArrowRight class="size-4" aria-hidden="true" /></a>
          <a href="#/adopt" class="{cta} sc-edge text-ink-900 ring-1 ring-(--sc-chrome-edge) hover:bg-secondary">{t("home.adopt")}</a>
        </div>
      </div>
    </div>
    <figure class="m-0 flex min-w-0 flex-col gap-3 @max-[68rem]:order-3" aria-labelledby="plate-cap">
      <DuskLine {xray}>
        {#snippet scene(compact, twin)}<HeroScene {compact} {twin} />{/snippet}
      </DuskLine>
      <!-- The caption says how to move the line at every width (a tap works
           too, WS-9), names the keys only where there is a keyboard, and
           carries the X-ray switch: on touch and tablet it was key-only. -->
      <figcaption id="plate-cap" class="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 text-body text-ink-500">
        <span class="min-w-0 flex-1 basis-[22rem]">
          {t("home.plate.caption", { brand })}
          {single === "A" ? t("home.try.move") : t(`home.try.move.${single as "B" | "C" | "D" | "E"}`, { night: t("scene.night"), day: t("scene.day") })}
          <span class="[@media(pointer:coarse)]:hidden">{t("home.try.keys", { theme: ui.theme === "night" ? t("theme.day") : t("theme.night") })}</span>
        </span>
        <span data-chrome><InkSwitch checked={xray} label={t("stage.xray")} onchange={(v) => setQuery({ xray: v ? "1" : undefined })} /></span>
      </figcaption>
    </figure>
  </section>

  <!-- 2 · The three layers -->
  <section aria-labelledby="home-layers" class="flex flex-col gap-6" data-layers>
    <div class="flex max-w-2xl flex-col gap-2">
      <h2 id="home-layers" class={h2}>{t("home.layers.title")}</h2>
      <p class="sc-prose text-lead leading-7 text-ink-700">{t("home.layers.lede")}</p>
    </div>
    <ol class="grid grid-cols-1 gap-3 md:grid-cols-3">
      {#each LAYERS as l (l.layer)}
        <li>
          <a href={l.href} class="sc-edge group flex h-full flex-col gap-3 rounded-2xl bg-card p-5 ring-1 ring-(--sc-chrome-edge) transition-[box-shadow] hover:shadow-(--elev-2-drop) hover:ring-ink-300">
            <span class="flex items-center justify-between gap-3">
              <LayerBadge layer={l.layer} />
            </span>
            <span class="text-lead leading-6 text-ink-700">{t(l.text)}</span>
            <span class="mt-auto inline-flex items-center gap-1.5 text-body font-semibold text-ink-900">{t(l.go)}<ArrowRight class="size-4 text-ink-500 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
          </a>
        </li>
      {/each}
    </ol>
  </section>

  <!-- 3 · The duo, teaser -->
  <section aria-labelledby="home-duo" class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)] lg:items-start lg:gap-8">
    <div class="flex flex-col gap-3 lg:sticky lg:top-24">
      <h2 id="home-duo" class={h2}>{t("home.duo.title")}</h2>
      <p class="flex"><LayerBadge layer="brand" /></p>
      <p class="sc-prose text-lead leading-7 text-ink-700">{t("home.duo.lede")}</p>
      <a href="#/f/duo" class="{textLink} self-start">{t("home.duo.more")}<ArrowRight class="size-4" aria-hidden="true" /></a>
    </div>
    <DuoLoupe compact />
  </section>

  <!-- 3 · The wall, curated -->
  <section aria-labelledby="home-wall" class="flex flex-col gap-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex max-w-2xl flex-col gap-2">
        <h2 id="home-wall" class={h2}>{t("home.wall.title")}</h2>
        <p class="sc-prose text-lead leading-7 text-ink-700">{t("home.wall.lede")}</p>
      </div>
      <a href="#/all" class="{textLink} max-sm:hidden">{t("home.wall.more")}<ArrowRight class="size-4" aria-hidden="true" /></a>
    </div>
    <!-- No pattern tile here: In use, below, is the review. -->
    <!-- Below the fold: the wall and its quick look load after the first paint. -->
    {#await import("../wall/Wall.svelte") then { default: Wall }}<Wall items={curated} onopen={(id) => peek(id, "home")} stubs={false} pattern={false} phoneLimit={8} flat />{/await}
    <a href="#/all" class="{cta} self-start bg-ink-900 text-background shadow-(--elev-1-drop) hover:bg-ink-700" data-wall-all
      >{t("wall.all")}<ArrowRight class="size-4" aria-hidden="true" /></a
    >
  </section>

  <!-- 4 · Foundations doors -->
  <section aria-labelledby="home-found" class="flex flex-col gap-6">
    <div class="flex max-w-2xl flex-col gap-2">
      <h2 id="home-found" class={h2}>{t("home.found.title")}</h2>
      <p class="sc-prose text-lead leading-7 text-ink-700">{t("home.found.lede")}</p>
    </div>
    <FoundationDoors />
    <p class="flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-ink-500" data-doors-legend>
      <span>{t("home.doors.legend")}</span>
      {#each ["core", "brand", "product"] as const as l (l)}<LayerBadge layer={l} />{/each}
    </p>
  </section>

  <!-- 5 · A way in: three steps to a first screen, then the two patterns
       that show parts becoming screens. -->
  <section aria-labelledby="home-start" class="flex flex-col gap-6" data-start>
    <div class="flex max-w-2xl flex-col gap-2">
      <h2 id="home-start" class={h2}>{t("home.start.title")}</h2>
      <p class="sc-prose text-lead leading-7 text-ink-700">{t("home.start.lede")}</p>
    </div>
    <ol class="grid grid-cols-1 gap-3 md:grid-cols-3">
      {#each START as s, i (s.title)}
        <li>
          <a href={s.href} class="sc-edge group flex h-full flex-col gap-2 rounded-2xl bg-card p-5 ring-1 ring-(--sc-chrome-edge) transition-[box-shadow] hover:shadow-(--elev-2-drop) hover:ring-ink-300">
            <span class="sc-num grid size-7 place-items-center rounded-full bg-ink-900 text-meta font-semibold text-background" aria-hidden="true">{i + 1}</span>
            <span class="text-title-s font-semibold text-ink-900">{t(s.title)}</span>
            <span class="text-body leading-6 text-ink-700">{t(s.text)}</span>
            <span class="mt-auto inline-flex items-center gap-1.5 pt-1 text-body font-semibold text-ink-900">{t(s.go)}<ArrowRight class="size-4 text-ink-500 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
          </a>
        </li>
      {/each}
    </ol>
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2" data-pattern-doors>
      {#each PATTERN_DOORS as p (p.href)}
        <a href={p.href} class="sc-edge group flex flex-col gap-2 rounded-2xl bg-(--sc-chrome-sunk) p-6 transition-colors hover:bg-secondary">
          <span class="text-title font-semibold tracking-[-0.015em] text-ink-900">{t(p.title)}</span>
          <span class="sc-prose text-body leading-6 text-ink-700">{t(p.lede)}</span>
          <span class="mt-1 inline-flex items-center gap-1.5 text-body font-semibold text-ink-900">{t("home.start.open")}<ArrowRight class="size-4 text-ink-500 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
        </a>
      {/each}
    </div>
  </section>
</div>

{#if peekSeen}{#await import("../wall/QuickLook.svelte") then { default: QuickLook }}<QuickLook id={peekId} onclose={() => peek(null, "home")} />{/await}{/if}
