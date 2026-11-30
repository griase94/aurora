<!-- The duo loupe. The real CTA, magnified 2.1×, over its 200 % gradient
     surface; a window slides as you drag or scroll. Beneath it: the white
     label's contrast along the whole hover, measured just now from the
     current theme's tokens, against a typical fade-on-hover
     (bg-primary-strong/85): by Day it sinks below AA, by Night it darkens
     instead and the label's contrast drifts as you hover. OKLab lightness of the
     surface is drawn as a hairline: flat, by construction.

     Under the counter-example sits its worst case over the whole travel, so
     the point holds at any position. Where the loupe rests before anyone
     touches it is an owner decision (WS-4, ws.ts): at 100 % (A), at 0 % with
     the scroll link of the 29.09 build (B), or one settle from 0 to 100 %
     when it first comes into view (C). -->
<script lang="ts">
  import { onMount } from "svelte";
  import { Button } from "../../../../../../../packages/svelte/src/lib/components/ui/button/index.js";
  import Check from "@lucide/svelte/icons/check";
  import { ui } from "../route.svelte";
  import { t, num } from "../i18n/strings";
  import { tokenColor, contrast, oklabL, mixRgb, over, hex, forcedColors, type RGBA } from "./measure";
  import Xr from "../stage/Xr.svelte";
  import { ws } from "../ws";

  let { compact = false }: { compact?: boolean } = $props();

  // Scrub: 0..100 = background-position of the 200 % surface. WS-4 A rests
  // at the far end, where the counter-example has sunk below AA.
  const rest = ws("WS-4");
  let scrub = $state(rest === "A" ? 100 : 0);
  let touched = $state(false);
  let root: HTMLDivElement | undefined = $state();
  let loupe: HTMLDivElement | undefined = $state();
  let colors = $state<{ plum: RGBA; rose: RGBA; card: RGBA; white: RGBA } | null>(null);
  // Under forced colours the page shows system colours: the figure below is
  // then a statement about Aurora's tokens, not about what is on screen, and
  // the loupe says so instead of printing it as a live reading.
  let forced = $state(false);

  function resolve() {
    const th = ui.theme;
    const plum = tokenColor("--c-plum", th);
    const rose = tokenColor("--primary-strong", th);
    const card = tokenColor("--card", th);
    const white = tokenColor("--primary-foreground", th);
    if (plum && rose && card && white) colors = { plum, rose, card, white };
  }
  $effect(() => {
    void ui.theme;
    requestAnimationFrame(resolve);
  });

  // The surface: plum 0 % → rose 50 % → plum 100 % (aurora.css --c-duo).
  function at(u: number): RGBA {
    if (!colors) return { r: 0, g: 0, b: 0, a: 1 };
    return u <= 0.5 ? mixRgb(colors.plum, colors.rose, u / 0.5) : mixRgb(colors.rose, colors.plum, (u - 0.5) / 0.5);
  }
  /** Lowest white-label contrast inside the window at background-position p (0..1). */
  function windowMin(p: number): number {
    if (!colors) return 0;
    const start = p * 0.5;
    let m = Infinity;
    for (let i = 0; i <= 24; i++) m = Math.min(m, contrast(colors.white, at(start + (i / 24) * 0.5)));
    return m;
  }
  /** The counter-example: the pink faded toward the card by hover progress. */
  function counter(p: number): number {
    if (!colors) return 0;
    const alpha = 1 - 0.15 * p;
    return contrast(colors.white, over({ ...colors.rose, a: alpha }, colors.card));
  }

  const N = 40;
  const series = $derived.by(() => {
    if (!colors) return null;
    const duo = Array.from({ length: N + 1 }, (_, i) => windowMin(i / N));
    const cnt = Array.from({ length: N + 1 }, (_, i) => counter(i / N));
    const L = Array.from({ length: N + 1 }, (_, i) => oklabL(at(i / N)));
    return { duo, cnt, L };
  });
  const now = $derived(colors ? windowMin(scrub / 100) : 0);
  const nowCounter = $derived(colors ? counter(scrub / 100) : 0);
  const minAll = $derived(series ? Math.min(...series.duo) : 0);
  const maxAll = $derived(series ? Math.max(...series.duo) : 0);
  const lMin = $derived(series ? Math.min(...series.L) : 0);
  const lMax = $derived(series ? Math.max(...series.L) : 0);
  /** The counter-example's worst case over the whole hover, where it falls, and how far it drifts. */
  const worst = $derived.by(() => {
    if (!series) return null;
    const v = Math.min(...series.cnt);
    return { v, at: Math.round((series.cnt.indexOf(v) / N) * 100), max: Math.max(...series.cnt) };
  });
  /** Two ratios that print the same are one value: "5.04 at every position", not "5.04–5.04". */
  const same = (a: number, b: number) => num(a) === num(b);

  // Chart geometry.
  const W = 560;
  const H = $derived(compact ? 150 : 200);
  const pad = { l: 40, r: 12, t: 12, b: 8 };
  const yMin = 3;
  /** The top of the scale follows the data (Night's fade climbs past 6:1), never below 6. */
  const yMax = $derived(series ? Math.max(6, Math.ceil(Math.max(...series.duo, ...series.cnt) * 2) / 2) : 6);
  const TICKS = $derived([3, 4, 4.5, 5, 6, 7, 8, 9, 10].filter((v) => v <= yMax));
  const X = (i: number) => pad.l + (i / N) * (W - pad.l - pad.r);
  const Y = (v: number) => pad.t + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");

  // WS-4 B: scroll-linked scrub, until the reader takes the slider. C: one
  // settle from 0 to 100 % the first time the loupe is in view. A rests at
  // 100 %. All three are static under reduced motion.
  function settleOnce() {
    if (!loupe || ui.reduced || ui.instant) {
      scrub = 100;
      return () => {};
    }
    let raf = 0;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting) || touched) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (now: number) => {
          if (touched) return;
          const k = Math.min(1, (now - t0) / 1600);
          scrub = Math.round((1 - Math.pow(1 - k, 3)) * 100);
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
    io.observe(loupe);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }
  onMount(() => {
    const mq = matchMedia("(forced-colors: active)");
    forced = forcedColors();
    const onForced = () => (forced = mq.matches);
    mq.addEventListener("change", onForced);
    const onScroll = () => {
      // A frame has no page to scroll: B shows its rest, 0 %.
      if (rest !== "B" || touched || ui.reduced || ui.frame || !root) return;
      const r = root.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = 1 - (r.top + r.height / 2) / vh; // 0 when centred at the bottom, 1 at the top
      scrub = Math.round(Math.max(0, Math.min(1, (p - 0.1) / 0.6)) * 100);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const stopSettle = rest === "C" ? settleOnce() : () => {};
    return () => {
      window.removeEventListener("scroll", onScroll);
      mq.removeEventListener("change", onForced);
      stopSettle();
    };
  });

  const gradCss = $derived(colors ? `linear-gradient(100deg, ${hex(colors.plum)} 0%, ${hex(colors.rose)} 50%, ${hex(colors.plum)} 100%)` : "var(--c-duo)");
</script>

<div bind:this={root} class="@container flex flex-col gap-5" data-duo-loupe data-scrub={scrub}>
  <div class="grid grid-cols-1 gap-5 {compact ? '@2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]' : '@3xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]'}">
    <!-- The loupe proper -->
    <div bind:this={loupe} class="sc-ground-wash relative overflow-hidden rounded-2xl border border-(--sc-chrome-edge) p-5 sm:p-6" data-specimen="duo-loupe">
      <p class="mb-3 text-meta font-semibold text-ink-500" data-chrome>{t("duo.window")}</p>
      <!-- The 200 % surface, with the window the button shows. -->
      <!-- Forced colours paint no gradient: the strip keeps an edge and the
           window a Highlight outline, so the captions still name something. -->
      <div class="relative h-9 overflow-hidden rounded-lg forced-colors:border forced-colors:border-[CanvasText]" style:background={gradCss} aria-hidden="true">
        {#if series}
          <svg viewBox="0 0 100 36" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
            <polyline
              fill="none"
              stroke="white"
              stroke-width="1"
              vector-effect="non-scaling-stroke"
              stroke-dasharray="2 2"
              points={series.L.map((l, i) => `${(i / N) * 100},${36 - l * 36}`).join(" ")}
            />
          </svg>
        {/if}
        <div
          class="absolute top-0 bottom-0 w-1/2 rounded-lg shadow-[0_0_0_2px_white,0_0_0_4px_rgb(26_17_38/0.55)] transition-[left] duration-75 forced-colors:outline-2 forced-colors:outline-offset-[-3px] forced-colors:outline-[Highlight] forced-colors:outline-solid"
          style:left="{scrub / 2}%"
        ></div>
      </div>
      <div class="mt-1.5 flex justify-between gap-2 text-meta text-ink-500" data-chrome>
        <code class="sc-mono whitespace-nowrap">--c-plum</code><code class="sc-mono whitespace-nowrap">--primary-strong</code><code class="sc-mono whitespace-nowrap @max-sm:hidden">--c-plum</code>
      </div>

      <div class="grid place-items-center overflow-hidden {compact ? 'h-[7.5rem]' : 'h-40'}">
        <div class="origin-center scale-[1.6] @md:scale-[2.1]" lang="de" inert>
          <Xr name="Button">
            <Button size="cta" style="background-position: {scrub}% 0"><Check class="size-4" />Freigeben</Button>
          </Xr>
        </div>
      </div>

      <!-- Named by its label alone, the hint as its description and the
           value as a percentage (the name read the CSS line and the hint). -->
      <div class="flex flex-col gap-2" data-chrome>
        <span class="flex flex-wrap items-baseline justify-between gap-x-3 text-meta text-ink-700">
          <span class="font-medium text-ink-900" id="duo-scrub-label">{t("duo.scrub")}</span>
          <code class="sc-num sc-mono whitespace-nowrap text-ink-500" aria-hidden="true">background-position: {scrub}% 0</code>
        </span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          bind:value={scrub}
          oninput={() => (touched = true)}
          aria-labelledby="duo-scrub-label"
          aria-describedby="duo-scrub-hint"
          aria-valuetext="{scrub} %"
          class="h-6 w-full cursor-pointer accent-ink-900"
        />
        <span id="duo-scrub-hint" class="text-meta text-ink-500 [@media(pointer:coarse)]:hidden">{t("duo.scrub.hint")}</span>
      </div>
    </div>

    <!-- The measured figure -->
    <div class="flex flex-col justify-between gap-4 rounded-2xl border border-(--sc-chrome-edge) bg-card p-5 sm:p-6" data-chrome>
      <div>
        <p class="text-meta font-semibold text-ink-500">{t("duo.whiteLabel")}</p>
        {#if forced}
          <p class="mt-1 text-[clamp(2.5rem,6vw,3.5rem)] leading-none font-[250] tracking-[-0.03em] text-ink-900" data-duo-ratio="forced">{t("duo.forced.short")}</p>
          <p class="mt-2 text-body leading-5 text-ink-700">{t("duo.forced", { r: num(minAll) })}</p>
        {:else}
          <p class="sc-num sc-display mt-1 text-[min(5.75rem,18cqi)] leading-none font-[250] tracking-[-0.04em] whitespace-nowrap text-ink-900" data-duo-ratio={now.toFixed(2)}>
            {num(now)}<span class="text-[0.45em] font-light text-ink-500">:1</span>
          </p>
          <!-- Each clause after the first leads with its dot, one unit, so a
               line never ends on a separator ("flat ·" at 320 and 390). -->
          <p class="sc-num mt-2 flex flex-wrap gap-x-1.5 text-body text-ink-700">
            <span class="whitespace-nowrap">{same(minAll, maxAll) ? t("duo.allAlong", { r: num(minAll) }) : `${num(minAll)}–${num(maxAll)}`}</span>
            <span class="whitespace-nowrap"><span aria-hidden="true">·&nbsp;</span>{t("duo.flat")}</span>
            <span class="whitespace-nowrap"><span aria-hidden="true">·&nbsp;</span>{t("duo.okl")} {same(lMin, lMax) ? num(lMin, 3) : `${num(lMin, 3)}–${num(lMax, 3)}`}</span>
          </p>
        {/if}
      </div>
      {#if !forced}
        <div class="flex flex-col gap-1.5 rounded-xl bg-(--sc-chrome-sunk) px-3 py-2.5" data-counter>
          <!-- The label keeps one line; in a narrow card the ratio takes the
               next one instead of the label wrapping beside it. -->
          <div class="flex flex-wrap items-baseline gap-x-3">
            <span class="text-meta leading-5 whitespace-nowrap text-ink-700">{t("duo.counter")}</span>
            <span class="sc-num ml-auto text-title-s font-semibold whitespace-nowrap {nowCounter < 4.5 ? 'text-(--sc-fail)' : 'text-ink-900'}" data-counter-ratio={nowCounter.toFixed(2)}
              >{num(nowCounter)}:1</span
            >
          </div>
          {#if worst}
            <p class="flex items-start gap-1.5 text-meta leading-5 text-ink-700" data-counter-worst={worst.v.toFixed(2)}>
              <span class="mt-[0.3125rem] size-2 shrink-0 rotate-45 bg-(--sc-warn) forced-color-adjust-none" aria-hidden="true"></span>
              <span class="sc-num">{worst.v < 4.5 ? (same(worst.v, nowCounter) ? t("duo.counter.atWorst") : t("duo.counter.worst", { r: num(worst.v), at: String(worst.at) })) : t("duo.counter.drift", { lo: num(worst.v), hi: num(worst.max) })}</span>
            </p>
          {/if}
        </div>
      {/if}
    </div>
  </div>

  {#if series && !compact && !forced}
    <!-- The card keeps the loupe's edges; what it holds stops at 46rem
         (past it a curve only flattens), so at 1728 the card no longer
         ended 26 px short of the cards above it (polish). -->
    <figure class="m-0 rounded-2xl border border-(--sc-chrome-edge) bg-card p-4 [&>*]:max-w-[46rem]" data-chrome>
      <figcaption class="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-meta text-ink-700">
        <span class="flex items-center gap-1.5"><span class="h-[2px] w-5 bg-ink-900"></span>{t("duo.whiteLabel")}</span>
        <span class="flex items-center gap-1.5"><span class="h-[2px] w-5 bg-(--sc-measure)"></span>{t("duo.counter")}</span>
        <span class="flex items-center gap-1.5"><span class="h-0 w-5 border-t border-dashed border-ink-500"></span>{t("duo.aa")}</span>
      </figcaption>
      <!-- The label layer is exactly the plot's box (a box 20 px taller put each label up to 19 px off its line); the axis ends sit in
           their own row under it. -->
      <div class="relative">
        <svg viewBox="0 0 {W} {H}" class="block h-auto w-full" role="img" aria-label="{t('duo.whiteLabel')}: {same(minAll, maxAll) ? num(minAll) : `${num(minAll)}–${num(maxAll)}`}; {t('duo.counter')}: {same(worst?.v ?? 0, worst?.max ?? 0) ? num(worst?.v ?? 0) : `${num(worst?.v ?? 0)}–${num(worst?.max ?? 0)}`}">
          {#each TICKS as v (v)}
            <line data-gridline={v} x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke="var(--sc-grid-line)" stroke-width="1" stroke-dasharray={v === 4.5 ? "4 3" : undefined} style:stroke={v === 4.5 ? "var(--ink-500)" : undefined} />
          {/each}
          <path d={path(series.cnt)} fill="none" style:stroke="var(--sc-measure)" stroke-width="2" />
          <path d={path(series.duo)} fill="none" style:stroke="var(--ink-900)" stroke-width="2" />
          <line x1={X((scrub / 100) * N)} x2={X((scrub / 100) * N)} y1={pad.t} y2={H - pad.b} style:stroke="var(--ink-500)" stroke-width="1" />
          <circle cx={X((scrub / 100) * N)} cy={Y(now)} r="4" style:fill="var(--ink-900)" />
          <circle cx={X((scrub / 100) * N)} cy={Y(nowCounter)} r="4" style:fill="var(--sc-measure)" />
        </svg>
        <!-- Tick labels in HTML: SVG text in a 560-unit viewBox rendered at 6 px on a phone.
             Right-aligned in one 3ch box, so "4,5" ends where "4" and "5" do.
             Below @md the 4 and 6 labels give way (their lines stay): 4, 4,5
             and 5 sat 14 px apart for 12 px text. -->
        <div class="sc-num pointer-events-none absolute inset-0 text-meta text-ink-500" aria-hidden="true">
          {#each TICKS as v (v)}
            <span class="absolute w-[3ch] -translate-y-1/2 text-right leading-none {v === 4 || v === 6 ? '@max-md:hidden' : ''}" style:left="0" style:top="{(Y(v) / H) * 100}%" data-tick={v}>{num(v, v % 1 ? 1 : 0)}</span>
          {/each}
        </div>
      </div>
      <div class="sc-num mt-1 flex justify-between text-meta text-ink-500" style:padding-left="{(pad.l / W) * 100}%" aria-hidden="true">
        <span>0&nbsp;%</span><span>100&nbsp;%</span>
      </div>
    </figure>
  {/if}
</div>
