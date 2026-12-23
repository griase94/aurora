<!-- The Tour (WS-5 B, built so the owner can pick it live). One
     Auslage card on a pinned stage goes from a sketch to the real kit, one
     layer per step: inks with their measured ratios, colour by job, tabular
     money, violet altitude, the duo, real parts under X-ray. Each step links
     the chapter that explains it. The last step is the one delight: the
     dusk line crosses the card once, Day to Night.

     Rules of the tour: inactive steps stay at full contrast (weight, never
     opacity, tells the active one); on a phone the pinned stage takes at
     most 45 % of the viewport and the card never shrinks below 85 %; reduced
     motion swaps every state at once. Every part on the card is the live
     component; only its ground and fills are held back until its step. -->
<script lang="ts">
  import { onMount } from "svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import Check from "@lucide/svelte/icons/check";
  import { Button } from "../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import { IdChip } from "../../../../../../../packages/svelte/src/lib/components/ui/id-chip/index.js";
  import ReviewChip from "../../stand-ins/ReviewChip.svelte";
  import FileLine from "../../stand-ins/FileLine.svelte";
  import { Avatar } from "../../../../../../../packages/svelte/src/lib/components/ui/avatar/index.js";
  import { formatMoney } from "../../../../../../../packages/svelte/src/lib/components/ui/money/money.svelte";
  import { REVIEW_STATUS } from "../../stand-ins/review-status";
  import Xr from "../stage/Xr.svelte";
  import XrayLayer from "../stage/XrayLayer.svelte";
  import { ui } from "../route.svelte";
  import { t, num, type StringKey } from "../i18n/strings";
  import { tokenColor, contrast } from "../instruments/measure";
  import { wsGap } from "../ws";

  type Step = { id: string; title: StringKey; body: StringKey; href: string; link: StringKey };
  const STEPS: Step[] = [
    { id: "sketch", title: "tour.sketch", body: "tour.sketch.body", href: "#/all", link: "nav.all" },
    { id: "inks", title: "tour.inks", body: "tour.inks.body", href: "#/f/colour", link: "f.colour" },
    { id: "colour", title: "tour.colour", body: "tour.colour.body", href: "#/f/colour", link: "f.colour" },
    { id: "money", title: "tour.money", body: "tour.money.body", href: "#/f/type", link: "f.type" },
    { id: "altitude", title: "tour.altitude", body: "tour.altitude.body", href: "#/f/shape", link: "f.shape" },
    { id: "duo", title: "tour.duo", body: "tour.duo.body", href: "#/f/duo", link: "f.duo" },
    { id: "parts", title: "tour.parts", body: "tour.parts.body", href: "#/all", link: "nav.all" },
    { id: "night", title: "tour.night", body: "tour.night.body", href: "#/", link: "nav.overview" },
  ];
  const LAST = STEPS.length - 1;

  let active = $state(0);
  /** The Night sweep: 100 = not started, 0 = the card is all Night. */
  let sweep = $state(100);
  let swept = $state(false);
  let stepEls: HTMLElement[] = $state([]);
  let stageRoot: HTMLDivElement | undefined = $state();

  const st = (id: string) => STEPS.findIndex((s) => s.id === id);
  const on = (id: string) => active >= st(id);

  const pres = REVIEW_STATUS.in_pruefung;
  const amount = $derived(wsGap(formatMoney(2_380)));
  const amountMain = $derived(amount.replace(/[\u00a0\u202f\u2009\u2060]+€$/u, ""));
  const amountGap = $derived(amount.slice(amountMain.length, -1));

  /** The ink tags: each line's text token on the card, measured in the current theme. */
  const INKS = [
    { line: "name", token: "--ink-900" },
    { line: "purpose", token: "--ink-500" },
    { line: "amount", token: "--ink-900" },
  ] as const;
  let ratios = $state<Record<string, number>>({});
  $effect(() => {
    const th = ui.theme;
    requestAnimationFrame(() => {
      const card = tokenColor("--card", th);
      const out: Record<string, number> = {};
      for (const i of INKS) {
        const fg = tokenColor(i.token, th);
        if (fg && card) out[i.line] = contrast(fg, card);
      }
      ratios = out;
    });
  });

  // The active step is the last one whose top has passed the reading line:
  // the middle of the viewport beside the stage, lower on a phone where the
  // stage is pinned above the steps.
  function pick() {
    const line = innerHeight * (innerWidth >= 1024 ? 0.5 : 0.72);
    let a = 0;
    stepEls.forEach((el, i) => {
      if (el && el.getBoundingClientRect().top < line) a = i;
    });
    active = a;
  }

  $effect(() => {
    if (active !== LAST || swept) return;
    swept = true;
    if (ui.reduced) {
      sweep = 0;
      return;
    }
    const t0 = performance.now();
    const ease = (x: number) => 1 - Math.pow(1 - x, 4);
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 1400);
      sweep = 100 - 100 * ease(k);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  $effect(() => {
    // Scrolling back up from the end gives the card its Day again, ready to cross once more.
    if (active < LAST && swept) {
      swept = false;
      sweep = 100;
    }
  });

  onMount(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(pick);
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    pick();
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  });
</script>

