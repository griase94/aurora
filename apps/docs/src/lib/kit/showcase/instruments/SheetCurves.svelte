<!-- Sheet curves: the one way a modal surface arrives and the one way it
     leaves, as the kit ships them (overlay-motion). Two framed bottom
     sheets built from the kit's own overlay-motion classes (the same tv()
     BottomSheet, Sheet and Dialog use): one with motion, one under reduced
     motion, where it fades and keeps its durations. Open, Close, Interrupt at
     40 % and a 25 % speed switch drive both; one plot draws the specified
     spring and exit and the live sheets' measured progress over them. Nothing
     moves until a control is pressed: the sheets rest closed over a quiet
     ghost page, so the first frame is the stage, not a full scrim. -->
<script lang="ts">
  import { overlayMotion, OVERLAY_SCRIM_MOTION, OVERLAY_CURVES } from "../../../../../../../packages/svelte/src/lib/components/ui/overlay-motion/index.js";
  import { springAt, SPRING_SHEET } from "../../../../../../../packages/svelte/src/lib/motion/spring";
  import InkSwitch from "../shell/InkSwitch.svelte";
  import { t } from "../i18n/strings";
  import { ui } from "../route.svelte";

  let { reduced = false }: { reduced?: boolean } = $props();

  type Kind = "motion" | "reduced";
  const KINDS: Kind[] = ["motion", "reduced"];
  /** --ease-exit, the kit's leaving curve (motion.css). */
  const EXIT = [0.4, 0, 1, 1] as const;

  let open = $state(false);
  let armed = $state(false);
  let quarter = $state(false);
  let busy = $state(false);
  const speed = $derived(quarter ? 0.25 : 1);

  let frames: Record<Kind, HTMLDivElement | undefined> = $state({ motion: undefined, reduced: undefined });
  let sheets: Record<Kind, HTMLDivElement | undefined> = $state({ motion: undefined, reduced: undefined });

  type Sample = { t: number; p: number };
  let samples = $state<Record<Kind, Sample[]>>({ motion: [], reduced: [] });

  // ── the specified curves ───────────────────────────────────────────────
  function bez(p: readonly number[], s: number): [number, number] {
    const [x1, y1, x2, y2] = p as [number, number, number, number];
    const u = 1 - s;
    return [3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s, 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s];
  }
  function bezAt(p: readonly number[], x: number): number {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (bez(p, m)[0] < x) lo = m;
      else hi = m;
    }
    return bez(p, (lo + hi) / 2)[1];
  }
  const MS = { spring: OVERLAY_CURVES.spring.ms, exit: OVERLAY_CURVES.exit.ms };
  const T_MAX = 420;

  // plot geometry
  const W = 560,
    H = 230,
    L = 34,
    R = 16,
    T = 18,
    B = 14;
  const X = (ms: number) => L + (Math.max(0, Math.min(T_MAX, ms)) / T_MAX) * (W - L - R);
  const Y = (p: number) => T + (1 - p / 1.1) * (H - T - B);
  function path(f: (ms: number) => number, until: number): string {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const ms = (i / 80) * until;
      pts.push(`${i ? "L" : "M"}${X(ms).toFixed(1)},${Y(f(ms)).toFixed(1)}`);
    }
    if (until < T_MAX) pts.push(`L${X(T_MAX).toFixed(1)},${Y(f(until)).toFixed(1)}`);
    return pts.join("");
  }
  const SPRING_D = path((ms) => springAt(SPRING_SHEET, ms / 1000), MS.spring);
  const EXIT_D = path((ms) => 1 - bezAt(EXIT, ms / MS.exit), MS.exit);
  /**
   * "Close at 40 %" turns at 40 % of the sheet's travel, not of the spring's
   * duration (0.4 × 380 ms is about 95 % travelled): the first time the
   * spring reaches 0.4, solved once.
   */
  const TURN_MS = (() => {
    for (let ms = 0; ms <= MS.spring; ms += 0.5) if (springAt(SPRING_SHEET, ms / 1000) >= 0.4) return ms;
    return 0.4 * MS.spring;
  })();
  const TURN_P = springAt(SPRING_SHEET, TURN_MS / 1000);
  /**
   * The interrupted run: the spring up to the turn, then the exit from where
   * the sheet was, over the distance left. A CSS transition reversed in
   * flight is shortened in proportion (the reversing shortening factor), so
   * the exit from 40 % takes 40 % of its duration: about 60 ms, which is
   * what the measured dots do (the dashed line drew the full 150 ms).
   */
  const TURN_EXIT_MS = MS.exit * TURN_P;
  function turnPath(): string {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const ms = (i / 40) * TURN_MS;
      pts.push(`${i ? "L" : "M"}${X(ms).toFixed(1)},${Y(springAt(SPRING_SHEET, ms / 1000)).toFixed(1)}`);
    }
    for (let i = 1; i <= 60; i++) {
      const ms = (i / 60) * TURN_EXIT_MS;
      pts.push(`L${X(TURN_MS + ms).toFixed(1)},${Y(TURN_P * (1 - bezAt(EXIT, ms / TURN_EXIT_MS))).toFixed(1)}`);
    }
    pts.push(`L${X(T_MAX).toFixed(1)},${Y(0).toFixed(1)}`);
    return pts.join("");
  }
  const TURN_D = turnPath();
  /** Which run the plot draws its specified curves for: open/close, or the interrupted one. */
  let turned = $state(false);
  const TICKS = [0, 100, 200, 300, 400];
  /** Positions in % of the plot box, for the HTML axis labels. */
  const px = (x: number) => `${(x / W) * 100}%`;
  const py = (y: number) => `${(y / H) * 100}%`;

  // ── driving the sheets ─────────────────────────────────────────────────
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

  function progress(k: Kind): number {
    const f = frames[k];
    const s = sheets[k];
    if (!f || !s) return 0;
    if (k === "reduced" || reduced) return Number(getComputedStyle(s).opacity);
    const fr = f.getBoundingClientRect();
    const sr = s.getBoundingClientRect();
    return sr.height ? (fr.bottom - sr.top) / sr.height : 0;
  }

  let run = 0;
  function record(forMs: number) {
    const id = ++run;
    const t0 = performance.now();
    samples = { motion: [], reduced: [] };
    const step = (now: number) => {
      if (id !== run) return;
      const tt = (now - t0) * speed;
      for (const k of KINDS) samples[k].push({ t: tt, p: progress(k) });
      if (now - t0 < forMs / speed + 80) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  async function arm() {
    if (armed) return;
    armed = true;
    await frame();
  }
  async function doOpen() {
    if (busy) return;
    busy = true;
    await arm();
    if (open) {
      open = false;
      await wait(MS.exit / speed + 60);
    }
    turned = false;
    record(MS.spring);
    open = true;
    await wait(MS.spring / speed + 80);
    busy = false;
  }
  async function doClose() {
    if (busy || !open) return;
    busy = true;
    await arm();
    turned = false;
    record(MS.exit);
    open = false;
    await wait(MS.exit / speed + 80);
    busy = false;
  }
  async function doInterrupt() {
    if (busy) return;
    busy = true;
    await arm();
    if (open) {
      open = false;
      await wait(MS.exit / speed + 60);
    }
    turned = true;
    record(TURN_MS + MS.exit);
    open = true;
    // At 40 % of its travel the sheet is still well on its way in.
    await wait(TURN_MS / speed);
    open = false;
    await wait(MS.exit / speed + 80);
    busy = false;
  }

  /** 25 % speed: the kit's own duration tokens, four times longer in this scope. */
  const slowVars = $derived(quarter ? `--dur-overlay:${MS.spring * 4}ms;--dur-fast:${MS.exit * 4}ms;--dur-base:${240 * 4}ms;--dur-instant:${90 * 4}ms` : "");
  const dotPath = (list: Sample[]) => list.filter((_, i) => i % 2 === 0);
  const btn = "inline-flex min-h-10 items-center rounded-lg px-3.5 text-body font-semibold transition-colors disabled:opacity-45 [@media(pointer:coarse)]:min-h-11";
</script>

<div class="flex flex-col gap-5 rounded-2xl border border-(--sc-chrome-edge) bg-card p-4 sm:p-6" data-sheet-curves style={slowVars} data-motion-reduce={reduced ? "" : undefined}>
  <div class="grid grid-cols-2 gap-3 sm:gap-5">
    {#each KINDS as k (k)}
      <figure class="m-0 flex min-w-0 flex-col gap-2">
        <div bind:this={frames[k]} class="sc-ground-wash relative h-52 overflow-hidden rounded-surface ring-1 ring-(--sc-chrome-edge) sm:h-60" data-sheet-frame={k} data-motion-reduce={k === "reduced" ? "" : undefined} aria-hidden="true">
          <div class="flex flex-col gap-2 p-4" aria-hidden="true">
            <span class="h-3 w-1/2 rounded-full bg-ink-300/70"></span>
            <span class="mt-2 h-9 rounded-control bg-card/80"></span>
            <span class="h-9 rounded-control bg-card/80"></span>
            <span class="h-9 rounded-control bg-card/60"></span>
          </div>
          <div class="absolute inset-0 bg-[color-mix(in_oklab,var(--au-scrim)_55%,transparent)] {OVERLAY_SCRIM_MOTION}" data-state={open ? "open" : "closed"} style:transition={armed ? undefined : "none"}></div>
          <div
            bind:this={sheets[k]}
            class="{overlayMotion({ travel: 'bottom' })} absolute inset-x-0 bottom-0 flex h-[68%] flex-col gap-2.5 rounded-t-surface bg-card px-4 pt-2.5 shadow-(--elev-4)"
            data-state={open ? "open" : "closed"}
            style:transition={armed ? undefined : "none"}
          >
            <span class="mx-auto h-1 w-9 rounded-full bg-ink-300"></span>
            <span class="h-3 w-2/3 rounded-full bg-ink-900/85"></span>
            <span class="h-2.5 w-11/12 rounded-full bg-secondary"></span>
            <span class="h-2.5 w-4/5 rounded-full bg-secondary"></span>
            <span class="mt-auto mb-3 h-8 rounded-control bg-ink-900/85"></span>
          </div>
        </div>
        <figcaption class="flex flex-col gap-1">
          <span class="text-body font-semibold text-ink-900">{k === "motion" ? t("motion.sheet.motion") : t("motion.sheet.reduced")}</span>
          <!-- Under the reader's own reduced motion both sheets fade: the
               first one says so instead of claiming it rises. -->
          <span class="text-meta leading-4 text-ink-500">{k === "motion" ? (ui.reduced ? t("motion.sheet.motion.os") : t("motion.sheet.motion.note")) : t("motion.sheet.reduced.note")}</span>
        </figcaption>
      </figure>
    {/each}
  </div>

  <div class="flex flex-wrap items-center gap-2" data-chrome>
    <button type="button" class="{btn} sc-cta bg-ink-900 text-background hover:bg-ink-700" onclick={doOpen} disabled={busy}>{t("motion.open")}</button>
    <button type="button" class="{btn} sc-edge text-ink-900 ring-1 ring-(--sc-chrome-edge) hover:bg-secondary" onclick={doClose} disabled={busy || !open}>{t("motion.close")}</button>
    <button type="button" class="{btn} sc-edge text-ink-900 ring-1 ring-(--sc-chrome-edge) hover:bg-secondary" onclick={doInterrupt} disabled={busy}>{t("motion.interrupt")}</button>
    <span class="ml-1"><InkSwitch bind:checked={quarter} label={t("motion.quarter")} /></span>
  </div>

  <!-- Capped at 46rem: past it the plot only grew, and a 930 px curve at
       2560 read flatter than the same curve at reading size. -->
  <figure class="m-0 flex max-w-[46rem] flex-col gap-2">
    <div class="relative pb-5 pl-0">
      <svg viewBox="0 0 {W} {H}" class="block h-auto w-full" role="img" aria-label={t("motion.plot")} data-sheet-plot>
        {#each TICKS as ms (ms)}
          <line x1={X(ms)} x2={X(ms)} y1={T} y2={H - B} stroke="var(--sc-grid-line)" />
        {/each}
        <line x1={L} x2={W - R} y1={Y(1)} y2={Y(1)} stroke="var(--ink-300)" stroke-dasharray="2 3" />
        <line x1={L} x2={W - R} y1={Y(0)} y2={Y(0)} stroke="var(--sc-grid-line)" />
        {#if turned}
          <path d={TURN_D} fill="none" stroke="var(--ink-500)" stroke-width="1.5" stroke-dasharray="4 4" data-turn-path />
          <path d={SPRING_D} fill="none" stroke="var(--ink-900)" stroke-width="2.25" opacity="0.35" />
        {:else}
          <path d={EXIT_D} fill="none" stroke="var(--ink-500)" stroke-width="1.5" stroke-dasharray="4 4" />
          <path d={SPRING_D} fill="none" stroke="var(--ink-900)" stroke-width="2.25" />
        {/if}
        {#each dotPath(samples.reduced) as s, i (i)}
          <circle cx={X(s.t)} cy={Y(s.p)} r="2.6" fill="var(--sc-measure)" opacity="0.85" />
        {/each}
        {#each dotPath(samples.motion) as s, i (i)}
          <circle cx={X(s.t)} cy={Y(s.p)} r="2.6" fill="var(--ink-900)" opacity="0.85" />
        {/each}
      </svg>
      <!-- Axis labels in HTML, at 12 px at every width (SVG text scaled down to 5 px on a phone). -->
      <div class="sc-num pointer-events-none absolute inset-0 text-meta text-ink-500" aria-hidden="true">
        {#each TICKS as ms (ms)}
          <span class="absolute bottom-0 -translate-x-1/2 whitespace-nowrap" style:left={px(X(ms))}>{t("unit.ms", { n: ms })}</span>
        {/each}
        <span class="absolute -translate-y-1/2" style:left="0" style:top={py(Y(1))}>1</span>
      </div>
    </div>
    <figcaption class="flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-ink-700">
      <span class="flex items-center gap-1.5"><span class="h-0.5 w-5 rounded bg-ink-900"></span>{t("motion.legend.in")}</span>
      <span class="flex items-center gap-1.5"><span class="h-0.5 w-5 rounded border-t border-dashed border-ink-500"></span>{turned ? t("motion.turnLine") : t("motion.exitLine")}</span>
      <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-(--sc-measure)"></span>{t("motion.legend.reduced")}</span>
      <span class="text-ink-500">{t("motion.plot")}</span>
    </figcaption>
  </figure>
</div>