{#snippet card(twin: boolean)}
  <article class="t-card relative flex flex-col gap-4 rounded-2xl p-5" data-part="card" lang="de">
    <div class="flex items-center justify-between gap-3">
      <Xr name="IdChip"><span class="contents" data-part="fill"><IdChip value="AUS-2026-0042" /></span></Xr>
      <Xr name="StatusPill"><span class="contents" data-part="fill"><ReviewChip tone={pres.tone} label={pres.label} /></span></Xr>
    </div>
    <div class="flex items-center gap-3">
      <Xr name="Avatar"><span class="contents" data-part="fill"><Avatar name="Anna Huber" /></span></Xr>
      <div class="min-w-0 flex-1">
        <p class="t-ink relative text-lead font-semibold text-ink-900" data-line="name">
          Anna Huber{#if !twin && on("inks") && ratios["name"]}<span class="t-tag" aria-hidden="true">ink-900 · {num(ratios["name"])}:1</span>{/if}
        </p>
        <p class="t-ink truncate text-body text-ink-500" data-line="purpose">Gießkannen &amp; Kokosfaser für die Hochbeete</p>
      </div>
    </div>
    <div class="relative">
      <p class="t-ink text-micro font-bold tracking-[0.04em] text-ink-500 uppercase">Auslage</p>
      <p class="t-ink sc-num text-figure leading-[1.05] font-extrabold tracking-[-0.025em] whitespace-nowrap text-ink-900" data-line="amount">
        {amountMain}<span class="t-gap rounded-[3px]">{amountGap}</span>€
      </p>
      {#if !twin && on("inks") && ratios["purpose"]}<span class="t-tag t-tag-right" aria-hidden="true">ink-500 · {num(ratios["purpose"])}:1</span>{/if}
    </div>
    <span class="contents" data-part="fill"><FileLine fileName="Quittung_Baumarkt_0914.jpg" meta="JPG · eingereicht am 14.09.2026" /></span>
    <div class="flex items-center gap-2">
      <Xr name="Button"><span class="contents" data-part="duo"><Button size="md" class="flex-1" tabindex={-1}><Check class="size-4" />Freigeben</Button></span></Xr>
      <Button variant="ghost" size="md" tabindex={-1}>Ablehnen</Button>
    </div>
  </article>
{/snippet}

<article class="flex flex-col gap-8" data-page="tour" data-tour-step={STEPS[active]?.id}>
  <header class="sc-field flex max-w-3xl flex-col gap-3">
    <h1 tabindex="-1" class="sc-display sc-balance text-[clamp(2rem,4vw,3.25rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-ink-900">{t("tour.title")}</h1>
    <p class="sc-prose text-lead leading-7 text-ink-700">{t("tour.lede")}</p>
  </header>

  <div class="grid grid-cols-1 gap-x-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
    <!-- The stage: pinned. On a phone it leads and takes at most 45 % of the height. -->
    <div class="sticky top-14 z-10 -mx-4 bg-(--sc-chrome-bg)/95 px-4 pt-2 pb-3 backdrop-blur-sm max-lg:h-[45dvh] sm:-mx-8 sm:px-8 lg:top-24 lg:order-2 lg:mx-0 lg:h-fit lg:self-start lg:bg-transparent lg:p-0 lg:backdrop-blur-none" data-tour-stage-wrap>
      <div
        bind:this={stageRoot}
        class="t-stage relative isolate grid h-full grid-cols-1 place-items-center overflow-hidden rounded-(--radius-stage) ring-1 ring-(--sc-chrome-edge)"
        data-inks={on("inks") ? "" : undefined}
        data-fills={on("colour") ? "" : undefined}
        data-money={on("money") ? "" : undefined}
        data-lift={on("altitude") ? "" : undefined}
        data-duo={on("duo") ? "" : undefined}
        data-tour-stage
      >
        <div data-theme="aurora" data-kit-theme="day" class="t-ground grid h-full w-full min-w-0 grid-cols-1 place-items-center px-4 py-5 sm:px-10 sm:py-12">
          <div class="t-fit w-full max-w-[26rem]">{@render card(false)}</div>
        </div>
        <div
          data-theme="aurora"
          data-kit-theme="night"
          class="dark t-ground pointer-events-none absolute inset-0 grid grid-cols-1 place-items-center px-4 py-5 sm:px-10 sm:py-12"
          style:clip-path="inset(0 0 0 {sweep}%)"
          aria-hidden="true"
          inert
          data-tour-night
        >
          <div class="t-fit w-full max-w-[26rem]">{@render card(true)}</div>
        </div>
        {#if sweep > 0 && sweep < 100}
          <span class="pointer-events-none absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(26_17_38/0.14),0_0_18px_rgb(255_255_255/0.5)]" style:left="{sweep}%" aria-hidden="true"></span>
        {/if}
        <XrayLayer root={stageRoot} on={on("parts") && active < LAST} tick={active} />
      </div>
    </div>

    <ol class="flex flex-col lg:order-1" aria-label={t("tour.steps")}>
      {#each STEPS as s, i (s.id)}
        <li bind:this={stepEls[i]} class="flex min-h-[38dvh] flex-col justify-center gap-3 py-8 first:min-h-0 first:pt-6 lg:min-h-[62dvh] lg:first:min-h-[46dvh] lg:first:justify-start lg:first:pt-10" data-step={s.id} aria-current={i === active ? "step" : undefined}>
          <h2 class="flex items-baseline gap-3 text-title leading-7 tracking-[-0.018em] text-ink-900 {i === active ? 'font-semibold' : 'font-normal'}">
            <span class="sc-num w-6 shrink-0 text-body font-medium text-ink-500">{String(i + 1).padStart(2, "0")}</span>{t(s.title)}
          </h2>
          <p class="sc-prose pl-9 text-lead leading-7 text-ink-700">{t(s.body, { gap: s.id === "money" ? (amountGap.length > 1 ? "U+2009 + U+2060" : "U+00A0") : "" })}</p>
          <a href={s.href} class="ml-9 inline-flex min-h-11 items-center gap-1.5 self-start text-lead font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900"
            >{t(s.link)}<ArrowRight class="size-4" aria-hidden="true" /></a
          >
        </li>
      {/each}
    </ol>
  </div>
</article>

<style>
  /* The ground: flat until altitude, then the wash the stages stand on. */
  .t-ground {
    background: var(--sc-chrome-sunk);
    transition: background-color var(--sc-dur-slow) var(--sc-ease-stage);
  }
  [data-lift] .t-ground {
    background: var(--bg-wash);
  }

  /* The card: a dashed outline in the sketch, a card from Inks on, lifted from altitude on. */
  .t-card {
    background: transparent;
    outline: 1px dashed var(--ink-300);
    outline-offset: 0;
    transition:
      background-color var(--sc-dur-slow) var(--sc-ease-stage),
      box-shadow var(--sc-dur-slow) var(--sc-ease-stage),
      outline-color var(--sc-dur-slow) var(--sc-ease-stage);
  }
  [data-inks] .t-card {
    background: var(--card);
    outline-color: transparent;
  }
  [data-lift] .t-card {
    box-shadow: var(--elev-2);
  }

  /* Sketch: one ink for every line, so structure reads before hierarchy. */
  .t-stage:not([data-inks]) .t-ink {
    color: var(--ink-700);
  }

  /* Fills (chips, avatar, receipt) wait for colour by job; until then each
     is its outline. */
  .t-stage:not([data-fills]) [data-part="fill"] > :global(*) {
    outline: 1px dashed var(--ink-300);
    outline-offset: 2px;
  }
  .t-stage:not([data-fills]) [data-part="fill"] :global(*) {
    background: transparent !important;
    box-shadow: none !important;
    color: var(--ink-700) !important;
  }

  /* The duo waits for its own step: until then the button is its outline. */
  .t-stage:not([data-duo]) [data-part="duo"] > :global(button) {
    background: transparent !important;
    color: var(--ink-900) !important;
    box-shadow: none !important;
    outline: 1px dashed var(--ink-300);
    outline-offset: 0;
  }

  /* Tabular money: the gap before € is shown, the figures sit on columns. */
  .t-gap {
    transition: background-color var(--sc-dur-base) var(--sc-ease-stage);
  }
  [data-money] .t-gap {
    background: var(--sc-measure-tint);
  }

  /* The ink tags: a quiet mono reading beside the line it measures. */
  .t-tag {
    margin-left: 0.5rem;
    display: inline-flex;
    padding: 0.0625rem 0.375rem;
    border-radius: 999px;
    background: var(--sc-chrome-sunk);
    color: var(--ink-700);
    font-family: var(--sc-font-mono);
    font-size: 0.6875rem;
    font-weight: 500;
    letter-spacing: 0;
    text-transform: none;
    white-space: nowrap;
    vertical-align: 0.125rem;
  }
  .t-tag-right {
    position: absolute;
    top: 0;
    right: 0;
    margin: 0;
  }

  /* A phone stage is at most 45 % of the viewport: the card is set at 86 %
     there (the floor is 85 %), centred, so it fits a 390 × 844 stage. */
  @media (max-width: 1023.98px) {
    .t-fit {
      scale: 0.86;
      transform-origin: center;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .t-ground,
    .t-card,
    .t-gap {
      transition: none;
    }
  }
</style>
